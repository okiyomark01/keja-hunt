/**
 * Deletes every account on the live project.
 *
 * The move to phone-and-password is not a migration. Existing accounts were
 * created against phone OTP, carry a phoneNumber and no password, and have no
 * address anybody can sign in with — there is no edit that turns one into the
 * other, and writing code to cope with a half-migrated user would be writing
 * code for a state this project has decided not to enter.
 *
 *   npm run wipe              → lists what it would delete, changes nothing
 *   npm run wipe -- --confirm → deletes it
 *
 * Run by a person, never by CI. Afterwards the admin has to be re-made: register
 * through the app, then `npm run promote -- <phone>`. The rules forbid creating
 * an admin any other way, which is the reason the role is worth trusting.
 */
import { getAuth, type UserRecord } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { adminApp, closeAdminApp, cleanupCredentials, liveProjectId } from './adminApp';

const CONFIRMED = process.argv.includes('--confirm');

/** Auth's own cap on one deleteUsers call. */
const AUTH_BATCH = 1000;
/** Firestore's cap on one batch commit. */
const WRITE_BATCH = 500;

async function listAllUsers(auth: ReturnType<typeof getAuth>): Promise<UserRecord[]> {
  const all: UserRecord[] = [];
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(AUTH_BATCH, pageToken);
    all.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return all;
}

async function deleteCollection(db: Firestore, name: string): Promise<number> {
  const snap = await db.collection(name).get();
  let deleted = 0;

  for (let i = 0; i < snap.docs.length; i += WRITE_BATCH) {
    const batch = db.batch();
    for (const doc of snap.docs.slice(i, i + WRITE_BATCH)) batch.delete(doc.ref);
    await batch.commit();
    deleted += Math.min(WRITE_BATCH, snap.docs.length - i);
  }
  return deleted;
}

async function main() {
  const projectId = liveProjectId();
  const app = adminApp();
  const auth = getAuth(app);
  const db = getFirestore(app);

  const users = await listAllUsers(auth);
  const profiles = await db.collection('users').get();
  const index = await db.collection('phoneIndex').get();

  console.log(`\nProject: ${projectId}\n`);
  console.log(`  Auth accounts    ${users.length}`);
  console.log(`  users/           ${profiles.size}`);
  console.log(`  phoneIndex/      ${index.size}\n`);

  if (users.length) {
    console.log('  Accounts:');
    for (const u of users.slice(0, 20)) {
      const role = profiles.docs.find(d => d.id === u.uid)?.data()?.role ?? '—';
      console.log(`    ${(u.email ?? u.phoneNumber ?? u.uid).padEnd(40)} ${role}`);
    }
    if (users.length > 20) console.log(`    …and ${users.length - 20} more`);
    console.log('');
  }

  if (!CONFIRMED) {
    console.log('Nothing has been deleted. To go ahead:\n');
    console.log('  npm run wipe -- --confirm\n');
    console.log('Afterwards, re-make the admin: register through the app with the');
    console.log('admin\'s number, then `npm run promote -- <that phone>`. Until that');
    console.log('runs, no landlord or caretaker can be approved.\n');
    await closeAdminApp(app);
    return;
  }

  /*
   * Auth first, then Firestore.
   *
   * An interruption between them leaves profiles nobody can sign into, which
   * this script can be run again to clear. The other order would leave live
   * credentials whose profiles are gone — accounts that authenticate into the
   * 'incomplete' recovery form and can register themselves a fresh profile on
   * a number the index no longer protects.
   */
  for (let i = 0; i < users.length; i += AUTH_BATCH) {
    const uids = users.slice(i, i + AUTH_BATCH).map(u => u.uid);
    const result = await auth.deleteUsers(uids);
    if (result.failureCount) {
      console.error(`  ${result.failureCount} accounts could not be deleted:`);
      for (const e of result.errors) console.error(`    ${uids[e.index]}: ${e.error.message}`);
    }
  }
  console.log(`  ✓ deleted ${users.length} Auth accounts`);

  console.log(`  ✓ deleted ${await deleteCollection(db, 'users')} user documents`);
  console.log(`  ✓ deleted ${await deleteCollection(db, 'phoneIndex')} index entries`);

  console.log('\nDone. Now re-make the admin:');
  console.log('  1. Register through the app with the admin\'s phone number');
  console.log('  2. npm run promote -- <that phone>\n');

  await closeAdminApp(app);
}

main()
  .catch(err => {
    console.error('\nWipe failed:', err?.message ?? err, '\n');
    process.exitCode = 1;
  })
  .finally(cleanupCredentials);
