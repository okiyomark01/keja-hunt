/**
 * The Overview counts, proved against the rules.
 *
 * Aggregations are governed by the same rules as a list, and an unfiltered
 * count over `properties` is the case worth pinning down: that collection's
 * list rule is `publiclyVisible == true || canManage(...)`, so whether an
 * admin may count the whole collection — hidden listings included — depends on
 * isAdmin() short-circuiting inside canManage. Assuming that would be exactly
 * the kind of mistake the emulator is here to catch.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, query, where, getCountFromServer, getDocs, documentId, orderBy, limit,
} from 'firebase/firestore';
import { makeTestEnv, seed, TENANT, LANDLORD, CARETAKER, ADMIN, SUSPENDED } from './helpers';

let env: RulesTestEnvironment;
beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(env); });

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('adminStats: counting users', () => {
  it('lets an admin count every account', async () => {
    const snap = await getCountFromServer(query(collection(as(ADMIN), 'users')));
    expect(snap.data().count).toBeGreaterThan(0);
  });

  it('counts by role without a composite index', async () => {
    const n = await getCountFromServer(
      query(collection(as(ADMIN), 'users'), where('role', '==', 'landlord'))
    );
    // helpers seeds LANDLORD, LANDLORD_2, SUSPENDED and UNAPPROVED as landlords
    expect(n.data().count).toBe(4);
  });

  it('counts suspended accounts', async () => {
    const n = await getCountFromServer(
      query(collection(as(ADMIN), 'users'), where('status', '==', 'suspended'))
    );
    expect(n.data().count).toBe(1);
  });

  /**
   * The load-bearing assumption behind counting `approved == false` on its own
   * instead of combining it with a role: an unapproved account is always a
   * landlord or caretaker, because the create rule forces tenants to start
   * approved. If that ever stops holding, awaitingApproval silently overcounts.
   */
  it('finds no unapproved tenant, which is what lets awaitingApproval skip the role filter', async () => {
    const snap = await getDocs(
      query(collection(as(ADMIN), 'users'), where('approved', '==', false))
    );
    const roles = snap.docs.map(d => d.data().role);
    expect(roles.length).toBeGreaterThan(0);
    expect(roles).not.toContain('tenant');
  });

  it('refuses an anonymous visitor counting the directory', async () => {
    await assertFails(getCountFromServer(query(collection(anon(), 'users'))));
  });
});

describe('adminStats: counting buildings', () => {
  it('lets an admin count every building, hidden ones included', async () => {
    // bld-suspended has publiclyVisible false, so this passes only because
    // canManage() short-circuits on isAdmin().
    const n = await getCountFromServer(query(collection(as(ADMIN), 'properties')));
    expect(n.data().count).toBe(4);
  });

  it('counts only what is public for the public figure', async () => {
    const n = await getCountFromServer(
      query(collection(as(ADMIN), 'properties'), where('publiclyVisible', '==', true))
    );
    expect(n.data().count).toBe(3);
  });

  it('counts the review queue', async () => {
    const n = await getCountFromServer(
      query(collection(as(ADMIN), 'properties'), where('reviewStatus', '==', 'pending_review'))
    );
    expect(n.data().count).toBe(1);
  });

  it('refuses a tenant counting every building, because hidden ones are not theirs to see', async () => {
    await assertFails(getCountFromServer(query(collection(as(TENANT), 'properties'))));
  });

  it('still lets a tenant count public listings', async () => {
    await assertSucceeds(getCountFromServer(
      query(collection(as(TENANT), 'properties'), where('publiclyVisible', '==', true))
    ));
  });
});

describe('getUsersByIds', () => {
  it('fetches just the accounts named, by document id', async () => {
    const snap = await getDocs(query(
      collection(as(ADMIN), 'users'),
      where(documentId(), 'in', [LANDLORD, CARETAKER])
    ));
    expect(snap.docs.map(d => d.id).sort()).toEqual([CARETAKER, LANDLORD].sort());
  });

  it('returns nothing for an id that does not exist, rather than failing', async () => {
    const snap = await getDocs(query(
      collection(as(ADMIN), 'users'),
      where(documentId(), 'in', ['uid-does-not-exist'])
    ));
    expect(snap.empty).toBe(true);
  });
});

/**
 * The admin buildings directory reads every building, hidden ones included.
 *
 * Pinned because the whole point of the directory is to keep showing a
 * suspended landlord's blocks after suspension flipped them out of public
 * browse. If this list ever narrows to the public rule, the directory goes
 * blind exactly when enforcement happens — and it would look like an empty
 * result, not an error.
 */
describe('listAllBuildings', () => {
  const all = (uid: string) =>
    getDocs(query(collection(as(uid), 'properties'), orderBy('createdAt', 'desc'), limit(500)));

  it('lets an admin list every building', async () => {
    const snap = await all(ADMIN);
    expect(snap.size).toBe(4);
  });

  it('includes the hidden building belonging to the suspended landlord', async () => {
    const snap = await all(ADMIN);
    const ids = snap.docs.map(d => d.id);
    expect(ids).toContain('bld-suspended');
    expect(snap.docs.find(d => d.id === 'bld-suspended')!.data().publiclyVisible).toBe(false);
  });

  it('refuses a tenant the same unfiltered list', async () => {
    await assertFails(all(TENANT));
  });

  it('refuses a landlord sweeping every building on the platform', async () => {
    await assertFails(all(LANDLORD));
  });

  it('exposes the ownership fields the directory renders', async () => {
    const snap = await all(ADMIN);
    const pending = snap.docs.find(d => d.id === 'bld-pending')!.data();
    // A caretaker-created block with no landlord yet: the directory has to
    // fall back to landlordClaim, so both must survive the read.
    expect(pending.landlordId).toBeNull();
    expect(pending.landlordClaim?.name).toBe('Jane Wairimu');
    expect(pending.caretakerIds).toContain(CARETAKER);
  });
});
