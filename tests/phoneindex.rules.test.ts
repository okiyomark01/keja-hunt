/**
 * The phoneIndex collection exists for one question, asked by someone who is
 * not signed in yet: "does this number already have an account?"
 *
 * The login screen has to answer it *before* spending an SMS, and at that
 * moment the caller is anonymous — so unlike users/, this collection is
 * readable by everybody. That makes its write rules the whole security story:
 * an entry claims a phone number, and claiming a number you have not verified
 * would let you point somebody else's number at your own uid.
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

/**
 * Signed in the way phone auth signs people in: the token carries the number
 * Firebase verified. The rules trust that claim and nothing else.
 */
const asPhone = (uid: string, phone: string) =>
  env.authenticatedContext(uid, { phone_number: phone }).firestore();

/** Seeds an index entry with rules off, the way the backfill script would. */
async function seedIndex(phone: string, uid: string): Promise<void> {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'phoneIndex', phone), { uid });
  });
}

describe('phoneIndex: reading', () => {
  it('lets an anonymous visitor look up one number, which is what the login screen does', async () => {
    await seedIndex(TAKEN, TENANT);
    const snap = await assertSucceeds(getDoc(doc(anon(), 'phoneIndex', TAKEN)));
    expect(snap.exists()).toBe(true);
  });

  it('answers "no account" for an unregistered number without erroring', async () => {
    const snap = await assertSucceeds(getDoc(doc(anon(), 'phoneIndex', FREE)));
    expect(snap.exists()).toBe(false);
  });

  it('refuses to list the collection, so the index cannot be scraped for numbers', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(getDocs(collection(anon(), 'phoneIndex')));
  });

  it('refuses to list it for a signed-in user too — members have no more right to the directory', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(getDocs(collection(asPhone(TENANT, TAKEN), 'phoneIndex')));
  });
});

describe('phoneIndex: claiming a number', () => {
  it('lets someone claim the number their token says they verified', async () => {
    await assertSucceeds(
      setDoc(doc(asPhone('uid-new', FREE), 'phoneIndex', FREE), { uid: 'uid-new' })
    );
  });

  it('refuses a number the token has not verified', async () => {
    await assertFails(
      setDoc(doc(asPhone('uid-new', FREE), 'phoneIndex', '+254733111222'), { uid: 'uid-new' })
    );
  });

  it('refuses an entry pointed at somebody else\'s uid', async () => {
    await assertFails(
      setDoc(doc(asPhone('uid-new', FREE), 'phoneIndex', FREE), { uid: LANDLORD })
    );
  });

  it('refuses an anonymous claim', async () => {
    await assertFails(
      setDoc(doc(anon(), 'phoneIndex', FREE), { uid: 'uid-new' })
    );
  });

  it('refuses to overwrite a number that is already registered', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(
      setDoc(doc(asPhone('uid-thief', TAKEN), 'phoneIndex', TAKEN), { uid: 'uid-thief' })
    );
  });

  it('refuses extra fields, so the entry stays a uid pointer and not a profile', async () => {
    await assertFails(
      setDoc(doc(asPhone('uid-new', FREE), 'phoneIndex', FREE), { uid: 'uid-new', role: 'admin' })
    );
  });
});

describe('phoneIndex: changing an entry', () => {
  it('refuses an update, even by the owner', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(
      updateDoc(doc(asPhone(TENANT, TAKEN), 'phoneIndex', TAKEN), { uid: 'uid-someone-else' })
    );
  });

  it('refuses a delete, so a number cannot be freed up and re-claimed', async () => {
    await seedIndex(TAKEN, TENANT);
    await assertFails(deleteDoc(doc(asPhone(TENANT, TAKEN), 'phoneIndex', TAKEN)));
  });
});
