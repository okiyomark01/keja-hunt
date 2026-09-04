/**
 * The number, and the address derived from it. One definition, three callers.
 *
 * The browser signs people in, the API moves accounts between numbers, and the
 * scripts look accounts up — and all three have to produce byte-identical
 * addresses from the same number, forever. A second copy of this file that
 * drifted by one character would not fail loudly; it would quietly fail to
 * find accounts that exist, or create duplicates beside them.
 *
 * Nothing here imports anything. That is what lets the Firebase client SDK,
 * firebase-admin and plain tsx scripts all use it.
 *
 * It lives under api/ rather than in a neutral shared/ because of how the
 * functions are deployed: a serverless function is compiled from this
 * directory, and a module outside it is not guaranteed to exist at runtime.
 * The browser and the scripts can reach in from anywhere, so the dependency
 * points this way round — the constrained consumer wins.
 */

/**
 * '0712345678', '254712345678' or '+254 712 345 678' → '+254712345678'.
 *
 * Returns null for anything that is not nine digits after the country code, so
 * a half-typed number never becomes an account.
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

/**
 * The right-hand side of every account's address.
 *
 * It must never change once accounts exist. It is half of the key Firebase
 * stores them under, so editing it does not migrate anybody — it orphans
 * everybody at once, with no way back except editing it again.
 *
 * It is not a real mail host and is not meant to be one. Nothing is ever sent
 * to these addresses.
 */
export const LOGIN_EMAIL_DOMAIN = 'users.keja-hunt.app';

/**
 * '+254712345678' → '254712345678@users.keja-hunt.app'.
 *
 * Firebase has no phone-and-password provider, so the number is carried to the
 * email/password one through an address synthesised from it. Being pure is the
 * point: the login box turns what somebody typed into the identifier Firebase
 * wants with no lookup, no round trip, and no public map of numbers to
 * addresses.
 *
 * The address is never displayed. A user who sees one is looking at a bug.
 */
export function phoneToLoginEmail(rawPhone: string): string | null {
  const e164 = toE164(rawPhone);
  if (!e164) return null;
  return `${e164.slice(1)}@${LOGIN_EMAIL_DOMAIN}`;
}

/** The inverse, for reading a number back off an account that already exists. */
export function loginEmailToPhone(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (domain !== LOGIN_EMAIL_DOMAIN) return null;
  return toE164(local);
}
