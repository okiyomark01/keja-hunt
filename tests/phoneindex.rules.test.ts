/**
 * The phoneIndex collection answers one question for somebody who is not
 * signed in yet: "does this number already have an account?"
 *
 * It used to prove ownership too — the old create rule pinned the document id
 * to request.auth.token.phone_number, which only phone auth supplies. Email
 * and password issue no such claim, so ownership is no longer provable and
 * these tests describe what is left: one account per number, entries that are
 * well-formed, and a release valve so a typo does not burn a real number.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection } from 'firebase/firestore';
import { makeTestEnv, seed, TENANT, LANDLORD } from './helpers';

let env: RulesTestEnvironment;

beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(env); });

/** The number already registered by the seeded TENANT. */
const TAKEN = '+254712345678';
/** Nobody has this one. */
const FREE = '+254733999888';

const anon = () => env.unauthenticatedContext().firestore();
/** Signed in the way email/password signs people in: no phone_number claim. */
const asUser = (uid: string) => env.authenticatedContext(uid).firestore();

async function seedIndex(phone: string, uid: string): Promise<void> {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'phoneIndex', phone), { uid });
  });
}

describe('phoneIndex: reading', () => {
  it('lets an anonymous visitor look up one number, which is what registration does', async () => {
    await seedIndex(TAKEN, TENANT);
    const snap = await assertSucceeds(getDoc(doc(anon(), 'phoneIndex', TAKEN)));
    expect(snap.exists()).toBe(true);
  });

  it('answers "free" for a number nobody has claimed', async () => {
    const snap = await assertSucceeds(getDoc(doc(anon(), 'phoneIndex', FREE)));
    expect(snap.exists()).toBe(false);
  });

  it('refuses to enumerate the collection, so it is not a directory of numbers', async () => {
    await assertFails(getDocs(collection(anon(), 'phoneIndex')));
  });
});

describe('phoneIndex: claiming a number', () => {
  it('lets a signed-in user claim a free number for themselves', async () => {
    await assertSucceeds(
      setDoc(doc(asUser('uid-new'), 'phoneIndex', FREE), { uid: 'uid-new' })
    );
  });

  it('refuses an entry pointed at somebody else, which would be the takeover', async () => {
    await assertFails(
      setDoc(doc(asUser('uid-new'), 'phoneIndex', FREE), { uid: LANDLORD })
    );
  });

  it('refuses an anonymous claim', async () => {
    await assertFails(
      setDoc(doc(anon(), 'phoneIndex', FREE), { uid: 'uid-new' })
    );
  });

  it('refuses a number already claimed, which is what makes it unique', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(
      setDoc(doc(asUser('uid-thief'), 'phoneIndex', TAKEN), { uid: 'uid-thief' })
    );
  });

  it('refuses extra fields, so the entry cannot smuggle a role', async () => {
    await assertFails(
      setDoc(doc(asUser('uid-new'), 'phoneIndex', FREE), { uid: 'uid-new', role: 'admin' })
    );
  });

  it('refuses a document id that is not a Kenyan number, now that no claim vouches for it', async () => {
    await assertFails(
      setDoc(doc(asUser('uid-new'), 'phoneIndex', 'not-a-number'), { uid: 'uid-new' })
    );
  });

  it('refuses a number with the wrong prefix', async () => {
    await assertFails(
      setDoc(doc(asUser('uid-new'), 'phoneIndex', '+254312345678'), { uid: 'uid-new' })
    );
  });
});

describe('phoneIndex: releasing and repointing', () => {
  it('lets the holder release their own entry, so a typo is fixable', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertSucceeds(deleteDoc(doc(asUser(TENANT), 'phoneIndex', TAKEN)));
  });

  it('refuses to let anybody else release it', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(deleteDoc(doc(asUser(LANDLORD), 'phoneIndex', TAKEN)));
  });

  it('refuses to repoint an entry, which is the takeover delete-then-create cannot do', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(
      updateDoc(doc(asUser(TENANT), 'phoneIndex', TAKEN), { uid: 'uid-someone-else' })
    );
  });
});
