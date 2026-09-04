/**
 * Sets somebody's password from a trusted context.
 *
 * The admin dashboard does the same thing through /api/admin/set-password, and
 * that is the route for the common case. This exists for the case the dashboard
 * cannot serve: the admin is the one locked out, so there is nobody signed in
 * to press the button.
 *
 *   npm run reset-password -- 0712345678 <new-password>
 *
 * Tell the person their temporary password out of band — by calling the number
 * on their profile — and they replace it from their profile screen.
 */
import { getAuth } from 'firebase-admin/auth';
import { adminApp, closeAdminApp, cleanupCredentials } from './adminApp';
import { phoneToLoginEmail, formatE164ForDisplay, toE164 } from '../api/_lib/phone';

/** Firebase's floor is 6; the app's forms say 8 and this agrees with them. */
const MIN_PASSWORD_LENGTH = 8;

const [rawPhone, password] = process.argv.slice(2);

if (!rawPhone || !password) {
  console.error('\nUsage: npm run reset-password -- <phone> <new-password>');
  console.error('   e.g. npm run reset-password -- 0712345678 hunt-2026-temp\n');
  process.exit(1);
}

const phone = toE164(rawPhone);
if (!phone) {
  console.error(`\n"${rawPhone}" is not a Kenyan mobile number. Try 0712345678.\n`);
  process.exit(1);
}

if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`\nThat password is too short. Use at least ${MIN_PASSWORD_LENGTH} characters.\n`);
  process.exit(1);
}

async function main() {
  const app = adminApp();
  const auth = getAuth(app);

  // By the derived address: no account carries a phoneNumber field any more.
  const user = await auth.getUserByEmail(phoneToLoginEmail(phone!)!).catch(() => null);
  if (!user) {
    console.error(`\nNo account with ${formatE164ForDisplay(phone!)}.\n`);
    process.exitCode = 1;
    await closeAdminApp(app);
    return;
  }

  await auth.updateUser(user.uid, { password });

  /*
   * Ends every session on the account.
   *
   * A reset that leaves the previous session signed in is half a reset, and
   * the reason to run this is usually that somebody else has that session.
   */
  await auth.revokeRefreshTokens(user.uid);

  console.log(`\n✓ Password set for ${formatE164ForDisplay(phone!)} (${user.uid}).`);
  console.log('  Every existing session on that account has been signed out.');
  console.log('  Tell them by phone, and ask them to change it from their profile.\n');

  await closeAdminApp(app);
}

main()
  .catch(err => {
    console.error('\nCould not set the password:', err?.message ?? err, '\n');
    process.exitCode = 1;
  })
  .finally(cleanupCredentials);
