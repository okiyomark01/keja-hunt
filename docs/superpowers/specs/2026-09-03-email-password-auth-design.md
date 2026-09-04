# Replacing Phone OTP with Phone & Password

**Date:** 2026-09-03 (revised 2026-09-04, twice)
**Status:** Implemented. Revised twice mid-implementation — see "Revision:
phone, not email" and "Revision: there is a backend after all"
**Supersedes:** the authentication half of `2026-08-28-firebase-identity-permissions-design.md`

> **Revision note.** This spec was first written for an *email* + password login and
> Tasks 1–3 were implemented against it. After those landed, the identifier was
> changed to *phone* + password. Sections below are updated in place; the
> "Revision: phone, not email" section records what changed, what it costs, and
> why the alternative is not reachable on the Spark plan.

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

1. Registration and sign-in with a **Kenyan phone number and a password**, on Spark.
2. A forgotten password is reset by an admin, or by the user through a contact
   email if they saved one. The second half arrived with the backend; see
   "Revision: there is a backend after all".
3. Phone is the identity *and* the contact detail — typed at the login box,
   stored on the profile, shown on listings. What it no longer is, is
   *verified*: nothing proves the number reaches the person holding it.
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
- **No usernames.** The identifier is the phone number people already use to
  reach each other, carried to Firebase's native email/password provider
  through a synthesised address.
- **No Cloud Functions.** Same constraint as the original spec, and now also
  the point: Functions need Blaze. This does *not* mean no server — see
  "Revision: there is a backend after all".
- **No email verification, of any kind.** There is no address worth verifying:
  the account's is synthetic, and the optional contact address is never used
  for authentication. The verification banner planned in the first draft is
  cut.
- **No self-service password reset for a user with no email.** Superseded in
  part: a user who saved a contact address can reset through it. One who did
  not still needs an admin, and always will — there is nowhere to send a link.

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
| `phoneToLoginEmail(e164)` | pure: `+254712345678` → `254712345678@users.keja-hunt.app` |
| `registerWithPhone(rawPhone, password)` | `createUserWithEmailAndPassword` on the derived address |
| `signInWithPhone(rawPhone, password)` | `signInWithEmailAndPassword` on the derived address |
| `validatePassword(pw)` | returns an error string or `null` |

`phoneToLoginEmail` is the hinge of the whole design, and it is deliberately
trivial: `toE164` first, then strip the `+` and append the domain. Being pure
and deterministic is what lets the login box produce Firebase's identifier from
what somebody typed, with no lookup and no round trip. It is never displayed —
a user who sees `254712345678@users.keja-hunt.app` is looking at a bug.

Both wrappers run their input through `toE164` and reject a malformed number
before touching Firebase, so a half-typed number cannot become a real account
under a mangled address.

The `LOGIN_EMAIL_DOMAIN` constant is `users.keja-hunt.app` and must never
change once accounts exist: it is half of every account's primary key, and
editing it orphans every account at once.

`validatePassword` enforces a minimum of 8 characters — the same `MIN_LENGTH`
the deleted `PasswordCard` used, and Firebase's own floor is 6. The check is
client-side comfort; Firebase rejects anything shorter regardless.

### `AuthContext`

Removed from the interface: `sendOtp`, `confirmOtp`, `awaitingOtp`, `cancelOtp`,
`intent`, `setIntent`.

Added:

- `register(rawPhone, password, draft: ProfileDraft)` — performs the whole
  sequence below, so a screen cannot half-complete it.
- `signIn(rawPhone, password)`

Not added, and deliberately: `resetPassword`, `resendVerification` and
`emailVerified` all appeared in the first draft and are cut. There is no
address to send to and none to verify, so each would have been a method that
compiles, runs, and silently achieves nothing.

Unchanged and still required: `status`, `fbUser`, `profile`, `role`,
`isSuspended`, `suspensionReason`, `displayPhone`, `completeProfile`,
`updateProfile`, `setAvatar`, `signOut`. `completeProfile` is what the
`incomplete` recovery screen calls, so it outlives the flow it was written for.

`AuthStatus` keeps all four states. `incomplete` earns its place for a new
reason, described next.

## Registration is one form, and `incomplete` is the net beneath it

Creating an account is two operations that cannot be made atomic from a browser:
the Auth credential, then the `users/{uid}` document. A Cloud Function could
join them; Functions need Blaze; we are here because of Blaze.

So registration is a single form — name, phone, password, confirm, role, and an
optional contact email — that performs:

1. Validate locally, including `toE164(phone)`.
2. `isPhoneRegistered(e164)` — a `get` on `phoneIndex/{e164}` — to check the
   number is free. This runs before the credential exists, so it is an
   anonymous read, which is why `allow get: if true` stays. The function keeps
   its name and signature; only its callers change.
3. `registerWithPhone(phone, password)`, which derives the synthetic address
   and calls `createUserWithEmailAndPassword`.
4. `createUser(...)` — one batch writing `users/{uid}` and `phoneIndex/{e164}`.

Step 4 failing leaves a credential with no profile. That state is already
modelled: `AuthContext` reports `incomplete`, and `App.tsx:65` already routes
`incomplete` to `RegisterPage`, which already renders a completion form via its
`completing` flag. The recovery path for the new flow is machinery the old flow
built. It needed rewired copy, not new architecture.

There is no fifth step. The first draft ended with a fire-and-forget
`sendEmailVerification`; with a synthetic address there is nothing to verify
and nowhere to send.

**Completion mode cannot ask for the phone.** On the `incomplete` path the
credential already exists, and its address encodes the number — so the number
is fixed, and the completion form shows it read-only rather than inviting an
edit that could not be honoured. It reads the number back out of the account
address rather than trusting a form field.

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

## Changing a phone number is an admin operation

The first draft had the owner change their own number, with `changePhone`
batching *delete old index entry → create new → update profile*. Under a phone
identifier that is no longer possible from the browser.

The number is now half of the account's Firebase address. Changing it means
calling `updateEmail`, which current Firebase SDKs refuse in favour of
`verifyBeforeUpdateEmail` — and that sends a confirmation link to the *new*
address, which is synthetic and reaches nobody. The change would never
complete. Worse, a client that moved the `phoneIndex` entry and the profile
without moving the account address would leave somebody signing in with their
old number while the whole app displays their new one.

So changing a number joins password reset on the admin's side, where the Admin
SDK can set the address directly and skip verification. One operation, three
writes, done from a trusted context:

1. `auth.updateUser(uid, { email: phoneToLoginEmail(newPhone) })`
2. delete the old `phoneIndex` entry, create the new one
3. update `users/{uid}.phone`

`EditableProfile` therefore loses `phone` as well, and the profile screen shows
the number as read-only with a line saying who can change it. A user editing
their own name, contact email and photo is unchanged.

This is the second capability the phone identifier costs, and it comes from the
same root as the first: the login identifier and the contact detail are now the
same string, so anything that edits it edits the credential.

## Revision: phone, not email

The identifier is a Kenyan phone number. Firebase has no phone+password
provider, so the account's email is **synthesised from the number** and never
shown to anybody:

    +254712345678  ->  254712345678@users.keja-hunt.app

`registerWithPhone` and `signInWithPhone` derive that string and call
`createUserWithEmailAndPassword` / `signInWithEmailAndPassword` behind it. The
derivation is pure and deterministic, which is the whole reason this works: the
login box can turn what somebody typed into the address Firebase needs without
asking the server anything.

### Why there is no self-service password reset

Firebase Auth holds exactly one email address per account, and
`sendPasswordResetEmail` will only send to *that* address. That produces a
choice with no third option:

- **Phone login** needs the account address to be derivable from the number, so
  it must be the synthetic one. Reset mail sent there goes nowhere. A "recovery
  email" stored beside it is inert text — Firebase will not send to an address
  it does not hold.
- **Working reset** needs the account address to be the person's real one. But
  then the login box cannot derive it from a typed number without a public
  phone→email map. `phoneIndex` is world-readable by design, and Kenyan mobile
  numbers are nine digits behind two known prefixes — enumerable in an
  afternoon. Publishing that map trades a password-reset convenience for every
  user's email address.

Closing the gap needs privileged code between the phone and the mailbox. At the
time of writing that was read as "Cloud Functions", hence Blaze, hence
impossible. That inference was wrong and is corrected below.

So reset is **admin-assisted**: the admin sets a temporary password from the
Users tab of the admin dashboard, and tells the person out of band — by calling
the number that is already on their profile. This is the same trust path the
product already uses to approve landlords and caretakers, so it adds a
responsibility the admin already carries rather than a new one.

Email is still collected at registration, still optional, and now honestly
labelled as **contact information**, not recovery. Nothing automated sends to
it.

### What this costs, stated plainly

An admin who is unavailable is a user who cannot get back in. That is a real
regression against email login, accepted deliberately: it is the price of not
requiring an email address from tenants who do not have one, on a project that
cannot pay for SMS.

### What phoneIndex is now for

Firebase enforces one-account-per-address on the synthetic email, so **the
uniqueness guarantee no longer rests on `phoneIndex`** — it rests on Firebase,
automatically, and cannot be bypassed by a client.

`phoneIndex` is kept anyway, doing a smaller job: it answers "is this number
already registered?" for an anonymous visitor, so registration can say so in a
sentence instead of surfacing `auth/email-already-in-use` — a code that would
otherwise say "email" to somebody who typed a phone number. It is a
readability convenience with a rules contract already built and tested, not the
security boundary it was under phone OTP.

## Screens

**`LoginPage`** — email, password, "Forgot password?". Loses the OTP boxes,
resend timer, reCAPTCHA container and the `isPhoneRegistered` pre-check. That
check was added to avoid spending an SMS on an unregistered number; there is no
SMS to spend, and asking the server whether an address has an account is exactly
the enumeration oracle the error mapping below avoids creating.

**`RegisterPage`** — the single form above, keeping `completing` mode for
`incomplete`, minus the `intent`-conditional banner.

**`SignInMethodsCard`** — currently exists to explain that keja-hunt has no
password. Rewritten to show the phone number you sign in with, and to say that
a forgotten password is reset by an admin. No self-service action, because
there is none to offer; a button that could not work would be worse than the
sentence.

**`PasswordCard.tsx`** — deleted. Unreferenced by the Firebase path, and its own
comments describe its localStorage SHA-256 as demo-grade. Its real replacement
is Firebase's reset flow, not a revival.

**New — nothing.** The first draft added an `EmailVerificationBanner`; with no
address to verify it has no job, and it is cut rather than repurposed.

**`UsersManager`** (admin dashboard) gains a "Reset password" action, which is
now the only route back in for somebody locked out.

## Error messages

Added to `errors.ts`: `auth/email-already-in-use`, `auth/invalid-email`,
`auth/weak-password`, `auth/missing-password`.

Because the address is synthetic, two of those codes reach a user who never
typed an email and must not mention one. `auth/email-already-in-use` means
*that phone number already has an account*, and `auth/invalid-email` means the
number failed to form a valid address — a bug, not user error. Their copy says
so.

Likewise the credential message is **"Phone number or password is
incorrect."**, not "Email or password". The three-code collapse behind it is
unchanged and still load-bearing.

Removed, being unreachable once the OTP path is gone:
`auth/invalid-verification-code`, `auth/code-expired`, `auth/captcha-check-failed`,
`auth/invalid-app-credential`, `auth/missing-app-credential`,
`auth/too-many-requests-phone`, and `auth/billing-not-enabled` — the message
that prompted this work. `auth/invalid-phone-number` stays; the field is still
validated. The `operation-not-allowed` region special-case goes with the SMS
region policy it explains.

One deliberate collapse: `auth/user-not-found`, `auth/wrong-password` and
`auth/invalid-credential` all map to a single **"Phone number or password is
incorrect."** Distinguishing them tells an attacker which numbers have
accounts. Recent Firebase projects return `auth/invalid-credential` for both
cases anyway with email-enumeration protection on, so mapping all three keeps
the message stable across that setting.

The protection matters more here than it did under email login: a Kenyan mobile
number is nine digits behind two known prefixes, so a login form that
distinguished "no such account" from "wrong password" would be a usable
subscriber-enumeration oracle. `isPhoneRegistered` reveals the same fact
deliberately at registration, but it is scoped to one number per read and
cannot be listed, which is a different exposure from an oracle that answers on
every login attempt.

The existing fallback behaviour — show the raw code for anything unmapped — is
kept. Its comment is right that a generic message "is true of every failure and
useful for none of them", and this change introduces codes nobody has hit yet.

## Scripts

`promoteAdmin` and `grantBuildings` **keep taking a phone number** — the first
draft switched them to email and that change is now cancelled. What changes is
one line each: `getUserByPhoneNumber(phone)` becomes
`getUserByEmail(phoneToLoginEmail(phone))`, because the account is keyed on the
derived address and no longer carries a real `phoneNumber` field.

`seedEmulator` creates its cast with the derived address plus a password, and
still calls `ensurePhoneIndex` so seeded profiles hold their numbers.

**New — `scripts/resetPassword.ts`.** The operator half of admin-assisted
reset: takes a phone number and a new password, resolves the account through
the derived address, and calls `auth.updateUser(uid, { password })`. The admin
dashboard button is the same operation for the common case; the script is what
works when the admin is the one locked out.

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
the form) and `ProfileIdentity` (no `phoneNumber`).

The owner-delete rule from Task 1 now has no client caller — changing a number
is an admin operation. It is kept rather than tightened: the rule is already
written and tested, it is what lets an admin's own account release an entry,
and a `delete` restricted to the uid the entry names grants nobody anything
they could not already do by other means.

Updated: `errors.test.ts` for the new mapping, including that all three
credential-failure codes collapse to one message.

New: unit tests for `phoneToLoginEmail` and `validatePassword`.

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
   - Register normally through the app with the phone number the admin will use.
     This produces an ordinary tenant, because the rules permit nothing else.
   - `npm run promote -- <that phone>` to set the role to admin.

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


## Revision: there is a backend after all

The section above concludes that closing the phone-to-mailbox gap needs Cloud
Functions and therefore Blaze. The first half is right — it needs privileged
code holding a service account — and the second half does not follow. This app
already deploys to Vercel, whose serverless functions are free on the plan it is
already on. "A backend needs Blaze" was true only of the backend that happened
to be nearest to hand.

So `api/` exists, deploying from the same push as the client, and three
operations move into it. Each was previously either impossible or a script.

| Endpoint | Why it cannot live in the browser |
| --- | --- |
| `POST /api/password-reset` | Firebase mails only the address it holds, and that address is synthetic. The link is generated server-side and delivered to the contact address instead. |
| `POST /api/admin/set-password` | The Web SDK cannot set another user's password at all. |
| `POST /api/admin/change-phone` | Changing the number means changing the account's address, which the Web SDK refuses in favour of a verification mail that reaches nobody. |

**Authorisation is two checks, both load-bearing.** `verifyIdToken` establishes
who the caller is; a read of `users/{uid}` establishes what they are. The role
is never taken from the request body — a client that could name its own role
would make the rules model decorative, which is the same reason
`users/{userId}` forbids self-assigning `admin`. `checkRevoked` is on, because a
suspended admin's tab can hold a valid-looking token for up to an hour and this
is the only place that can refuse it.

**What this changes about the design above.** Self-service reset exists for
anybody who saved a contact email, and the email field's honest label is now
"contact, and password recovery if you give us one" rather than "contact only".
Changing a phone number is a real button in the Users tab rather than a
paragraph explaining that only a script can do it. `scripts/resetPassword.ts`
stays regardless: it is what works when the admin is the one locked out and
there is nobody signed in to press the button.

**What it does not change.** A user with no email still depends on an admin, and
always will — there is no channel to send them anything. That was the cost
stated plainly above and it is unchanged. Nothing here needs billing enabled.

**What it costs.** A service account now exists as a deployment secret. It is
set in the Vercel project and must never carry a `VITE_` prefix, which would
inline it into the client bundle. `.env.example` says so at the point of use.

**A capability that came free.** Passwords exist now, so a signed-in user can
change their own — `reauthenticateWithCredential` then `updatePassword`, no
server involved. That is not a nicety: admin-assisted reset hands somebody a
temporary password, and "temporary" means nothing without a place to replace it.
`SignInMethodsCard` is a password form again, which is what it was two designs
ago, backed by Firebase this time rather than a SHA-256 pass in localStorage.

## Rollout, revised

Steps 1-5 above stand. Two additions:

6. Set `FIREBASE_SERVICE_ACCOUNT` in the Vercel project — the whole
   service-account JSON, on one line, no `VITE_` prefix.
7. For self-service reset, set `RESEND_API_KEY` and `RESET_EMAIL_FROM` as well.
   Leaving them unset is a supported state: the endpoint still answers
   normally and every reset goes through an admin.
