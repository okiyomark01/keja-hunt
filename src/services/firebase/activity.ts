/**
 * The audit trail a landlord reads to see how their building is being managed.
 *
 * Append-only at the database level: the rules permit create and forbid update
 * and delete for everyone, admins included, and pin `actorId` to the caller.
 * A caretaker can therefore neither erase an action nor attribute it to
 * someone else.
 *
 * The gap worth knowing about: rules cannot require a companion write, so a
 * caretaker could change a unit and skip logging it. Every mutation in this
 * app goes through `record()` below, but that is a convention the client
 * honours, not a guarantee the server enforces. Closing it needs a Cloud
 * Functions trigger, and it is the most likely reason this project eventually
 * adopts Functions.
 */
import {
  collection, collectionGroup, addDoc, getDocs, query, orderBy, limit as fsLimit,
  serverTimestamp, onSnapshot,
} from 'firebase/firestore';
import type { UserRole } from '../../types';
import type { ActivityAction, ActivityEntry } from '../../types/backend';
import { getDbOrThrow } from './app';
import type { Actor } from './properties';

const activityCol = (propertyId: string) =>
  collection(getDbOrThrow(), 'properties', propertyId, 'activity');

export interface ActivityInput {
  action: ActivityAction;
  summary: string;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
}

/**
 * Writes one entry.
 *
 * Never throws. A failed log entry must not roll back or block the action it
 * describes — a caretaker marking a unit vacant should not be stopped because
 * the audit write lost a race. The failure is reported to the console instead.
 */
export async function record(propertyId: string, actor: Actor, input: ActivityInput): Promise<void> {
  try {
    await addDoc(activityCol(propertyId), {
      propertyId,
      actorId: actor.uid,
      actorName: actor.name,
      actorRole: actor.role,
      action: input.action,
      summary: input.summary,
      targetId: input.targetId ?? null,
      before: input.before ?? null,
      after: input.after ?? null,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error('[keja-hunt] failed to write activity entry:', err);
  }
}

export async function listActivity(propertyId: string, max = 100): Promise<ActivityEntry[]> {
  const snap = await getDocs(query(activityCol(propertyId), orderBy('createdAt', 'desc'), fsLimit(max)));
  return snap.docs.map(d => ({ ...(d.data() as ActivityEntry), id: d.id }));
}

export function watchActivity(
  propertyId: string, cb: (entries: ActivityEntry[]) => void, max = 100
): () => void {
  return onSnapshot(
    query(activityCol(propertyId), orderBy('createdAt', 'desc'), fsLimit(max)),
    snap => cb(snap.docs.map(d => ({ ...(d.data() as ActivityEntry), id: d.id }))),
    err => console.error('[keja-hunt] activity subscription failed:', err)
  );
}

/**
 * Every building's trail at once, for the admin's site-wide monitor.
 *
 * A collection-group query, which is evaluated against its own rules block —
 * `match /{path=**}/activity/{entryId}` — and not the nested one that governs
 * a single building. Both exist: the nested block keeps a landlord auditing
 * their own caretakers, this one is admin-only, and neither grants the other.
 *
 * It also needs a COLLECTION_GROUP-scoped index on createdAt. The emulator
 * does not enforce indexes, so leaving that out of firestore.indexes.json
 * passes every local test and fails only against the live project.
 */
export function watchAllActivity(
  cb: (entries: ActivityEntry[]) => void,
  max = 100,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    query(collectionGroup(getDbOrThrow(), 'activity'), orderBy('createdAt', 'desc'), fsLimit(max)),
    snap => cb(snap.docs.map(d => ({
      ...(d.data() as ActivityEntry),
      id: d.id,
      // The parent building id, in case an older entry predates the
      // denormalised propertyId field.
      propertyId: (d.data() as ActivityEntry).propertyId ?? d.ref.parent.parent?.id ?? '',
    }))),
    err => {
      // A denied or failed subscription must reach the caller. Swallowing it
      // here leaves the feed on "Connecting…" for good, which reads as a slow
      // network rather than as no permission — and the two need different
      // responses from whoever is looking at it.
      console.error('[keja-hunt] site-wide activity subscription failed:', err);
      onError?.(err);
    }
  );
}

export async function listAllActivity(max = 100): Promise<ActivityEntry[]> {
  const snap = await getDocs(
    query(collectionGroup(getDbOrThrow(), 'activity'), orderBy('createdAt', 'desc'), fsLimit(max))
  );
  return snap.docs.map(d => ({
    ...(d.data() as ActivityEntry),
    id: d.id,
    propertyId: (d.data() as ActivityEntry).propertyId ?? d.ref.parent.parent?.id ?? '',
  }));
}

/** Readable one-liners, so the feed does not re-derive prose at render time. */
export const summarise = {
  buildingAdded: (title: string) => `Added the building "${title}"`,
  buildingEdited: (title: string) => `Edited building details for "${title}"`,
  listingEdited: (title: string) => `Updated the public listing for "${title}"`,
  unitAdded: (unitNumber: string) => `Added unit ${unitNumber}`,
  unitEdited: (unitNumber: string) => `Edited unit ${unitNumber}`,
  unitRemoved: (unitNumber: string) => `Removed unit ${unitNumber}`,
  unitStatusChanged: (unitNumber: string, from: string, to: string) =>
    `Moved unit ${unitNumber} from ${from} to ${to}`,
  unitMediaChanged: (unitNumber: string, photos: number, hasVideo: boolean) =>
    `Updated media for unit ${unitNumber} — ${photos} photo${photos === 1 ? '' : 's'}` +
    `${hasVideo ? ' and a walkthrough video' : ', no walkthrough video'}`,
  caretakerAssigned: (name: string) => `Assigned ${name} as caretaker`,
  caretakerRemoved: (name: string) => `Removed ${name} as caretaker`,
  hotRequested: (title: string) => `Applied for a hot slot on "${title}"`,
};

export type { ActivityAction, UserRole };
