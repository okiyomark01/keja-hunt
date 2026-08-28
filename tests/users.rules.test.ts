/**
 * The users collection is where privilege escalation would happen if it could.
 * These tests are the reason the role is trustworthy enough to build the rest
 * of the permission system on.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { makeTestEnv, seed, userDoc, TENANT, LANDLORD, ADMIN, SUSPENDED } from './helpers';

let env: RulesTestEnvironment;

beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(env); });

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('users: reading', () => {
  it('lets a signed-in user read another profile, because listings show contact details', async () => {
    await assertSucceeds(getDoc(doc(as(TENANT), 'users', LANDLORD)));
  });

  it('refuses an anonymous visitor, so the user directory is not enumerable', async () => {
    await assertFails(getDoc(doc(anon(), 'users', LANDLORD)));
  });
});

describe('users: creating', () => {
  it('lets someone create their own profile as a tenant', async () => {
    await assertSucceeds(
      setDoc(doc(as('uid-new'), 'users', 'uid-new'), userDoc('uid-new', 'tenant'))
    );
  });

  it('refuses a self-awarded admin role', async () => {
    await assertFails(
      setDoc(doc(as('uid-new'), 'users', 'uid-new'), userDoc('uid-new', 'admin'))
    );
  });

  it('refuses a profile created at somebody else\'s uid', async () => {
    await assertFails(
      setDoc(doc(as('uid-new'), 'users', 'uid-victim'), userDoc('uid-victim', 'tenant'))
    );
  });

  it('refuses a self-awarded verified badge', async () => {
    await assertFails(
      setDoc(doc(as('uid-new'), 'users', 'uid-new'),
        { ...userDoc('uid-new', 'landlord'), verified: true })
    );
  });

  it('refuses an account that starts out already suspended', async () => {
    await assertFails(
      setDoc(doc(as('uid-new'), 'users', 'uid-new'), userDoc('uid-new', 'tenant', 'suspended'))
    );
  });
});

describe('users: updating', () => {
  it('lets a user edit their own name, email, phone and photo', async () => {
    await assertSucceeds(updateDoc(doc(as(TENANT), 'users', TENANT), {
      name: 'Kevin Otieno', email: 'k@example.co.ke', phone: '+254733214567', photoURL: null,
    }));
  });

  it('refuses a user promoting themselves to admin', async () => {
    await assertFails(updateDoc(doc(as(TENANT), 'users', TENANT), { role: 'admin' }));
  });

  it('refuses a user promoting themselves to landlord', async () => {
    await assertFails(updateDoc(doc(as(TENANT), 'users', TENANT), { role: 'landlord' }));
  });

  it('refuses a user awarding themselves the verified badge', async () => {
    await assertFails(updateDoc(doc(as(LANDLORD), 'users', LANDLORD), { verified: true }));
  });

  it('refuses a suspended user lifting their own suspension', async () => {
    await assertFails(updateDoc(doc(as(SUSPENDED), 'users', SUSPENDED), { status: 'active' }));
  });

  it('refuses editing somebody else\'s profile', async () => {
    await assertFails(updateDoc(doc(as(TENANT), 'users', LANDLORD), { name: 'Hijacked' }));
  });

  it('refuses a suspended user editing even their own name', async () => {
    await assertFails(updateDoc(doc(as(SUSPENDED), 'users', SUSPENDED), { name: 'Still here' }));
  });

  it('lets an admin change a role', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'users', TENANT), { role: 'caretaker' }));
  });

  it('lets an admin suspend an account', async () => {
    await assertSucceeds(updateDoc(doc(as(ADMIN), 'users', LANDLORD), {
      status: 'suspended', suspendedReason: 'Listings did not match reality', suspendedBy: ADMIN,
    }));
  });
});

describe('users: deleting', () => {
  it('refuses deletion by the owner, so nobody erases their own trail', async () => {
    await assertFails(deleteDoc(doc(as(TENANT), 'users', TENANT)));
  });

  it('refuses deletion even by an admin', async () => {
    await assertFails(deleteDoc(doc(as(ADMIN), 'users', TENANT)));
  });
});
