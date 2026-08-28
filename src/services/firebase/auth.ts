/**
 * Sign-in. Two routes in, both landing on the same Firebase user:
 *
 *   phone  — the flow the UI already models, now with a real SMS instead of
 *            the hardcoded '1234'. Requires the Blaze plan.
 *   Google — free, instant, and the fallback when SMS quota is exhausted.
 *
 * Neither returns a name or a role, so a first-time user always continues to
 * profile completion. See AuthContext's 'incomplete' status.
 */
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  GoogleAuthProvider,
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
   * clear() releases Firebase's handle but leaves grecaptcha's own markup in
   * the container, and grecaptcha refuses to render twice into the same
   * element: "reCAPTCHA has already been rendered in this element". So the
   * first failure would make every retry fail for a different and more
   * confusing reason than the original. Emptying the node is what actually
   * makes a retry possible.
   */
  const node = verifierContainerId ? document.getElementById(verifierContainerId) : null;
  if (node) node.innerHTML = '';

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

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const provider = new GoogleAuthProvider();
  // Always ask which account, rather than silently reusing the one Chrome
  // happens to be signed into — shared devices are the norm here.
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(getAuthOrThrow(), provider);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  resetRecaptcha();
  await fbSignOut(getAuthOrThrow());
}

export function watchAuthState(cb: (user: FirebaseUser | null) => void): () => void {
  return onAuthStateChanged(getAuthOrThrow(), cb);
}

export type { ConfirmationResult, FirebaseUser };
