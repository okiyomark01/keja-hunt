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

/**
 * A signed-in caller, carrying no phone_number claim.
 *
 * That claim came from an SMS the project no longer pays to send, and the
 * phoneIndex rules no longer read it. Authenticating without one is what these
 * tests are really checking: under the old rule every write below would fail.
 */
const asUser = (uid: string) =>
  env.authenticatedContext(uid).firestore() as unknown as Firestore;

/**
 * What createUser reads off the signed-in Firebase user.
 *
 * No phoneNumber: the credential is an email/password one and never carries a
 * number. It comes from the draft now.
 */
const identity = (uid: string) => ({
  uid,
  email: null,
  photoURL: null,
});

const draftFor = (phone: string) => ({
  name: 'Amina Njeri',
  phone,
  email: 'amina@example.co.ke',
  role: 'tenant' as const,
});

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
    await createUser(identity(NEW_UID), draftFor(NEW_PHONE), asUser(NEW_UID));

    expect(await readRaw(['users', NEW_UID])).toMatchObject({
      uid: NEW_UID, name: 'Amina Njeri', role: 'tenant', phone: NEW_PHONE,
    });
    expect(await readRaw(['phoneIndex', NEW_PHONE])).toEqual({ uid: NEW_UID });
  });

  it('leaves the number findable, so the next sign-in attempt is let through', async () => {
    await createUser(identity(NEW_UID), draftFor(NEW_PHONE), asUser(NEW_UID));
    expect(await isPhoneRegistered(NEW_PHONE, anon())).toBe(true);
  });

  it('writes no profile at all when the number is already claimed', async () => {
    // The failure this guards against: a half-committed registration that
    // leaves a profile whose number points at somebody else's account.
    await seedIndex(TAKEN_PHONE, TENANT);

    // Specifically the rules refusing the claim — a looser assertion here
    // passes for any failure at all, including the batch never being sent.
    await expect(
      createUser(identity(NEW_UID), draftFor(TAKEN_PHONE), asUser(NEW_UID))
    ).rejects.toThrow(/permission/i);

    expect(await readRaw(['users', NEW_UID])).toBeNull();
    expect(await readRaw(['phoneIndex', TAKEN_PHONE])).toEqual({ uid: TENANT });
  });

  it('still refuses a second profile at a uid that already has one', async () => {
    await expect(
      createUser(identity(TENANT), draftFor(TAKEN_PHONE), asUser(TENANT))
    ).rejects.toThrow(/already has an account/);
  });

  it('refuses a malformed number rather than writing a profile nobody can sign into', async () => {
    // Nothing verifies the number any more, so a typo reaches this function.
    // The id it would produce fails the rules' E164 pattern, and a profile
    // with no index entry is one nobody can ever be found by.
    await expect(
      createUser(identity(NEW_UID), draftFor('0712'), asUser(NEW_UID))
    ).rejects.toThrow(/phone number/i);

    expect(await readRaw(['users', NEW_UID])).toBeNull();
  });

  it('normalises the number, so 0712… and +254712… are one account', async () => {
    await createUser(identity(NEW_UID), draftFor('0733 999 888'), asUser(NEW_UID));

    expect(await readRaw(['users', NEW_UID])).toMatchObject({ phone: NEW_PHONE });
    expect(await readRaw(['phoneIndex', NEW_PHONE])).toEqual({ uid: NEW_UID });
  });

  it('keeps the synthetic sign-in address out of the profile', async () => {
    // fbUser.email is 254…@users.keja-hunt.app on every account. Copying it
    // into the profile would put it on screen, where it means nothing.
    const withSynthetic = { ...identity(NEW_UID), email: '254733999888@users.keja-hunt.app' };
    await createUser(withSynthetic, { ...draftFor(NEW_PHONE), email: null }, asUser(NEW_UID));

    expect(await readRaw(['users', NEW_UID])).toMatchObject({ email: null });
  });

  it('still refuses a self-awarded admin role', async () => {
    await expect(
      createUser(identity(NEW_UID), { ...draftFor(NEW_PHONE), role: 'admin' }, asUser(NEW_UID))
    ).rejects.toThrow(/Admin accounts/);
  });
});
