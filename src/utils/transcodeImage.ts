/**
 * Re-encodes a picked image to WebP in the browser, before it is uploaded.
 *
 * Why this exists
 * ---------------
 * Unsplash URLs carry `auto=format`, so their CDN already hands Safari and
 * Chrome a WebP or AVIF. Files a landlord or caretaker uploads get no such
 * treatment: Firebase Storage serves back exactly the bytes it was given, for
 * the life of the listing. A photo straight off a phone camera is a 3–5 MB
 * JPEG at 4032×3024, and it was being stored and re-served at that size to
 * every visitor browsing on mobile data.
 *
 * Converting on the client rather than in a Cloud Function pays twice: the
 * upload itself gets ~20x smaller — which is the part a caretaker on a Kenyan
 * mobile bundle actually feels — and every later download is small too. It
 * also needs no Functions deployment, no billing plan, and no backfill job.
 *
 * Two useful side effects: canvas re-encoding drops all EXIF metadata, so GPS
 * coordinates baked in by a phone camera never reach a public bucket; and the
 * output dimensions are bounded, so one enormous upload cannot blow up a
 * listing page.
 */

/** Longest-edge ceilings. Past these, a photo is bigger than any layout here. */
export const MAX_EDGE = {
  /** Listing and unit photos — the details gallery is the largest consumer. */
  photo: 1600,
  /** Avatars never render above ~96px; 512 covers a retina profile page. */
  avatar: 512,
} as const;

/** 0.82 is the usual sweet spot for photographic WebP — no visible artefacts. */
const DEFAULT_QUALITY = 0.82;

/**
 * Input ceiling, checked before anything is decoded.
 *
 * Decoding is what costs memory, and a deliberately malformed 200 MB "image"
 * should be refused without being handed to the decoder. This is far above any
 * real phone photo, so it never interferes with a genuine upload.
 */
const MAX_INPUT_BYTES = 40 * 1024 * 1024;

/**
 * Formats left alone.
 *
 * A GIF may be animated and canvas would silently flatten it to its first
 * frame; an SVG is vector and re-rasterising it is a downgrade, not a saving.
 * Neither is a sensible listing photo, so rather than mangle them they pass
 * through untouched and face the normal size limit.
 */
const PASSTHROUGH = ['image/gif', 'image/svg+xml'];

let webpSupport: boolean | null = null;

/**
 * Whether this browser can *encode* WebP from a canvas.
 *
 * Decoding is near-universal now, but encoding is not: Safari only gained
 * canvas WebP export in 16.4, and this app's users skew mobile. `toDataURL`
 * quietly falls back to PNG when the requested type is unsupported, so the
 * returned prefix is the reliable test.
 */
const canEncodeWebp = (): boolean => {
  if (webpSupport !== null) return webpSupport;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    webpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    webpSupport = false;
  }
  return webpSupport;
};

/**
 * Decode a file to something canvas can draw, with EXIF rotation applied.
 *
 * `createImageBitmap` with `imageOrientation: 'from-image'` is the explicit
 * way to honour the orientation tag, and is what keeps portrait phone photos
 * from arriving on their side. Older Safari has `createImageBitmap` but not
 * the options argument, and some builds reject the call outright — hence the
 * HTMLImageElement fallback, where the browser applies orientation itself as
 * part of decoding.
 */
const decode = async (file: File): Promise<ImageBitmap | HTMLImageElement> => {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // Fall through to the element path below.
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('The image could not be read.'));
    };
    img.src = url;
  });
};

const dimensionsOf = (source: ImageBitmap | HTMLImageElement) =>
  source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height };

/** Promise wrapper around the callback-style `toBlob`. */
const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export interface TranscodeResult {
  /** The file to upload — the re-encoded one, or the original if it was left alone. */
  file: File;
  /** True when the bytes were actually re-encoded. */
  converted: boolean;
  /** Original size in bytes, for reporting the saving to the user. */
  originalBytes: number;
}

/**
 * Re-encode `file` to WebP, scaled so its longest edge is at most `maxEdge`.
 *
 * Never throws for a merely awkward input: anything it cannot improve on is
 * returned unchanged, so a caller can always proceed to upload. It throws only
 * when the input is not usable as an image at all, which is a message the
 * uploader needs to see.
 */
export async function transcodeToWebp(
  file: File,
  maxEdge: number = MAX_EDGE.photo,
  quality: number = DEFAULT_QUALITY
): Promise<TranscodeResult> {
  const originalBytes = file.size;
  const unchanged = { file, converted: false, originalBytes };

  if (!file.type.startsWith('image/')) return unchanged;
  if (PASSTHROUGH.includes(file.type)) return unchanged;
  if (file.size > MAX_INPUT_BYTES) return unchanged;
  if (typeof document === 'undefined') return unchanged;

  const targetType = canEncodeWebp() ? 'image/webp' : 'image/jpeg';

  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    // Let the upload proceed with the original bytes. Storage rules still
    // check type and size, and a genuinely corrupt file fails there with a
    // clearer error than anything this function could raise.
    return unchanged;
  }

  try {
    const { width, height } = dimensionsOf(source);
    if (!width || !height) return unchanged;

    // Only ever scale down. Enlarging a small photo would add bytes and no
    // detail, which is the opposite of the point.
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const targetWidth = Math.round(width * scale);
    const targetHeight = Math.round(height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return unchanged;

    // JPEG has no alpha. Without a white ground, a transparent PNG composites
    // onto black and every transparent pixel turns into a black one.
    if (targetType === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    const blob = await toBlob(canvas, targetType, quality);
    if (!blob) return unchanged;

    // A photo already saved as a tight WebP can come out larger after a second
    // lossy pass. Keeping whichever is smaller means this can never make an
    // upload worse — and re-encoding is still worth it when the original was
    // oversized, which the dimension check covers.
    const grewWithoutShrinking = blob.size >= originalBytes && scale === 1;
    if (grewWithoutShrinking) return unchanged;

    const extension = targetType === 'image/webp' ? 'webp' : 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';

    return {
      file: new File([blob], `${baseName}.${extension}`, {
        type: targetType,
        lastModified: Date.now(),
      }),
      converted: true,
      originalBytes,
    };
  } finally {
    // An ImageBitmap holds decoded pixels until it is explicitly released;
    // twelve unit photos in a row is enough for that to matter on a phone.
    if ('close' in source && typeof source.close === 'function') source.close();
  }
}
