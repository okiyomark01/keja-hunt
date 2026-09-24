/**
 * Super-admin operations.
 *
 * Kept apart from users.ts because the rules accept these only from an admin.
 * A tenant's profile screen has no reason to import a function it can never
 * successfully call, and separating them makes the privileged surface easy to
 * audit: it is this file.
 */
import {
  collection, doc, getDocs, query, where, writeBatch, serverTimestamp, orderBy,
  limit as fsLimit, getCountFromServer, documentId,
} from 'firebase/firestore';
import type { Query, DocumentData } from 'firebase/firestore';
import type { UserRole, Property } from '../../types';
import type { UserDoc } from '../../types/backend';
import { getDbOrThrow } from './app';

const usersCol = () => collection(getDbOrThrow(), 'users');
const propsCol = () => collection(getDbOrThrow(), 'properties');

/**
 * Firestore batches cap at 500 operations. Suspending an owner touches one
 * user document plus one per building they are attached to, so a very large
 * portfolio has to be committed in chunks rather than rejected outright.
 */
const BATCH_LIMIT = 450;

/**
 * The real numbers behind the Executive Overview.
 *
 * Counted server-side. The first version fetched every user and every property
 * document and tallied them in memory, which transfers the whole database to
 * draw eight numbers — fine at eleven accounts, roughly 42,000 document reads
 * per dashboard load at the size this platform is aiming for.
 *
 * `getCountFromServer` bills one read per 1,000 index entries scanned and
 * transfers no documents at all, so this is cheaper from about a dozen records
 * upward and flat thereafter.
 *
 * Every filter here is a single equality, which Firestore's automatic
 * single-field indexes already serve — deliberately, so this needs no new
 * composite index. `awaitingApproval` is the one that looks like it should:
 * it counts `approved == false` alone rather than combining that with a role,
 * which is sound because the create rule forces tenants to start approved and
 * the directory only offers the approval toggle for non-tenants. An
 * unapproved account is therefore always a landlord or a caretaker.
 */
export interface AdminStats {
  totalUsers: number;
  byRole: Record<UserRole, number>;
  suspended: number;
  awaitingApproval: number;
  verifiedAccounts: number;
  totalBuildings: number;
  publicBuildings: number;
  hiddenBuildings: number;
  pendingReview: number;
  verifiedBuildings: number;
}

const countOf = async (q: Query<DocumentData, DocumentData>): Promise<number> =>
  (await getCountFromServer(q)).data().count;

export async function adminStats(): Promise<AdminStats> {
  const users = usersCol();
  const props = propsCol();
  const roles: UserRole[] = ['tenant', 'landlord', 'caretaker', 'admin'];

  const [
    totalUsers, suspended, awaitingApproval, verifiedAccounts,
    totalBuildings, publicBuildings, pendingReview, verifiedBuildings,
    ...roleCounts
  ] = await Promise.all([
    countOf(query(users)),
    countOf(query(users, where('status', '==', 'suspended'))),
    countOf(query(users, where('approved', '==', false))),
    countOf(query(users, where('verified', '==', true))),
    countOf(query(props)),
    countOf(query(props, where('publiclyVisible', '==', true))),
    countOf(query(props, where('reviewStatus', '==', 'pending_review'))),
    countOf(query(props, where('verified', '==', true))),
    ...roles.map(r => countOf(query(users, where('role', '==', r)))),
  ]);

  const byRole = Object.fromEntries(
    roles.map((r, i) => [r, roleCounts[i]])
  ) as Record<UserRole, number>;

  return {
    totalUsers,
    byRole,
    suspended,
    awaitingApproval,
    verifiedAccounts,
    totalBuildings,
    publicBuildings,
    hiddenBuildings: totalBuildings - publicBuildings,
    pendingReview,
    verifiedBuildings,
  };
}

/**
 * Just the accounts named, in `in` batches of thirty.
 *
 * The complaints queue used to call listUsers() for this — the entire user
 * collection, fetched to put a role badge beside a handful of names, and
 * fetched even when the queue was empty.
 */
export async function getUsersByIds(uids: string[]): Promise<UserDoc[]> {
  const unique = [...new Set(uids)].filter(Boolean);
  if (unique.length === 0) return [];

  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 30) chunks.push(unique.slice(i, i + 30));

  const snaps = await Promise.all(
    chunks.map(c => getDocs(query(usersCol(), where(documentId(), 'in', c))))
  );
  return snaps.flatMap(s => s.docs.map(d => d.data() as UserDoc));
}

export async function listUsers(max = 200): Promise<UserDoc[]> {
  const snap = await getDocs(query(usersCol(), orderBy('createdAt', 'desc'), fsLimit(max)));
  return snap.docs.map(d => d.data() as UserDoc);
}

export async function findUsersByRole(role: UserRole): Promise<UserDoc[]> {
  const snap = await getDocs(query(usersCol(), where('role', '==', role)));
  return snap.docs.map(d => d.data() as UserDoc);
}

export async function setUserRole(uid: string, role: UserRole): Promise<void> {
  const batch = writeBatch(getDbOrThrow());
  batch.update(doc(usersCol(), uid), { role, updatedAt: serverTimestamp() });
  await batch.commit();
}

/**
 * Lets an account start listing, or takes that permission back.
 *
 * Separate from `setUserVerified`: approval is permission to operate, the
 * verified badge is a trust signal shown to house hunters. Approving does not
 * award the badge.
 */
export async function setUserApproved(uid: string, approved: boolean): Promise<void> {
  const batch = writeBatch(getDbOrThrow());
  batch.update(doc(usersCol(), uid), { approved, updatedAt: serverTimestamp() });
  await batch.commit();
}

/**
 * Put a warning in front of an account without stopping them working.
 *
 * Overwrites any previous one rather than keeping a list: what the person
 * needs on their screen is what they must fix now, and a stack of old notices
 * is read as noise and dismissed as a block. The complaint trail is the
 * history; this is the message.
 */
export async function warnUser(uid: string, adminUid: string, message: string): Promise<void> {
  if (!message.trim()) throw new Error('A warning needs something the user can act on.');
  const batch = writeBatch(getDbOrThrow());
  batch.update(doc(usersCol(), uid), {
    warning: message.trim(),
    warnedAt: serverTimestamp(),
    warnedBy: adminUid,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

/** Clears a warning once it has been acted on, or was sent in error. */
export async function clearWarning(uid: string): Promise<void> {
  const batch = writeBatch(getDbOrThrow());
  batch.update(doc(usersCol(), uid), {
    warning: null,
    warnedAt: null,
    warnedBy: null,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function setUserVerified(uid: string, verified: boolean): Promise<void> {
  const batch = writeBatch(getDbOrThrow());
  batch.update(doc(usersCol(), uid), { verified, updatedAt: serverTimestamp() });
  await batch.commit();
}

/**
 * Buildings the user owns, plus buildings they caretake.
 *
 * The caretaker rows carry their whole `caretakerIds` array, not just the id.
 * A batch cannot read, so detaching one caretaker means writing the full
 * remaining list, and that list has to come from the same query that found the
 * building — otherwise the write is computed from nothing and clears everyone.
 */
async function buildingsTouchedBy(uid: string): Promise<{
  owned: string[];
  caretaken: { id: string; caretakerIds: string[] }[];
}> {
  const [owned, caretaken] = await Promise.all([
    getDocs(query(propsCol(), where('landlordId', '==', uid))),
    getDocs(query(propsCol(), where('caretakerIds', 'array-contains', uid))),
  ]);
  return {
    owned: owned.docs.map(d => d.id),
    caretaken: caretaken.docs.map(d => ({
      id: d.id,
      caretakerIds: (d.data().caretakerIds as string[] | undefined) ?? [],
    })),
  };
}

async function commitInChunks(ops: ((batch: ReturnType<typeof writeBatch>) => void)[]): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(getDbOrThrow());
    ops.slice(i, i + BATCH_LIMIT).forEach(op => op(batch));
    await batch.commit();
  }
}

/**
 * Suspends a landlord or caretaker. Three effects, all in one pass:
 *
 *   1. the account is flagged, and every write rule rejects them from here on;
 *   2. buildings they own drop out of public browse;
 *   3. they are detached from every building they caretake, so a landlord is
 *      not left with a manager who can no longer act.
 *
 * Sign-in is deliberately untouched. Disabling the auth account needs the
 * Admin SDK and therefore Cloud Functions; a suspended user keeps read access
 * and sees their dashboard with the reason, which is both cheaper and kinder.
 */
export async function suspendUser(uid: string, adminUid: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error('A suspension needs a reason the user can read.');
  const { owned, caretaken } = await buildingsTouchedBy(uid);

  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [
    b => b.update(doc(usersCol(), uid), {
      status: 'suspended',
      suspendedReason: reason.trim(),
      suspendedAt: serverTimestamp(),
      suspendedBy: adminUid,
      updatedAt: serverTimestamp(),
    }),
    ...owned.map(pid => (b: ReturnType<typeof writeBatch>) =>
      b.update(doc(propsCol(), pid), { publiclyVisible: false, updatedAt: serverTimestamp() })),
    // Only this caretaker is removed; everyone else on the block stays.
    ...caretaken.map(row => (b: ReturnType<typeof writeBatch>) =>
      b.update(doc(propsCol(), row.id), {
        caretakerIds: row.caretakerIds.filter(id => id !== uid),
        updatedAt: serverTimestamp(),
      })),
  ];

  await commitInChunks(ops);
}

/**
 * Reinstates an account: writes are allowed again and owned listings return to
 * public browse.
 *
 * Caretaker attachments are NOT restored. The landlord removed nobody — the
 * suspension did — so re-attaching silently would put a manager back on a
 * building without its owner deciding to. They re-assign deliberately.
 */
export async function reinstateUser(uid: string): Promise<void> {
  const { owned } = await buildingsTouchedBy(uid);

  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [
    b => b.update(doc(usersCol(), uid), {
      status: 'active',
      suspendedReason: null,
      suspendedAt: null,
      suspendedBy: null,
      updatedAt: serverTimestamp(),
    }),
    ...owned.map(pid => (b: ReturnType<typeof writeBatch>) =>
      b.update(doc(propsCol(), pid), { publiclyVisible: true, updatedAt: serverTimestamp() })),
  ];

  await commitInChunks(ops);
}

/** Clears a caretaker-created building's review flag, or takes it down. */
export async function resolveReview(propertyId: string, decision: 'approve' | 'remove'): Promise<void> {
  const batch = writeBatch(getDbOrThrow());
  if (decision === 'approve') {
    // `verified` goes with it, in the same batch.
    //
    // Confirming the claim IS the check: an admin has rung the landlord the
    // caretaker named and had them confirm they own the block. Leaving the
    // badge off meant that building then turned up in the verification list
    // asking to be approved a second time, by the same person, against the
    // same evidence — and until they did, a listing an admin had personally
    // cleared looked unverified to every house hunter.
    batch.update(doc(propsCol(), propertyId), {
      reviewStatus: 'ok',
      verified: true,
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(doc(propsCol(), propertyId), { publiclyVisible: false, updatedAt: serverTimestamp() });
  }
  await batch.commit();
}

/** The verified badge on a listing. Admin's to grant — the create rule forbids self-award. */
export async function setBuildingVerified(propertyId: string, verified: boolean): Promise<void> {
  const batch = writeBatch(getDbOrThrow());
  batch.update(doc(propsCol(), propertyId), { verified, updatedAt: serverTimestamp() });
  await batch.commit();
}

export type { Property };
