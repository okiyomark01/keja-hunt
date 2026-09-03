# Replacing Phone OTP with Email & Password

**Date:** 2026-09-03
**Status:** Draft — awaiting review
**Supersedes:** the authentication half of `2026-08-28-firebase-identity-permissions-design.md`

## Problem

Nobody can sign in. Login and registration both fail with "SMS sign-in is not
available on this project yet", which `src/services/firebase/errors.ts` maps
from Firebase's `auth/billing-not-enabled`.

The cause is not in this repository. Queried against the live project:

| Check | State |
| --- | --- |
| Phone provider | enabled |
| SMS region allowlist | `["KE"]` |
| Authorised domains | localhost, Vercel, firebaseapp.com |
| **Project billing** | `billingEnabled: false`, `billingAccountName: ""` |
| **Cloud Billing account** `015A4E-BBF112-0B908B` | **`open: false`** |

The billing account is closed, so `keja-hunt-app` fell back to the Spark plan,
and Firebase Phone Auth requires Blaze to send an SMS. Every configuration the
flow depends on is still correct; the payment state underneath it is not.

Restoring billing would fix it. This spec takes the other route: remove the
dependency on paid SMS altogether. Email/password sign-in, verification emails
and password-reset emails are all free and unlimited on Spark.

## Goals

1. Registration and sign-in with an email address and a password, on Spark.
2. Password reset by email, so a forgotten password is self-service.
3. Phone survives as a **profile** field — still required, still shown on
   listings, still format-checked — because it remains how a tenant reaches a
   landlord. It is simply no longer verified by anything.
4. `phoneIndex` keeps enforcing one account per number, under a rule that is
   actually satisfiable without a `phone_number` token claim.
5. The security model is unchanged: role still lives in Firestore, still cannot
   be self-assigned, and membership still grants power. Only the front door
   changes.
6. Rules changes stay covered by emulator tests.
7. Nothing in the app needs billing enabled to work.

## Non-goals

- **No migration.** Existing accounts are test data and will be deleted. There
  is no dual-auth period, no account-claiming flow, and no code that has to
  cope with a half-migrated user. This is the single largest simplification in
  the design and every section below assumes it.
- **No phone auth fallback.** The OTP path is deleted, not disabled. Keeping it
  would mean keeping the reCAPTCHA machinery for a flow that cannot run.
- **No usernames.** The identifier is an email address, so Firebase's native
  provider does the work and password reset has somewhere to go.
- **No Cloud Functions.** Same constraint as the original spec, and now also
  the point: Functions need Blaze.
- **No email-verification gate.** Verification is sent and surfaced, never
  enforced. See "Email verification is a nudge, not a gate".

## The central idea: the SDK already knows the difference between sign-in and sign-up

`AuthContext` carries an `AuthIntent` — `'login' | 'register' | null` — set by
`LoginPage`, set again by `RegisterPage`, and read once to decide a banner. Its
doc comment explains exactly why it exists:

> Firebase phone auth has no notion of sign-in versus sign-up: verifying a
> number that has never been seen simply creates it.

That is a property of phone auth, not of Firebase. `signInWithEmailAndPassword`
never creates an account, and `createUserWithEmailAndPassword` refuses an
address that already has one. The distinction the app was hand-rolling becomes
native, so `AuthIntent`, `intent`, `setIntent` and their three call sites are
deleted rather than ported.

The same reasoning retires more than it adds. `sendOtp`, `confirmOtp`,
`awaitingOtp`, `cancelOtp`, `ensureRecaptcha`, `resetRecaptcha` and the
`ConfirmationResult` held across two screens all exist to manage a two-step
exchange with a network round-trip in the middle. Email and password arrive in
one submit. Three commits went into the reCAPTCHA-reuse bugs alone; all of it
goes.

## What replaces the front door

### `src/services/firebase/auth.ts`

Deleted: `RecaptchaVerifier`, `ensureRecaptcha`, `resetRecaptcha`, `sendOtp`,
`confirmOtp`, and the module-level `verifier` / `verifierContainerId` /
`verifierElement` cache.

Kept unchanged: `toE164`, `formatE164ForDisplay`, `watchAuthState`,
`signOutUser`. Phone formatting is still needed; it is now applied to a form
field instead of a token claim.

Added:

| Function | Wraps |
| --- | --- |
| `registerWithEmail(email, password)` | `createUserWithEmailAndPassword` |
| `signInWithEmail(email, password)` | `signInWithEmailAndPassword` |
| `sendVerificationEmail(user)` | `sendEmailVerification` |
| `sendPasswordReset(email)` | `sendPasswordResetEmail` |
| `normalizeEmail(raw)` | `raw.trim().toLowerCase()` |
| `validatePassword(pw)` | returns an error string or `null` |

`normalizeEmail` runs on every path that accepts an address. Firebase treats the
local part as case-sensitive on write but matches case-insensitively on sign-in,
which is the kind of asymmetry that produces an account somebody cannot log into
and cannot see why. Normalising once, at the edge, closes it.

`validatePassword` enforces a minimum of 8 characters — the same `MIN_LENGTH`
the deleted `PasswordCard` used, and Firebase's own floor is 6. The check is
client-side comfort; Firebase rejects anything shorter regardless.

### `AuthContext`

Removed from the interface: `sendOtp`, `confirmOtp`, `awaitingOtp`, `cancelOtp`,
`intent`, `setIntent`.

Added:

- `register(email, password, draft: ProfileDraft)` — performs the whole
  five-step sequence below, so a screen cannot half-complete it.
- `signIn(email, password)`
- `resetPassword(email)`
- `resendVerification()`
- `emailVerified: boolean`

Unchanged and still required: `status`, `fbUser`, `profile`, `role`,
`isSuspended`, `suspensionReason`, `displayPhone`, `completeProfile`,
`updateProfile`, `setAvatar`, `signOut`. `completeProfile` is what the
`incomplete` recovery screen calls, so it outlives the flow it was written for.

`emailVerified` is deliberately *not* named `verified`. `UserDoc.verified`
already exists and means "an admin has vetted this person" — a trust badge the
rules let only an admin write. Conflating the two would be a security-relevant
naming collision, so the Firebase flag keeps the longer name.

`AuthStatus` keeps all four states. `incomplete` earns its place for a new
reason, described next.

## Registration is one form, and `incomplete` is the net beneath it

Creating an account is two operations that cannot be made atomic from a browser:
the Auth credential, then the `users/{uid}` document. A Cloud Function could
join them; Functions need Blaze; we are here because of Blaze.

So registration is a single form — name, email, password, confirm, phone, role —
that performs:

1. Validate locally, including `toE164(phone)`.
2. `isPhoneRegistered(e164)` — a `get` on `phoneIndex/{e164}` — to check the
   number is free. This runs before the credential exists, so it is an
   anonymous read, which is why `allow get: if true` stays. The function keeps
   its name and signature; only its callers change.
3. `createUserWithEmailAndPassword`.
4. `createUser(...)` — one batch writing `users/{uid}` and `phoneIndex/{e164}`.
5. `sendEmailVerification`, fire-and-forget.

Step 4 failing leaves a credential with no profile. That state is already
modelled: `AuthContext` reports `incomplete`, and `App.tsx:65` already routes
`incomplete` to `RegisterPage`, which already renders a completion form via its
`completing` flag. The recovery path for the new flow is machinery the old flow
built. It needed rewired copy, not new architecture.

Step 5 failing is ignored on purpose. A verification email that did not send is
not a reason to refuse an account that otherwise exists, and the profile screen
offers "resend".

**On the step-2 race.** Two people registering the same number at the same
instant both pass the check. The batch closes it, not the check: `phoneIndex`
allows `create` but not `update`, so a write against a document that now exists
is evaluated as an update and denied. The loser gets a permission error. The
pre-check exists to turn the common case into a readable message, not to enforce
uniqueness — the rule enforces uniqueness.

## `phoneIndex` after the token claim

Today's create rule is:

```
allow create: if signedIn()
  && e164 == request.auth.token.phone_number
  && ...
```

Its comment is explicit about the job that clause does: *"Pinning the document
id to it is what stops anyone claiming a number they cannot receive SMS on."*
Email/password issues no `phone_number` claim, so the clause is not merely
unhelpful — it is unsatisfiable, and every write to the collection would fail
forever.

Nothing can replace it. Proof of ownership came from an SMS that we are no
longer paying to send. The rule therefore drops the ownership check and keeps
everything else:

```
match /phoneIndex/{e164} {
  allow get: if true;
  allow list: if false;

  allow create: if signedIn()
    && request.resource.data.uid == uid()
    && request.resource.data.keys().hasOnly(['uid'])
    && e164.matches('^\\+254[17][0-9]{8}$');

  allow delete: if signedIn() && resource.data.uid == uid();
  allow update: if false;
}
```

Three deliberate decisions:

**The regex replaces the claim.** It cannot prove you own a number, but it keeps
the collection well-formed and mirrors `toE164`'s own rule — nine digits after
`+254`, leading `1` or `7`. Without it the id is attacker-chosen free text.

**Delete is now allowed, to its owner only.** Under the old rule an entry was
permanent, which was correct when Firebase vouched for the number. It is a trap
now: an unverified typo would burn a real number forever, with no admin path to
release it, and the person whose number it is would be told it is taken. Letting
the holder release their own entry is what makes a mistake fixable.

**Update stays forbidden.** Repointing an entry at another uid is the takeover
this collection exists to prevent. Changing a number is delete-then-create, both
authorised against the caller, never a single mutation.

The residual risk is squatting: a signed-in user can claim an unclaimed number
that is not theirs. It is accepted. The gain is nil — the squatter cannot
receive calls on it and cannot attach it to another account — while the cost of
the alternative is a permanently unusable number after any typo.

`users/{userId}` rules are unchanged.

## Changing a phone number must move the index

`updateUser` currently writes `phone` as a plain field. With the index
enforcing uniqueness and permitting release, a phone change becomes a batch:
delete the old `phoneIndex` entry, create the new one, update the profile. All
three authorised as the owner, and atomic, so the index cannot drift from the
profile it describes. This is the mechanism that makes the "owner may release"
rule reachable from the UI rather than theoretical.

## Email verification is a nudge, not a gate

Verification is sent at registration and resendable from the profile, but
nothing is withheld pending it. An unverified account sees a dismissible banner,
following `SuspensionBanner`'s existing pattern.

The reasoning: a hard gate trades a real, certain cost against a speculative
one. The certain cost is drop-off at signup plus a dependency on email
deliverability to Kenyan inboxes, which is not something this project controls.
The speculative benefit is preventing junk addresses. The app's actual trust
boundary is elsewhere and already built — `approved` holds landlords and
caretakers back from listing until an admin clears them, and that gate is
enforced in rules by a human decision rather than by a click in an inbox.

The accepted risk is a mistyped address: password reset then has nowhere to go.
Mitigated by a confirm-password field, by showing the address back on the
profile screen, and by the banner naming the address it is trying to reach.

## Screens

**`LoginPage`** — email, password, "Forgot password?". Loses the OTP boxes,
resend timer, reCAPTCHA container and the `isPhoneRegistered` pre-check. That
check was added to avoid spending an SMS on an unregistered number; there is no
SMS to spend, and asking the server whether an address has an account is exactly
the enumeration oracle the error mapping below avoids creating.

**`RegisterPage`** — the single form above, keeping `completing` mode for
`incomplete`, minus the `intent`-conditional banner.

**`SignInMethodsCard`** — currently exists to explain that keja-hunt has no
password. Rewritten to show the email address, its verification state, and a
"Send me a reset link" action.

**`PasswordCard.tsx`** — deleted. Unreferenced by the Firebase path, and its own
comments describe its localStorage SHA-256 as demo-grade. Its real replacement
is Firebase's reset flow, not a revival.

**New — `EmailVerificationBanner`**, modelled on `SuspensionBanner`.

## Error messages

Added to `errors.ts`: `auth/email-already-in-use`, `auth/invalid-email`,
`auth/weak-password`, `auth/missing-password`.

Removed, being unreachable once the OTP path is gone:
`auth/invalid-verification-code`, `auth/code-expired`, `auth/captcha-check-failed`,
`auth/invalid-app-credential`, `auth/missing-app-credential`,
`auth/too-many-requests-phone`, and `auth/billing-not-enabled` — the message
that prompted this work. `auth/invalid-phone-number` stays; the field is still
validated. The `operation-not-allowed` region special-case goes with the SMS
region policy it explains.

One deliberate collapse: `auth/user-not-found`, `auth/wrong-password` and
`auth/invalid-credential` all map to a single **"Email or password is
incorrect."** Distinguishing them tells an attacker which addresses have
accounts. Recent Firebase projects return `auth/invalid-credential` for both
cases anyway with email-enumeration protection on, so mapping all three keeps
the message stable across that setting.

For the same reason `resetPassword` always reports "If that address has an
account, a reset link is on its way", regardless of outcome.

The existing fallback behaviour — show the raw code for anything unmapped — is
kept. Its comment is right that a generic message "is true of every failure and
useful for none of them", and this change introduces codes nobody has hit yet.

## Scripts

`promoteAdmin` and `grantBuildings` take an email instead of a phone, resolving
through `getAuth().getUserByEmail()` rather than a `phoneIndex` lookup.

`seedEmulator` creates its cast with `email` + `password` instead of
`phoneNumber`, and still calls `ensurePhoneIndex` so seeded profiles hold their
numbers.

Deleted: `backfillPhoneIndex.ts`, `phoneIndexPlan.ts`, and
`tests/backfillPhoneIndex.test.ts`. The backfill was a one-time migration onto
the rules this spec replaces, run against accounts this spec deletes.

Kept: `phoneIndexWrite.ts`. Seeding and promotion still write index entries from
a trusted context, and its refusal to repoint an existing entry now matches the
`allow update: if false` rule exactly.

**New — `scripts/wipeAccounts.ts`.** Deletes every Auth user, every `users/`
document and every `phoneIndex/` document, using the same
`firebase-admin` + `applicationDefault()` pattern as `promoteAdmin`. Lists what
it would delete and exits; `--confirm` is required to delete. Exposed as
`npm run wipe`. It is run by a person, never by CI, and never by this
implementation.

## Testing

Rewritten: `phoneindex.rules.test.ts` against the new rules — create requires a
matching `uid` and a well-formed E164 id, create is refused when the entry
exists, delete succeeds for the owner and fails for anyone else, update fails
for everyone. `users.service.test.ts` against the new `ProfileDraft` (phone from
the form) and `ProfileIdentity` (no `phoneNumber`), plus the phone-change batch
moving the index entry.

Updated: `errors.test.ts` for the new mapping, including that all three
credential-failure codes collapse to one message.

New: unit tests for `normalizeEmail` and `validatePassword`.

Deleted: `backfillPhoneIndex.test.ts`.

Rules tests keep running against the emulator via `npm test`. The Auth emulator
supports email/password, so nothing about the test setup needs billing either.

## Rollout

Performed by a person, in order. Nothing here runs as part of implementation.

1. Enable **Email/Password** in the Firebase console. It is currently off — the
   live `signIn` config contains only `phoneNumber` and `hashConfig`. Until this
   is done, registration fails with `auth/operation-not-allowed`.
2. `npm run wipe` to review, then `npm run wipe -- --confirm` to delete.
3. `npm run rules:deploy`.
4. Redeploy to Vercel. `.env` is gitignored, so confirm the `VITE_FIREBASE_*`
   variables are set in the Vercel project or the production bundle ships
   without Firebase config.
5. **Re-create the admin**, in two steps:
   - Register normally through the app with the address the admin will use.
     This produces an ordinary tenant, because the rules permit nothing else.
   - `npm run promote -- <that email>` to set the role to admin.

Step 5 is not optional and has no substitute in the UI. `users/{userId}`
restricts `create` to `role in ['tenant', 'landlord', 'caretaker']`, so an
admin cannot be registered, only promoted — that restriction is the reason the
role is worth trusting, and the reason the first admin has always been made
from a trusted context. The wipe deletes the existing admin along with
everybody else, and until step 5 runs, no landlord or caretaker can be approved
and the admin dashboard is unreachable.

The role change lands live in an open tab: `AuthContext` subscribes to
`users/{uid}` with `onSnapshot`, so a reload is enough.

Phone sign-in can be disabled in the console afterwards. Billing stays off.

## Deliberately left in place

Deleting the SMS region policy and the `+254700000123` test number is not part
of this change. They cost nothing while dormant and are the fastest way back if
phone auth is ever restored alongside passwords.
