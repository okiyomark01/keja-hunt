/**
 * The users service against a real emulator and the real rules.
 *
 * These are not unit tests with a stubbed Firestore on purpose. The claim
 * worth proving is that registering somebody writes the profile and claims
 * their number *together* — and atomicity is a property of the database, so a
 * fake would only prove the code calls a function named `writeBatch`.
 */
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { makeTestEnv, seed, TENANT } from './helpers';
import { createUser, isPhoneRegistered } from '../src/services/firebase/users';

let env: RulesTestEnvironment;

beforeAll(async () => { env = await makeTestEnv(); });
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); await seed(env); });

const NEW_UID = 'uid-newcomer';
const NEW_PHONE = '+254733999888';
/** Already spoken for by the time the newcomer tries to claim it. */
const TAKEN_PHONE = '+254712345678';

const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

const asPhone = (uid: string, phone: string) =>
  env.authenticatedContext(uid, { phone_number: phone }).firestore() as unknown as Firestore;

/** What createUser reads off the signed-in Firebase user. */
const identity = (uid: string, phone: string) => ({
  uid,
  phoneNumber: phone,
  email: null,
  photoURL: null,
});

const draft = { name: 'Amina Njeri', email: 'amina@example.co.ke', role: 'tenant' as const };

async function seedIndex(phone: string, uid: string): Promise<void> {
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), 'phoneIndex', phone), { uid });
  });
}

/** Reads past the rules, to see what actually landed. */
async function readRaw(path: [string, string]): Promise<Record<string, unknown> | null> {
  let data: Record<string, unknown> | null = null;
  await env.withSecurityRulesDisabled(async ctx => {
    const snap = await getDoc(doc(ctx.firestore(), path[0], path[1]));
    data = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  });
  return data;
}

describe('isPhoneRegistered', () => {
  it('says no for a number nobody has registered', async () => {
    expect(await isPhoneRegistered(NEW_PHONE, anon())).toBe(false);
  });

  it('says yes for a number that has an account', async () => {
    await seedIndex(TAKEN_PHONE, TENANT);
    expect(await isPhoneRegistered(TAKEN_PHONE, anon())).toBe(true);
  });

  it('answers for a caller who is not signed in, which is the only caller it has', async () => {
    // The login screen asks this before anyone has authenticated. If it ever
    // needs a session, the feature does not work at all.
    await seedIndex(TAKEN_PHONE, TENANT);
    expect(await isPhoneRegistered(TAKEN_PHONE, anon())).toBe(true);
    expect(await isPhoneRegistered(NEW_PHONE, anon())).toBe(false);
  });
});

describe('createUser', () => {
  it('writes the profile and claims the number in one commit', async () => {
    await createUser(identity(NEW_UID, NEW_PHONE), draft, asPhone(NEW_UID, NEW_PHONE));

    expect(await readRaw(['users', NEW_UID])).toMatchObject({
      uid: NEW_UID, name: 'Amina Njeri', role: 'tenant', phone: NEW_PHONE,
    });
    expect(await readRaw(['phoneIndex', NEW_PHONE])).toEqual({ uid: NEW_UID });
  });

  it('leaves the number findable, so the next sign-in attempt is let through', async () => {
    await createUser(identity(NEW_UID, NEW_PHONE), draft, asPhone(NEW_UID, NEW_PHONE));
    expect(await isPhoneRegistered(NEW_PHONE, anon())).toBe(true);
  });

  it('writes no profile at all when the number is already claimed', async () => {
    // The failure this guards against: a half-committed registration that
    // leaves a profile whose number points at somebody else's account.
    await seedIndex(TAKEN_PHONE, TENANT);

    // Specifically the rules refusing the claim — a looser assertion here
    // passes for any failure at all, including the batch never being sent.
    await expect(
      createUser(identity(NEW_UID, TAKEN_PHONE), draft, asPhone(NEW_UID, TAKEN_PHONE))
    ).rejects.toThrow(/permission/i);

    expect(await readRaw(['users', NEW_UID])).toBeNull();
    expect(await readRaw(['phoneIndex', TAKEN_PHONE])).toEqual({ uid: TENANT });
  });

  it('still refuses a second profile at a uid that already has one', async () => {
    await expect(
      createUser(identity(TENANT, TAKEN_PHONE), draft, asPhone(TENANT, TAKEN_PHONE))
    ).rejects.toThrow(/already has an account/);
  });

  it('refuses an account with no verified number, which would be unfindable at sign-in', async () => {
    // Phone is the only door in, so this should not be reachable — but a
    // profile written without an index entry is one nobody can ever sign in
    // to, and failing loudly beats creating it.
    await expect(
      createUser({ ...identity(NEW_UID, NEW_PHONE), phoneNumber: null }, draft, asPhone(NEW_UID, NEW_PHONE))
    ).rejects.toThrow(/phone/i);

    expect(await readRaw(['users', NEW_UID])).toBeNull();
  });

  it('still refuses a self-awarded admin role', async () => {
    await expect(
      createUser(identity(NEW_UID, NEW_PHONE), { ...draft, role: 'admin' }, asPhone(NEW_UID, NEW_PHONE))
    ).rejects.toThrow(/Admin accounts/);
  });
});
