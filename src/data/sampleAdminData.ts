import type { Property } from '../types';
import type { ActivityEntry, FirestoreTimestamp, UserDoc } from '../types/backend';
import { PROPERTIES } from './mockData';
import { INITIAL_PROPERTY_UNITS } from './mockUnitsData';
import type { HotRequest, PropertyHouseUnit } from '../types';

/**
 * Stand-in data for admin panels that have nothing real to show yet.
 *
 * Every one of these panels has the same problem: its empty state is both the
 * healthy state and the one state in which nothing on the screen can be
 * judged. Nobody can tell whether a flag, a badge, a threshold or a card
 * renders correctly until somebody out there does the thing that fills it in.
 *
 * The rule everywhere these are used: they appear ONLY when the real read
 * succeeded and came back empty. A failed read keeps its error — a denial and
 * an empty database must never render as the same screen — and a single real
 * row displaces the whole fixture set, so a sample can never sit beside a
 * record somebody might act on.
 *
 * Every id is prefixed `sample-`, so one can never be mistaken for a document
 * id, and the panels refuse to write against them.
 */

const daysAgo = (n: number): FirestoreTimestamp => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return { seconds: Math.floor(d.getTime() / 1000), nanoseconds: 0, toDate: () => d };
};

const minutesAgo = (n: number): FirestoreTimestamp => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - n);
  return { seconds: Math.floor(d.getTime() / 1000), nanoseconds: 0, toDate: () => d };
};

const account = (
  uid: string,
  name: string,
  role: UserDoc['role'],
  extra: Partial<UserDoc> = {}
): UserDoc => ({
  uid,
  name,
  phone: '+254700000000',
  email: null,
  role,
  photoURL: null,
  approved: true,
  verified: false,
  status: 'active',
  suspendedReason: null,
  suspendedAt: null,
  suspendedBy: null,
  createdAt: daysAgo(240),
  updatedAt: daysAgo(3),
  ...extra,
});

/**
 * The accounts behind every other fixture here.
 *
 * Deliberately not all healthy: one awaiting approval, one suspended, one
 * carrying a warning. A directory of nothing but active approved accounts
 * shows none of the states an admin is actually there to act on.
 */
export const SAMPLE_ACCOUNTS: UserDoc[] = [
  account('sample-uid-kamau', 'Peter Kamau', 'landlord', { phone: '+254722334455', verified: true }),
  account('sample-uid-wairimu', 'Alice Wairimu', 'landlord', {
    phone: '+254733112244',
    approved: false,
  }),
  account('sample-uid-njeri', 'Grace Njeri', 'caretaker', {
    phone: '+254700000009',
    warning: 'Do not enter a tenant’s unit without 24 hours’ notice, for any reason.',
    warnedAt: daysAgo(1),
    warnedBy: 'sample-uid-admin',
  }),
  account('sample-uid-mutiso', 'John Mutiso', 'caretaker', { phone: '+254724511901' }),
  account('sample-uid-otieno', 'Brian Otieno', 'landlord', {
    phone: '+254711908070',
    status: 'suspended',
    suspendedReason: 'Three upheld reports of demanding viewing fees.',
    suspendedAt: daysAgo(1),
    suspendedBy: 'sample-uid-admin',
  }),
  account('sample-uid-achieng', 'Mercy Achieng', 'tenant', { phone: '+254701445566' }),
  account('sample-uid-kiprop', 'David Kiprop', 'tenant', { phone: '+254700000007' }),
  account('sample-uid-admin', 'Site Administrator', 'admin', { phone: '+254700111222', verified: true }),
];

/** Source listings for the building fixtures, with their own ids stripped. */
const base = (i: number) => PROPERTIES[i % PROPERTIES.length];

/**
 * One building per state the directory can filter on.
 *
 * Built this way on purpose: a fixture set where every block is owned,
 * staffed, public and approved leaves four of the five filters returning
 * nothing, which is the state we were trying to get out of.
 */
export const SAMPLE_BUILDINGS: Property[] = [
  {
    ...base(0),
    id: 'sample-b1',
    landlordId: 'sample-uid-kamau',
    caretakerIds: ['sample-uid-njeri', 'sample-uid-mutiso'],
    publiclyVisible: true,
    reviewStatus: 'ok',
    verified: true,
  },
  {
    // No account behind the owner — a caretaker added it and named them.
    ...base(1),
    id: 'sample-b2',
    landlordId: null,
    landlordClaim: { name: 'Joseph Kimani', phone: '+254722334455', email: 'j.kimani@example.co.ke' },
    caretakerIds: ['sample-uid-mutiso'],
    publiclyVisible: true,
    reviewStatus: 'ok',
    verified: false,
  },
  {
    // Nobody on site.
    ...base(2),
    id: 'sample-b3',
    landlordId: 'sample-uid-wairimu',
    caretakerIds: [],
    publiclyVisible: true,
    reviewStatus: 'ok',
    verified: false,
  },
  {
    // Taken out of public browse — the owner is suspended.
    ...base(3),
    id: 'sample-b4',
    landlordId: 'sample-uid-otieno',
    caretakerIds: ['sample-uid-njeri'],
    publiclyVisible: false,
    reviewStatus: 'ok',
    verified: false,
  },
  {
    // Waiting on a decision.
    ...base(4),
    id: 'sample-b5',
    landlordId: null,
    landlordClaim: { name: 'Esther Wanjiku', phone: '+254745667788', email: 'e.wanjiku@example.co.ke' },
    caretakerIds: ['sample-uid-mutiso'],
    publiclyVisible: true,
    reviewStatus: 'pending_review',
    verified: false,
  },
];

/** The subset the review queue is about: claimed, not yet decided. */
export const SAMPLE_PENDING_REVIEW: Property[] = SAMPLE_BUILDINGS.filter(
  b => b.reviewStatus === 'pending_review'
);

const entry = (
  id: string,
  propertyId: string,
  actor: UserDoc,
  summary: string,
  minutes: number,
  action: ActivityEntry['action'] = 'unit_edited'
): ActivityEntry => ({
  id,
  propertyId,
  actorId: actor.uid,
  actorName: actor.name,
  actorRole: actor.role,
  action,
  targetId: null,
  summary,
  before: null,
  after: null,
  createdAt: minutesAgo(minutes),
});

const [kamau, , njeri, mutiso] = SAMPLE_ACCOUNTS;

/** A morning's worth of ordinary management, newest first. */
export const SAMPLE_ACTIVITY: ActivityEntry[] = [
  entry('sample-a1', 'sample-b1', njeri, 'Moved unit S2A from Occupied to Vacant - Ready for Viewing', 4),
  entry('sample-a2', 'sample-b2', mutiso, 'Uploaded a 48s walkthrough video for unit U2A', 26, 'unit_edited'),
  entry('sample-a3', 'sample-b1', kamau, 'Raised the asking rent on unit L2A from KSh 38,000 to KSh 41,000', 95, 'listing_edited'),
  entry('sample-a4', 'sample-b3', njeri, 'Marked unit V2A as Occupied', 180),
  entry('sample-a5', 'sample-b4', kamau, 'Added 3 units to the block', 260, 'unit_added'),
  entry('sample-a6', 'sample-b5', mutiso, 'Added the building and named the landlord', 420, 'building_added'),
];

/**
 * Units for the audit tab, re-homed onto the sample buildings.
 *
 * Their `propertyId` is rewritten so the tab can name the block each one sits
 * in — left pointing at `prop-1` they would render under a building that is
 * not in the list beside them.
 */
export const SAMPLE_UNITS: PropertyHouseUnit[] = Object.values(INITIAL_PROPERTY_UNITS)
  .flat()
  .slice(0, 8)
  .map((u, i) => ({
    ...u,
    id: `sample-u${i + 1}`,
    propertyId: SAMPLE_BUILDINGS[i % SAMPLE_BUILDINGS.length].id,
  }));

/** Promotions awaiting a decision, for when the real queue is clear. */
export const SAMPLE_HOT_REQUESTS: HotRequest[] = [
  {
    id: 'sample-hot-1',
    propertyId: 'sample-b3',
    propertyTitle: SAMPLE_BUILDINGS[2].buildingName || SAMPLE_BUILDINGS[2].title,
    propertyArea: SAMPLE_BUILDINGS[2].location?.area ?? 'Nairobi',
    requestedByName: 'Faith Wanjiku',
    requestedAt: new Date(Date.now() - 36e5 * 20).toISOString(),
    feeKsh: 2000,
    status: 'pending',
  },
  {
    id: 'sample-hot-2',
    propertyId: 'sample-b2',
    propertyTitle: SAMPLE_BUILDINGS[1].buildingName || SAMPLE_BUILDINGS[1].title,
    propertyArea: SAMPLE_BUILDINGS[1].location?.area ?? 'Nairobi',
    requestedByName: 'Samuel Mwangi',
    requestedAt: new Date(Date.now() - 36e5 * 52).toISOString(),
    feeKsh: 2000,
    status: 'pending',
    isRenewal: true,
  },
];

/**
 * A block part-way through a paid run, for the "Currently hot" list.
 *
 * `hotUntil` is computed rather than written down: a fixed date is in the past
 * by the time anybody reads the file, and `isHotActive` would then correctly
 * report the sample as lapsed — an empty list again.
 */
export const SAMPLE_HOT_BUILDINGS: Property[] = [
  {
    ...SAMPLE_BUILDINGS[0],
    hot: true,
    hotUntil: new Date(Date.now() + 864e5 * 19).toISOString(),
  },
];
