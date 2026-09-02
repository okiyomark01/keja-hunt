/**
 * Gives every existing account a phoneIndex entry.
 *
 * Run this once, immediately after deploying the rules that add phoneIndex.
 * The login screen now refuses any number it cannot find in that collection,
 * and no account created before it existed has an entry — so until this runs,
 * every current user is told their own number is not registered.
 *
 *   npm run backfill:phones -- --dry-run   → show what it would write
 *   npm run backfill:phones                → write it
 *
 * Safe to run more than once: an entry that already exists is never touched.
 */
import { readFileSync, writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeApp, deleteApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { planPhoneIndexBackfill, type IndexableUser } from './phoneIndexPlan';

const dryRun = process.argv.slice(2).includes('--dry-run');

let adcPath: string | null = null;

function credentials() {
  const cfg = JSON.parse(
    readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8')
  );
  const token = cfg?.tokens?.refresh_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase login');

  adcPath = join(mkdtempSync(join(tmpdir(), 'keja-backfill-')), 'adc.json');
  writeFileSync(adcPath, JSON.stringify({
    type: 'authorized_user',
    client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
    client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    refresh_token: token,
  }), { mode: 0o600 });
  process.env.GOOGLE_APPLICATION_CREDENTIALS = adcPath;
  return applicationDefault();
}

async function main() {
  const projectId = JSON.parse(readFileSync('.firebaserc', 'utf8'))?.projects?.default;
  if (!projectId) throw new Error('No default project in .firebaserc');

  const app = initializeApp({ projectId, credential: credentials() });
  const db = getFirestore(app);

  const [userSnap, indexSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('phoneIndex').get(),
  ]);

  const users: IndexableUser[] = userSnap.docs.map(d => {
    const data = d.data();
    return {
      uid: d.id,
      phone: typeof data.phone === 'string' ? data.phone : null,
      // Firestore hands back a Timestamp; the planner compares plain dates.
      createdAt: data.createdAt?.toDate?.() ?? null,
    };
  });
  const existing = new Set(indexSnap.docs.map(d => d.id));

  const plan = planPhoneIndexBackfill(users, existing);

  console.log(`\n${userSnap.size} profiles, ${existing.size} already indexed.`);

  for (const { uid, reason } of plan.skipped) {
    console.warn(`  skipped ${uid}: ${reason}`);
  }

  for (const { phone, uids, chosen } of plan.conflicts) {
    console.warn(
      `\n  ! ${phone} is claimed by ${uids.length} profiles: ${uids.join(', ')}\n` +
      `    Giving it to ${chosen} (the oldest). The others cannot sign in until\n` +
      '    somebody decides which account is real — look at them by hand.'
    );
  }

  if (plan.writes.length === 0) {
    console.log('\nNothing to write — every account with a number is indexed.\n');
    await deleteApp(app);
    return;
  }

  if (dryRun) {
    console.log(`\nWould claim ${plan.writes.length} numbers:\n`);
    for (const { phone, uid } of plan.writes) console.log(`  ${phone} → ${uid}`);
    console.log('\nRe-run without --dry-run to write them.\n');
    await deleteApp(app);
    return;
  }

  // Firestore caps a batch at 500 writes; chunking keeps this working as the
  // user table grows past that.
  const CHUNK = 400;
  for (let i = 0; i < plan.writes.length; i += CHUNK) {
    const batch = db.batch();
    for (const { phone, uid } of plan.writes.slice(i, i + CHUNK)) {
      batch.set(db.doc(`phoneIndex/${phone}`), { uid });
    }
    await batch.commit();
  }

  console.log(`\nClaimed ${plan.writes.length} numbers. Those accounts can sign in again.\n`);
  await deleteApp(app);
}

main()
  .catch(err => {
    console.error('\nFailed:', err?.message ?? err, '\n');
    process.exitCode = 1;
  })
  .finally(() => {
    if (adcPath) { try { unlinkSync(adcPath); } catch { /* gone */ } }
  });
