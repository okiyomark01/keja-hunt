/**
 * "I forgot my password."
 *
 * Firebase's own sendPasswordResetEmail is not usable here: it mails the
 * address on the account, and every account's address is synthetic. So this
 * generates the link with the Admin SDK and delivers it to the contact address
 * on the profile — the optional one, collected at registration and labelled as
 * contact rather than recovery, because plenty of tenants have no email at all.
 *
 * Anyone can call this. It is the one endpoint here with no caller to
 * authenticate, which is what makes the response shape matter more than the
 * work: see below.
 */
import { adminAuth, adminDb, readBody } from './_lib/admin.js';
import { sendResetEmail, MailNotConfigured } from './_lib/mail.js';
import { phoneToLoginEmail } from './_lib/phone.js';

interface Req { method?: string; headers: Record<string, unknown>; body?: unknown }
interface Res {
  status: (code: number) => Res;
  json: (body: unknown) => void;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const { phone } = readBody(req) as { phone?: string };
  const loginEmail = phone ? phoneToLoginEmail(phone) : null;

  /*
   * One response, whatever happened.
   *
   * The number has no account; the account has no contact email; the email was
   * sent — all three return this. Telling them apart would answer, for anybody
   * who asks, whether a given number is registered here, and a Kenyan mobile
   * is nine digits behind two known prefixes. That is exactly the enumeration
   * oracle the login form's single "Phone number or password is incorrect"
   * exists to avoid, and it would be pointless to close one and open the other.
   *
   * isPhoneRegistered does reveal the same fact at registration. That is one
   * number per read, on a form a person is filling in — not an endpoint that
   * answers on every attempt.
   */
  const ok = () => res.status(200).json({ ok: true });

  if (!loginEmail) { ok(); return; }

  try {
    const user = await adminAuth().getUserByEmail(loginEmail);
    const snap = await adminDb().doc(`users/${user.uid}`).get();
    const profile = snap.data() as { email?: string | null; name?: string } | undefined;
    const contact = profile?.email?.trim();

    if (!contact) { ok(); return; }

    const link = await adminAuth().generatePasswordResetLink(loginEmail);
    await sendResetEmail(contact, link, profile?.name ?? '');
  } catch (err) {
    if (err instanceof MailNotConfigured) {
      // Nothing the caller can do about a missing API key, and saying so would
      // leak that the account exists. Loud in the log, silent in the response.
      console.error('[keja-hunt] reset requested but mail is not configured');
      ok();
      return;
    }

    /*
     * auth/user-not-found lands here and is not an error — it is the ordinary
     * case of somebody mistyping their number. Everything else is logged and
     * still answered identically.
     */
    const code = (err as { code?: string })?.code;
    if (code !== 'auth/user-not-found') {
      console.error('[keja-hunt] password reset failed:', err);
    }
  }

  ok();
}
