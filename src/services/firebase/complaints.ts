/**
 * Complaints against landlords and caretakers.
 *
 * Split from admin.ts because the write side is the opposite shape: filing is
 * something any active user does, reading and resolving is admin-only. Keeping
 * both in one file would put a function every tenant calls next to a function
 * only an admin can, which is exactly the confusion admin.ts exists to avoid.
 *
 * The threshold is a flag, never an action. Nothing here suspends anybody —
 * `suspendUser` in admin.ts does that, from a button an admin presses, with a
 * reason they wrote.
 */
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, query, where, orderBy,
  limit as fsLimit, serverTimestamp, onSnapshot, writeBatch,
} from 'firebase/firestore';
import type {
  ComplaintCategory, ComplaintDoc, ComplaintStatus,
} from '../../types/backend';
import {
  COMPLAINT_MIN_DETAILS, COMPLAINT_MAX_DETAILS, COMPLAINT_THRESHOLD, complaintId,
} from '../../types/backend';
import { getDbOrThrow } from './app';

const complaintsCol = () => collection(getDbOrThrow(), 'complaints');

export interface ComplaintInput {
  againstUid: string;
  againstRole: 'landlord' | 'caretaker';
  againstName: string;
  reporterUid: string;
  reporterName: string;
  propertyId: string | null;
  propertyTitle: string | null;
  category: ComplaintCategory;
  details: string;
}

/** Thrown when this reporter already has an open report against this person. */
export class AlreadyReportedError extends Error {
  constructor() {
    super('You have already reported this person. An admin is looking at it.');
    this.name = 'AlreadyReportedError';
  }
}

/**
 * Files one report.
 *
 * The id is the reporter/target pair, so the duplicate check is the write
 * itself: Firestore rejects a create over an existing document and the rules
 * permit create only. There is no read-then-write race to lose here, which
 * matters because the read and the write would otherwise straddle a network
 * round trip that a double-tapped button fits inside comfortably.
 *
 * The length checks are duplicated in the form, here and in the rules. That is
 * on purpose: the form is a courtesy, this is the honest error message, and
 * the rules are the only one that actually holds.
 */
export async function fileComplaint(input: ComplaintInput): Promise<void> {
  const details = input.details.trim();

  if (details.length < COMPLAINT_MIN_DETAILS) {
    throw new Error(
      `Please describe what happened in at least ${COMPLAINT_MIN_DETAILS} characters — ` +
      'an admin has to be able to act on it.'
    );
  }
  if (details.length > COMPLAINT_MAX_DETAILS) {
    throw new Error(`Please keep it under ${COMPLAINT_MAX_DETAILS} characters.`);
  }
  if (input.againstUid === input.reporterUid) {
    throw new Error('You cannot report yourself.');
  }

  const id = complaintId(input.reporterUid, input.againstUid);
  const ref = doc(complaintsCol(), id);

  // A pre-check purely for the error message. It does not enforce anything —
  // the rules do — but "you already reported this person" reads better than a
  // raw permission error, and losing the race here is harmless because the
  // write below still fails.
  if ((await getDoc(ref)).exists()) throw new AlreadyReportedError();

  try {
    await setDoc(ref, {
      againstUid: input.againstUid,
      againstRole: input.againstRole,
      againstName: input.againstName,
      reporterUid: input.reporterUid,
      reporterName: input.reporterName,
      propertyId: input.propertyId,
      propertyTitle: input.propertyTitle,
      category: input.category,
      details,
      status: 'open',
      resolvedBy: null,
      resolvedNote: null,
      resolvedAt: null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // The rules reject a create over an existing document as a plain
    // permission denial, so a report that lost the race arrives here rather
    // than at the check above.
    if ((err as { code?: string })?.code === 'permission-denied') {
      throw new AlreadyReportedError();
    }
    throw err;
  }
}

/**
 * Whether the signed-in user has already reported this person.
 *
 * A read the reporter is NOT allowed to make — the collection is admin-only —
 * so a denial means "exists but not yours to read", which for the caller is
 * the same answer as "yes". Both cases return true; only a clean "not found"
 * returns false.
 */
export async function hasReported(reporterUid: string, againstUid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(complaintsCol(), complaintId(reporterUid, againstUid)))).exists();
  } catch {
    return true;
  }
}

const toComplaint = (id: string, data: Record<string, unknown>): ComplaintDoc =>
  ({ ...(data as unknown as ComplaintDoc), id });

/** The admin queue. Open first by default, newest at the top. */
export async function listComplaints(
  status: ComplaintStatus | 'all' = 'open', max = 200
): Promise<ComplaintDoc[]> {
  const base = status === 'all'
    ? query(complaintsCol(), orderBy('createdAt', 'desc'), fsLimit(max))
    : query(complaintsCol(), where('status', '==', status), orderBy('createdAt', 'desc'), fsLimit(max));
  const snap = await getDocs(base);
  return snap.docs.map(d => toComplaint(d.id, d.data()));
}

export function watchOpenComplaints(
  cb: (rows: ComplaintDoc[]) => void, max = 200
): () => void {
  return onSnapshot(
    query(complaintsCol(), where('status', '==', 'open'), orderBy('createdAt', 'desc'), fsLimit(max)),
    snap => cb(snap.docs.map(d => toComplaint(d.id, d.data()))),
    err => console.error('[keja-hunt] complaints subscription failed:', err)
  );
}

/**
 * Open complaints per account, as one query rather than one per user.
 *
 * Firestore has no group-by, so the counting happens here. That is fine at
 * this volume and wrong at a much larger one — the honest fix then is a
 * counter maintained by a Cloud Functions trigger, not a bigger fetch.
 */
export function countByAccount(open: ComplaintDoc[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const c of open) counts.set(c.againstUid, (counts.get(c.againstUid) ?? 0) + 1);
  return counts;
}

/** Accounts at or past the threshold, worst first. */
export function flaggedAccounts(open: ComplaintDoc[]): { uid: string; count: number }[] {
  return [...countByAccount(open).entries()]
    .filter(([, count]) => count >= COMPLAINT_THRESHOLD)
    .map(([uid, count]) => ({ uid, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Closes one complaint.
 *
 * `upheld` and `dismissed` both remove it from the count — the difference is
 * the record left behind, which is what an admin reads when the same person is
 * reported again six months later.
 */
export async function resolveComplaint(
  id: string,
  status: Exclude<ComplaintStatus, 'open'>,
  adminUid: string,
  note: string
): Promise<void> {
  await updateDoc(doc(complaintsCol(), id), {
    status,
    resolvedBy: adminUid,
    resolvedNote: note.trim() || null,
    resolvedAt: serverTimestamp(),
  });
}

export { COMPLAINT_THRESHOLD };
export type { ComplaintDoc, ComplaintCategory, ComplaintStatus };

/**
 * Deletes complaints outright.
 *
 * Distinct from resolving, and a blunter thing: resolving leaves the record an
 * admin reads when the same person is reported again, while this leaves
 * nothing at all. It exists for rows that should never have been filed — test
 * data, spam, a report filed against the wrong account — not for closing real
 * ones, which is what `resolveComplaint` is for.
 *
 * Batched in chunks because Firestore caps a batch at 500 writes.
 */
export async function deleteComplaints(ids: string[]): Promise<void> {
  const db = getDbOrThrow();
  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    for (const id of ids.slice(i, i + 450)) batch.delete(doc(complaintsCol(), id));
    await batch.commit();
  }
}
