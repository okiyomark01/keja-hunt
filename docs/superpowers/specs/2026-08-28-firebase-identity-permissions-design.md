# Firebase Backend — Identity, Roles & Permissions

**Date:** 2026-08-28
**Status:** Approved
**Slice:** 1 — Identity & permissions (see "Slicing")

## Problem

keja-hunt has no backend. Every piece of state lives in `AppContext.tsx` (1337 lines), seeded from `src/data/mockData.ts` and persisted to nine `localStorage` keys. Three consequences:

1. **There is no real user.** `DEFAULT_ACCOUNT` ("Kevin Otieno") is the signed-in person for everyone. `LoginPage` accepts a hardcoded `DEMO_OTP = '1234'`. Passwords are SHA-256 hashed in the browser — the file itself calls this "demo-grade only".
2. **There is no security boundary.** `userRole` is a React state variable. Anyone can be an admin by editing it. Nothing distinguishes the caretaker of Building A from the caretaker of Building B, because that concept does not exist.
3. **Storage has a hard ceiling.** Profile photos and unit media are `data:`/`blob:` URLs. `stripMedia()` exists solely to throw media away when the origin exceeds quota, and object URLs die with the page that minted them.

This spec covers the foundation the rest of the backend needs: who someone is, what they are allowed to do, and how a super admin removes a bad actor.

## Goals

1. Real authentication — phone OTP (the flow the UI already models) plus Google sign-in.
2. A durable `users/{uid}` record: name, phone, email, role, photo, status.
3. Roles that cannot be escalated from the browser. A user may never write their own `role`.
4. A super admin who can assign roles and suspend a landlord or caretaker who breaks the rules.
5. Profile photos in Cloud Storage — real URLs other people can see.
6. Security rules covered by tests, because the rules *are* the security model.
7. The 22 components that read `userRole` / `isLoggedIn` / `currentUser` compile and behave unchanged.

## Non-goals

- **No Cloud Functions.** Every decision below is enforceable in security rules. Suspension blocks writes rather than disabling sign-in, which is what avoids the Admin SDK.
- **No custom claims.** Role lives in Firestore (see "Roles: why not custom claims").
- **No properties migration.** Properties, units, chat, hot requests, reviews and the site CMS stay on localStorage in this slice.
- **No caretaker-assignment UI.** It needs buildings to exist in Firestore; it lands in slice 2.
- **No password auth.** Phone and Google only, so `PasswordCard` and the `hasPassword`/`setPassword`/`verifyPassword` trio are retired.

## The central idea: power comes from membership, not from the role label

The obvious design makes `role` the security boundary — "landlords may edit listings". That is wrong for this app, for two reasons that surfaced during design:

- A caretaker must be able to register on their own, because a caretaker may add a building themselves (supplying the landlord's details). So the role cannot be gated behind admin assignment.
- A caretaker attached to Building A must not be able to touch Building B. The role label cannot express that.

So: **`role` is which dashboard you see. Building membership is what you may change.** A freshly registered caretaker holds the caretaker role and can do nothing at all until they are attached to a building — either assigned by its landlord, or by adding one themselves.

This makes self-selected roles safe, and it makes the rules simple: authority is always read off the building document, never off the user.

## Data model

### `users/{uid}` (new collection)

```ts
interface UserDoc {
  uid: string;
  name: string;
  phone: string | null;          // E.164, e.g. '+254712345678'
  email: string | null;
  role: 'tenant' | 'landlord' | 'caretaker' | 'admin';
  photoURL: string | null;       // Cloud Storage download URL
  verified: boolean;             // admin-set; becomes LandlordInfo.verified
  status: 'active' | 'suspended';
  suspendedReason: string | null;
  suspendedAt: Timestamp | null;
  suspendedBy: string | null;    // admin uid
  createdAt: Timestamp;          // serverTimestamp()
  updatedAt: Timestamp;          // serverTimestamp()
}
```

**Owner-immutable fields: `role`, `verified`, `status`, `uid`, `createdAt`.** A user updates `name`, `email`, `phone` and `photoURL` and nothing else. Any write where an immutable field differs from the stored value is rejected unless the caller is an admin. This single rule is the difference between a real permission system and a decorative one.

**Phone is stored E.164** because that is what Firebase Auth returns. The existing `formatKenyanPhone()` in `AppContext.tsx` becomes display-only formatting, applied on render rather than on store.

**`role` is chosen at registration from tenant / landlord / caretaker.** `admin` is never self-selectable — the rule rejects `role: 'admin'` on create, and the first admin is set by hand in the Firebase console.

### `properties/{id}` — fields defined now, implemented in slice 2

Recorded here so slice 2 does not re-cut the model:

```ts
{
  landlordId: string;              // uid of the owner
  caretakerIds: string[];          // uids permitted to manage this building
  createdBy: string;               // uid — may be a caretaker
  landlordClaim: {                 // set when a caretaker adds the building
    name: string; phone: string; email: string | null;
  } | null;
  reviewStatus: 'ok' | 'pending_review';   // caretaker-created starts pending
  publiclyVisible: boolean;        // false while the owner is suspended
}
```

`caretakerIds` is an array on the building rather than a `memberships` collection: the rule `request.auth.uid in resource.data.caretakerIds` needs no extra document read, and a building has a handful of caretakers, not thousands.

`publiclyVisible` is denormalised because Firestore cannot filter a query by a field on another document — hiding a suspended landlord's listings requires the flag to sit on the listing itself.

### `properties/{id}/activity/{id}` — defined now, implemented in slice 2

```ts
{
  actorId: string; actorName: string; actorRole: UserRole;
  action: 'unit_status_changed' | 'unit_added' | 'unit_removed'
        | 'listing_edited' | 'hot_requested' | 'caretaker_assigned'
        | 'caretaker_removed' | 'building_added';
  targetId: string | null;
  before: unknown | null;
  after: unknown | null;
  createdAt: Timestamp;
}
```

Management actions only — not views, saves or enquiries. Readable by that building's landlord and by admins. **Create-only: no update or delete for anyone, including admins**, so a caretaker cannot erase their tracks. `actorId` is forced to equal `request.auth.uid` by rule, so an entry cannot be attributed to someone else.

Client-written audit entries are forgeable by omission — a caretaker could write the unit change and skip the log entry. Rules cannot require a companion write. Accepted for now; the fix is a Cloud Function trigger, and it is the most likely reason this project eventually adopts Functions.

## Suspension

A super admin suspends a landlord or caretaker who breaks the rules. Suspension does three things:

1. **Blocks every write.** Each write rule in the database calls `isActive()`. A suspended user may still sign in and read; the app shows a banner with the admin's reason.
2. **Hides their listings.** `publiclyVisible` flips to `false` on every building they own or created. (Slice 2.)
3. **Detaches them from buildings.** A suspended caretaker's uid is stripped from every `caretakerIds` array, so a landlord is not left with an inactive manager. Reinstating does **not** re-attach them — the landlord re-assigns deliberately. (Slice 2.)

All three run as one `writeBatch` from the admin dashboard. Batches cap at 500 documents; a landlord with more than 500 buildings would need chunking, which is not a realistic near-term concern but is noted rather than forgotten.

Sign-in is deliberately **not** disabled — that requires the Admin SDK and therefore Cloud Functions. A suspended user seeing their own dashboard read-only with a stated reason is also the more humane behaviour.

## Roles: why not custom claims

Custom claims (`request.auth.token.role`) avoid a document read per rule evaluation, but they are set with the Admin SDK, so they require Cloud Functions, and they go stale until the token refreshes — up to an hour. Both matter here: an admin assigning a role or suspending an abuser should take effect **immediately**, not on the next token refresh.

So the role lives in `users/{uid}` and rules read it with `get()`. Cost is one document read per rule evaluation, cached within a single request, against a 50k/day free tier.

**Migration path if reads ever bite:** add an `onWrite` trigger on `users/{uid}` that mirrors `role` and `status` into custom claims, switch the rule helpers from `get()` to `request.auth.token`, and force a client-side `getIdToken(true)` after any admin action. The rule helpers are centralised precisely so this is a change in one place.

## Security rules

Helpers, defined once and reused by every collection now and later:

```
function signedIn()   { return request.auth != null; }
function me()         { return get(/databases/$(database)/documents/users/$(request.auth.uid)).data; }
function isActive()   { return signedIn() && me().status == 'active'; }
function isAdmin()    { return isActive() && me().role == 'admin'; }
function unchanged(f) { return request.resource.data[f] == resource.data[f]; }
```

`users/{userId}`:

- **read** — any signed-in user. Caretaker and landlord contact details are shown on listings, so profiles are not private between members. Anonymous visitors cannot read them.
- **create** — only `request.auth.uid == userId`, only with `role in ['tenant','landlord','caretaker']`, `status == 'active'`, `verified == false`, and no suspension fields set.
- **update** — either the owner, active, with `role`, `verified`, `status`, `uid` and `createdAt` all unchanged; or an admin.
- **delete** — nobody. Accounts are suspended, not deleted, so the audit trail keeps its subjects.

Two consequences of `me()` being a `get()` on the caller's own document:

- A user who has authenticated but **not yet completed their profile** has no `users/{uid}` document, so `isActive()` is false and every write outside their own profile creation is rejected. This is correct and deliberate: you cannot act until we know who you are.
- Anonymous visitors cannot read `users`, but avatars in Cloud Storage **are** publicly readable. That is not a contradiction — from slice 2 a listing carries its caretaker's name and photo URL denormalised onto the building document, so a logged-out house hunter sees the picture without being able to enumerate the user directory.

Storage, `avatars/{uid}/{file}`:

- **read** — public. Avatars appear on listing cards seen by logged-out visitors.
- **write** — `request.auth.uid == uid`, content type `image/*`, under 2 MB.

## Architecture

```
src/services/firebase/
  app.ts       initializeApp from import.meta.env; exports auth, db, storage
  auth.ts      sendOtp, confirmOtp, signInWithGoogle, signOutUser
  users.ts     getUser, createUser, updateUser, subscribeToUser
  storage.ts   uploadAvatar, deleteAvatar
  admin.ts     listUsers, setRole, suspendUser, reinstateUser
src/context/AuthContext.tsx
firestore.rules   storage.rules   firebase.json   .firebaserc
```

`AuthContext` owns `onAuthStateChanged`, the live `users/{uid}` subscription, and exposes:

```ts
{ fbUser, profile, role, status: 'loading' | 'signed-out' | 'incomplete' | 'ready',
  sendOtp, confirmOtp, signInWithGoogle, signOut, completeProfile, updateProfile }
```

`AppContext` keeps its **exact current public field names** — `currentUser`, `userRole`, `isLoggedIn`, `login`, `logout`, `updateAccount`, `profileImage`, `setProfileImage` — and delegates each to `AuthContext`. No consumer component changes. Roughly 150 lines of localStorage and SHA-256 code leave the 1337-line file, which is a targeted improvement to a file that is doing too much, not a general refactor.

### The `loading` state is new and load-bearing

Firebase resolves auth asynchronously on every page load. The app currently assumes it knows who you are synchronously, because localStorage is synchronous. Without an explicit `loading` state, every refresh flashes the logged-out view before the dashboard appears. `App.tsx` gates on it.

### `incomplete`: profile completion

Firebase phone auth returns no display name; Google returns a name but no role. So a first sign-in with no `users/{uid}` document lands in `status: 'incomplete'` and routes to profile completion. **`RegisterPage` becomes that step** — same fields (name, email, role picker), reached after authentication rather than before it. There is no separate "register" path any more: you sign in, and if we do not know you yet, we ask.

## Files changed

**New:** the eight files above, plus `.env.local` (gitignored) and rules tests.

**Modified:**

| File | Change |
|---|---|
| `src/context/AppContext.tsx` | Auth state removed; delegates to `AuthContext`. Public API unchanged. |
| `src/components/views/LoginPage.tsx` | Real reCAPTCHA + `confirmationResult`; `DEMO_OTP` deleted; Google button added. |
| `src/components/views/RegisterPage.tsx` | Becomes post-auth profile completion. |
| `src/components/views/SettingsPage.tsx` | Password card → "linked sign-in methods". |
| `src/components/common/PasswordCard.tsx` | Deleted. |
| `src/components/common/ProfilePhotoPicker.tsx` | Uploads to Cloud Storage instead of localStorage. |
| `src/components/views/AdminDashboard.tsx` | New users panel: role assignment, suspend/reinstate with reason. |
| `src/App.tsx` | Gates on `status`; suspension banner. |
| `.env.example` | `VITE_FIREBASE_*` keys documented. |

`DEFAULT_ACCOUNT` stops being the signed-in user and remains only as mock-data seed. Vite needs no config change — `VITE_`-prefixed variables reach `import.meta.env` natively, and `.gitignore` already excludes `.env*` while keeping `.env.example`.

## Testing

**Firebase Emulator Suite** (auth, firestore, storage) so no test touches production.

**Rules tests** with `@firebase/rules-unit-testing`, written before the rules they cover. These are the tests that matter, because the rules are the security model:

- A tenant cannot write `role: 'admin'` to their own document.
- A user cannot change their own `role`, `verified` or `status` by any path.
- A user cannot create a document at another user's uid.
- A suspended user's writes are rejected; their reads are not.
- An anonymous visitor cannot read `users`.
- A signed-in user can read another user's profile.
- An admin can change any user's role and status.
- Nobody, including an admin, can delete a user document.
- Avatar upload succeeds for one's own uid, fails for another's, fails over 2 MB, fails for a non-image content type.

**Service tests** for phone normalisation to E.164 and the profile-completion branch. Auth UI flows are verified manually against the emulator — reCAPTCHA is not meaningfully unit-testable.

## Slicing

**Slice 1 — this spec.** Firebase project setup, phone OTP + Google, `users/{uid}`, self-picked roles, admin role assignment, avatar upload, suspension flag and write-blocking, the `isActive()` helper every future collection calls, and the rules test suite.

**Slice 2 — properties, membership & activity.** Properties and units into Firestore and Cloud Storage; `landlordId` / `caretakerIds` / `createdBy` / `landlordClaim`; the caretaker-assignment UI; the append-only activity feed on the landlord dashboard; the admin review queue for caretaker-created buildings; and the two suspension effects that need listings to exist.

**Later slices,** in no fixed order: chat, hot requests and payment, the site CMS and taxonomy, reviews and notifications.

## Setup steps for the operator

No Firebase project exists yet. Before implementation begins:

1. Create a project at console.firebase.google.com.
2. **Upgrade to the Blaze plan** — phone auth will not send a single SMS on Spark.
3. Authentication → Sign-in method → enable **Phone** and **Google**.
4. Firestore Database → create in **Native mode**. Pick the location nearest Kenya that the picker offers — check the list at creation time rather than trusting a value written here, since the set changes. **This choice is permanent and cannot be changed later.**
5. Storage → get started, same location as Firestore.
6. Project settings → add a Web app → copy the config into `.env.local` as `VITE_FIREBASE_*`.
7. Install `firebase`; dev-install `firebase-tools` and `@firebase/rules-unit-testing`. The repo carries both `bun.lock` and `package-lock.json` — confirm which one is authoritative before installing, so a second lockfile does not drift.
8. Add your own uid to `users/` by hand with `role: 'admin'` after your first sign-in — the rules forbid creating an admin from the client.

**Cost note.** Blaze is pay-as-you-go with the free tier intact, so the practical bill is SMS: roughly $0.01–0.05 per message depending on carrier. Set a budget alert in Google Cloud Billing. Firebase's phone-auth abuse protection is on by default; leave it on.

---

# Addendum — Slice 2 folded in: buildings, units and media

**Added:** 2026-08-28, after the slicing above was approved.

The operator asked for the backend to be completed rather than stopped at
identity, and added a requirement not in the original design: a definitive
inventory of what a landlord or caretaker must enter to set up a building and a
unit, and a marking of what each field feeds on the landing page versus the
details page. Slice 2 is therefore implemented alongside slice 1, and the
caretaker-assignment path described earlier is now real.

## Why the entry inventory was needed

`AddBuildingModal` collected fifteen fields and fabricated the rest. Read from
the code as it stood:

| Field | What the form did |
|---|---|
| `caretaker` | Hardcoded "Samuel Ochieng" on every building ever created |
| `landlord` | Hardcoded "Kariuki Heights Ltd" on every building |
| `location.coordinates` | `{ lat: -1.2921, lng: 36.8219 }` — the CBD, for every block in Nairobi |
| `bedrooms` / `bathrooms` / `squareMeters` | Fixed at 1 / 1 / 65 |
| `amenities` | All five written unconditionally, ignoring the form's own five checkboxes |
| `verified` | `true`, awarded by the form to itself |
| `description` | Generated from a sentence template |
| `nearbyLandmarks` | Two invented entries |

Every one of these is now entered, derived from what was entered, or set by an
admin. `validateBuildingDraft()` in `services/firebase/properties.ts` is the
enforcement point, and it returns all problems at once rather than the first, so
a long form is corrected in one pass.

## The display map

`src/data/propertyFieldMap.ts` is the single source of truth, marking each field
with `surfaces: ('card' | 'details' | 'unit' | 'admin' | 'none')[]`, whether it
is `required`, and who enters it. The landing page renders `PropertyCard` for
the first nine listings (hot first), so **`card` is what a house hunter sees
before clicking**:

- **Landing page (card):** title, type, area, county, nearby landmarks, rent,
  bedrooms, bathrooms, floor area, amenities, parking, floor number, images[0],
  vacant-unit count, verified badge, hot badge, listed date, managed-by.
- **Details page only:** building name, description, street, map pin, deposit,
  service charge, water supply, electricity meter, total floors, furnishing,
  pets, available-from, unit layout, full gallery, building video tour, the
  inventory breakdown, and landlord/caretaker profile detail.
- **Admin only, never public:** landlordId, caretakerIds, createdBy,
  landlordClaim, reviewStatus, publiclyVisible, and all tenant identity.

Three fields declared in `types/index.ts` — `virtualTour360Url`, `floorPlans`,
`managementNotes` — are rendered by no component at all. They are recorded in
`UNRENDERED_FIELDS` and deliberately have no entry form: nobody should be asked
for data nothing displays.

## Unit media

Unchanged from the limits the UI already enforced, now enforced in three places
that must agree — the form, `services/firebase/media.ts`, and `storage.rules`:

- **Photos:** minimum 1, maximum 12. The first is the unit thumbnail. 5 MB each.
- **Video:** exactly one walkthrough per unit, 120 seconds maximum, 60 MB.
  Optional but recommended. Duration is read client-side by decoding the file's
  metadata **before** any bytes upload, so an over-long video does not cost a
  caretaker their data bundle before being rejected. Storage rules cannot
  inspect duration, only bytes and MIME type, so the byte cap is the server-side
  backstop.

## Tenant privacy — a decision not in the original spec

A unit document is publicly readable, because the details page must show what is
vacant and at what rent. Storing the occupant's name and phone there would
publish them to anyone who opened the listing.

Tenant identity therefore lives at
`properties/{id}/units/{unitId}/private/tenancy`, readable only by that
building's managers. This makes the privacy a property of the database rather
than a promise the UI makes. Vacating a unit clears the record rather than
leaving the last occupant attached to an empty house.

## Known gaps, stated rather than hidden

1. **Activity entries are forgeable by omission.** Rules can pin `actorId` and
   forbid edits, but cannot require that a unit change be accompanied by a log
   write. Every mutation path in the client calls `activity.record()`, but that
   is a convention the client honours, not a guarantee the server enforces.
   Closing it needs a Cloud Functions trigger. This is the most likely reason
   the project eventually adopts Functions.
2. **Storage rules cannot check building membership,** because Storage rules
   cannot read Firestore. Any signed-in user can upload a correctly-typed,
   correctly-sized file to a `properties/` or `units/` path. They cannot attach
   it to a listing — that is a Firestore write, and membership-checked — so the
   exposure is wasted quota, not a hijacked listing.
3. **`deleteBuilding` does not remove its Storage objects.** Walking the folder
   can exceed a single client call; orphaned files cost storage but break
   nothing. A scheduled cleanup belongs with Functions.
4. **Suspension batches at 450 operations per commit** and chunks beyond that.

## What was built

Config: `firebase.json`, `.firebaserc`, `firestore.rules` (180 lines),
`storage.rules`, `firestore.indexes.json` (5 composite indexes).

Services: `app.ts`, `auth.ts`, `users.ts`, `media.ts`, `properties.ts`,
`units.ts`, `activity.ts`, `admin.ts`, `errors.ts`.

Context: `AuthContext.tsx`. Types: `types/backend.ts`, ownership fields on
`Property`, `vite-env.d.ts`. Data: `data/propertyFieldMap.ts`.

Tests: 60 security-rules tests across `tests/users.rules.test.ts` and
`tests/properties.rules.test.ts`, run with `npm test` against the emulator
suite. All 60 pass.

## Still to do — UI wiring

The backend is complete and tested; the components have not been repointed at
it. `AppContext` still reads localStorage, and `AddBuildingModal`,
`UnitUploadModal`, `LoginPage`, `RegisterPage`, `SettingsPage`,
`ProfilePhotoPicker` and `AdminDashboard` still call the old local actions. That
wiring is the next piece of work, and it is what makes the field inventory above
visible to an operator rather than only enforced beneath them.
