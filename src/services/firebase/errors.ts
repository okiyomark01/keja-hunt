/**
 * Firebase error codes are precise but not sayable. This turns them into the
 * sentence a Kenyan house hunter should read in a toast.
 */
const MESSAGES: Record<string, string> = {
  'auth/invalid-phone-number': 'That phone number does not look right. Use the format 0712 345 678.',
  'auth/invalid-verification-code': 'That code is not correct. Check the SMS and try again.',
  'auth/code-expired': 'That code has expired. Request a new one.',
  'auth/too-many-requests':
    'Too many attempts from this device. Firebase has blocked it for a while — ' +
    'wait 15–60 minutes, or try from a different network.',
  'auth/quota-exceeded': 'SMS sending is temporarily unavailable. Try again in a few minutes.',
  // Raised when a provider is not switched on for the project — most often
  // Google, whose console toggle also provisions its OAuth client.
  'auth/operation-not-allowed':
    'Phone sign-in is not enabled for this project yet.',
  'auth/unauthorized-domain':
    'This site is not on the project\'s authorised domains, so sign-in is blocked here.',
  'auth/billing-not-enabled': 'SMS sign-in is not available on this project yet.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/captcha-check-failed': 'Verification failed. Reload the page and try again.',
  'auth/invalid-app-credential':
    'The security check did not complete. Reload the page and try again.',
  'auth/missing-app-credential':
    'The security check did not run. Reload the page and try again.',
  'auth/too-many-requests-phone': 'Too many codes requested for that number. Wait a while.',
  'permission-denied': 'You do not have permission to do that.',
  'unavailable': 'Cannot reach the server right now. Check your connection.',
  'not-found': 'That record no longer exists.',
  'resource-exhausted': 'The service is busy. Try again shortly.',
};

/** Shape of a Firebase error without importing the SDK's error class. */
interface CodedError { code?: string; message?: string }

export function friendlyError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = error as CodedError;

  /*
   * auth/operation-not-allowed covers two unrelated situations, and telling a
   * user to "use your phone number instead" when the phone number is the thing
   * that failed sends them in a circle. Firebase distinguishes them only in
   * the message text, so this does too.
   *
   * The region case is a real configuration gap rather than user error: SMS is
   * refused for every number until the country is added to the project's
   * allowlist.
   */
  if (e?.code === 'auth/operation-not-allowed' && /region/i.test(e.message ?? '')) {
    return 'SMS is not enabled for this country on this project yet. ' +
           'Add the country under Authentication → Settings → SMS region policy.';
  }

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
