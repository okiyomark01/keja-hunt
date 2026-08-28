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
} from 'firebase/storage';
import { getStorageOrThrow } from './app';
import {
  MAX_AVATAR_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES,
  UNIT_MAX_IMAGES, UNIT_MAX_VIDEO_SECONDS,
} from '../../types/backend';

/** Thrown for limits the user can act on, so callers can show the message as-is. */
export class MediaError extends Error {}

const assertImage = (file: File, maxBytes: number, label: string) => {
  if (!file.type.startsWith('image/')) {
    throw new MediaError(`${label} must be an image (JPG, PNG or WebP).`);
  }
  if (file.size > maxBytes) {
    throw new MediaError(
      `${label} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${maxBytes / 1024 / 1024} MB.`
    );
  }
};

/** Collisions would silently overwrite one caretaker's photo with another's. */
const uniqueName = (file: File) => {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
};

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  assertImage(file, MAX_AVATAR_BYTES, 'Your profile photo');
  const target = ref(getStorageOrThrow(), `avatars/${uid}/${uniqueName(file)}`);
  await uploadBytes(target, file);
  return getDownloadURL(target);
}

export async function uploadBuildingImage(propertyId: string, file: File): Promise<string> {
  assertImage(file, MAX_IMAGE_BYTES, 'Building photo');
  const target = ref(getStorageOrThrow(), `properties/${propertyId}/${uniqueName(file)}`);
  await uploadBytes(target, file);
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
  assertImage(file, MAX_IMAGE_BYTES, 'Unit photo');
  const target = ref(getStorageOrThrow(), `units/${propertyId}/${unitId}/images/${uniqueName(file)}`);
  await uploadBytes(target, file);
  return getDownloadURL(target);
}

/**
 * Reads a video's duration by letting the browser decode its metadata.
 *
 * Storage rules cannot inspect duration — they see only bytes and MIME type —
 * so the 120-second limit can only be enforced here. A short but enormous file
 * is caught by the byte cap instead.
 */
export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Math.round(video.duration));
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new MediaError('That video could not be read. Try an MP4.'));
    };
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

  const target = ref(getStorageOrThrow(), `units/${propertyId}/${unitId}/video/${uniqueName(file)}`);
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
    await deleteObject(ref(getStorageOrThrow(), downloadUrl));
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== 'storage/object-not-found') throw err;
  }
}
