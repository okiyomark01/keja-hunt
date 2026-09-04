/**
 * An admin sets somebody's password.
 *
 * The route back in for a user with no contact email — which is most tenants,
 * by design, since requiring an address from people who do not have one was
 * the thing this whole redesign was avoiding. The admin says the temporary
 * password down the phone, on the number already sitting on the profile, and
 * the user changes it from their profile screen afterwards.
 *
 * This is the same trust path that already approves landlords and caretakers,
 * so it adds a responsibility the admin already carries rather than a new one.
 */
import { adminAuth, requireAdmin, readBody, HttpError } from '../_lib/admin.js';

/** Firebase's own floor is 6; the app's forms say 8 and this agrees with them. */
const MIN_PASSWORD_LENGTH = 8;

interface Req { method?: string; headers: Record<string, unknown>; body?: unknown }
interface Res { status: (code: number) => Res; json: (body: unknown) => void }

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  try {
    const adminUid = await requireAdmin(req);
    const { uid, password } = readBody(req) as { uid?: string; password?: string };

    if (!uid) throw new HttpError(400, 'Which account?', 'api/missing-uid');
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      throw new HttpError(
        400, `Use at least ${MIN_PASSWORD_LENGTH} characters.`, 'auth/weak-password'
      );
    }

    /*
     * An admin resetting their own password here would be doing it the hard
     * way — the profile screen asks for the current one and does not need this
     * endpoint. Refusing keeps the audit line below meaning what it says: an
     * admin acted on somebody else's account.
     */
    if (uid === adminUid) {
      throw new HttpError(
        400, 'Change your own password from your profile instead.', 'api/self'
      );
    }

    await adminAuth().updateUser(uid, { password });

    /*
     * Revokes every existing session on that account.
     *
     * Without this a reset is only half a reset: whoever was signed in stays
     * signed in, which is the wrong outcome for the case this exists to serve —
     * an account somebody has lost control of.
     */
    await adminAuth().revokeRefreshTokens(uid);

    console.log(`[keja-hunt] admin ${adminUid} set the password for ${uid}`);
    res.status(200).json({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    console.error('[keja-hunt] set-password failed:', err);
    res.status(500).json({ error: 'Could not set the password.', code: 'api/failed' });
  }
}
