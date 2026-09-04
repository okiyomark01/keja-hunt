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

/**
 * '0712345678', '254712345678' or '+254 712 345 678' → '+254712345678'.
 *
 * Returns null for anything that is not nine digits after the country code, so
 * a half-typed number is never sent to Firebase — the SDK would reject it with
 * an opaque error, and an SMS to a wrong number costs money.
 */
export function toE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('254') ? digits.slice(3) : digits.replace(/^0/, '');
  if (local.length !== 9) return null;
  // Kenyan mobile prefixes are 1xx (Airtel/Faiba) and 7xx (Safaricom et al).
  if (!/^[17]/.test(local)) return null;
  return `+254${local}`;
}

/** '+254712345678' → '+254 712 345 678', for display only. */
export function formatE164ForDisplay(e164: string): string {
  const m = /^\+254(\d{3})(\d{3})(\d{3})$/.exec(e164);
  return m ? `+254 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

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

/**
 * The right-hand side of every account's address.
 *
 * It must never change once accounts exist. It is half of the key Firebase
 * stores them under, so editing it does not migrate anybody — it orphans
 * everybody at once, with no way back except editing it again.
 *
 * It is not a real mail host and is not meant to be one. Nothing is ever sent
 * to these addresses; see phoneToLoginEmail.
 */
const LOGIN_EMAIL_DOMAIN = 'users.keja-hunt.app';

/**
 * '+254712345678' → '254712345678@users.keja-hunt.app'.
 *
 * Firebase has no phone-and-password provider, so the number is carried to the
 * email/password one through an address synthesised from it. This function is
 * the hinge the whole design turns on, and being pure is the point: the login
 * box can turn what somebody typed into the identifier Firebase wants with no
 * lookup, no round trip, and no public map of numbers to addresses.
 *
 * The address is never displayed. A user who sees one is looking at a bug.
 *
 * Returns null for anything that is not a valid Kenyan mobile, so a half-typed
 * number cannot become a real account under a mangled address.
 */
export function phoneToLoginEmail(rawPhone: string): string | null {
  const e164 = toE164(rawPhone);
  if (!e164) return null;
  return `${e164.slice(1)}@${LOGIN_EMAIL_DOMAIN}`;
}

/**
 * The number an account signs in with, read back out of its address.
 *
 * The completion form needs this. On the 'incomplete' path the credential
 * already exists and its address encodes the number, so the number is fixed —
 * the form shows it rather than inviting an edit it could not honour.
 */
export function loginEmailToPhone(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (domain !== LOGIN_EMAIL_DOMAIN) return null;
  return toE164(local);
}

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
