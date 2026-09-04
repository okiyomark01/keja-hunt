/**
 * An admin moves an account to a different number.
 *
 * Under a phone identifier this cannot be a profile edit. The number is half of
 * the account's Firebase address, so changing it means calling updateEmail —
 * which current SDKs refuse in favour of verifyBeforeUpdateEmail, which sends a
 * confirmation to the new synthetic address, which reaches nobody. The change
 * would never complete from a browser.
 *
 * Worse than not working: a client that moved the phoneIndex entry and the
 * profile without moving the address would leave somebody signing in with their
 * old number while the whole app displayed their new one.
 *
 * So it is one operation here, over three writes, in an order chosen so that an
 * interruption leaves a state somebody can still sign in from.
 */
import { adminAuth, adminDb, requireAdmin, readBody, HttpError } from '../_lib/admin.js';
import { toE164, phoneToLoginEmail } from '../_lib/phone.js';

interface Req { method?: string; headers: Record<string, unknown>; body?: unknown }
interface Res { status: (code: number) => Res; json: (body: unknown) => void }

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  try {
    const adminUid = await requireAdmin(req);
    const { uid, phone } = readBody(req) as { uid?: string; phone?: string };

    if (!uid) throw new HttpError(400, 'Which account?', 'api/missing-uid');

    const e164 = phone ? toE164(phone) : null;
    const loginEmail = phone ? phoneToLoginEmail(phone) : null;
    if (!e164 || !loginEmail) {
      throw new HttpError(
        400, 'That phone number does not look right.', 'auth/invalid-phone-number'
      );
    }

    const db = adminDb();
    const userRef = db.doc(`users/${uid}`);
    const snap = await userRef.get();
    if (!snap.exists) throw new HttpError(404, 'No such account.', 'not-found');

    const oldPhone = (snap.data() as { phone?: string }).phone ?? null;
    if (oldPhone === e164) {
      res.status(200).json({ ok: true, phone: e164 });
      return;
    }

    /*
     * Claim the index entry first, and let it fail if somebody holds it.
     *
     * create() refuses an existing document, which is the same guarantee the
     * client rules give with `allow create` and `allow update: if false`. Doing
     * it before the address move means a collision costs nothing: the account
     * is untouched and still signs in on its old number.
     */
    try {
      await db.doc(`phoneIndex/${e164}`).create({ uid });
    } catch {
      throw new HttpError(
        409, 'That phone number already belongs to another account.', 'keja/phone-taken'
      );
    }

    /*
     * The address is the credential, so this is the moment the change becomes
     * real. Ordered after the claim and before the profile write: if the
     * process dies here the user signs in on the new number and sees the old
     * one, which is confusing and recoverable — the reverse would lock them out.
     */
    await adminAuth().updateUser(uid, { email: loginEmail });

    await userRef.update({ phone: e164, updatedAt: new Date() });

    // Released last, and never before the new one is held: releasing first
    // would open a window for somebody else to take the number mid-move.
    if (oldPhone) {
      await db.doc(`phoneIndex/${oldPhone}`).delete().catch(err => {
        // A stale entry blocks that number from being reused and nothing else.
        // Worth a log, not worth failing a completed move.
        console.error(`[keja-hunt] could not release ${oldPhone}:`, err);
      });
    }

    /*
     * Their password still works, but every open session was minted against
     * the old address. Ending them means the next sign-in proves they know the
     * password *and* have the new number.
     */
    await adminAuth().revokeRefreshTokens(uid);

    console.log(`[keja-hunt] admin ${adminUid} moved ${uid} from ${oldPhone} to ${e164}`);
    res.status(200).json({ ok: true, phone: e164 });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    console.error('[keja-hunt] change-phone failed:', err);
    res.status(500).json({ error: 'Could not change the number.', code: 'api/failed' });
  }
}
