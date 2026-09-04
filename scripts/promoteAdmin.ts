/**
 * Promotes a real account to admin on the live project.
 *
 * The security rules deliberately forbid creating or self-assigning the admin
 * role from the browser — that is the whole point of them — so the first admin
 * has to be made from a trusted context. This is that context: it authenticates
 * as the project owner using the token firebase-tools already stored.
 *
 *   npm run promote -- 0712345678            → make this phone an admin
 *   npm run promote -- 0712345678 landlord   → or any other role
 *
 * Sign in through the app first so the account exists.
 */
import { readFileSync, writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeApp, deleteApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { ensurePhoneIndex } from './phoneIndexWrite';
import { toE164, phoneToLoginEmail } from '../api/_lib/phone';

const ROLES = ['tenant', 'landlord', 'caretaker', 'admin'] as const;
type Role = typeof ROLES[number];

const [rawPhone, rawRole = 'admin'] = process.argv.slice(2);

if (!rawPhone) {
  console.error('\nUsage: npm run promote -- <phone> [role]');
  console.error('   e.g. npm run promote -- 0712345678');
  console.error(`   roles: ${ROLES.join(', ')}\n`);
  process.exit(1);
}
if (!ROLES.includes(rawRole as Role)) {
  console.error(`\nUnknown role "${rawRole}". Use one of: ${ROLES.join(', ')}\n`);
  process.exit(1);
}

const phone = toE164(rawPhone);
if (!phone) {
  console.error(`\n"${rawPhone}" is not a Kenyan mobile number. Try 0712345678.\n`);
  process.exit(1);
}

let adcPath: string | null = null;

function credentials() {
  const cfg = JSON.parse(
    readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8')
  );
  const token = cfg?.tokens?.refresh_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase login');

  adcPath = join(mkdtempSync(join(tmpdir(), 'keja-promote-')), 'adc.json');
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
  const auth = getAuth(app);
  const db = getFirestore(app);

  /*
   * Looked up by the derived address, not by phoneNumber.
   *
   * The account is an email/password one now — the number is carried in its
   * address and the Auth record's phoneNumber field is empty on every account.
   * getUserByPhoneNumber would find nobody, forever.
   */
  const user = await auth.getUserByEmail(phoneToLoginEmail(phone)!).catch(() => null);
  if (!user) {
    console.error(
      `\nNo account with ${phone}.\n` +
      'Sign in through the app once with that number first, then run this again.\n'
    );
    process.exitCode = 1;
    await deleteApp(app);
    return;
  }

  const ref = db.doc(`users/${user.uid}`);
  const snap = await ref.get();

  if (!snap.exists) {
    // Signed in but never finished the profile step. Write a complete record
    // rather than a partial one, so the app does not send them back to it.
    await ref.set({
      uid: user.uid,
      name: user.displayName || 'Admin',
      phone,
      email: user.email ?? null,
      role: rawRole,
      photoURL: user.photoURL ?? null,
      approved: true,
      verified: true,
      status: 'active',
      suspendedReason: null, suspendedAt: null, suspendedBy: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`\nCreated a profile for ${phone} as ${rawRole}.\n`);
  } else {
    await ref.update({
      role: rawRole,
      approved: true,
      verified: true,
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`\n${snap.data()?.name ?? phone} is now ${rawRole}.\n`);
  }

  // Whether the profile was just created or already existed, the number has
  // to be findable or the login screen turns this account away before it ever
  // sends a code.
  await ensurePhoneIndex(db, phone, user.uid);

  console.log('Reload the app — the change is live immediately.\n');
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
