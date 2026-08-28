/**
 * The membership boundary: authority over a building comes from that
 * building's landlordId and caretakerIds, never from the actor's role.
 * If any of these pass when they should fail, the role model is decorative.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, orderBy } from 'firebase/firestore';
import {
  makeTestEnv, seed, buildingDoc,
  TENANT, LANDLORD, LANDLORD_2, CARETAKER, CARETAKER_2, ADMIN, SUSPENDED,
} from './helpers';

let env: RulesTestEnvironment;

beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(env); });

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('properties: reading', () => {
  it('lets an anonymous visitor read a public listing', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'properties', 'bld-1')));
  });

  it('hides a suspended owner\'s listing from the public', async () => {
    await assertFails(getDoc(doc(anon(), 'properties', 'bld-suspended')));
  });

  it('still lets an admin read a hidden listing', async () => {
    await assertSucceeds(getDoc(doc(as(ADMIN), 'properties', 'bld-suspended')));
  });
});

describe('properties: creating', () => {
  const draft = (over = {}) => buildingDoc({ landlordId: null, caretakerIds: [], ...over });

  it('lets a landlord create a building they own', async () => {
    await assertSucceeds(setDoc(doc(as(LANDLORD), 'properties', 'new-1'),
      buildingDoc({ landlordId: LANDLORD, createdBy: LANDLORD, caretakerIds: [], reviewStatus: 'ok' })));
  });

  it('refuses a landlord creating a building owned by somebody else', async () => {
    await assertFails(setDoc(doc(as(LANDLORD), 'properties', 'new-2'),
      buildingDoc({ landlordId: LANDLORD_2, createdBy: LANDLORD, caretakerIds: [] })));
  });

  it('refuses a self-awarded verified badge on a new listing', async () => {
    await assertFails(setDoc(doc(as(LANDLORD), 'properties', 'new-3'),
      buildingDoc({ landlordId: LANDLORD, createdBy: LANDLORD, caretakerIds: [], verified: true })));
  });

  it('refuses a self-awarded hot slot', async () => {
    await assertFails(setDoc(doc(as(LANDLORD), 'properties', 'new-4'),
      buildingDoc({ landlordId: LANDLORD, createdBy: LANDLORD, caretakerIds: [], hot: true })));
  });

  it('lets a caretaker create a building when they name the landlord', async () => {
    await assertSucceeds(setDoc(doc(as(CARETAKER), 'properties', 'new-5'), draft({
      createdBy: CARETAKER,
      caretakerIds: [CARETAKER],
      landlordClaim: { name: 'Jane Wairimu', phone: '+254722000222', email: null, confirmedByUid: null },
      reviewStatus: 'pending_review',
    })));
  });

  it('refuses a caretaker creating a building without naming the landlord', async () => {
    await assertFails(setDoc(doc(as(CARETAKER), 'properties', 'new-6'), draft({
      createdBy: CARETAKER, caretakerIds: [CARETAKER],
      landlordClaim: null, reviewStatus: 'pending_review',
    })));
  });

  it('refuses a caretaker skipping the review flag', async () => {
    await assertFails(setDoc(doc(as(CARETAKER), 'properties', 'new-7'), draft({
      createdBy: CARETAKER, caretakerIds: [CARETAKER],
      landlordClaim: { name: 'Jane', phone: '+254722000222', email: null, confirmedByUid: null },
      reviewStatus: 'ok',
    })));
  });

  it('refuses a tenant creating a building at all', async () => {
    await assertFails(setDoc(doc(as(TENANT), 'properties', 'new-8'),
      buildingDoc({ landlordId: TENANT, createdBy: TENANT, caretakerIds: [] })));
  });

  it('refuses a suspended landlord creating a building', async () => {
    await assertFails(setDoc(doc(as(SUSPENDED), 'properties', 'new-9'),
      buildingDoc({ landlordId: SUSPENDED, createdBy: SUSPENDED, caretakerIds: [] })));
  });
});

describe('properties: updating', () => {
  it('lets the owning landlord edit the listing', async () => {
    await assertSucceeds(updateDoc(doc(as(LANDLORD), 'properties', 'bld-1'), { priceKsh: 48000 }));
  });

  it('lets an assigned caretaker edit the listing', async () => {
    await assertSucceeds(updateDoc(doc(as(CARETAKER), 'properties', 'bld-1'), { priceKsh: 47000 }));
  });

  it('refuses a caretaker from another building — the core membership boundary', async () => {
    await assertFails(updateDoc(doc(as(CARETAKER_2), 'properties', 'bld-1'), { priceKsh: 1 }));
  });

  it('refuses a landlord editing another landlord\'s building', async () => {
    await assertFails(updateDoc(doc(as(LANDLORD_2), 'properties', 'bld-1'), { priceKsh: 1 }));
  });

  it('lets the landlord assign caretakers', async () => {
    await assertSucceeds(updateDoc(doc(as(LANDLORD), 'properties', 'bld-1'), {
      caretakerIds: [CARETAKER, CARETAKER_2],
    }));
  });

  it('refuses a caretaker changing who manages the building', async () => {
    await assertFails(updateDoc(doc(as(CARETAKER), 'properties', 'bld-1'), {
      caretakerIds: [CARETAKER, CARETAKER_2],
    }));
  });

  it('refuses a caretaker adding themselves to a building they do not manage', async () => {
    await assertFails(updateDoc(doc(as(CARETAKER_2), 'properties', 'bld-1'), {
      caretakerIds: [CARETAKER, CARETAKER_2],
    }));
  });

  it('refuses a landlord awarding their own listing the verified badge', async () => {
    await assertFails(updateDoc(doc(as(LANDLORD), 'properties', 'bld-1'), { verified: true }));
  });

  it('refuses a landlord granting themselves a hot slot', async () => {
    await assertFails(updateDoc(doc(as(LANDLORD), 'properties', 'bld-1'), { hot: true }));
  });

  it('refuses a landlord un-hiding a listing that was hidden by suspension', async () => {
    await assertFails(updateDoc(doc(as(LANDLORD), 'properties', 'bld-1'), { publiclyVisible: false }));
  });

  it('refuses a caretaker clearing their own building\'s review flag', async () => {
    // bld-pending is genuinely 'pending_review', so this write is a real
    // change. Asserting against a building already 'ok' would pass for the
    // wrong reason: a same-value write has an empty affectedKeys() and is
    // permitted because it alters nothing.
    await assertFails(updateDoc(doc(as(CARETAKER), 'properties', 'bld-pending'), { reviewStatus: 'ok' }));
  });

  it('lets an admin clear a pending review flag', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'properties', 'bld-pending'), { reviewStatus: 'ok' }));
  });

  it('refuses a caretaker making themselves the landlord of a block they created', async () => {
    await assertFails(updateDoc(doc(as(CARETAKER), 'properties', 'bld-pending'), { landlordId: CARETAKER }));
  });

  it('lets an admin verify a listing', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'properties', 'bld-1'), { verified: true }));
  });
});

describe('properties: deleting', () => {
  it('lets the owning landlord delete their building', async () => {
    await assertSucceeds(deleteDoc(doc(as(LANDLORD), 'properties', 'bld-1')));
  });

  it('refuses a caretaker deleting a building they manage but do not own', async () => {
    await assertFails(deleteDoc(doc(as(CARETAKER), 'properties', 'bld-1')));
  });
});

describe('units and tenant privacy', () => {
  it('lets the public read a unit, so vacancies and rent are visible', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'properties', 'bld-1', 'units', 'unit-1')));
  });

  it('refuses the public the tenant record — a hunter must not read the occupant\'s phone', async () => {
    await assertFails(
      getDoc(doc(anon(), 'properties', 'bld-1', 'units', 'unit-1', 'private', 'tenancy'))
    );
  });

  it('refuses a signed-in stranger the tenant record', async () => {
    await assertFails(
      getDoc(doc(as(TENANT), 'properties', 'bld-1', 'units', 'unit-1', 'private', 'tenancy'))
    );
  });

  it('lets the managing caretaker read the tenant record', async () => {
    await assertSucceeds(
      getDoc(doc(as(CARETAKER), 'properties', 'bld-1', 'units', 'unit-1', 'private', 'tenancy'))
    );
  });

  it('refuses a caretaker from another building the tenant record', async () => {
    await assertFails(
      getDoc(doc(as(CARETAKER_2), 'properties', 'bld-1', 'units', 'unit-1', 'private', 'tenancy'))
    );
  });

  it('lets the managing caretaker change a unit status', async () => {
    await assertSucceeds(updateDoc(
      doc(as(CARETAKER), 'properties', 'bld-1', 'units', 'unit-1'), { status: 'Occupied' }
    ));
  });

  it('refuses a caretaker from another building changing a unit', async () => {
    await assertFails(updateDoc(
      doc(as(CARETAKER_2), 'properties', 'bld-1', 'units', 'unit-1'), { status: 'Occupied' }
    ));
  });
});

describe('activity trail', () => {
  const entry = (actorId: string) => ({
    propertyId: 'bld-1', actorId, actorName: 'Test', actorRole: 'caretaker',
    action: 'unit_status_changed', summary: 'Moved unit B4 to Occupied',
    targetId: 'unit-1', before: null, after: null, createdAt: new Date(),
  });

  it('lets a managing caretaker append an entry', async () => {
    await assertSucceeds(
      setDoc(doc(as(CARETAKER), 'properties', 'bld-1', 'activity', 'a1'), entry(CARETAKER))
    );
  });

  it('refuses an entry attributed to somebody else', async () => {
    await assertFails(
      setDoc(doc(as(CARETAKER), 'properties', 'bld-1', 'activity', 'a2'), entry(LANDLORD))
    );
  });

  it('lets the landlord read their building\'s trail', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), 'properties', 'bld-1', 'activity', 'a3'), entry(CARETAKER));
    });
    await assertSucceeds(getDoc(doc(as(LANDLORD), 'properties', 'bld-1', 'activity', 'a3')));
  });

  it('refuses an outsider reading the trail', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), 'properties', 'bld-1', 'activity', 'a4'), entry(CARETAKER));
    });
    await assertFails(getDoc(doc(as(TENANT), 'properties', 'bld-1', 'activity', 'a4')));
  });

  it('refuses a caretaker editing an entry — no erasing your tracks', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), 'properties', 'bld-1', 'activity', 'a5'), entry(CARETAKER));
    });
    await assertFails(updateDoc(
      doc(as(CARETAKER), 'properties', 'bld-1', 'activity', 'a5'), { summary: 'Nothing happened' }
    ));
  });

  it('refuses a caretaker deleting an entry', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), 'properties', 'bld-1', 'activity', 'a6'), entry(CARETAKER));
    });
    await assertFails(deleteDoc(doc(as(CARETAKER), 'properties', 'bld-1', 'activity', 'a6')));
  });

  it('refuses even an admin rewriting the trail', async () => {
    await env.withSecurityRulesDisabled(async ctx => {
      await setDoc(doc(ctx.firestore(), 'properties', 'bld-1', 'activity', 'a7'), entry(CARETAKER));
    });
    await assertFails(updateDoc(
      doc(as(ADMIN), 'properties', 'bld-1', 'activity', 'a7'), { summary: 'Adjusted' }
    ));
  });
});

/**
 * Listing is a different operation from getting, and the app uses a query
 * rather than a document read to fill a building's unit list. A rule can allow
 * `get` and refuse `list`, so this needs its own coverage — the browser found
 * exactly that gap.
 */
describe('units: listing (queries, not single reads)', () => {
  it('lets an anonymous visitor list the units of a public building', async () => {
    await assertSucceeds(getDocs(query(
      collection(anon(), 'properties', 'bld-1', 'units'), orderBy('floor'), orderBy('unitNumber')
    )));
  });

  it('lets the managing caretaker list units', async () => {
    await assertSucceeds(getDocs(collection(as(CARETAKER), 'properties', 'bld-1', 'units')));
  });

  it('refuses listing units of a hidden building', async () => {
    await assertFails(getDocs(collection(anon(), 'properties', 'bld-suspended', 'units')));
  });

  it('returns nothing rather than erroring for a building that does not exist', async () => {
    await assertFails(getDocs(collection(anon(), 'properties', 'no-such-building', 'units')));
  });
});
