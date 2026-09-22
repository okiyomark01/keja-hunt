/**
 * Uploads to Cloud Storage.
 *
 * This is the module that removes the app's oldest ceiling. Media used to be
 * `data:` and `blob:` URLs in localStorage: `stripMedia()` existed purely to
 * throw photos away when the origin hit quota, and object URLs died with the
 * page that made them. Files now outlive the tab and are visible to other
 * people, which is the entire point of a listing photo.
 */
import {
  ref, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject,
  getStorage, connectStorageEmulator, type FirebaseStorage,
} from 'firebase/storage';
import { getAppOrThrow, useEmulator } from './app';
import { transcodeToWebp, MAX_EDGE } from '../../utils/transcodeImage';
import {
  MAX_AVATAR_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES,
  UNIT_MAX_IMAGES, UNIT_MAX_VIDEO_SECONDS,
} from '../../types/backend';

/** Thrown for limits the user can act on, so callers can show the message as-is. */
export class MediaError extends Error {}

/**
 * Cloud Storage, initialised the first time something actually uploads.
 *
 * This used to live in app.ts alongside auth and Firestore, which meant the
 * Storage SDK was pulled into the chunk every visitor downloads before the
 * first paint — to serve a feature only signed-in landlords and caretakers
 * ever reach. Initialising it here keeps it inside this module's chunk, which
 * is only ever loaded behind an upload screen. `getStorage` is idempotent per
 * app, but the emulator connection is not, hence the memo.
 */
let storageInstance: FirebaseStorage | null = null;

const storage = (): FirebaseStorage => {
  if (storageInstance) return storageInstance;
  storageInstance = getStorage(getAppOrThrow());
  if (useEmulator) connectStorageEmulator(storageInstance, '127.0.0.1', 9199);
  return storageInstance;
};

const assertImageType = (file: File, label: string) => {
  if (!file.type.startsWith('image/')) {
    throw new MediaError(`${label} must be an image (JPG, PNG or WebP).`);
  }
};

const assertImageSize = (file: File, maxBytes: number, label: string) => {
  if (file.size > maxBytes) {
    throw new MediaError(
      `${label} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${maxBytes / 1024 / 1024} MB.`
    );
  }
};

/**
 * Type-check, re-encode to WebP, then size-check — in that order.
 *
 * The order is the point. The size limit used to be applied to whatever the
 * file picker handed over, which meant a perfectly ordinary 6 MB photo from a
 * modern phone camera was rejected outright, even though it compresses to
 * around 200 KB. Checking the size *after* transcoding means the limit now
 * describes what actually gets stored and served, so it rejects far less and
 * still bounds the bucket.
 *
 * A file the transcoder declines to touch — an animated GIF, or a decode
 * failure — arrives here unchanged and faces exactly the limit it used to.
 */
const prepareImage = async (
  file: File,
  maxBytes: number,
  label: string,
  maxEdge: number
): Promise<File> => {
  assertImageType(file, label);
  const { file: prepared } = await transcodeToWebp(file, maxEdge);
  assertImageSize(prepared, maxBytes, label);
  return prepared;
};

/** Collisions would silently overwrite one caretaker's photo with another's. */
const uniqueName = (file: File) => {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
};

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  const prepared = await prepareImage(file, MAX_AVATAR_BYTES, 'Your profile photo', MAX_EDGE.avatar);
  const target = ref(storage(), `avatars/${uid}/${uniqueName(prepared)}`);
  // The contentType is set explicitly rather than left to the SDK's guess from
  // the file name: Storage serves this header back on every read, and a WebP
  // announced as image/jpeg is a decode failure in some clients.
  await uploadBytes(target, prepared, { contentType: prepared.type });
  return getDownloadURL(target);
}

export async function uploadBuildingImage(propertyId: string, file: File): Promise<string> {
  const prepared = await prepareImage(file, MAX_IMAGE_BYTES, 'Building photo', MAX_EDGE.photo);
  const target = ref(storage(), `properties/${propertyId}/${uniqueName(prepared)}`);
  await uploadBytes(target, prepared, { contentType: prepared.type });
  return getDownloadURL(target);
}

/**
 * Uploads one unit photo. `existingCount` is passed in rather than read here
 * because the caller holds the working gallery — including images picked in
 * this session that are not saved yet — and that is the count the 12-image cap
 * has to apply to.
 */
export async function uploadUnitImage(
  propertyId: string, unitId: string, file: File, existingCount: number
): Promise<string> {
  if (existingCount >= UNIT_MAX_IMAGES) {
    throw new MediaError(`A unit can have at most ${UNIT_MAX_IMAGES} photos. Remove one first.`);
  }
  const prepared = await prepareImage(file, MAX_IMAGE_BYTES, 'Unit photo', MAX_EDGE.photo);
  const target = ref(storage(), `units/${propertyId}/${unitId}/images/${uniqueName(prepared)}`);
  await uploadBytes(target, prepared, { contentType: prepared.type });
  return getDownloadURL(target);
}

/**
 * Reads a video's duration by letting the browser decode its metadata.
 *
 * Storage rules cannot inspect duration — they see only bytes and MIME type —
 * so the 120-second limit can only be enforced here. A short but enormous file
 * is caught by the byte cap instead.
 */
const DURATION_READ_TIMEOUT_MS = 15_000;

export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    // Some browsers will not decode media for an element that is not in the
    // document, and simply never fire loadedmetadata. Attaching it off-screen
    // is what makes the read happen at all; it is removed again in cleanup.
    video.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0';
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
      video.remove();
    };

    const succeed = (seconds: number) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(seconds);
    };
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new MediaError(message));
    };

    /*
     * Without this the promise can hang forever, and a hanging promise here is
     * the worst possible failure: the caller awaits it, so the upload never
     * starts, no error is thrown, no message is shown, and the dialog just sits
     * there looking like nothing happened. A refusal the user can read beats
     * silence, even when the cause is the browser rather than the file.
     */
    const timer = setTimeout(
      () => fail('That video could not be read in time. Try a smaller MP4.'),
      DURATION_READ_TIMEOUT_MS
    );

    video.onloadedmetadata = () => {
      const seconds = Math.round(video.duration);
      // A stream with no seekable duration reports Infinity or NaN.
      if (!Number.isFinite(seconds) || seconds <= 0) {
        fail('That video has no readable length. Try re-exporting it as an MP4.');
        return;
      }
      succeed(seconds);
    };
    video.onerror = () => fail('That video could not be read. Try an MP4.');

    document.body.appendChild(video);
    video.src = url;
  });
}

export interface UploadedVideo {
  url: string;
  durationSeconds: number;
}

/**
 * The one recommended walkthrough per unit. Progress is reported because a
 * 60 MB upload on Kenyan mobile data is not instant and a frozen dialog reads
 * as a broken one.
 */
export async function uploadUnitVideo(
  propertyId: string,
  unitId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<UploadedVideo> {
  if (!file.type.startsWith('video/')) {
    throw new MediaError('The walkthrough must be a video file (MP4 works best).');
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new MediaError(
      `That video is ${(file.size / 1024 / 1024).toFixed(0)} MB. The limit is ${MAX_VIDEO_BYTES / 1024 / 1024} MB.`
    );
  }

  // Duration is checked before a single byte is uploaded, so an over-long video
  // does not cost the caretaker their bundle before being rejected.
  const durationSeconds = await readVideoDuration(file);
  if (durationSeconds > UNIT_MAX_VIDEO_SECONDS) {
    throw new MediaError(
      `That walkthrough is ${(durationSeconds / 60).toFixed(1)} minutes. ` +
      `Unit videos must be under ${UNIT_MAX_VIDEO_SECONDS / 60} minutes.`
    );
  }

  const target = ref(storage(), `units/${propertyId}/${unitId}/video/${uniqueName(file)}`);
  const task = uploadBytesResumable(target, file);

  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      snap => onProgress?.(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)),
      reject,
      () => resolve()
    );
  });

  return { url: await getDownloadURL(task.snapshot.ref), durationSeconds };
}

/**
 * Removes a file by its download URL. Missing objects are ignored: a caller
 * deleting a unit should not fail because one photo was already gone, and the
 * end state is the same either way.
 */
export async function deleteByUrl(downloadUrl: string): Promise<void> {
  if (!downloadUrl.startsWith('http')) return; // a data:/blob: leftover
  try {
    await deleteObject(ref(storage(), downloadUrl));
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== 'storage/object-not-found') throw err;
  }
}
