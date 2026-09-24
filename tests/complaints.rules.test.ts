/**
 * Complaints are the one collection where the subject of a document must never
 * be able to read it. A landlord who can see who reported them can retaliate,
 * and the possibility of retaliation is what stops the next person reporting.
 *
 * These tests are also where the one-report-per-person rule is proved: it is
 * enforced by the document id, not by a query, so there is no race to lose and
 * nothing a hand-written request can skip.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, collectionGroup, query, where, orderBy,
} from 'firebase/firestore';
import { makeTestEnv, seed, TENANT, LANDLORD, LANDLORD_2, CARETAKER, ADMIN, SUSPENDED } from './helpers';
import { countByAccount, flaggedAccounts } from '../src/services/firebase/complaints';
import { COMPLAINT_THRESHOLD, type ComplaintDoc } from '../src/types/backend';

let env: RulesTestEnvironment;

beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(env); });

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

const id = (reporter: string, against: string) => `${reporter}_${against}`;

const DETAILS = 'They advertised a two bedroom at 45,000 and demanded 3,000 before any viewing.';

const complaint = (reporter: string, against: string, over: Record<string, unknown> = {}) => ({
  againstUid: against,
  againstRole: 'landlord',
  againstName: 'Test landlord',
  reporterUid: reporter,
  reporterName: 'Test tenant',
  propertyId: 'bld-1',
  propertyTitle: 'Greenwood Heights Block C',
  category: 'illegal_fee',
  details: DETAILS,
  status: 'open',
  resolvedBy: null,
  resolvedNote: null,
  createdAt: new Date(),
  resolvedAt: null,
  ...over,
});

/** Puts a complaint in place without going through the rules. */
async function existing(reporter: string, against: string, over: Record<string, unknown> = {}) {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'complaints', id(reporter, against)),
      complaint(reporter, against, over));
  });
}

describe('complaints: filing', () => {
  it('lets a tenant report a landlord', async () => {
    await assertSucceeds(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)), complaint(TENANT, LANDLORD))
    );
  });

  it('lets a landlord report a caretaker, because mismanagement runs both ways', async () => {
    await assertSucceeds(
      setDoc(doc(as(LANDLORD), 'complaints', id(LANDLORD, CARETAKER)),
        complaint(LANDLORD, CARETAKER, { againstRole: 'caretaker' }))
    );
  });

  it('refuses an anonymous visitor, because an unrate-limited endpoint that hurts livelihoods is an abuse target', async () => {
    await assertFails(
      setDoc(doc(anon(), 'complaints', id('nobody', LANDLORD)), complaint('nobody', LANDLORD))
    );
  });

  it('refuses a second report against the same person', async () => {
    await existing(TENANT, LANDLORD);
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)),
        complaint(TENANT, LANDLORD, { details: `${DETAILS} And again the next week.` }))
    );
  });

  it('still lets the same reporter report a different person', async () => {
    await existing(TENANT, LANDLORD);
    await assertSucceeds(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD_2)), complaint(TENANT, LANDLORD_2))
    );
  });

  it('refuses a complaint filed at an id that is not the caller\'s own pair', async () => {
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(LANDLORD_2, LANDLORD)),
        complaint(LANDLORD_2, LANDLORD))
    );
  });

  it('refuses a complaint attributed to somebody else', async () => {
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)),
        complaint(TENANT, LANDLORD, { reporterUid: LANDLORD_2 }))
    );
  });

  it('refuses a self-report', async () => {
    await assertFails(
      setDoc(doc(as(LANDLORD), 'complaints', id(LANDLORD, LANDLORD)), complaint(LANDLORD, LANDLORD))
    );
  });

  it('refuses a suspended user, so suspension cannot be answered with retaliation', async () => {
    await assertFails(
      setDoc(doc(as(SUSPENDED), 'complaints', id(SUSPENDED, LANDLORD)),
        complaint(SUSPENDED, LANDLORD))
    );
  });

  it('refuses someone who has authenticated but has no profile yet', async () => {
    await assertFails(
      setDoc(doc(as('uid-ghost'), 'complaints', id('uid-ghost', LANDLORD)),
        complaint('uid-ghost', LANDLORD))
    );
  });

  it('refuses a complaint that arrives already upheld', async () => {
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)),
        complaint(TENANT, LANDLORD, { status: 'upheld' }))
    );
  });

  it('refuses a complaint that names its own resolver', async () => {
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)),
        complaint(TENANT, LANDLORD, { resolvedBy: ADMIN }))
    );
  });

  it('refuses details too short to act on', async () => {
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)),
        complaint(TENANT, LANDLORD, { details: 'bad landlord' }))
    );
  });

  it('refuses details long enough to bury a queue', async () => {
    await assertFails(
      setDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)),
        complaint(TENANT, LANDLORD, { details: 'a'.repeat(1001) }))
    );
  });
});

describe('complaints: reading', () => {
  beforeEach(async () => { await existing(TENANT, LANDLORD); });

  it('lets an admin read one', async () => {
    await assertSucceeds(getDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD))));
  });

  it('lets an admin list the open queue', async () => {
    await assertSucceeds(
      getDocs(query(collection(as(ADMIN), 'complaints'), where('status', '==', 'open')))
    );
  });

  it('refuses the accused, so they cannot learn who reported them', async () => {
    await assertFails(getDoc(doc(as(LANDLORD), 'complaints', id(TENANT, LANDLORD))));
  });

  it('refuses the accused listing complaints against themselves', async () => {
    await assertFails(
      getDocs(query(collection(as(LANDLORD), 'complaints'), where('againstUid', '==', LANDLORD)))
    );
  });

  it('refuses even the reporter, because the collection is admin-only', async () => {
    await assertFails(getDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD))));
  });

  it('refuses an unrelated caretaker', async () => {
    await assertFails(getDoc(doc(as(CARETAKER), 'complaints', id(TENANT, LANDLORD))));
  });
});

describe('complaints: resolving', () => {
  beforeEach(async () => { await existing(TENANT, LANDLORD); });

  const resolution = { status: 'dismissed', resolvedBy: ADMIN, resolvedNote: 'Nothing to it.', resolvedAt: new Date() };

  it('lets an admin dismiss', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD)), resolution));
  });

  it('lets an admin uphold', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD)), {
      ...resolution, status: 'upheld', resolvedNote: 'Confirmed by two other reports.',
    }));
  });

  it('refuses the accused dismissing the complaint against them', async () => {
    await assertFails(updateDoc(doc(as(LANDLORD), 'complaints', id(TENANT, LANDLORD)), resolution));
  });

  it('refuses the reporter withdrawing it', async () => {
    await assertFails(updateDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD)), resolution));
  });

  it('refuses an admin rewriting the accusation while resolving it', async () => {
    await assertFails(updateDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD)), {
      ...resolution, details: 'Actually they were fine.',
    }));
  });

  it('refuses an admin re-pointing a complaint at somebody else', async () => {
    await assertFails(updateDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD)), {
      ...resolution, againstUid: LANDLORD_2,
    }));
  });
});

describe('complaints: deleting', () => {
  // Admins can clear test rows and spam from the queue. The cost is that a
  // record no longer outlives the decision made on it, which is why resolving
  // — not deleting — remains the answer for a genuine report.
  it('allows an admin', async () => {
    await existing(TENANT, LANDLORD);
    await assertSucceeds(deleteDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD))));
  });

  it('refuses the accused, who would otherwise erase the case against them', async () => {
    await existing(TENANT, LANDLORD);
    await assertFails(deleteDoc(doc(as(LANDLORD), 'complaints', id(TENANT, LANDLORD))));
  });

  it('refuses the reporter, so a report cannot be withdrawn under pressure', async () => {
    await existing(TENANT, LANDLORD);
    await assertFails(deleteDoc(doc(as(TENANT), 'complaints', id(TENANT, LANDLORD))));
  });
});

describe('activity: the site-wide feed', () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'properties', 'bld-1', 'activity', 'act-1'), {
        propertyId: 'bld-1', actorId: CARETAKER, actorName: 'Test caretaker',
        actorRole: 'caretaker', action: 'unit_edited', targetId: 'unit-1',
        summary: 'Edited unit B4', before: null, after: null, createdAt: new Date(),
      });
      await setDoc(doc(db, 'properties', 'bld-2', 'activity', 'act-2'), {
        propertyId: 'bld-2', actorId: LANDLORD_2, actorName: 'Test landlord',
        actorRole: 'landlord', action: 'listing_edited', targetId: null,
        summary: 'Updated the public listing', before: null, after: null, createdAt: new Date(),
      });
    });
  });

  // A collection-group query is NOT evaluated against the nested
  // properties/{id}/activity match block — it needs its own {path=**} rule.
  // Without one this fails for everybody, admin included.
  const groupQuery = (uid: string) =>
    getDocs(query(collectionGroup(as(uid), 'activity'), orderBy('createdAt', 'desc')));

  it('lets an admin read every building\'s trail in one query', async () => {
    await assertSucceeds(groupQuery(ADMIN));
  });

  it('returns entries from more than one building', async () => {
    const snap = await getDocs(
      query(collectionGroup(as(ADMIN), 'activity'), orderBy('createdAt', 'desc'))
    );
    expect(snap.docs.map(d => d.data().propertyId).sort()).toEqual(['bld-1', 'bld-2']);
  });

  it('refuses a tenant, so the audit trail is not public', async () => {
    await assertFails(groupQuery(TENANT));
  });

  it('refuses a landlord sweeping every building on the site', async () => {
    await assertFails(groupQuery(LANDLORD));
  });

  it('still lets a landlord read the trail of a building they own', async () => {
    await assertSucceeds(getDocs(collection(as(LANDLORD), 'properties', 'bld-1', 'activity')));
  });

  it('still refuses a landlord the trail of a building they do not own', async () => {
    await assertFails(getDocs(collection(as(LANDLORD), 'properties', 'bld-2', 'activity')));
  });
});

/**
 * The whole path, end to end: three people report the same landlord, the admin
 * reads the queue, the threshold helper flags the account, the admin suspends,
 * and the listings leave public browse.
 *
 * `countByAccount` and `flaggedAccounts` are imported from the real service
 * rather than reimplemented here — a threshold test that counts with its own
 * arithmetic proves only that the test can count.
 */
describe('complaints: the threshold in practice', () => {
  const REPORTERS = [TENANT, CARETAKER, LANDLORD_2];

  async function fileThree() {
    for (const r of REPORTERS) {
      await assertSucceeds(
        setDoc(doc(as(r), 'complaints', id(r, LANDLORD)), complaint(r, LANDLORD))
      );
    }
  }

  it('flags the account once the third complaint lands, and not before', async () => {
    const openNow = async () => {
      const snap = await getDocs(
        query(collection(as(ADMIN), 'complaints'), where('status', '==', 'open'))
      );
      return snap.docs.map(d => ({ ...(d.data() as ComplaintDoc), id: d.id }));
    };

    for (const [i, r] of REPORTERS.entries()) {
      await setDoc(doc(as(r), 'complaints', id(r, LANDLORD)), complaint(r, LANDLORD));
      const flagged = flaggedAccounts(await openNow());
      if (i < COMPLAINT_THRESHOLD - 1) {
        expect(flagged, `flagged after ${i + 1} complaint(s)`).toEqual([]);
      } else {
        expect(flagged).toEqual([{ uid: LANDLORD, count: COMPLAINT_THRESHOLD }]);
      }
    }
  });

  it('counts complaints per account, not in total', async () => {
    await fileThree();
    await setDoc(doc(as(TENANT), 'complaints', id(TENANT, CARETAKER)),
      complaint(TENANT, CARETAKER, { againstUid: CARETAKER, againstRole: 'caretaker' }));

    const snap = await getDocs(
      query(collection(as(ADMIN), 'complaints'), where('status', '==', 'open'))
    );
    const counts = countByAccount(snap.docs.map(d => ({ ...(d.data() as ComplaintDoc), id: d.id })));

    expect(counts.get(LANDLORD)).toBe(3);
    expect(counts.get(CARETAKER)).toBe(1);
    expect(flaggedAccounts(snap.docs.map(d => ({ ...(d.data() as ComplaintDoc), id: d.id }))))
      .toEqual([{ uid: LANDLORD, count: 3 }]);
  });

  it('unflags the account when the admin dismisses one, so the flag is clearable', async () => {
    await fileThree();
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'complaints', id(TENANT, LANDLORD)), {
      status: 'dismissed', resolvedBy: ADMIN, resolvedNote: 'Reporter withdrew it.', resolvedAt: new Date(),
    }));

    const snap = await getDocs(
      query(collection(as(ADMIN), 'complaints'), where('status', '==', 'open'))
    );
    expect(flaggedAccounts(snap.docs.map(d => ({ ...(d.data() as ComplaintDoc), id: d.id }))))
      .toEqual([]);
  });

  it('lets the admin suspend the flagged landlord and takes their listings out of public browse', async () => {
    await fileThree();

    // What suspendUser() writes: the account flag plus publiclyVisible on
    // every building they own.
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'users', LANDLORD), {
      status: 'suspended',
      suspendedReason: 'Three upheld complaints about viewing fees.',
      suspendedAt: new Date(),
      suspendedBy: ADMIN,
      updatedAt: new Date(),
    }));
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'properties', 'bld-1'), {
      publiclyVisible: false, updatedAt: new Date(),
    }));

    // The listing is gone from the public catalogue...
    const publicBrowse = await getDocs(
      query(collection(anon(), 'properties'), where('publiclyVisible', '==', true))
    );
    expect(publicBrowse.docs.map(d => d.id)).not.toContain('bld-1');

    // ...and the suspended landlord can no longer edit it back.
    await assertFails(updateDoc(doc(as(LANDLORD), 'properties', 'bld-1'), {
      title: 'Still available, honest', updatedAt: new Date(),
    }));
  });

  it('leaves the complaints open after a suspension, so the record is resolved deliberately', async () => {
    await fileThree();
    await updateDoc(doc(as(ADMIN), 'users', LANDLORD), {
      status: 'suspended', suspendedReason: 'Complaints.', suspendedAt: new Date(),
      suspendedBy: ADMIN, updatedAt: new Date(),
    });

    const snap = await getDocs(
      query(collection(as(ADMIN), 'complaints'), where('status', '==', 'open'))
    );
    expect(snap.size).toBe(COMPLAINT_THRESHOLD);
  });
});
