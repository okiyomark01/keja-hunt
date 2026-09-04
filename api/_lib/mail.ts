/**
 * Sending one kind of message: a password reset link.
 *
 * Firebase will happily generate the link and will not deliver it — it only
 * mails the address it holds for an account, and every account here holds a
 * synthetic one that reaches nobody. So the link is generated here and posted
 * to the contact address the user chose to give us.
 *
 * Resend over its HTTP API rather than a client library: one fetch, no
 * dependency, and nothing to keep up to date.
 */
export class MailNotConfigured extends Error {}

interface ResendError { message?: string; name?: string }

export async function sendResetEmail(to: string, link: string, name: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESET_EMAIL_FROM;

  /*
   * Distinguished from a send failure on purpose. Not configured is a
   * deployment state the caller can describe honestly — "an admin will reset
   * it for you" — whereas a failed send is worth an error.
   */
  if (!key || !from) throw new MailNotConfigured('Reset email is not configured.');

  const greeting = name ? `Hi ${name},` : 'Hi,';

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to,
      subject: 'Reset your keja-hunt password',
      text: [
        greeting,
        '',
        'Someone asked to reset the password on your keja-hunt account.',
        'Open this link to choose a new one. It expires in an hour:',
        '',
        link,
        '',
        'You will still sign in with your phone number — only the password changes.',
        '',
        'If this was not you, ignore this email. Nothing has changed.',
      ].join('\n'),
    }),
  });

  if (!res.ok) {
    let detail = '';
    try {
      const body = await res.json() as ResendError;
      detail = body.message ?? body.name ?? '';
    } catch {
      // A non-JSON error body is still a failure; the status carries enough.
    }
    throw new Error(`Reset email failed (${res.status})${detail ? `: ${detail}` : ''}`);
  }
}
