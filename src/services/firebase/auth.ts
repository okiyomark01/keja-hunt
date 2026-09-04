/**
 * Sign-in. One route in: a verified Kenyan phone number.
 *
 * Phone is the identity this product is built on — it is how tenants,
 * landlords and caretakers already identify each other, and it is what a
 * listing shows. Google sign-in was offered alongside it for a while and has
 * been removed: a second identity that carries no phone number left accounts
 * that could not be contacted about the very houses they were enquiring on.
 *
 * Verifying a number returns no name and no role, so a first-time caller
 * always continues to profile completion. See AuthContext's 'incomplete'.
 */
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  type ConfirmationResult,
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

let verifier: RecaptchaVerifier | null = null;
/** Which container the cached verifier was built against. */
let verifierContainerId: string | null = null;
let verifierElement: HTMLElement | null = null;

/**
 * Firebase requires a reCAPTCHA to send an SMS. 'invisible' means no puzzle
 * for the user in the normal case; Google still challenges traffic it distrusts.
 *
 * The verifier is reused rather than rebuilt per attempt — rebuilding leaves
 * orphaned widgets in the DOM and breaks the second send. But it is only safe
 * to reuse while it still belongs to the element on screen, and two things
 * break that:
 *
 *   - The login and register screens each mount their own container. Handing
 *     the register screen a verifier bound to the login screen's div fails
 *     with an opaque auth/invalid-app-credential.
 *   - Leaving a screen and coming back mounts a *new* div with the same id.
 *     The cached verifier still points at the old, detached one.
 *
 * So the cache is keyed on the container id and validated against the live
 * element before it is trusted.
 */
export function ensureRecaptcha(containerId: string): RecaptchaVerifier {
  const element = document.getElementById(containerId);

  const stale =
    verifier !== null &&
    (verifierContainerId !== containerId ||
      verifierElement !== element ||
      (element !== null && !element.isConnected));

  if (stale) resetRecaptcha();
  if (verifier) return verifier;

  verifier = new RecaptchaVerifier(getAuthOrThrow(), containerId, { size: 'invisible' });
  verifierContainerId = containerId;
  verifierElement = element;
  return verifier;
}

/**
 * Discards the verifier so the next send builds a fresh one. Call after a
 * failed attempt: a consumed or errored reCAPTCHA cannot be reused, and
 * without this the retry fails for a reason the user cannot act on.
 */
export function resetRecaptcha(): void {
  try {
    verifier?.clear();
  } catch {
    // Already torn down with the DOM node. Nothing to recover.
  }

  /*
   * grecaptcha refuses to render twice into the same element — "reCAPTCHA has
   * already been rendered in this element" — so after any failure every retry
   * dies for a different and more confusing reason than the original.
   *
   * Emptying the node is not enough: grecaptcha keys its registry on the
   * element object, not its contents, so the same node stays "rendered" even
   * when empty. The caller has to mount a genuinely new element, which is what
   * the changing React key on the container div does. This just drops our
   * handles so the next ensureRecaptcha builds against whatever is there now.
   */

  verifier = null;
  verifierContainerId = null;
  verifierElement = null;
}

/**
 * Sends the SMS. The returned handle is what confirmOtp needs, so the caller
 * holds it between the two steps of the login screen.
 */
export async function sendOtp(rawPhone: string, recaptchaContainerId: string): Promise<ConfirmationResult> {
  const e164 = toE164(rawPhone);
  if (!e164) throw Object.assign(new Error('Invalid phone'), { code: 'auth/invalid-phone-number' });
  try {
    return await signInWithPhoneNumber(getAuthOrThrow(), e164, ensureRecaptcha(recaptchaContainerId));
  } catch (err) {
    resetRecaptcha();
    throw err;
  }
}

export async function confirmOtp(confirmation: ConfirmationResult, code: string): Promise<FirebaseUser> {
  const credential = await confirmation.confirm(code.trim());
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  resetRecaptcha();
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

export type { ConfirmationResult, FirebaseUser };
