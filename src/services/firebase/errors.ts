/**
 * One message for every way a sign-in can be wrong.
 *
 * Firebase distinguishes "no such account" from "wrong password", and saying
 * so out loud turns the login form into a tool for discovering which numbers
 * have accounts here. That matters more under a phone identifier than it did
 * under an email one: a Kenyan mobile is nine digits behind two known
 * prefixes, so a form that told the two apart would be a usable
 * subscriber-enumeration oracle. Newer projects return invalid-credential for
 * both cases with email-enumeration protection on; mapping all three keeps
 * what the user reads identical either way.
 */
const BAD_CREDENTIALS = 'Phone number or password is incorrect.';

/**
 * Firebase error codes are precise but not sayable. This turns them into the
 * sentence a Kenyan house hunter should read in a toast.
 */
const MESSAGES: Record<string, string> = {
  'auth/user-not-found': BAD_CREDENTIALS,
  'auth/wrong-password': BAD_CREDENTIALS,
  'auth/invalid-credential': BAD_CREDENTIALS,
  'auth/missing-password': 'Enter your password.',
  /*
   * The account address is synthesised from the number, so both of these reach
   * somebody who never typed an email and must not mention one.
   * already-in-use means the number is taken. invalid-email means the number
   * failed to form an address at all, which is a bug rather than user error.
   */
  'auth/email-already-in-use':
    'That phone number already has an account. Log in instead.',
  'auth/invalid-email':
    'That phone number could not be turned into a sign-in. Please report this.',
  'auth/weak-password': 'That password is too short. Use at least 8 characters.',
  // The number is validated at both doors: it is the identifier now.
  'auth/invalid-phone-number': 'That phone number does not look right. Use the format 0712 345 678.',
  'auth/too-many-requests':
    'Too many attempts from this device. Firebase has blocked it for a while — ' +
    'wait 15–60 minutes, or try from a different network.',
  // Raised when the provider is not switched on for the project. After the
  // move off SMS this means Email/Password is still disabled in the console —
  // it is the provider the synthetic address rides on.
  'auth/operation-not-allowed':
    'Password sign-in is not enabled for this project yet.',
  'auth/unauthorized-domain':
    'This site is not on the project\'s authorised domains, so sign-in is blocked here.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'keja/phone-taken': 'That phone number is already on another account.',
  'permission-denied': 'You do not have permission to do that.',
  'unavailable': 'Cannot reach the server right now. Check your connection.',
  'not-found': 'That record no longer exists.',
  'resource-exhausted': 'The service is busy. Try again shortly.',
};

/** Shape of a Firebase error without importing the SDK's error class. */
interface CodedError { code?: string; message?: string }

export function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = error as CodedError;

  if (e?.code && MESSAGES[e.code]) return MESSAGES[e.code];
  // Firestore prefixes some codes with the service name.
  if (e?.code) {
    const bare = e.code.split('/').pop() ?? '';
    if (MESSAGES[bare]) return MESSAGES[bare];
  }

  /*
   * An unmapped code still shows the code.
   *
   * "Something went wrong. Please try again." is true of every failure and
   * useful for none of them — it sent us round several diagnostic loops where
   * the real answer was sitting in the console the whole time. Anything not
   * recognised above is by definition something nobody has seen yet, so the
   * one person who can act on it should be able to read it off the screen.
   */
  if (e?.code) return `${fallback} (${e.code})`;
  return fallback;
}

/** True when a write failed because security rules rejected it. */
export const isPermissionDenied = (error: unknown): boolean =>
  (error as CodedError)?.code === 'permission-denied';
