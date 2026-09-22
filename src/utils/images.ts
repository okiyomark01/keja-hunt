/**
 * Responsive-image helpers.
 *
 * Almost every photo on the site is an Unsplash URL with a baked-in `w=`, so a
 * phone on a 360px-wide card downloads the same 800px file a desktop does —
 * several times over on a listings grid. Unsplash's CDN resizes on demand
 * through that same query string, so the fix is to hand the browser a `srcSet`
 * of widths and let it pick one for the device and its pixel ratio.
 *
 * Firebase Storage has no such resizing, so its URLs are passed through
 * untouched: a srcSet of identical URLs would only confuse the picker.
 *
 * Since then the listing photos have been pulled onto this origin — see
 * scripts/localiseImages.ts for why, and for what writes the files. Those are
 * the common case now, and they get the same treatment by a different route:
 * the width is in the filename rather than a query parameter, so the candidate
 * list is built by swapping the suffix. Anything still pointing at Unsplash
 * keeps working exactly as before, which is what lets the two coexist while
 * real uploads replace the demo set.
 */

/** Widths worth offering. Below 320 the crop stops being readable; above 1600 no layout here is that wide. */
const WIDTHS = [320, 480, 640, 800, 1200, 1600] as const;

/**
 * Ceiling on the widths offered for a given image, in CSS pixels.
 *
 * Without one, a srcSet actively hurts on a phone. An iPhone reports a device
 * pixel ratio of 3, so a full-width card on a 390px screen asks for ~1170px
 * and the browser dutifully picks the 1200w file — larger than the fixed 800px
 * the site used to serve, over the connection least able to afford it. Past
 * roughly 2x, the extra pixels are invisible on a photo; the cap is what keeps
 * a high-DPR phone from paying for them.
 */
const DEFAULT_MAX_WIDTH = 800;

const isUnsplash = (url: string) => url.includes('images.unsplash.com');

/**
 * The widths scripts/localiseImages.ts actually encodes. Offering a width that
 * was never written would hand the browser a candidate that 404s — and a
 * broken candidate is worse than a missing one, because the picker may well
 * choose it.
 *
 * Kept in step with WIDTHS in that script by hand. They are deliberately not
 * imported from one another: this file ships to the browser and that one pulls
 * in firebase-admin.
 */
const LOCAL_WIDTHS = [320, 640, 1024] as const;

/** `/listings/1502672260266-1c1ef2d93688-1024.webp` → the slug and its width. */
const LOCAL_PATTERN = /^(\/listings\/.+)-(\d+)\.webp$/;

const localBase = (url: string): string | null => {
  const m = LOCAL_PATTERN.exec(url);
  return m ? m[1] : null;
};

/**
 * Rewrite an Unsplash URL to a given width, keeping the crop and quality
 * parameters the original asked for.
 */
const atWidth = (url: string, width: number): string => {
  try {
    const next = new URL(url);
    next.searchParams.set('w', String(width));
    // `auto=format` is what serves WebP/AVIF to browsers that accept it. Some
    // of the stored URLs predate it, so it is set rather than assumed.
    next.searchParams.set('auto', 'format');
    return next.toString();
  } catch {
    // A malformed or relative URL is not worth a crash — serve it as-is.
    return url;
  }
};

/**
 * Build a `srcSet` for an image URL, or `undefined` when the host cannot
 * resize (Firebase Storage, data URLs, local assets).
 *
 * `undefined` rather than an empty string because React omits the attribute
 * entirely for the former and emits `srcset=""` for the latter, which Safari
 * treats as a broken candidate list.
 */
export const imageSrcSet = (
  url: string | undefined | null,
  maxWidth: number = DEFAULT_MAX_WIDTH
): string | undefined => {
  if (!url) return undefined;

  const base = localBase(url);
  if (base) {
    /*
     * Offers the first width *above* the cap as well as those under it.
     *
     * There are only three local widths against six Unsplash ones, so the
     * plain `w <= maxWidth` filter used below lands differently here: a card
     * capped at 800 would top out at the 640 file, and a 360px card on a 3x
     * phone asks for ~1080. The browser cannot do better than the largest
     * candidate offered, so that card renders visibly soft.
     *
     * The extra step is only added when the cap falls between two widths.
     * MAX_WIDTH.thumb is exactly 320, so an avatar still gets one candidate
     * and does not quietly pull the 640 file for a 96px slot.
     */
    const offered = LOCAL_WIDTHS.filter((w, i) => w <= maxWidth || LOCAL_WIDTHS[i - 1] < maxWidth);
    if (offered.length === 0) return undefined;
    return offered.map((w) => `${base}-${w}.webp ${w}w`).join(', ');
  }

  if (!isUnsplash(url)) return undefined;
  const offered = WIDTHS.filter((w) => w <= maxWidth);
  // A cap below the smallest step would otherwise yield an empty candidate
  // list, which is worse than no srcSet at all.
  if (offered.length === 0) return undefined;
  return offered.map((w) => `${atWidth(url, w)} ${w}w`).join(', ');
};

/** Caps by image role, to be passed as `imageSrcSet(url, MAX_WIDTH.card)`. */
export const MAX_WIDTH = {
  /** A card is ~420px at its widest; 800 covers it at 2x. */
  card: 800,
  /** The details gallery goes full-bleed up to the 1360px shell. */
  hero: 1600,
  /** Thumbnails and avatars are never bigger than ~120px. */
  thumb: 320,
} as const;

/**
 * `sizes` values for the three image shapes on the site. Without one the
 * browser assumes an image spans the viewport and picks the largest candidate,
 * which throws away everything `srcSet` just bought.
 */
export const IMAGE_SIZES = {
  /**
   * Listing cards: one per row on a phone, two from `sm`, three from `lg`
   * inside the 1360px shell. 92vw rather than 100vw because the grid is inset
   * by the page gutter — claiming the full viewport rounds the picker up a
   * step for nothing.
   */
  card: '(min-width: 1024px) 420px, (min-width: 640px) 50vw, 92vw',
  /** Full-bleed hero and the details-page gallery. */
  hero: '100vw',
  /** Avatars and thumbnails — fixed and small at every width. */
  avatar: '96px',
} as const;
