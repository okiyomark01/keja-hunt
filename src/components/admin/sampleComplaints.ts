import type { ComplaintDoc, FirestoreTimestamp, UserDoc } from '../../types/backend';

/**
 * Fixtures for the "show sample data" switch on the complaints queue.
 *
 * An empty queue is the healthy state and also the state nobody can review —
 * there is no way to see what a flagged account, a threshold badge or a long
 * report actually looks like until somebody is being reported. These stand in
 * for that, purely for looking at. Nothing here is written anywhere, no
 * enforcement runs against them, and the uids are deliberately prefixed so a
 * sample can never be mistaken for a real account id.
 */

const daysAgo = (n: number): FirestoreTimestamp => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const seconds = Math.floor(d.getTime() / 1000);
  return { seconds, nanoseconds: 0, toDate: () => d };
};

const account = (
  uid: string,
  name: string,
  role: 'landlord' | 'caretaker',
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
  ...extra
});

export const SAMPLE_USERS: UserDoc[] = [
  account('sample-uid-kamau', 'Peter Kamau', 'landlord'),
  account('sample-uid-njeri', 'Grace Njeri', 'caretaker', {
    approved: false,
    warning: 'Do not enter a tenant’s unit without 24 hours’ notice, for any reason.',
    warnedAt: daysAgo(1),
    warnedBy: 'sample-uid-admin'
  }),
  account('sample-uid-otieno', 'Brian Otieno', 'landlord', {
    status: 'suspended',
    suspendedReason: 'Three upheld reports of demanding viewing fees.',
    suspendedAt: daysAgo(1),
    suspendedBy: 'sample-uid-admin'
  })
];

const complaint = (
  id: string,
  against: UserDoc,
  fields: Pick<ComplaintDoc, 'reporterName' | 'category' | 'details'> &
    Partial<Pick<ComplaintDoc, 'propertyId' | 'propertyTitle'>> & {
      ageDays: number;
      /** Left open unless a decision is given. */
      resolution?: { status: 'upheld' | 'dismissed'; note: string; ageDays: number };
    }
): ComplaintDoc => ({
  id,
  againstUid: against.uid,
  againstRole: against.role as 'landlord' | 'caretaker',
  againstName: against.name,
  reporterUid: `sample-reporter-${id}`,
  reporterName: fields.reporterName,
  propertyId: fields.propertyId ?? null,
  propertyTitle: fields.propertyTitle ?? null,
  category: fields.category,
  details: fields.details,
  status: fields.resolution?.status ?? 'open',
  resolvedBy: fields.resolution ? 'sample-uid-admin' : null,
  resolvedNote: fields.resolution?.note ?? null,
  createdAt: daysAgo(fields.ageDays),
  resolvedAt: fields.resolution ? daysAgo(fields.resolution.ageDays) : null
});

const [kamau, njeri, otieno] = SAMPLE_USERS;

/**
 * Four open against one account, so the threshold flag is visible, plus
 * singles against two others — including one already suspended. The resolved
 * pair at the end is the history an admin reads before deciding again.
 */
export const SAMPLE_COMPLAINTS: ComplaintDoc[] = [
  complaint('sample-c1', kamau, {
    ageDays: 2,
    reporterName: 'Mercy Wambui',
    category: 'illegal_fee',
    propertyId: 'sample-p1',
    propertyTitle: 'Kilimani Heights, Block B',
    details:
      'He asked for 2,000 KSh before he would open the gate for a viewing. I paid it and the unit shown was on the ground floor, not the third floor one in the photos.'
  }),
  complaint('sample-c2', kamau, {
    ageDays: 5,
    reporterName: 'Dennis Kiprop',
    category: 'misleading_listing',
    propertyId: 'sample-p1',
    propertyTitle: 'Kilimani Heights, Block B',
    details:
      'Listing says 24/7 borehole water. There has been no water in the taps after 6 PM for the three weeks I have lived here, and the caretaker confirmed the borehole is not connected to Block B at all.'
  }),
  complaint('sample-c3', kamau, {
    ageDays: 9,
    reporterName: 'Alice Chepkoech',
    category: 'unresponsive',
    propertyId: 'sample-p2',
    propertyTitle: 'Riverside Court, Unit 4C',
    details:
      'Called eleven times over four days about the deposit refund after I moved out. No answer, no callback, and the number now rejects my calls specifically — it rings from my sister’s phone.'
  }),
  complaint('sample-c4', kamau, {
    ageDays: 14,
    reporterName: 'Samuel Mburu',
    category: 'poor_maintenance',
    propertyId: 'sample-p2',
    propertyTitle: 'Riverside Court, Unit 4C',
    details:
      'Reported a burst pipe in the ceiling on the day it happened. Six weeks later the water is still coming through and two of my books shelves are ruined. He keeps saying the plumber is coming tomorrow.'
  }),
  complaint('sample-c5', njeri, {
    ageDays: 1,
    reporterName: 'Faith Atieno',
    category: 'harassment',
    propertyId: 'sample-p3',
    propertyTitle: 'Ruaka Gardens, Unit 12',
    details:
      'She let herself into my flat twice while I was at work, both times without notice, and told my neighbour it was to check whether I had a visitor staying. I have changed nothing about my tenancy since I signed.'
  }),
  complaint('sample-c6', otieno, {
    ageDays: 21,
    reporterName: 'Joseph Maina',
    category: 'other',
    propertyTitle: null,
    details:
      'The building he listed on this site is not his. I am the registered owner and I have never authorised anyone to advertise my units. Happy to send the title deed to whoever handles this.'
  }),
  complaint('sample-c7', kamau, {
    ageDays: 62,
    reporterName: 'Lydia Nafula',
    category: 'illegal_fee',
    propertyId: 'sample-p1',
    propertyTitle: 'Kilimani Heights, Block B',
    details:
      'Asked for 1,500 KSh to “hold” the unit while I thought about it. When I decided against it he kept the money and stopped picking up.',
    resolution: {
      status: 'upheld',
      note: 'Money refunded after we called him. Warned that a second one means suspension.',
      ageDays: 55
    }
  }),
  complaint('sample-c8', njeri, {
    ageDays: 40,
    reporterName: 'Kevin Omollo',
    category: 'unresponsive',
    propertyTitle: 'Ruaka Gardens, Unit 7',
    details:
      'Nobody answered the gate for a viewing I had booked for 3 PM. I waited forty minutes and left.',
    resolution: {
      status: 'dismissed',
      note: 'Power outage took the intercom down that afternoon; confirmed with two other tenants.',
      ageDays: 38
    }
  })
];
