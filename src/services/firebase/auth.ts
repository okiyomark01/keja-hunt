/**
 * Sign-in. One route in: a Kenyan phone number and a password.
 *
 * Phone is the identity this product is built on — it is how tenants,
 * landlords and caretakers already identify each other, and it is what a
 * listing shows. Google sign-in was offered alongside it for a while and has
 * been removed: a second identity that carries no phone number left accounts
 * that could not be contacted about the very houses they were enquiring on.
 *
 * What the number no longer is, is *verified*. Proving it meant an SMS, an SMS
 * meant Blaze, and the billing account behind this project is closed. Firebase
 * has no phone-and-password provider either, so the number is carried to the
 * email/password one through an address synthesised from it — see
 * phoneToLoginEmail, which is the hinge the whole module turns on.
 */
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  reauthenticateWithCredential,
  updatePassword,
  EmailAuthProvider,
  signOut as fbSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import { getAuthOrThrow } from './app';
/*
 * Re-exported rather than defined here. The API and the scripts need the same
 * derivation and cannot import a module that pulls in the Firebase client SDK,
 * so it lives in shared/ — one definition of an address that must never drift.
 */
export {
  toE164, formatE164ForDisplay, phoneToLoginEmail, loginEmailToPhone,
} from '../../../api/_lib/phone';
import { phoneToLoginEmail } from '../../../api/_lib/phone';

export async function signOutUser(): Promise<void> {
  await fbSignOut(getAuthOrThrow());
}

export function watchAuthState(cb: (user: FirebaseUser | null) => void): () => void {
  return onAuthStateChanged(getAuthOrThrow(), cb);
}

/**
 * The app's own floor. Firebase rejects anything under 6 regardless; 8 is
 * short enough to be usable and long enough to be worth having, and matches
 * the MIN_LENGTH the retired PasswordCard used.
 */
export const MIN_PASSWORD_LENGTH = 8;

/** Raised before Firebase is reached, so one code covers both rejection points. */
function invalidPhoneError(): Error {
  return Object.assign(new Error('Invalid phone'), { code: 'auth/invalid-phone-number' });
}

/** Returns the sentence to show, or null when the password is acceptable. */
export function validatePassword(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

/**
 * Creates the credential. Note what this does *not* do: write a profile. That
 * is a second, separate operation, and the gap between them is why AuthStatus
 * still has an 'incomplete' state.
 */
export async function registerWithPhone(rawPhone: string, password: string): Promise<FirebaseUser> {
  const email = phoneToLoginEmail(rawPhone);
  if (!email) throw invalidPhoneError();
  const cred = await createUserWithEmailAndPassword(getAuthOrThrow(), email, password);
  return cred.user;
}

/**
 * Signs in an existing account, and only an existing account — unlike the OTP
 * flow it replaces, where verifying a number nobody had seen simply created it.
 * That is why the app no longer has to record which door somebody came through.
 */
export async function signInWithPhone(rawPhone: string, password: string): Promise<FirebaseUser> {
  const email = phoneToLoginEmail(rawPhone);
  if (!email) throw invalidPhoneError();
  const cred = await signInWithEmailAndPassword(getAuthOrThrow(), email, password);
  return cred.user;
}

/**
 * Replaces the password on the signed-in account.
 *
 * Firebase refuses updatePassword on a session that is not recent, so the
 * current password is not merely a confirmation prompt — it is what
 * reauthenticates. Asking for it also means a borrowed unlocked phone cannot
 * lock its owner out of their own account.
 *
 * This is the other half of admin-assisted reset. An admin sets a temporary
 * password and says it down the phone; without somewhere to change it,
 * "temporary" would be a word with nothing behind it.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = getAuthOrThrow().currentUser;
  if (!user?.email) throw new Error('Sign in first.');

  await reauthenticateWithCredential(
    user, EmailAuthProvider.credential(user.email, currentPassword)
  );
  await updatePassword(user, newPassword);
}

export type { FirebaseUser };
