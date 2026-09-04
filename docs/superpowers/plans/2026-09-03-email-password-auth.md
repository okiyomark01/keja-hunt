> **Superseded after Task 3.** Tasks 1-3 were executed as written. The
> identifier then changed from email to phone, and the spec was rewritten
> around it; Tasks 4-12 below still describe the email design and were **not**
> followed. The work they covered was completed directly against the revised
> spec, plus an admin API the plan never anticipated. Read
> `docs/superpowers/specs/2026-09-03-email-password-auth-design.md` for what
> was actually built. This file is kept for the Task 1-3 record.

# Email & Password Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace phone-OTP sign-in with email and password, so keja-hunt works on the Firebase Spark plan with billing disabled.

**Architecture:** Firebase's native email/password provider replaces `signInWithPhoneNumber` and all reCAPTCHA machinery. Phone survives as a required but unverified profile field, with `phoneIndex` keeping one-account-per-number under a rule that no longer needs a `phone_number` token claim. Registration is one form performing two non-atomic writes (credential, then profile); the pre-existing `incomplete` auth state is the recovery net when the second fails.

**Tech Stack:** React 19 + TypeScript + Vite, Firebase Web SDK v10 (`firebase/auth`, `firebase/firestore`), `firebase-admin` for scripts, Vitest + `@firebase/rules-unit-testing` against the Firebase emulators.

**Spec:** `docs/superpowers/specs/2026-09-03-email-password-auth-design.md`

## Global Constraints

- **Nothing may require the Blaze plan.** No Cloud Functions, no phone SMS. Email/password, verification emails and reset emails are all free on Spark.
- **Minimum password length is 8** (`MIN_PASSWORD_LENGTH`). Firebase's own floor is 6; 8 is the app's.
- **Phone format is Kenyan E164:** `+254` followed by 9 digits beginning `1` or `7`. Regex `^\+254[17][0-9]{8}$`. `toE164` in `src/services/firebase/auth.ts` is the single source of truth and does not change.
- **`emailVerified` (Firebase) and `UserDoc.verified` (admin trust badge) are different things.** Never name a Firebase email flag `verified`.
- **Credential failures share one message.** `auth/user-not-found`, `auth/wrong-password` and `auth/invalid-credential` all map to `'Email or password is incorrect.'` — distinguishing them is an email-enumeration oracle.
- **The build stays green after every task.** Tasks 2–7 are additive; Task 8 is where the old OTP surface is deleted, once nothing references it.
- **Tests run against emulators:** `npm test` wraps vitest in `firebase emulators:exec --only firestore,storage`. Typecheck is `npm run lint` (`tsc --noEmit`).
- **No task touches the live Firebase project.** Enabling the provider, wiping data and deploying rules are operator steps, listed in the spec's Rollout section.

---

### Task 1: `phoneIndex` rules without the token claim

The current create rule requires `e164 == request.auth.token.phone_number`. Email/password issues no such claim, so every write to this collection would fail forever. This task makes the rule satisfiable and lets an owner release their own entry.

**Files:**
- Modify: `firestore.rules:116-140`
- Test: `tests/phoneindex.rules.test.ts` (rewrite)

**Interfaces:**
- Consumes: nothing.
- Produces: the rule contract every later task writes against — `create` requires `request.resource.data == {uid: <caller uid>}` and a well-formed E164 document id; `delete` requires `resource.data.uid == <caller uid>`; `update` is always denied.

- [ ] **Step 1: Rewrite the rules test**

Replace the whole of `tests/phoneindex.rules.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx firebase emulators:exec --only firestore,storage "npx vitest run tests/phoneindex.rules.test.ts"`
Expected: FAIL. The claim tests fail because the old rule demands a `phone_number` claim that `asUser` does not supply; the release test fails because `allow delete: if false`.

- [ ] **Step 3: Replace the rules block**

In `firestore.rules`, replace the entire `match /phoneIndex/{e164} { ... }` block (lines 116–140) with:

```
    match /phoneIndex/{e164} {
      allow get: if true;
      allow list: if false;

      /*
       * The old rule pinned this document id to request.auth.token.phone_number
       * — Firebase's own claim, filled from the number it had just sent a code
       * to. That was the ownership proof, and email/password does not issue it.
       * Nothing can replace it: proof came from an SMS we no longer pay to send.
       *
       * What is left is a uniqueness guard. The regex does the job the claim
       * used to do for well-formedness — without it the id is attacker-chosen
       * free text — but it cannot prove the number is yours. A signed-in user
       * can squat an unclaimed number. That is accepted: the squatter cannot
       * receive calls on it and cannot attach it to another account, whereas
       * the alternative burns a real number on any typo.
       */
      allow create: if signedIn()
        && request.resource.data.uid == uid()
        && request.resource.data.keys().hasOnly(['uid'])
        && e164.matches('^\\+254[17][0-9]{8}$');

      /*
       * Release, by the holder only. Under the old rule an entry was permanent,
       * which was right while Firebase vouched for the number. Unverified, it
       * is a trap: a mistyped number would be unusable forever, and the person
       * whose number it really is would be told it was taken.
       */
      allow delete: if signedIn() && resource.data.uid == uid();

      // Repointing an entry at another uid is the takeover this collection
      // exists to prevent. Changing a number is delete-then-create, each half
      // authorised against the caller.
      allow update: if false;
    }
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx firebase emulators:exec --only firestore,storage "npx vitest run tests/phoneindex.rules.test.ts"`
Expected: PASS, all 13 tests.

- [ ] **Step 5: Run the full suite to check nothing else depended on the old rule**

Run: `npm test`
Expected: PASS except `tests/users.service.test.ts`, which still signs in with a `phone_number` claim and is rewritten in Task 4. Note which of its tests fail; do not fix them here.

- [ ] **Step 6: Commit**

```bash
git add firestore.rules tests/phoneindex.rules.test.ts
git commit -m "Drop the phoneIndex ownership check that only SMS could satisfy"
```

---

### Task 2: Email and password credential functions

Adds the new sign-in surface to `auth.ts` without removing the OTP surface, so the build stays green.

**Files:**
- Modify: `src/services/firebase/auth.ts`
- Create: `tests/auth.unit.test.ts`

**Interfaces:**
- Consumes: `getAuthOrThrow` from `./app`, `toE164` (already in this file).
- Produces: `MIN_PASSWORD_LENGTH: number`, `normalizeEmail(raw: string): string`, `validatePassword(password: string): string | null`, `registerWithEmail(email: string, password: string): Promise<FirebaseUser>`, `signInWithEmail(email: string, password: string): Promise<FirebaseUser>`, `sendVerificationEmail(user: FirebaseUser): Promise<void>`, `sendPasswordReset(email: string): Promise<void>`.

- [ ] **Step 1: Write the failing test**

Create `tests/auth.unit.test.ts`:

```ts
/**
 * The two pure helpers guarding the email/password door.
 *
 * Neither talks to Firebase, and both are the kind of thing that looks
 * obviously correct and is not: an address that differs only in case would
 * otherwise become a second account its owner cannot see.
 */
import { describe, it, expect } from 'vitest';
import {
  normalizeEmail, validatePassword, MIN_PASSWORD_LENGTH,
} from '../src/services/firebase/auth';

describe('normalizeEmail', () => {
  it('lowercases, so Mark@Example.com and mark@example.com are one account', () => {
    expect(normalizeEmail('Mark@Example.com')).toBe('mark@example.com');
  });

  it('trims the whitespace a phone keyboard adds after autocomplete', () => {
    expect(normalizeEmail('  mark@example.com ')).toBe('mark@example.com');
  });

  it('leaves an already-clean address alone', () => {
    expect(normalizeEmail('mark@example.com')).toBe('mark@example.com');
  });
});

describe('validatePassword', () => {
  it('accepts a password at the minimum length', () => {
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it('rejects one character short, and says the number', () => {
    const msg = validatePassword('a'.repeat(MIN_PASSWORD_LENGTH - 1));
    expect(msg).toMatch(new RegExp(String(MIN_PASSWORD_LENGTH)));
  });

  it('rejects an empty password with its own message rather than a length complaint', () => {
    expect(validatePassword('')).toMatch(/enter a password/i);
  });

  it('holds the floor at 8 — Firebase accepts 6, this app does not', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/auth.unit.test.ts`
Expected: FAIL — `normalizeEmail is not a function` / no export named `MIN_PASSWORD_LENGTH`.

- [ ] **Step 3: Add the implementation**

In `src/services/firebase/auth.ts`, extend the import from `firebase/auth`:

```ts
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut as fbSignOut,
  onAuthStateChanged,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
```

Then append to the end of the file, above the final `export type` line:

```ts
/**
 * The app's own floor. Firebase rejects anything under 6 regardless; 8 is
 * short enough to be usable and long enough to be worth having, and matches
 * the MIN_LENGTH the retired PasswordCard used.
 */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Firebase preserves the case of an address it stores but matches
 * case-insensitively when signing in. Left alone, that asymmetry produces an
 * account somebody cannot log into and cannot see why. Normalising once, at
 * the edge, is what keeps one address one account.
 */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Returns the sentence to show, or null when the password is acceptable. */
export function validatePassword(password: string): string | null {
  if (!password) return 'Enter a password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

/**
 * Creates the credential. Note what this does *not* do: write a profile. That
 * is a second, separate operation, and the gap between them is why
 * AuthStatus still has an 'incomplete' state.
 */
export async function registerWithEmail(email: string, password: string): Promise<FirebaseUser> {
  const cred = await createUserWithEmailAndPassword(
    getAuthOrThrow(), normalizeEmail(email), password
  );
  return cred.user;
}

/**
 * Signs in an existing account, and only an existing account — unlike the
 * phone flow it replaces, this never creates one. That is why the app no
 * longer has to record which door somebody came through.
 */
export async function signInWithEmail(email: string, password: string): Promise<FirebaseUser> {
  const cred = await signInWithEmailAndPassword(
    getAuthOrThrow(), normalizeEmail(email), password
  );
  return cred.user;
}

export async function sendVerificationEmail(user: FirebaseUser): Promise<void> {
  await sendEmailVerification(user);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getAuthOrThrow(), normalizeEmail(email));
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/auth.unit.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Typecheck**

Run: `npm run lint`
Expected: no errors. Nothing was removed, so every existing caller still compiles.

- [ ] **Step 6: Commit**

```bash
git add src/services/firebase/auth.ts tests/auth.unit.test.ts
git commit -m "Add email and password credential functions alongside the OTP ones"
```

---

### Task 3: Error messages for the new door

**Files:**
- Modify: `src/services/firebase/errors.ts`
- Test: `tests/errors.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `friendlyError` handling the email/password codes; unchanged signature.

- [ ] **Step 1: Update the test**

In `tests/errors.test.ts`, delete these three existing tests, whose codes are now unreachable:
- `'tells the operator about SMS region policy, not to "use your phone" — the phone IS what failed'`
- `'still reports a genuinely disabled provider for the same code'`
- `'explains a failed security check rather than showing the raw code'`

Change the `auth/operation-not-allowed` test to expect the email wording:

```ts
  it('explains a provider that is not switched on, rather than showing the code', () => {
    const msg = friendlyError({ code: 'auth/operation-not-allowed' });
    expect(msg).toMatch(/email sign-in is not enabled/i);
    expect(msg).not.toMatch(/auth\//);
  });
```

Then append this block:

```ts
describe('friendlyError: email and password', () => {
  it('tells somebody the address is taken, and where to go instead', () => {
    const msg = friendlyError({ code: 'auth/email-already-in-use' });
    expect(msg).toMatch(/already has an account/i);
    expect(msg).toMatch(/log in/i);
  });

  it('names the length when the password is too short', () => {
    expect(friendlyError({ code: 'auth/weak-password' })).toMatch(/8 characters/);
  });

  it('rejects a malformed address without showing the code', () => {
    const msg = friendlyError({ code: 'auth/invalid-email' });
    expect(msg).toMatch(/email address/i);
    expect(msg).not.toMatch(/auth\//);
  });

  /*
   * The three codes below are the same event as far as a user is concerned and
   * must stay indistinguishable: separate messages would tell an attacker
   * which addresses have accounts. Recent Firebase projects collapse the first
   * two into invalid-credential anyway, so mapping all three keeps the message
   * stable whether or not email-enumeration protection is on.
   */
  it.each([
    'auth/user-not-found',
    'auth/wrong-password',
    'auth/invalid-credential',
  ])('gives %s the same message, so it cannot be used to enumerate accounts', (code) => {
    expect(friendlyError({ code })).toBe('Email or password is incorrect.');
  });

  it('no longer claims SMS is unavailable — there is no SMS', () => {
    const msg = friendlyError({ code: 'auth/billing-not-enabled' });
    expect(msg).not.toMatch(/SMS/i);
    expect(msg).toMatch(/auth\/billing-not-enabled/);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/errors.test.ts`
Expected: FAIL — the new codes fall through to the unmapped fallback, and `operation-not-allowed` still says "Phone sign-in".

- [ ] **Step 3: Rewrite the map**

In `src/services/firebase/errors.ts`, above `const MESSAGES`, add:

```ts
/**
 * One message for every way a sign-in can be wrong.
 *
 * Firebase distinguishes "no such account" from "wrong password", and saying
 * so out loud turns the login form into a tool for discovering which email
 * addresses have accounts here. Newer projects return invalid-credential for
 * both cases with email-enumeration protection on; mapping all three keeps
 * what the user reads identical either way.
 */
const BAD_CREDENTIALS = 'Email or password is incorrect.';
```

Replace the `MESSAGES` object with:

```ts
const MESSAGES: Record<string, string> = {
  'auth/user-not-found': BAD_CREDENTIALS,
  'auth/wrong-password': BAD_CREDENTIALS,
  'auth/invalid-credential': BAD_CREDENTIALS,
  'auth/missing-password': 'Enter your password.',
  'auth/email-already-in-use':
    'That email already has an account. Log in instead, or use a different address.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/weak-password': 'That password is too short. Use at least 8 characters.',
  // Still validated: phone remains a required profile field, it is simply no
  // longer what signs anybody in.
  'auth/invalid-phone-number': 'That phone number does not look right. Use the format 0712 345 678.',
  'auth/too-many-requests':
    'Too many attempts from this device. Firebase has blocked it for a while — ' +
    'wait 15–60 minutes, or try from a different network.',
  // Raised when the provider is not switched on for the project. After the
  // move off SMS this means Email/Password is still disabled in the console.
  'auth/operation-not-allowed':
    'Email sign-in is not enabled for this project yet.',
  'auth/unauthorized-domain':
    'This site is not on the project\'s authorised domains, so sign-in is blocked here.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'keja/phone-taken': 'That phone number is already on another account.',
  'permission-denied': 'You do not have permission to do that.',
  'unavailable': 'Cannot reach the server right now. Check your connection.',
  'not-found': 'That record no longer exists.',
  'resource-exhausted': 'The service is busy. Try again shortly.',
};
```

Delete the entire `auth/operation-not-allowed` region special-case `if` block and its comment from `friendlyError` — the SMS region policy no longer governs anything reachable. Leave the rest of the function, including the unmapped-code fallback and its comment, untouched.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/errors.test.ts`
Expected: PASS.

- [ ] **Step 5: Typecheck**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/services/firebase/errors.ts tests/errors.test.ts
git commit -m "Map the email and password error codes; retire the SMS ones"
```

---

### Task 4: Phone moves from token claim to form field

`createUser` reads the number off `fbUser.phoneNumber` today. There is no such value now, so it comes from the draft. Changing a number afterwards has to move the index entry with it, which is a batch, which is why it gets its own function rather than a branch inside `updateUser`.

**Files:**
- Modify: `src/services/firebase/users.ts`
- Test: `tests/users.service.test.ts` (rewrite)

**Interfaces:**
- Consumes: `toE164` from `./auth`; the Task 1 rule contract.
- Produces: `ProfileDraft` = `{ name: string; email: string | null; phone: string; role: UserRole }`; `ProfileIdentity` = `Pick<FirebaseUser, 'uid' | 'email' | 'photoURL'>`; `EditableProfile` = `Partial<Pick<UserDoc, 'name' | 'email' | 'photoURL'>>` (**`phone` removed**); `changePhone(uid: string, rawPhone: string, db?: Firestore): Promise<void>`; `isPhoneRegistered` and `createUser` keep their names and parameter order.

- [ ] **Step 1: Rewrite the service test**

Replace `tests/users.service.test.ts` from the `const NEW_UID` line downward, keeping the file's header comment and imports block, with:

```ts
const NEW_UID = 'uid-newcomer';
const NEW_PHONE = '+254733999888';
/** Already spoken for by the seeded TENANT. */
const TAKEN_PHONE = '+254712345678';

const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;

/** Signed in the way email/password signs people in: no phone_number claim. */
const asUser = (uid: string) =>
  env.authenticatedContext(uid).firestore() as unknown as Firestore;

/** What createUser now reads off the signed-in Firebase user — no phone. */
const identity = (uid: string) => ({
  uid,
  email: `${uid}@example.co.ke`,
  photoURL: null,
});

const draft = {
  name: 'Amina Njeri',
  email: 'amina@example.co.ke',
  phone: NEW_PHONE,
  role: 'tenant' as const,
};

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

  it('says yes once the number is claimed', async () => {
    await seedIndex(TAKEN_PHONE, TENANT);
    expect(await isPhoneRegistered(TAKEN_PHONE, anon())).toBe(true);
  });
});

describe('createUser', () => {
  it('writes the profile and claims the number together', async () => {
    const db = asUser(NEW_UID);
    await createUser(identity(NEW_UID), draft, db);

    const profile = await readRaw(['users', NEW_UID]);
    expect(profile).toMatchObject({
      uid: NEW_UID, name: 'Amina Njeri', phone: NEW_PHONE, role: 'tenant',
    });
    expect(await readRaw(['phoneIndex', NEW_PHONE])).toEqual({ uid: NEW_UID });
  });

  it('takes the number from the form, because no token carries one any more', async () => {
    const db = asUser(NEW_UID);
    // Typed the local way; stored the canonical way.
    await createUser(identity(NEW_UID), { ...draft, phone: '0733 999 888' }, db);
    expect(await readRaw(['users', NEW_UID])).toMatchObject({ phone: NEW_PHONE });
  });

  it('refuses a number that is not a Kenyan mobile, before anything is written', async () => {
    const db = asUser(NEW_UID);
    await expect(createUser(identity(NEW_UID), { ...draft, phone: '12345' }, db))
      .rejects.toMatchObject({ code: 'auth/invalid-phone-number' });
    expect(await readRaw(['users', NEW_UID])).toBeNull();
  });

  it('leaves nothing behind when the number is already claimed', async () => {
    await seedIndex(TAKEN_PHONE, TENANT);
    const db = asUser(NEW_UID);

    await expect(createUser(identity(NEW_UID), { ...draft, phone: TAKEN_PHONE }, db))
      .rejects.toThrow();

    // The batch is what guarantees this: no profile without an index entry.
    expect(await readRaw(['users', NEW_UID])).toBeNull();
    expect(await readRaw(['phoneIndex', TAKEN_PHONE])).toEqual({ uid: TENANT });
  });

  it('refuses to overwrite a profile that already exists', async () => {
    await expect(createUser(identity(TENANT), draft, asUser(TENANT)))
      .rejects.toMatchObject({ code: 'keja/already-registered' });
  });

  it('refuses to create an admin, which is assigned in the console', async () => {
    await expect(
      createUser(identity(NEW_UID), { ...draft, role: 'admin' as never }, asUser(NEW_UID))
    ).rejects.toThrow(/admin/i);
  });
});

describe('changePhone', () => {
  it('moves the index entry with the profile, in one batch', async () => {
    await seedIndex(TAKEN_PHONE, TENANT);
    await changePhone(TENANT, NEW_PHONE, asUser(TENANT));

    expect(await readRaw(['users', TENANT])).toMatchObject({ phone: NEW_PHONE });
    expect(await readRaw(['phoneIndex', NEW_PHONE])).toEqual({ uid: TENANT });
    // Released, so the old number is usable by whoever actually owns it.
    expect(await readRaw(['phoneIndex', TAKEN_PHONE])).toBeNull();
  });

  it('refuses a number another account already holds', async () => {
    await seedIndex(TAKEN_PHONE, TENANT);
    await seedIndex(NEW_PHONE, 'uid-somebody-else');

    await expect(changePhone(TENANT, NEW_PHONE, asUser(TENANT)))
      .rejects.toMatchObject({ code: 'keja/phone-taken' });

    expect(await readRaw(['users', TENANT])).toMatchObject({ phone: TAKEN_PHONE });
  });

  it('does nothing when the number has not actually changed', async () => {
    await seedIndex(TAKEN_PHONE, TENANT);
    await expect(changePhone(TENANT, TAKEN_PHONE, asUser(TENANT))).resolves.toBeUndefined();
    expect(await readRaw(['phoneIndex', TAKEN_PHONE])).toEqual({ uid: TENANT });
  });

  it('refuses a malformed number', async () => {
    await expect(changePhone(TENANT, '12345', asUser(TENANT)))
      .rejects.toMatchObject({ code: 'auth/invalid-phone-number' });
  });
});
```

Update the import line at the top of that file to:

```ts
import { createUser, isPhoneRegistered, changePhone } from '../src/services/firebase/users';
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx firebase emulators:exec --only firestore,storage "npx vitest run tests/users.service.test.ts"`
Expected: FAIL — `changePhone` is not exported, and `createUser` reads `fbUser.phoneNumber`, which `identity()` no longer supplies.

- [ ] **Step 3: Update the service**

In `src/services/firebase/users.ts`, add `deleteField`-free imports — the batch only needs what is already imported — and add `toE164` to the imports:

```ts
import { toE164 } from './auth';
import type { FirebaseUser } from './auth';
```

Replace the `ProfileDraft` interface:

```ts
export interface ProfileDraft {
  name: string;
  email: string | null;
  /** As typed. Normalised to E164 here, so callers need not. */
  phone: string;
  role: UserRole;
}
```

Replace `ProfileIdentity`:

```ts
/**
 * What createUser needs about the signed-in Firebase user.
 *
 * `phoneNumber` is gone: email/password issues no verified number, so the
 * phone arrives in the draft from the registration form instead.
 */
export type ProfileIdentity = Pick<FirebaseUser, 'uid' | 'email' | 'photoURL'>;
```

Inside `createUser`, replace the `if (!fbUser.phoneNumber)` guard with:

```ts
  /*
   * The number is no longer vouched for by anything — it arrives as typed
   * text. Normalising here rather than at the call site is what keeps the
   * profile and its phoneIndex entry keyed on the same string.
   */
  const e164 = toE164(draft.phone);
  if (!e164) {
    throw Object.assign(
      new Error('Enter a Kenyan mobile number, e.g. 0712 345 678.'),
      { code: 'auth/invalid-phone-number' }
    );
  }
```

Change the two lines in the batch that referenced the token:

```ts
    phone: e164,
```

```ts
  batch.set(phoneRef(db, e164), { uid: fbUser.uid });
```

Replace `EditableProfile` and drop the phone branch from `updateUser`:

```ts
/**
 * The only fields a user may change with a plain update.
 *
 * `phone` is absent deliberately: changing it has to move the phoneIndex entry
 * too, which is a batch across two documents. That is changePhone's job.
 */
export type EditableProfile = Partial<Pick<UserDoc, 'name' | 'email' | 'photoURL'>>;
```

In `updateUser`, delete the line `if (patch.phone !== undefined) clean.phone = patch.phone || null;`.

Append:

```ts
/**
 * Changes the account's number, moving its index entry in the same batch.
 *
 * Two documents describe one fact, and either half alone is a bug: a profile
 * whose number nobody holds lets a second account claim it, and an orphaned
 * index entry makes a real number permanently unusable. A batch cannot
 * half-commit, so neither is reachable.
 *
 * The rules allow the delete only to the uid the entry names, which is what
 * makes this the *owner* releasing their number rather than anyone freeing
 * anyone's.
 */
export async function changePhone(
  uid: string,
  rawPhone: string,
  db: Db = getDbOrThrow()
): Promise<void> {
  const e164 = toE164(rawPhone);
  if (!e164) {
    throw Object.assign(
      new Error('Enter a Kenyan mobile number, e.g. 0712 345 678.'),
      { code: 'auth/invalid-phone-number' }
    );
  }

  const current = await getUser(uid, db);
  if (!current) throw new Error('No profile to update.');
  if (current.phone === e164) return;

  // Checked for the message, not for the guarantee — the create rule refuses a
  // document that already exists, so a race loses at the database.
  if (await isPhoneRegistered(e164, db)) {
    throw Object.assign(
      new Error('That phone number is already on another account.'),
      { code: 'keja/phone-taken' }
    );
  }

  const batch = writeBatch(db);
  if (current.phone) batch.delete(phoneRef(db, current.phone));
  batch.set(phoneRef(db, e164), { uid });
  batch.update(userRef(db, uid), { phone: e164, updatedAt: serverTimestamp() });
  await batch.commit();
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx firebase emulators:exec --only firestore,storage "npx vitest run tests/users.service.test.ts"`
Expected: PASS, 13 tests.

- [ ] **Step 5: Fix the callers so the build stays green**

`npm run lint` will now fail in two places. Fix both minimally; both are rewritten properly later.

In `src/components/views/RegisterPage.tsx`, find the object passed to `auth.completeProfile` and add a `phone` property sourced from the form's existing `phone` state:

```ts
        phone,
```

In `src/context/AppContext.tsx:1206`, `updateAccount` passes `phone` to `auth.updateProfile`, and `EditableProfile` no longer accepts it. Drop that one property for now:

```ts
      void auth.updateProfile({
        name: details.name?.trim() || undefined,
        email: details.email?.trim() || undefined,
      }).catch(err => {
```

This leaves editing a phone number inert for one task. Task 5 routes it through `changePhone`, which is the only thing that can move the index entry with it.

`src/context/AuthContext.tsx` needs no edit: `setAvatar` calls `updateUser(fbUser.uid, { photoURL })`, which is still valid.

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add src/services/firebase/users.ts tests/users.service.test.ts \
  src/components/views/RegisterPage.tsx src/context/AppContext.tsx
git commit -m "Take the phone number from the form, and move its index entry when it changes"
```

---

### Task 5: Wire the new methods into `AuthContext`

Additive: the OTP members stay until Task 8, so `LoginPage` and `RegisterPage` keep compiling.

**Files:**
- Modify: `src/context/AuthContext.tsx`

**Interfaces:**
- Consumes: Task 2's `registerWithEmail`, `signInWithEmail`, `sendVerificationEmail`, `sendPasswordReset`; Task 4's `ProfileDraft`, `changePhone`, `isPhoneRegistered`.
- Produces: on the context value — `register(email: string, password: string, draft: ProfileDraft): Promise<void>`, `signIn(email: string, password: string): Promise<void>`, `resetPassword(email: string): Promise<void>`, `resendVerification(): Promise<void>`, `changePhone(rawPhone: string): Promise<void>`, `emailVerified: boolean`, `email: string`.

- [ ] **Step 1: Extend the imports**

```ts
import {
  watchAuthState, sendOtp as fbSendOtp, confirmOtp as fbConfirmOtp,
  signOutUser, formatE164ForDisplay, toE164,
  registerWithEmail, signInWithEmail, sendVerificationEmail, sendPasswordReset,
  type ConfirmationResult, type FirebaseUser,
} from '../services/firebase/auth';
import {
  watchUser, createUser, updateUser, changePhone as fbChangePhone, isPhoneRegistered,
  type ProfileDraft, type EditableProfile,
} from '../services/firebase/users';
```

- [ ] **Step 2: Extend the interface**

Add to `AuthContextValue`, below `displayPhone`:

```ts
  /** The address the account signs in with. */
  email: string;
  /**
   * Firebase's own flag, not UserDoc.verified. That one is an admin trust
   * badge; this one only says a link in an inbox was clicked.
   */
  emailVerified: boolean;

  register: (email: string, password: string, draft: ProfileDraft) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  changePhone: (rawPhone: string) => Promise<void>;
```

- [ ] **Step 3: Implement them in the `useMemo` value**

Add alongside the existing members:

```ts
    email: profile?.email ?? fbUser?.email ?? '',
    emailVerified: fbUser?.emailVerified ?? false,

    /*
     * Registration is two writes that cannot be made atomic from a browser:
     * the credential, then the profile. A Cloud Function could join them and
     * Cloud Functions need Blaze, which is the bill this whole change exists
     * to avoid.
     *
     * So the order is chosen to make the survivable failure the likely one.
     * The number is checked first, while nothing has been created; if the
     * profile write then fails, what is left is a credential with no profile —
     * which AuthContext reports as 'incomplete' and App.tsx already routes to
     * the completion form.
     */
    register: async (email, password, draft) => {
      const e164 = toE164(draft.phone);
      if (!e164) {
        throw Object.assign(
          new Error('Enter a Kenyan mobile number, e.g. 0712 345 678.'),
          { code: 'auth/invalid-phone-number' }
        );
      }
      if (await isPhoneRegistered(e164)) {
        throw Object.assign(
          new Error('That phone number is already on another account.'),
          { code: 'keja/phone-taken' }
        );
      }

      const user = await registerWithEmail(email, password);
      await createUser(user, { ...draft, phone: e164 });

      // Deliberately not awaited and deliberately swallowed: an account whose
      // verification email did not send is still an account, and the profile
      // screen offers a resend.
      void sendVerificationEmail(user).catch(() => undefined);
    },

    signIn: async (email, password) => {
      await signInWithEmail(email, password);
      // status is not set here: the auth listener fires and decides between
      // 'incomplete' and 'ready' based on whether a profile exists.
    },

    resetPassword: async (email) => {
      await sendPasswordReset(email);
    },

    resendVerification: async () => {
      const user = fbUser ?? getAuthOrThrow().currentUser;
      if (!user) throw new Error('Sign in first.');
      await sendVerificationEmail(user);
    },

    changePhone: async (rawPhone) => {
      if (!fbUser) throw new Error('Sign in first.');
      await fbChangePhone(fbUser.uid, rawPhone);
    },
```

- [ ] **Step 4: Restore phone editing, through the batch this time**

Task 4 left `updateAccount` unable to save a phone number. Route it to `changePhone`, which is the only path that moves the index entry along with the profile.

In `src/context/AppContext.tsx:1206`, replace the `backendLive` branch of `updateAccount` with:

```ts
    if (backendLive) {
      // The server stores E.164; formatKenyanPhone produces the spaced display
      // form, so the raw value goes up and formatting happens on the way out.
      void auth.updateProfile({
        name: details.name?.trim() || undefined,
        email: details.email?.trim() || undefined,
      }).catch(err => {
        console.error('[keja-hunt] profile update failed:', err);
        addToast('Could not save', friendlyError(err), 'error');
      });

      /*
       * Separate call, deliberately. A number carries a phoneIndex entry that
       * has to move with it — delete the old, claim the new — which is a batch
       * across two documents rather than a field on this patch.
       */
      const nextPhone = details.phone?.trim();
      if (nextPhone) {
        void auth.changePhone(nextPhone).catch(err => {
          console.error('[keja-hunt] phone change failed:', err);
          addToast('Could not save', friendlyError(err), 'error');
        });
      }
      return;
```

- [ ] **Step 5: Typecheck**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 6: Run the full suite**

Run: `npm test`
Expected: PASS. `tests/backfillPhoneIndex.test.ts` still passes; it is deleted in Task 10.

- [ ] **Step 7: Verify a phone change moves the index**

Run: `npm run dev:local`. Sign in as a seeded account, change the phone number on the profile screen, and check the emulator Firestore tab: `phoneIndex` holds an entry for the new number and none for the old one.

- [ ] **Step 8: Commit**

```bash
git add src/context/AuthContext.tsx src/context/AppContext.tsx
git commit -m "Expose register, sign-in, reset and resend on the auth context"
```

---

### Task 6: `LoginPage` becomes email and password

**Files:**
- Modify: `src/components/views/LoginPage.tsx`

**Interfaces:**
- Consumes: `auth.signIn`, `auth.resetPassword` from Task 5; `friendlyError` from Task 3.
- Produces: nothing other tasks depend on.

- [ ] **Step 1: Replace the module header and state**

Delete the `OTP_LENGTH` and `RECAPTCHA_CONTAINER_ID` constants and their comments. Replace the imports and the top of the component with:

```tsx
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { Lock, Mail, ArrowRight, Sparkles, Loader2 } from 'lucide-react';

/**
 * One step: an address and a password.
 *
 * The two-step version this replaces existed because an SMS had to arrive
 * between them, and most of its code — six focus-managed boxes, a resend
 * timer, a reCAPTCHA container remounted by a changing React key after every
 * failure — was there to manage that wait. None of it survives the move to a
 * credential the browser already holds.
 */
export const LoginPage: React.FC = () => {
  const { setActivePage, addToast, backendLive, currentUser, login } = useApp();
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
```

- [ ] **Step 2: Replace the handlers**

Delete `focusBox`, every OTP handler (`handleOtpChange`, `handleOtpKeyDown`, `handleOtpPaste` or equivalently named), the resend handler, the `step`/`otpDigits`/`otpRefs`/`recaptchaNonce` state and the `useEffect` that focuses the first box. Replace the submit handler with:

```tsx
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    if (!email.trim() || !password) {
      addToast('Enter your email and password.', 'error');
      return;
    }

    // The local prototype path, unchanged: no backend, so no credential.
    if (!backendLive) {
      login();
      setActivePage('home');
      return;
    }

    setBusy(true);
    try {
      await auth.signIn(email, password);
      setActivePage('home');
    } catch (error) {
      addToast(friendlyError(error), 'error');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Always says the same thing, whether or not the address has an account.
   * Reporting "no such account" here would undo the care taken in the error
   * map to keep the login form from confirming which addresses are registered.
   */
  const handleForgotPassword = async () => {
    if (!email.trim()) {
      addToast('Enter your email address first, then tap "Forgot password?".', 'error');
      return;
    }
    setBusy(true);
    try {
      await auth.resetPassword(email);
    } catch (error) {
      // A genuine failure — offline, malformed address — is still worth saying.
      if ((error as { code?: string })?.code === 'auth/invalid-email') {
        addToast(friendlyError(error), 'error');
        setBusy(false);
        return;
      }
    }
    addToast('If that address has an account, a reset link is on its way.', 'success');
    setBusy(false);
  };
```

- [ ] **Step 3: Replace the form body**

Keep the page's existing wrapper markup, heading block, card container and footer link to registration exactly as they are — only the fields change. Replace everything between the `<form onSubmit={handleSubmit}>` tag and its close with:

```tsx
          <div className="space-y-3">
            <label className="block">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Email</span>
              <div className="relative mt-1">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Password</span>
              <div className="relative mt-1">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </label>

            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={busy}
              className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline disabled:opacity-50"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full mt-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
          >
            {busy ? (
              <><Loader2 className="w-4 h-4 animate-spin" /><span>Signing in…</span></>
            ) : (
              <><span>Log In</span><ArrowRight className="w-4 h-4" /></>
            )}
          </button>
```

Delete the `<div id={RECAPTCHA_CONTAINER_ID} key={recaptchaNonce} />` element entirely.

- [ ] **Step 4: Typecheck**

Run: `npm run lint`
Expected: no errors. If `ShieldCheck`, `Smartphone` or `Sparkles` are now unused, remove them from the import.

- [ ] **Step 5: Verify by hand against the emulator**

Run: `npm run dev:local`
Open http://localhost:5173, go to Log In, and sign in as a seeded account. Confirm: a wrong password shows "Email or password is incorrect."; a nonexistent address shows the *same* message; "Forgot password?" with an address shows the neutral confirmation. Check the emulator UI's Auth tab for the reset email link.

- [ ] **Step 6: Commit**

```bash
git add src/components/views/LoginPage.tsx
git commit -m "Sign in with an email and a password"
```

---

### Task 7: `RegisterPage` becomes one form

**Files:**
- Modify: `src/components/views/RegisterPage.tsx`

**Interfaces:**
- Consumes: `auth.register`, `auth.completeProfile`, `auth.status` from Task 5; `validatePassword`, `MIN_PASSWORD_LENGTH`, `toE164` from Task 2.
- Produces: nothing other tasks depend on.

- [ ] **Step 1: Replace the imports, state and header comment**

```tsx
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { toE164, validatePassword, MIN_PASSWORD_LENGTH } from '../../services/firebase/auth';
import { Mail, Lock, User, Smartphone, ArrowRight, Loader2 } from 'lucide-react';

/**
 * Two modes, one form.
 *
 *   registering — the normal path. Everything in one submit: there is no
 *                 round-trip to wait on any more.
 *   completing  — authenticated with no profile. Registration is a credential
 *                 write followed by a profile write and the two cannot be made
 *                 atomic from a browser, so this is where somebody lands when
 *                 the second one failed. The credential and its email already
 *                 exist; only the profile fields are asked for again.
 */
```

Inside the component, keep `const completing = backendLive && auth.status === 'incomplete';` and the existing `name`, `phone`, `role` state. Add:

```tsx
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
```

Delete the OTP state, the reCAPTCHA nonce, the `RECAPTCHA_CONTAINER_ID` constant, the OTP `useEffect`, and the `useEffect` at line ~67 that seeds `phone` from `auth.fbUser?.phoneNumber` — there is no such value now.

- [ ] **Step 2: Replace validation**

```tsx
  /** Returns the first thing wrong with the form, or null. */
  const validate = (): string | null => {
    if (!name.trim()) return 'Enter your name.';
    if (!toE164(phone)) return 'Enter a Kenyan mobile number, e.g. 0712 345 678.';

    // The credential already exists in completing mode; only the profile is missing.
    if (completing) return null;

    if (!email.trim()) return 'Enter your email address.';
    const badPassword = validatePassword(password);
    if (badPassword) return badPassword;
    if (password !== confirm) return 'Those passwords do not match.';
    return null;
  };
```

- [ ] **Step 3: Replace the submit handler**

```tsx
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const problem = validate();
    if (problem) {
      addToast(problem, 'error');
      return;
    }

    if (!backendLive) {
      login();
      setActivePage('home');
      return;
    }

    setBusy(true);
    try {
      if (completing) {
        await auth.completeProfile({ name, email: email.trim() || null, phone, role });
      } else {
        await auth.register(email, password, { name, email: email.trim(), phone, role });
      }
      setActivePage('home');
    } catch (error) {
      addToast(friendlyError(error), 'error');
    } finally {
      setBusy(false);
    }
  };
```

- [ ] **Step 4: Replace the form body**

Keep the existing wrapper, heading, role picker and footer link. Change the heading copy so it no longer promises a code: `{completing ? 'Finish setting up' : 'Create your account'}`, and the button label to `{completing ? 'Finish' : 'Create Account'}` with the busy label `{completing ? 'Saving…' : 'Creating…'}`.

Delete the `{completing && auth.intent === 'login' && (...)}` banner block entirely — `intent` is removed in Task 8, and under email/password the login form can no longer create an account, so the situation it explained cannot arise.

Add the credential fields above the existing name/phone/role fields, rendered only when not completing:

```tsx
          {!completing && (
            <>
              <label className="block">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Email</span>
                <div className="relative mt-1">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Password</span>
                <div className="relative mt-1">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Choose a password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  At least {MIN_PASSWORD_LENGTH} characters.
                </p>
              </label>

              <label className="block">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Confirm password</span>
                <div className="relative mt-1">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                    placeholder="Repeat your password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
              </label>
            </>
          )}
```

The confirm field is not decoration. A mistyped address is the one failure this design cannot recover from — password reset then has nowhere to go — and asking twice is the cheapest guard available without a verification gate.

Change the phone input's `readOnly={Boolean(auth.fbUser?.phoneNumber)}` to plain editable — remove the `readOnly` prop and the adjacent `{auth.fbUser?.phoneNumber && (...)}` hint. The number is typed now, in both modes.

Delete the reCAPTCHA container div.

- [ ] **Step 5: Typecheck**

Run: `npm run lint`
Expected: no errors. Remove any lucide imports that are now unused.

- [ ] **Step 6: Verify by hand against the emulator**

Run: `npm run dev:local`
Register a new account. Confirm: it lands on the home page signed in; the emulator Auth tab shows the new user with an email; the emulator Firestore tab shows `users/{uid}` and `phoneIndex/+254...`. Then register a second account reusing the first's number and confirm the message names the number, not a permission error.

- [ ] **Step 7: Commit**

```bash
git add src/components/views/RegisterPage.tsx
git commit -m "Register in one form instead of waiting on a code"
```

---

### Task 8: Delete the OTP surface

Nothing references it now. This is the task where the reCAPTCHA machinery and `AuthIntent` actually go.

**Files:**
- Modify: `src/services/firebase/auth.ts`, `src/context/AuthContext.tsx`

**Interfaces:**
- Consumes: nothing.
- Produces: `auth.ts` exporting only `toE164`, `formatE164ForDisplay`, `MIN_PASSWORD_LENGTH`, `normalizeEmail`, `validatePassword`, `registerWithEmail`, `signInWithEmail`, `sendVerificationEmail`, `sendPasswordReset`, `signOutUser`, `watchAuthState`, and the `FirebaseUser` type.

- [ ] **Step 1: Strip `auth.ts`**

Delete: the `verifier` / `verifierContainerId` / `verifierElement` module state and all three of their comments, `ensureRecaptcha`, `resetRecaptcha`, `sendOtp`, `confirmOtp`. Remove `RecaptchaVerifier`, `signInWithPhoneNumber` and `type ConfirmationResult` from the `firebase/auth` import, and drop `ConfirmationResult` from the final `export type` line.

Simplify `signOutUser`, which called `resetRecaptcha`:

```ts
export async function signOutUser(): Promise<void> {
  await fbSignOut(getAuthOrThrow());
}
```

Replace the module's header comment:

```ts
/**
 * Sign-in. One route in: an email address and a password.
 *
 * It used to be a verified phone number, on the reasoning that phone is how
 * tenants, landlords and caretakers already identify each other. That is still
 * true, and phone is still on every profile and every listing — but verifying
 * one costs an SMS, an SMS needs the Blaze plan, and the billing account behind
 * this project is closed. Email and password cost nothing on Spark.
 *
 * What that trades away is the guarantee that a number on a listing is
 * reachable. Nothing checks it now; it is typed text, format-validated and no
 * more. See docs/superpowers/specs/2026-09-03-email-password-auth-design.md.
 */
```

- [ ] **Step 2: Strip `AuthContext`**

Delete from the interface and the value: `sendOtp`, `confirmOtp`, `awaitingOtp`, `cancelOtp`, `intent`, `setIntent`. Delete the `AuthIntent` type and its doc comment, the `awaitingOtp` and `intent` `useState` calls, the `confirmation` ref, and `fbSendOtp` / `fbConfirmOtp` / `ConfirmationResult` from the imports. Remove `awaitingOtp` and `intent` from the `useMemo` dependency array, leaving `[status, fbUser, profile]`.

Rewrite the `incomplete` line of the `AuthStatus` doc comment:

```
 *   incomplete — authenticated, but no users/{uid} document. Registration
 *                writes a credential and then a profile, and the two cannot be
 *                made atomic from a browser; this is the state left behind
 *                when the second write fails. App.tsx routes it to the
 *                completion form.
```

- [ ] **Step 3: Typecheck**

Run: `npm run lint`
Expected: no errors. Any error here names a file still reaching for the OTP API — fix that call site rather than restoring the export.

- [ ] **Step 4: Confirm nothing references the old surface**

Run: `grep -rn "sendOtp\|confirmOtp\|awaitingOtp\|recaptcha\|Recaptcha\|RECAPTCHA\|AuthIntent\|setIntent" src/`
Expected: no output.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/services/firebase/auth.ts src/context/AuthContext.tsx
git commit -m "Delete the OTP flow, its reCAPTCHA cache and the intent it needed"
```

---

### Task 9: Profile screens tell the truth about passwords

**Files:**
- Modify: `src/components/common/SignInMethodsCard.tsx`
- Create: `src/components/common/EmailVerificationBanner.tsx`
- Delete: `src/components/common/PasswordCard.tsx`
- Modify: `src/components/views/ProfilePage.tsx` (mount the banner; drop the `PasswordCard` import if present)

**Interfaces:**
- Consumes: `auth.email`, `auth.emailVerified`, `auth.resetPassword`, `auth.resendVerification` from Task 5.
- Produces: `EmailVerificationBanner` — a default-exported-free named export taking no props.

- [ ] **Step 1: Rewrite `SignInMethodsCard`**

Replace the file's body. Keep the existing card container classes; change the header copy and the list:

```tsx
import React, { useState } from 'react';
import { KeyRound, Mail, CheckCircle2, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

/**
 * What signs this account in, and the one control over it.
 *
 * The previous version of this card existed to say keja-hunt had no password;
 * the version before that hashed one in localStorage with a single SHA-256
 * pass and called itself demo-grade in its own comments. There is a real
 * password now, held by Firebase, and the only thing the app can do with it is
 * ask Firebase to send a reset link — which is why this is a button and not a
 * form.
 */
export const SignInMethodsCard: React.FC = () => {
  const { backendLive, addToast } = useApp();
  const auth = useAuth();
  const [busy, setBusy] = useState(false);

  if (!backendLive) return null;

  const handleReset = async () => {
    if (!auth.email) return;
    setBusy(true);
    try {
      await auth.resetPassword(auth.email);
      addToast('Password reset link sent. Check your inbox.', 'success');
    } catch {
      addToast('Could not send the reset link. Try again shortly.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
          <KeyRound className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">How you sign in</h3>
          <p className="text-[11px] text-slate-500">Your email address and a password.</p>
        </div>
      </div>

      <ul className="space-y-2">
        <li className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
          <Mail className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Email</p>
            <p className="text-[11px] text-slate-500 truncate">{auth.email || 'Not set'}</p>
          </div>
          {auth.emailVerified && (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Confirmed" />
          )}
        </li>
      </ul>

      <button
        type="button"
        onClick={handleReset}
        disabled={busy || !auth.email}
        className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-colors"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        <span>Send me a password reset link</span>
      </button>

      <p className="text-[10px] text-slate-400 leading-relaxed">
        Your phone number is on your profile so people can reach you about a house. It is not
        what signs you in.
      </p>
    </div>
  );
};
```

- [ ] **Step 2: Create the banner**

Create `src/components/common/EmailVerificationBanner.tsx`:

```tsx
import React, { useState } from 'react';
import { MailWarning, X, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

/**
 * A nudge, not a gate.
 *
 * Nothing is withheld until the address is confirmed. A hard gate would trade
 * a certain cost — drop-off at signup, plus a dependency on email
 * deliverability this project does not control — against a speculative one,
 * and the app's real trust boundary is elsewhere: `approved` already holds
 * landlords and caretakers back from listing until an admin clears them.
 *
 * It names the address on purpose. The one failure this design cannot recover
 * from is a typo, because password reset then has nowhere to go, and showing
 * the address back is the cheapest way for somebody to notice.
 */
export const EmailVerificationBanner: React.FC = () => {
  const { backendLive, addToast } = useApp();
  const auth = useAuth();
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!backendLive || dismissed) return null;
  if (auth.status !== 'ready' || auth.emailVerified || !auth.email) return null;

  const handleResend = async () => {
    setBusy(true);
    try {
      await auth.resendVerification();
      addToast('Confirmation email sent. Check your inbox.', 'success');
    } catch {
      addToast('Could not send it just now. Try again shortly.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="status"
      className="flex items-center gap-3 px-4 py-2.5 bg-amber-50 dark:bg-amber-500/10 border-b border-amber-200 dark:border-amber-500/20"
    >
      <MailWarning className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
      <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 flex-1 min-w-0">
        Confirm your email so you can reset your password later. We sent a link to{' '}
        <span className="font-extrabold break-all">{auth.email}</span>.
      </p>
      <button
        type="button"
        onClick={handleResend}
        disabled={busy}
        className="text-[11px] font-extrabold text-amber-700 dark:text-amber-300 hover:underline disabled:opacity-50 shrink-0"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Resend'}
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        className="p-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-500/20 shrink-0"
      >
        <X className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
      </button>
    </div>
  );
};
```

- [ ] **Step 3: Delete `PasswordCard` and mount the banner**

```bash
git rm src/components/common/PasswordCard.tsx
```

Run `grep -rn "PasswordCard" src/` and remove every import and usage it reports — expected in `src/components/views/ProfilePage.tsx`.

In `ProfilePage.tsx`, import and render `<EmailVerificationBanner />` immediately above the page's existing content, mirroring how `SuspensionBanner` is placed in that file.

- [ ] **Step 4: Typecheck**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 5: Verify by hand**

Run: `npm run dev:local`. Register a fresh account, open the profile screen and confirm: the amber banner names the address, "Resend" reports success, dismissing hides it, and "Send me a password reset link" reports success. Both emails appear as links in the emulator UI's Auth tab.

- [ ] **Step 6: Commit**

```bash
git add -A src/components/common src/components/views/ProfilePage.tsx
git commit -m "Show the real password controls; retire the demo-grade card"
```

---

### Task 10: Scripts key on email

**Files:**
- Modify: `scripts/promoteAdmin.ts`, `scripts/grantBuildings.ts`, `scripts/seedEmulator.ts`
- Delete: `scripts/backfillPhoneIndex.ts`, `scripts/phoneIndexPlan.ts`, `tests/backfillPhoneIndex.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `ensurePhoneIndex(db, phone, uid)` from `scripts/phoneIndexWrite.ts`, unchanged.
- Produces: `npm run promote -- <email> [role]`, `npm run grant -- <email>`.

- [ ] **Step 1: Delete the backfill**

```bash
git rm scripts/backfillPhoneIndex.ts scripts/phoneIndexPlan.ts tests/backfillPhoneIndex.test.ts
```

Remove the `"backfill:phones"` entry from `package.json`'s `scripts`.

The backfill was a one-time migration onto the phoneIndex rules this change replaces, run against accounts this change deletes. `phoneIndexWrite.ts` stays — seeding and promotion still write entries from a trusted context, and its refusal to repoint an existing entry now matches `allow update: if false` exactly.

- [ ] **Step 2: Switch `promoteAdmin` to email**

In `scripts/promoteAdmin.ts`: rename `rawPhone` to `rawEmail` throughout, and delete the local `toE164` function (lines 33–38) together with the `const phone = toE164(rawPhone)` block and its validation (lines 46–50).

Replace the lookup inside `main` — currently `await auth.getUserByPhoneNumber(phone)` — with:

```ts
  const user = await auth.getUserByEmail(rawEmail.trim().toLowerCase()).catch(() => null);
  if (!user) {
    console.error(
      `\nNo account for ${rawEmail}.\n` +
      'Register through the app once with that address first, then run this again.\n'
    );
    process.exitCode = 1;
    await deleteApp(app);
    return;
  }
```

The final `console.log` interpolates `phone`, which no longer exists; change it to `rawEmail`:

```ts
    console.log(`\n${snap.data()?.name ?? rawEmail} is now ${rawRole}.\n`);
```

Update the usage block and the header comment:

```
 *   npm run promote -- mark@example.com            → make this account an admin
 *   npm run promote -- mark@example.com landlord   → or any other role
```

The trailing `ensurePhoneIndex(db, phone, user.uid)` call also loses its `phone` variable. Source it from the profile instead, which is now the only place a number lives:

```ts
  // Whether the profile was just created or already existed, its number has to
  // be claimed, or registration would offer it to somebody else.
  await ensurePhoneIndex(db, snap.data()?.phone ?? null, user.uid);
```

`ensurePhoneIndex` already returns early on a null phone, so an account without one is fine.

- [ ] **Step 3: Switch `grantBuildings` to email**

Apply the identical change in `scripts/grantBuildings.ts`: drop its local `toE164`, resolve with `getUserByEmail`, update the usage text to `npm run grant -- mark@example.com`.

- [ ] **Step 4: Give the seeded cast passwords**

In `scripts/seedEmulator.ts`, add a shared constant near the top of the file:

```ts
/** Every seeded account signs in with this. Emulator and seed data only. */
const SEED_PASSWORD = 'keja-hunt-dev';
```

In `seedPeople`, change the `createUser` call:

```ts
    await auth.createUser({
      uid: p.uid,
      email: p.email,
      password: SEED_PASSWORD,
      phoneNumber: p.phone,
      displayName: p.name,
    });
```

`phoneNumber` is kept here deliberately: the Auth emulator accepts it, it costs nothing, and it keeps the seeded records recognisable. Nothing in the app reads it any more.

After the loop, print the credentials so the seed is usable:

```ts
  console.log(`\n  Seeded accounts sign in with password: ${SEED_PASSWORD}`);
  for (const p of PEOPLE) console.log(`    ${p.role.padEnd(10)} ${p.email}`);
```

- [ ] **Step 5: Verify**

Run: `npm run lint`
Expected: no errors.

Run: `npm test`
Expected: PASS. The deleted `backfillPhoneIndex.test.ts` no longer runs.

Run: `npm run dev:local`, then sign in as `admin@keja-hunt.test` with `keja-hunt-dev`.
Expected: signs in and lands on the admin dashboard. Open the Users tab and confirm an unapproved landlord can be approved — `setUserApproved` in `src/services/firebase/admin.ts:146` is the call behind that button, and after the production wipe this promotion path is the *only* way an admin exists at all.

- [ ] **Step 6: Commit**

```bash
git add -A scripts package.json tests
git commit -m "Look accounts up by email; drop the phoneIndex backfill"
```

---

### Task 11: The wipe script

The operator's tool for clearing the phone-era accounts. Destructive, so it refuses to act without an explicit flag.

**Files:**
- Create: `scripts/wipeAccounts.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: the `firebase-admin` + `applicationDefault()` bootstrap pattern from `scripts/promoteAdmin.ts` — copy its credential setup verbatim, including the temporary-file handling of the firebase-tools token.
- Produces: `npm run wipe` (dry run) and `npm run wipe -- --confirm` (deletes).

- [ ] **Step 1: Write the script**

Create `scripts/wipeAccounts.ts`:

```ts
/**
 * Deletes every account on the project: Auth users, users/ documents and
 * phoneIndex entries.
 *
 * This exists for exactly one migration. The accounts on keja-hunt-app were
 * created by phone OTP, which means they hold a credential nothing can sign
 * into once the project moves to email and password — there is no password to
 * set and no verified number to prove. The chosen answer was a clean slate
 * rather than a dual-auth period; see
 * docs/superpowers/specs/2026-09-03-email-password-auth-design.md.
 *
 *   npm run wipe              → list what would be deleted, delete nothing
 *   npm run wipe -- --confirm → delete it
 *
 * Run by a person, never by CI. There is no undo.
 */
import { readFileSync, writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { initializeApp, deleteApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const confirmed = process.argv.slice(2).includes('--confirm');

let adcPath: string | null = null;

/**
 * Authenticates as the project owner using the token firebase-tools already
 * stored, the same way promoteAdmin and grantBuildings do. The Admin SDK wants
 * a file, so the refresh token is written to a private temp file and removed
 * in the finally block below.
 */
function credentials() {
  const cfg = JSON.parse(
    readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8')
  );
  const token = cfg?.tokens?.refresh_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase login');

  adcPath = join(mkdtempSync(join(tmpdir(), 'keja-wipe-')), 'adc.json');
  writeFileSync(adcPath, JSON.stringify({
    type: 'authorized_user',
    client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
    client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    refresh_token: token,
  }), { mode: 0o600 });
  process.env.GOOGLE_APPLICATION_CREDENTIALS = adcPath;
  return applicationDefault();
}

async function main(): Promise<void> {
  const projectId = JSON.parse(readFileSync('.firebaserc', 'utf8'))?.projects?.default;
  if (!projectId) throw new Error('No default project in .firebaserc');

  console.log(`\n  Project: ${projectId}`);

  const app = initializeApp({ projectId, credential: credentials() });
  const auth = getAuth(app);
  const db = getFirestore(app);

  const [users, phoneIndex] = await Promise.all([
    db.collection('users').get(),
    db.collection('phoneIndex').get(),
  ]);

  const authUsers: { uid: string; label: string }[] = [];
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const u of page.users) {
      authUsers.push({ uid: u.uid, label: u.email ?? u.phoneNumber ?? '(no identifier)' });
    }
    pageToken = page.pageToken;
  } while (pageToken);

  console.log(`\n  Auth users:        ${authUsers.length}`);
  for (const u of authUsers) console.log(`    ${u.uid}  ${u.label}`);
  console.log(`  users/ documents:  ${users.size}`);
  console.log(`  phoneIndex entries: ${phoneIndex.size}`);

  if (!confirmed) {
    console.log('\n  Dry run. Nothing deleted. Re-run with --confirm to delete all of the above.\n');
    await deleteApp(app);
    return;
  }

  // Auth first. A profile with no credential is inert; a credential with no
  // profile signs in and lands on the registration form, which is the safer
  // half-finished state of the two if this is interrupted.
  if (authUsers.length) {
    await auth.deleteUsers(authUsers.map(u => u.uid));
    console.log(`\n  Deleted ${authUsers.length} auth user(s).`);
  }

  for (const snap of [users, phoneIndex]) {
    if (snap.empty) continue;
    const batch = db.batch();
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    console.log(`  Deleted ${snap.size} document(s) from ${snap.docs[0].ref.parent.id}.`);
  }

  console.log('\n  Done. Enable Email/Password in the console, then register again.\n');
  await deleteApp(app);
}

main()
  .catch(err => {
    console.error('\nFailed:', err?.message ?? err, '\n');
    process.exitCode = 1;
  })
  .finally(() => {
    if (adcPath) { try { unlinkSync(adcPath); } catch { /* gone */ } }
  });
```

`deleteUsers` takes at most 1000 uids per call. If the listing ever exceeds that, chunk it — for this project's data it will not.

- [ ] **Step 2: Register the script**

In `package.json`, add to `scripts`:

```json
    "wipe": "tsx scripts/wipeAccounts.ts",
```

- [ ] **Step 3: Typecheck**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 4: Verify the dry run is genuinely dry**

Run: `npm run wipe`
Expected: prints the three counts and "Dry run. Nothing deleted." **Do not pass `--confirm`.** Running the deletion is the operator's step in the spec's Rollout section, and no implementation task performs it.

- [ ] **Step 5: Commit**

```bash
git add scripts/wipeAccounts.ts package.json
git commit -m "Add the account wipe the move off phone auth needs"
```

---

### Task 12: Full verification

**Files:** none modified.

- [ ] **Step 1: Typecheck**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 2: Full test suite**

Run: `npm test`
Expected: PASS, every file.

- [ ] **Step 3: Confirm the OTP era is gone**

Run: `grep -rn "signInWithPhoneNumber\|RecaptchaVerifier\|billing-not-enabled\|AuthIntent\|backfillPhoneIndex" src/ scripts/ tests/`
Expected: no output.

- [ ] **Step 4: Production build**

Run: `npm run build`
Expected: succeeds.

- [ ] **Step 5: End-to-end against the emulator**

Run: `npm run dev:local` and walk the whole path: register a new account → land signed in → see the verification banner → sign out → sign in again → "Forgot password?" → profile screen shows the email and the reset button. Then register a second account claiming the first's phone number and confirm the message names the number.

- [ ] **Step 6: Confirm an admin can still be made**

Run: `npm run dev:local`. Register a brand-new account through the app, then in a second terminal run `npm run promote -- <that email>` against the emulator. Reload the app and confirm the account now sees the admin dashboard.

This is the step that proves the rollout is survivable. Registration cannot produce an admin — `users/{userId}` restricts `create` to `role in ['tenant', 'landlord', 'caretaker']` — so promotion from a trusted context is the only route, and the wipe deletes the existing admin along with everyone else.

- [ ] **Step 7: Hand over**

Report to the operator that the code is ready and the five steps in the spec's "Rollout" section are theirs:

1. Enable Email/Password in the Firebase console.
2. `npm run wipe` to review, then `npm run wipe -- --confirm`.
3. `npm run rules:deploy`.
4. Redeploy to Vercel with `VITE_FIREBASE_*` set.
5. Register the admin's address through the app, then `npm run promote -- <that email>`.

Call out step 5 explicitly. Until it runs there is no admin, so no landlord or caretaker can be approved and nothing can be listed.
