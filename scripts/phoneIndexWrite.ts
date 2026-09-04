/**
 * Writing phoneIndex entries from a trusted context.
 *
 * The admin scripts create profiles that the browser never could — the first
 * admin, a landlord granted every building, the seeded cast. Each of those is
 * an account somebody signs into, so each needs its number claimed, or
 * registration will tell the next person the number is free when it is not.
 *
 * Its refusal to repoint an existing entry now matches the client rules
 * exactly, which allow create and delete but never update.
 */
import type { Firestore } from 'firebase-admin/firestore';

/**
 * Claims `phone` for `uid` unless it is already claimed.
 *
 * Never repoints an existing entry. The entry is an account's only route back
 * in, so a script that quietly moved one would lock somebody out — and the two
 * scripts that call this both run against accounts an operator named on the
 * command line, where a typo is entirely possible.
 */
export async function ensurePhoneIndex(
  db: Firestore,
  phone: string | null | undefined,
  uid: string
): Promise<void> {
  if (!phone) return;

  const ref = db.doc(`phoneIndex/${phone}`);
  const snap = await ref.get();
  if (snap.exists) return;

  await ref.set({ uid });
}
