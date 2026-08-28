/**
 * Firebase error codes are precise but not sayable. This turns them into the
 * sentence a Kenyan house hunter should read in a toast.
 */
const MESSAGES: Record<string, string> = {
  'auth/invalid-phone-number': 'That phone number does not look right. Use the format 0712 345 678.',
  'auth/invalid-verification-code': 'That code is not correct. Check the SMS and try again.',
  'auth/code-expired': 'That code has expired. Request a new one.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes before trying again.',
  'auth/quota-exceeded': 'SMS sending is temporarily unavailable. Try signing in with Google.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  // Raised when a provider is not switched on for the project — most often
  // Google, whose console toggle also provisions its OAuth client.
  'auth/operation-not-allowed':
    'That sign-in method is not enabled for this project yet. Use your phone number instead.',
  'auth/unauthorized-domain':
    'This site is not on the project\'s authorised domains, so sign-in is blocked here.',
  'auth/billing-not-enabled': 'SMS sign-in is not available on this project yet.',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups and try again.',
  'auth/account-exists-with-different-credential':
    'This account already exists with a different sign-in method. Use the one you signed up with.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/captcha-check-failed': 'Verification failed. Reload the page and try again.',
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
  return fallback;
}

/** True when a write failed because security rules rejected it. */
export const isPermissionDenied = (error: unknown): boolean =>
  (error as CodedError)?.code === 'permission-denied';
