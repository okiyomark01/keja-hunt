/**
 * Works out what a phoneIndex backfill should write, without touching a
 * network.
 *
 * The index is what the login screen consults before it spends an SMS, so an
 * account missing from it is an account whose owner is told "that number is
 * not registered" every time they try to sign in. Every profile written before
 * the index existed is in exactly that state, and so is every profile the
 * admin scripts create.
 *
 * The decisions here — who wins a contested number, what counts as
 * unindexable — are the part worth getting right, so they live apart from the
 * Firestore calls that carry them out. Same split as requireFirebaseEnv.ts.
 */

export interface IndexableUser {
  uid: string;
  phone: string | null;
  /** Absent on profiles written before this field was set. */
  createdAt?: Date | null;
}

export interface PhoneIndexPlan {
  /** One entry per number to claim, in the order the accounts were read. */
  writes: { phone: string; uid: string }[];
  /** Profiles that cannot be indexed, with the reason to print. */
  skipped: { uid: string; reason: string }[];
  /**
   * Numbers claimed by more than one profile. `chosen` is what the plan
   * writes; the rest are reported so somebody can look at them, because the
   * losers cannot sign in and no automated guess should hide that.
   */
  conflicts: { phone: string; uids: string[]; chosen: string }[];
}

/**
 * Oldest first. A profile with no createdAt sorts last — it is of unknown age,
 * and the account that demonstrably existed first is the safer winner. uid
 * breaks remaining ties so the plan is the same on every run.
 */
function oldestFirst(a: IndexableUser, b: IndexableUser): number {
  const at = a.createdAt?.getTime() ?? Number.POSITIVE_INFINITY;
  const bt = b.createdAt?.getTime() ?? Number.POSITIVE_INFINITY;
  return at === bt ? a.uid.localeCompare(b.uid) : at - bt;
}

export function planPhoneIndexBackfill(
  users: IndexableUser[],
  existing: Set<string>
): PhoneIndexPlan {
  const skipped: PhoneIndexPlan['skipped'] = [];
  const claimants = new Map<string, IndexableUser[]>();

  for (const user of users) {
    // Phone is the only way in, so a profile without one is not merely
    // unindexable — it is unreachable, and worth naming in the output.
    if (!user.phone) {
      skipped.push({ uid: user.uid, reason: 'no phone number' });
      continue;
    }
    // Already claimed. Re-running the backfill must never repoint an existing
    // entry: the entry is the account's only route back in.
    if (existing.has(user.phone)) continue;

    const held = claimants.get(user.phone);
    if (held) held.push(user);
    else claimants.set(user.phone, [user]);
  }

  const writes: PhoneIndexPlan['writes'] = [];
  const conflicts: PhoneIndexPlan['conflicts'] = [];

  for (const [phone, holders] of claimants) {
    if (holders.length === 1) {
      writes.push({ phone, uid: holders[0].uid });
      continue;
    }

    const ordered = [...holders].sort(oldestFirst);
    const chosen = ordered[0].uid;
    conflicts.push({ phone, uids: ordered.map(u => u.uid), chosen });
    writes.push({ phone, uid: chosen });
  }

  return { writes, skipped, conflicts };
}
