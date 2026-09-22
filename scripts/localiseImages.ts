/**
 * Pulls every listing photo onto this origin, at the widths the site asks for.
 *
 *   npm run images            → download and encode into public/listings/
 *   npm run images -- --rewrite   → also repoint the live Firestore URLs
 *
 * Why this exists: the photos were Unsplash URLs, and the cost of one was not
 * its size — a card image is 20–60kB — but the round trip. Measured from
 * Nairobi, images.unsplash.com answered in 0.7–1.7s per file, and a listings
 * grid needs a dozen. Nothing in the markup could fix that; `srcSet`, `sizes`,
 * `loading` and a preconnect were all already in place and the wait was still
 * most of a second before the first pixel.
 *
 * Serving them from our own origin removes the whole round trip: the
 * connection is already open for the document, and the bytes arrive on it.
 *
 * The re-encode is not incidental. Unsplash's own WebP output at w=1024 is
 * ~270kB; libwebp at quality 72 produces ~100kB from the same source with no
 * visible difference on a photograph. So the source is fetched once as a
 * high-quality JPEG and every width is encoded here.
 *
 * Re-runnable: it overwrites, and skips a width whose file already exists
 * unless --force is passed. ffmpeg must be on PATH.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { getFirestore } from 'firebase-admin/firestore';
import { adminApp, closeAdminApp, cleanupCredentials } from './adminApp';

const OUT_DIR = 'public/listings';

/**
 * The widths served, and the only ones. They match the breakpoints in
 * src/utils/images.ts: a card is at most ~420 CSS px (640 covers it at 1.5x,
 * which is where the returns stop on a photo), and 1024 carries the
 * details-page gallery on a laptop. Nothing here is ever displayed wider.
 */
const WIDTHS = [320, 640, 1024] as const;

/**
 * libwebp's quality scale, chosen by eye against the 1024px crops. 80 costs a
 * third more bytes for a difference nobody found; 58 starts to smear the
 * fabric textures that make an interior shot look like a room.
 */
const QUALITY = 72;

/** The width the source JPEG is fetched at — the largest we encode, no more. */
const SOURCE_WIDTH = Math.max(...WIDTHS);

/** Files that hold photo URLs in source rather than in Firestore. */
const SOURCE_DATA_FILES = [
  'src/data/houseTypes.ts',
  'src/data/nairobiLocations.ts',
  'src/data/defaultSiteContent.ts',
];

const FORCE = process.argv.includes('--force');
const REWRITE = process.argv.includes('--rewrite');

/** `…/photo-1502672260266-1c1ef2d93688?…` → `1502672260266-1c1ef2d93688`. */
export function photoSlug(url: string): string | null {
  const m = /photo-([a-zA-Z0-9_-]+)/.exec(url);
  return m ? m[1] : null;
}

/** The path the app will reference. Root-relative: the site may move host. */
export const localPath = (slug: string, width: number) =>
  `/listings/${slug}-${width}.webp`;

/**
 * Collects every distinct Unsplash photo the site can render.
 *
 * Firestore holds the listings; the taxonomy and CMS defaults live in source.
 * mockData.ts is deliberately excluded — it only renders in the unconfigured
 * localStorage mode, and pulling its 30 extra photos in would roughly triple
 * what ships for a path no deployed visitor takes.
 */
async function collectUrls(): Promise<Map<string, string>> {
  const urls = new Set<string>();

  const app = adminApp();
  try {
    const db = getFirestore(app);
    const props = await db.collection('properties').get();
    props.forEach((d) => {
      const v = d.data();
      if (Array.isArray(v.images)) v.images.forEach((u: string) => urls.add(u));
      if (typeof v.buildingExteriorImage === 'string') urls.add(v.buildingExteriorImage);
    });
    const units = await db.collectionGroup('units').get();
    units.forEach((d) => {
      const v = d.data();
      if (Array.isArray(v.unitImages)) v.unitImages.forEach((u: string) => urls.add(u));
    });
  } finally {
    await closeAdminApp(app);
    cleanupCredentials();
  }

  /*
   * Two passes per file, because the photo does not always appear as a whole
   * URL. nairobiLocations.ts passes bare ids through a `U()` helper that
   * builds the URL around them, so matching only on `https://…` silently
   * skipped every location image — they were still being fetched from
   * Unsplash long after the listings had stopped. Matching the id itself
   * catches both spellings.
   */
  for (const file of SOURCE_DATA_FILES) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/https:\/\/images\.unsplash\.com\/[^'"`\s]+/g)) {
      urls.add(m[0]);
    }
    for (const m of text.matchAll(/\bphoto-[a-zA-Z0-9_-]{10,}/g)) {
      urls.add(`https://images.unsplash.com/${m[0]}`);
    }
  }

  // One representative URL per photo: the crop parameters differ between
  // call sites, but the photograph behind them is the same file.
  const bySlug = new Map<string, string>();
  for (const url of urls) {
    const slug = photoSlug(url);
    if (slug && !bySlug.has(slug)) bySlug.set(slug, url);
  }
  return bySlug;
}

/** Fetches the source frame once, at the largest width we encode. */
async function fetchSource(url: string): Promise<Buffer> {
  const src = new URL(url);
  src.searchParams.set('w', String(SOURCE_WIDTH));
  src.searchParams.set('fm', 'jpg');
  // Near-lossless: this frame is an encoder input, not something served, so
  // any compression here would be paid for twice.
  src.searchParams.set('q', '92');
  src.searchParams.set('fit', 'crop');
  src.searchParams.delete('auto');

  let lastError: unknown;
  // Three attempts: the run makes dozens of requests and a single dropped
  // connection should not cost the whole batch.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(src.toString(), { headers: { Accept: 'image/jpeg,image/*' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, attempt * 500));
    }
  }
  throw lastError;
}

function encode(source: string, dest: string, width: number): void {
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y',
    '-i', source,
    // -2 keeps the height even, which some encoders require, and preserves
    // the source aspect ratio rather than guessing one.
    '-vf', `scale=${width}:-2`,
    '-c:v', 'libwebp',
    '-quality', String(QUALITY),
    '-compression_level', '6',
    dest,
  ]);
}

async function main() {
  const bySlug = await collectUrls();
  console.log(`\n${bySlug.size} distinct photos → ${WIDTHS.join('/')}px WebP q${QUALITY}\n`);

  mkdirSync(OUT_DIR, { recursive: true });
  const tmp = join(OUT_DIR, '.source.jpg');

  let written = 0;
  let bytes = 0;
  let skipped = 0;
  const failed: string[] = [];

  for (const [slug, url] of bySlug) {
    const targets = WIDTHS.filter(
      (w) => FORCE || !existsSync(join(OUT_DIR, `${slug}-${w}.webp`))
    );
    if (targets.length === 0) { skipped += WIDTHS.length; continue; }

    try {
      writeFileSync(tmp, await fetchSource(url));
    } catch (err) {
      failed.push(`${slug}: ${(err as Error).message}`);
      continue;
    }

    for (const w of targets) {
      const dest = join(OUT_DIR, `${slug}-${w}.webp`);
      encode(tmp, dest, w);
      bytes += readFileSync(dest).byteLength;
      written++;
    }
    process.stdout.write('.');
  }

  rmSync(tmp, { force: true });

  // The app reads this to know which photos exist locally, so a URL that was
  // never downloaded keeps falling back to Unsplash rather than 404ing.
  writeFileSync(
    join(OUT_DIR, 'manifest.json'),
    JSON.stringify([...bySlug.keys()].sort(), null, 1) + '\n'
  );

  console.log(`\n\n  ${written} files written, ${(bytes / 1048576).toFixed(2)} MB`);
  if (skipped) console.log(`  ${skipped} already present (use --force to re-encode)`);
  if (failed.length) {
    console.log(`\n  ${failed.length} failed:`);
    for (const f of failed) console.log(`    ${f}`);
  }

  if (REWRITE) await rewriteFirestore(bySlug);
  else console.log('\n  Nothing repointed. Re-run with --rewrite to update Firestore.');
}

/**
 * Repoints the stored URLs at the local copies.
 *
 * The previous values are written to a backup file first. This edits live
 * listing documents, and "put it back" has to be a thing somebody can do
 * without a console session.
 */
async function rewriteFirestore(bySlug: Map<string, string>) {
  const app = adminApp();
  try {
    const db = getFirestore(app);
    const backup: Record<string, unknown> = {};

    /** An Unsplash URL we hold a local copy of → the local path. Others pass through. */
    const swap = (url: string): string => {
      if (typeof url !== 'string' || !url.includes('images.unsplash.com')) return url;
      const slug = photoSlug(url);
      if (!slug || !bySlug.has(slug)) return url;
      // The largest width goes in `src`; src/utils/images.ts derives the
      // smaller candidates from this path rather than storing all three.
      return localPath(slug, SOURCE_WIDTH);
    };

    let docs = 0;
    const props = await db.collection('properties').get();
    for (const d of props.docs) {
      const v = d.data();
      const patch: Record<string, unknown> = {};
      if (Array.isArray(v.images)) patch.images = v.images.map(swap);
      if (typeof v.buildingExteriorImage === 'string') {
        patch.buildingExteriorImage = swap(v.buildingExteriorImage);
      }
      if (Object.keys(patch).length === 0) continue;
      backup[d.ref.path] = {
        images: v.images ?? null,
        buildingExteriorImage: v.buildingExteriorImage ?? null,
      };
      await d.ref.update(patch);
      docs++;
    }

    const units = await db.collectionGroup('units').get();
    for (const d of units.docs) {
      const v = d.data();
      if (!Array.isArray(v.unitImages)) continue;
      backup[d.ref.path] = { unitImages: v.unitImages };
      await d.ref.update({ unitImages: v.unitImages.map(swap) });
      docs++;
    }

    // Untracked (see .gitignore): it is operational data for undoing this one
    // run, not something a checkout needs. The URLs in it are public Unsplash
    // addresses, so nothing here is sensitive — it is kept out of the repo
    // because a timestamped file per run would otherwise pile up in history.
    mkdirSync('backups', { recursive: true });
    const file = join('backups', `image-urls-backup-${Date.now()}.json`);
    writeFileSync(file, JSON.stringify(backup, null, 1) + '\n');
    console.log(`\n  ${docs} documents repointed`);
    console.log(`  previous URLs saved to ${file}`);
  } finally {
    await closeAdminApp(app);
    cleanupCredentials();
  }
}

main().catch((err) => {
  cleanupCredentials();
  console.error(err);
  process.exit(1);
});
