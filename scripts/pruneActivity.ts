/**
 * Deletes activity entries older than the retention window.
 *
 *   npm run prune                  → reports what it would delete, changes nothing
 *   npm run prune -- --confirm     → deletes it
 *   npm run prune -- --hours=72    → a different window, same two modes
 *
 * Why a script and not a rule, a TTL policy or a Function:
 *
 * The trail is append-only by design. `firestore.rules` says `allow update,
 * delete: if false` on both the nested block and nothing at all on the
 * collection-group one, for everyone including admins — a caretaker cannot
 * erase their tracks and an admin cannot quietly rewrite them. That guarantee
 * is the reason a landlord can trust the audit view of their own building.
 *
 * The Admin SDK bypasses rules entirely, so this script can do what no signed-in
 * user can. That is the point: deletion stays a deliberate act by a person with
 * project credentials, rather than something the app can be talked into. A TTL
 * policy would have deleted the same data on a timer with nobody watching, and
 * would have needed a new `expireAt` field on every future write to do it.
 *
 * Run by a person, never by CI.
 */
import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { adminApp, closeAdminApp, cleanupCredentials, liveProjectId } from './adminApp';

const CONFIRMED = process.argv.includes('--confirm');

/** Firestore's cap on one batch commit. */
const WRITE_BATCH = 500;

/**
 * The retention window, in hours. 24 by default — the admin feed is a monitor
 * of what is happening now, not an archive.
 */
function retentionHours(): number {
  const arg = process.argv.find(a => a.startsWith('--hours='));
  if (!arg) return 24;

  const hours = Number(arg.slice('--hours='.length));
  // Rejected rather than defaulted: a typo'd `--hours=2f` silently falling back
  // to 24 would delete a day of trail the operator meant to keep.
  if (!Number.isFinite(hours) || hours <= 0) {
    throw new Error(`--hours must be a positive number, got "${arg.slice('--hours='.length)}"`);
  }
  return hours;
}

/**
 * Deletes in pages rather than reading the whole set first.
 *
 * Each pass re-runs the same query, so the page is always the oldest entries
 * still present. Holding every doc in memory would work today and stop working
 * at whatever size this collection reaches unattended — which is exactly the
 * situation this script exists to clean up after.
 */
async function pruneOlderThan(db: Firestore, cutoff: Timestamp): Promise<number> {
  let deleted = 0;

  for (;;) {
    const snap = await db.collectionGroup('activity')
      .orderBy('createdAt', 'asc')
      .where('createdAt', '<', cutoff)
      .limit(WRITE_BATCH)
      .get();

    if (snap.empty) return deleted;

    const batch = db.batch();
    for (const doc of snap.docs) batch.delete(doc.ref);
    await batch.commit();

    deleted += snap.size;
    process.stdout.write(`  …${deleted} deleted\r`);

    // A short page means the query is exhausted; another round trip would only
    // confirm what this already tells us.
    if (snap.size < WRITE_BATCH) return deleted;
  }
}

async function main() {
  const hours = retentionHours();
  const projectId = liveProjectId();
  const app = adminApp();
  const db = getFirestore(app);

  const cutoff = Timestamp.fromMillis(Date.now() - hours * 60 * 60 * 1000);

  /*
   * Counted with aggregates, not by reading the documents. A dry run should not
   * cost the same as the deletion it is previewing.
   *
   * `orderBy('createdAt')` is what separates the two totals: a document missing
   * the field is absent from the index and therefore from any query that sorts
   * by it — including the delete query below. Entries written before
   * `createdAt` existed are invisible to this script, so they are reported
   * rather than silently ignored.
   */
  const [allRes, datedRes, staleRes] = await Promise.all([
    db.collectionGroup('activity').count().get(),
    db.collectionGroup('activity').orderBy('createdAt', 'asc').count().get(),
    db.collectionGroup('activity')
      .orderBy('createdAt', 'asc')
      .where('createdAt', '<', cutoff)
      .count()
      .get(),
  ]);

  const total = allRes.data().count;
  const dated = datedRes.data().count;
  const stale = staleRes.data().count;
  const undated = total - dated;

  console.log(`\nProject: ${projectId}\n`);
  console.log(`  Retention        ${hours} hour${hours === 1 ? '' : 's'}`);
  console.log(`  Cutoff           ${cutoff.toDate().toLocaleString('en-KE')}`);
  console.log(`  activity/        ${total} entries`);
  console.log(`  older than that  ${stale}`);
  console.log(`  keeping          ${dated - stale}`);
  if (undated) {
    console.log(`  no createdAt     ${undated}  (predate the field — cannot be pruned)`);
  }
  console.log('');

  if (stale === 0) {
    console.log('Nothing to prune.\n');
    await closeAdminApp(app);
    return;
  }

  if (!CONFIRMED) {
    console.log('Nothing has been deleted. To go ahead:\n');
    console.log(`  npm run prune -- --confirm${hours === 24 ? '' : ` --hours=${hours}`}\n`);
    console.log('This is irreversible. The entries are an audit trail: once gone,');
    console.log('no landlord can see what a caretaker did to their building before');
    console.log('the cutoff.\n');
    await closeAdminApp(app);
    return;
  }

  const deleted = await pruneOlderThan(db, cutoff);
  console.log(`  ✓ deleted ${deleted} activity entries`.padEnd(40));

  console.log('\nDone. The site-wide feed now shows only the last');
  console.log(`${hours} hour${hours === 1 ? '' : 's'} of activity.\n`);

  await closeAdminApp(app);
}

main()
  .catch(err => {
    console.error('\nPrune failed:', err?.message ?? err, '\n');
    process.exitCode = 1;
  })
  .finally(cleanupCredentials);
