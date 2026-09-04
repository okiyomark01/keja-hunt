/**
 * Attaches a real account to the seeded buildings, so uploads and management
 * can be tested against the live project.
 *
 * The seeded landlords and caretakers exist as accounts, but their phone
 * numbers are placeholders that cannot receive an SMS — so nobody can sign in
 * as them. You sign in as yourself, then this hands you their portfolio.
 *
 *   npm run grant -- 0712345678 landlord    → owns every seeded building
 *   npm run grant -- 0712345678 caretaker   → assigned to every seeded building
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

const ROLES = ['landlord', 'caretaker'] as const;
type Role = typeof ROLES[number];

const [rawPhone, rawRole = 'landlord'] = process.argv.slice(2);

if (!rawPhone || !ROLES.includes(rawRole as Role)) {
  console.error('\nUsage: npm run grant -- <phone> <landlord|caretaker>');
  console.error('   e.g. npm run grant -- 0712345678 caretaker\n');
  process.exit(1);
}

const phone = toE164(rawPhone);
if (!phone) {
  console.error(`\n"${rawPhone}" is not a Kenyan mobile number. Try 0712345678.\n`);
  process.exit(1);
}

let adcPath: string | null = null;
function credentials() {
  const cfg = JSON.parse(readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8'));
  const token = cfg?.tokens?.refresh_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase login');
  adcPath = join(mkdtempSync(join(tmpdir(), 'keja-grant-')), 'adc.json');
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
  const app = initializeApp({ projectId, credential: credentials() });
  const auth = getAuth(app);
  const db = getFirestore(app);

  /*
   * Looked up by the derived address, not by phoneNumber. The account is an
   * email/password one now — the number lives in its address and the Auth
   * record's phoneNumber field is empty on every account, so
   * getUserByPhoneNumber would find nobody, forever.
   */
  const user = await auth.getUserByEmail(phoneToLoginEmail(phone)!).catch(() => null);
  if (!user) {
    console.error(`\nNo account with ${phone}. Sign in through the app once, then run this again.\n`);
    process.exitCode = 1;
    await deleteApp(app);
    return;
  }

  const profile = db.doc(`users/${user.uid}`);
  const snap = await profile.get();
  const base = {
    role: rawRole, approved: true, verified: true, status: 'active',
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (snap.exists) await profile.update(base);
  else await profile.set({
    uid: user.uid, name: user.displayName || 'Owner', phone,
    email: user.email ?? null, photoURL: user.photoURL ?? null,
    suspendedReason: null, suspendedAt: null, suspendedBy: null,
    createdAt: FieldValue.serverTimestamp(), ...base,
  });
  // Same reason as promoteAdmin: an account nobody can look up is an account
  // nobody can sign in to.
  await ensurePhoneIndex(db, phone, user.uid);

  console.log(`\n${user.displayName || phone} is now a ${rawRole}.`);

  const buildings = await db.collection('properties').get();
  const batch = db.batch();
  buildings.forEach(doc => {
    if (rawRole === 'landlord') {
      batch.update(doc.ref, { landlordId: user.uid, updatedAt: FieldValue.serverTimestamp() });
    } else {
      const current = (doc.data().caretakerIds as string[] | undefined) ?? [];
      if (current.includes(user.uid)) return;
      batch.update(doc.ref, {
        caretakerIds: [...current, user.uid],
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });
  await batch.commit();

  console.log(`Attached to ${buildings.size} buildings.`);
  console.log('Reload the app — the dashboard will show them, and you can upload unit photos and video.\n');
  await deleteApp(app);
}

main()
  .catch(err => { console.error('\nFailed:', err?.message ?? err, '\n'); process.exitCode = 1; })
  .finally(() => { if (adcPath) { try { unlinkSync(adcPath); } catch {} } });
