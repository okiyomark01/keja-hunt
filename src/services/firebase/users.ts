/**
 * The `users/{uid}` document: the one record of who someone is.
 *
 * Note what is missing — there is no setRole and no setStatus here. Those live
 * in admin.ts, because the rules only accept them from an admin and putting
 * them in the same module a tenant's profile screen imports invites a call
 * that can only ever fail.
 */
import {
  doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp,
} from 'firebase/firestore';
import type { UserRole } from '../../types';
import type { UserDoc } from '../../types/backend';
import { getDbOrThrow } from './app';
import type { FirebaseUser } from './auth';

const userRef = (uid: string) => doc(getDbOrThrow(), 'users', uid);

export async function getUser(uid: string): Promise<UserDoc | null> {
  const snap = await getDoc(userRef(uid));
  return snap.exists() ? (snap.data() as UserDoc) : null;
}

/** Live subscription, so an admin suspending someone takes effect in their open tab. */
export function watchUser(uid: string, cb: (user: UserDoc | null) => void): () => void {
  return onSnapshot(
    userRef(uid),
    snap => cb(snap.exists() ? (snap.data() as UserDoc) : null),
    err => {
      console.error('[keja-hunt] user subscription failed:', err);
      cb(null);
    }
  );
}

export interface ProfileDraft {
  name: string;
  email: string | null;
  role: UserRole;
}

/**
 * Creates the profile after a first sign-in.
 *
 * `role` comes from the completion form and may only be tenant, landlord or
 * caretaker — the rules reject 'admin', so the check here is to fail fast with
 * a readable message rather than a permission-denied from the server.
 *
 * `verified: false`, `status: 'active'` and the role-dependent `approved` are
 * written explicitly because the create rule requires exactly those values.
 * Omitting them, or claiming approval, is rejected.
 */
export async function createUser(fbUser: FirebaseUser, draft: ProfileDraft): Promise<void> {
  if (draft.role === 'admin') {
    throw new Error('Admin accounts are assigned in the Firebase console, not at registration.');
  }

  /*
   * Never overwrite a profile that already exists.
   *
   * This is a plain setDoc, so running it against an existing account would
   * reset the role, clear the verified flag and reset createdAt — someone
   * re-registering with their own number could demote themselves. The rules
   * would refuse the write anyway, but a permission error is a poor way to
   * learn you already have an account.
   */
  if (await getUser(fbUser.uid)) {
    throw Object.assign(
      new Error('That number already has an account. Signing you in instead.'),
      { code: 'keja/already-registered' }
    );
  }

  await setDoc(userRef(fbUser.uid), {
    uid: fbUser.uid,
    name: draft.name.trim(),
    phone: fbUser.phoneNumber ?? null,
    email: draft.email?.trim() || fbUser.email || null,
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
}

/**
 * The only fields a user may change about themselves. The signature is the
 * allow-list — role, verified and status are not expressible here, which
 * mirrors the update rule rather than restating it in prose.
 */
export type EditableProfile = Partial<Pick<UserDoc, 'name' | 'email' | 'phone' | 'photoURL'>>;

export async function updateUser(uid: string, patch: EditableProfile): Promise<void> {
  // Blank strings would wipe a good value with a bad one; the existing app
  // already treats empty input as "leave it alone" and this keeps that.
  const clean: Record<string, unknown> = {};
  if (patch.name?.trim()) clean.name = patch.name.trim();
  if (patch.email !== undefined) clean.email = patch.email?.trim() || null;
  if (patch.phone !== undefined) clean.phone = patch.phone || null;
  if (patch.photoURL !== undefined) clean.photoURL = patch.photoURL;
  if (Object.keys(clean).length === 0) return;

  clean.updatedAt = serverTimestamp();
  await updateDoc(userRef(uid), clean);
}
