/**
 * The `users/{uid}` document: the one record of who someone is.
 *
 * Note what is missing — there is no setRole and no setStatus here. Those live
 * in admin.ts, because the rules only accept them from an admin and putting
 * them in the same module a tenant's profile screen imports invites a call
 * that can only ever fail.
 */
import {
  doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp, writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { UserRole } from '../../types';
import type { UserDoc } from '../../types/backend';
import { getDbOrThrow } from './app';
import { toE164, type FirebaseUser } from './auth';

/**
 * The Firestore handle, defaulting to the app's own.
 *
 * The parameter exists so the tests can hand these functions an emulator
 * instance carrying a specific signed-in identity, and exercise the real
 * security rules rather than a stub that always says yes. Production callers
 * pass nothing.
 */
type Db = Firestore;

const userRef = (db: Db, uid: string) => doc(db, 'users', uid);

/**
 * Where a phone number is looked up. The number itself is the document id, so
 * the check is a single get with no query and no index.
 */
const phoneRef = (db: Db, e164: string) => doc(db, 'phoneIndex', e164);

export async function getUser(uid: string, db: Db = getDbOrThrow()): Promise<UserDoc | null> {
  const snap = await getDoc(userRef(db, uid));
  return snap.exists() ? (snap.data() as UserDoc) : null;
}

/**
 * Does this number already have an account?
 *
 * Asked by the login screen before it sends anything, so it must work for a
 * caller who has not signed in — which is why the answer lives in phoneIndex
 * rather than in users/, where an anonymous read is refused.
 *
 * "Registered" means a completed profile, not merely a number Firebase has
 * seen before. Somebody who verified a code and then abandoned the profile
 * form has an auth record and no account, and belongs at registration.
 */
export async function isPhoneRegistered(e164: string, db: Db = getDbOrThrow()): Promise<boolean> {
  const snap = await getDoc(phoneRef(db, e164));
  return snap.exists();
}

/** Live subscription, so an admin suspending someone takes effect in their open tab. */
export function watchUser(uid: string, cb: (user: UserDoc | null) => void): () => void {
  return onSnapshot(
    userRef(getDbOrThrow(), uid),
    snap => cb(snap.exists() ? (snap.data() as UserDoc) : null),
    err => {
      console.error('[keja-hunt] user subscription failed:', err);
      cb(null);
    }
  );
}

export interface ProfileDraft {
  name: string;
  /**
   * The number as typed at registration, in any accepted form. It arrives here
   * from a form field rather than from a token claim: nothing verifies it any
   * more, because nothing sends an SMS to it any more.
   */
  phone: string;
  /** Optional contact address. Never the address the account signs in under. */
  email: string | null;
  role: UserRole;
}

/**
 * What createUser needs to know about the signed-in Firebase user.
 *
 * Narrower than FirebaseUser because these three fields are all it reads, and a
 * narrow parameter is what lets the tests describe an identity without
 * fabricating the rest of an auth object.
 *
 * `phoneNumber` is deliberately absent. Under email/password it is always null,
 * and the number now comes from the draft; keeping the field would invite a
 * read that silently returns nothing.
 */
export type ProfileIdentity = Pick<FirebaseUser, 'uid' | 'email' | 'photoURL'>;

/**
 * Creates the profile after a first sign-in, and claims the number for it.
 *
 * `role` comes from the completion form and may only be tenant, landlord or
 * caretaker — the rules reject 'admin', so the check here is to fail fast with
 * a readable message rather than a permission-denied from the server.
 *
 * `verified: false`, `status: 'active'` and the role-dependent `approved` are
 * written explicitly because the create rule requires exactly those values.
 * Omitting them, or claiming approval, is rejected.
 *
 * The profile and the phoneIndex entry go in one batch. They are two documents
 * describing one fact, and the failure modes of writing them separately are
 * both bad: a profile with no index entry is an account its owner is told does
 * not exist every time they try to sign in, and an index entry with no profile
 * turns a new user away from registration with "you already have an account".
 * A batch cannot half-commit, so neither state is reachable.
 */
export async function createUser(
  fbUser: ProfileIdentity,
  draft: ProfileDraft,
  db: Db = getDbOrThrow()
): Promise<void> {
  if (draft.role === 'admin') {
    throw new Error('Admin accounts are assigned in the Firebase console, not at registration.');
  }

  /*
   * The number is still the identity — it is what the login box takes and what
   * a listing shows — so a profile without a well-formed one could never be
   * signed into and would never appear in the index. Refusing beats writing a
   * profile that is permanently unreachable.
   */
  const e164 = toE164(draft.phone);
  if (!e164) {
    throw Object.assign(
      new Error('That phone number does not look right.'),
      { code: 'auth/invalid-phone-number' }
    );
  }

  /*
   * Never overwrite a profile that already exists.
   *
   * The write below would otherwise reset the role, clear the verified flag
   * and reset createdAt — someone re-registering with their own number could
   * demote themselves. The rules would refuse it anyway, but a permission
   * error is a poor way to learn you already have an account.
   */
  if (await getUser(fbUser.uid, db)) {
    throw Object.assign(
      new Error('That number already has an account. Signing you in instead.'),
      { code: 'keja/already-registered' }
    );
  }

  const batch = writeBatch(db);

  batch.set(userRef(db, fbUser.uid), {
    uid: fbUser.uid,
    name: draft.name.trim(),
    phone: e164,
    // Contact only. fbUser.email is the synthetic sign-in address and must
    // never leak into the profile, where the UI would show it to somebody.
    email: draft.email?.trim() || null,
    role: draft.role,
    photoURL: fbUser.photoURL ?? null,
    // Tenants browse and nothing more, so they need no vetting. Landlords and
    // caretakers wait for an admin before they can list anything.
    approved: draft.role === 'tenant',
    verified: false,
    status: 'active',
    suspendedReason: null,
    suspendedAt: null,
    suspendedBy: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(phoneRef(db, e164), { uid: fbUser.uid });

  await batch.commit();
}

/**
 * The only fields a user may change about themselves. The signature is the
 * allow-list — role, verified and status are not expressible here, which
 * mirrors the update rule rather than restating it in prose.
 *
 * `phone` left this list when the number became half of the credential.
 * Changing it means changing the account's Firebase address, which no browser
 * client can do; it is an admin operation now. See the admin API.
 */
export type EditableProfile = Partial<Pick<UserDoc, 'name' | 'email' | 'photoURL'>>;

export async function updateUser(uid: string, patch: EditableProfile): Promise<void> {
  // Blank strings would wipe a good value with a bad one; the existing app
  // already treats empty input as "leave it alone" and this keeps that.
  const clean: Record<string, unknown> = {};
  if (patch.name?.trim()) clean.name = patch.name.trim();
  if (patch.email !== undefined) clean.email = patch.email?.trim() || null;
  if (patch.photoURL !== undefined) clean.photoURL = patch.photoURL;
  if (Object.keys(clean).length === 0) return;

  clean.updatedAt = serverTimestamp();
  await updateDoc(userRef(getDbOrThrow(), uid), clean);
}
