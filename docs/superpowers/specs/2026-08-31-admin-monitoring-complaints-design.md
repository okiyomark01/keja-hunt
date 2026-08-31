# Admin monitoring and complaint-driven enforcement

Date: 2026-08-31

## The problem

The super admin can already approve, suspend and reinstate accounts —
`suspendUser` in `src/services/firebase/admin.ts` does the hard part well, and
`isActive()` in the rules makes the suspension real rather than cosmetic. Two
things are missing.

First, **nobody can report anything**. There is no complaint anywhere in the
codebase, so the decision to suspend a landlord rests on whatever reached the
admin out of band. The admin has the power and no evidence.

Second, **the admin cannot see the site**. `activity.ts` reads one building's
subcollection at a time, which serves a landlord auditing their own caretakers
and nobody else. The Executive Overview tab shows invented numbers — "42,000+
users", "KSh 18.9M", a growth chart of hardcoded literals, and a fake M-Pesa
log. An operator reading that screen learns nothing true.

## What this adds

A `complaints` collection, a queue that groups complaints by the account they
are against, and a site-wide activity feed. Suspension itself is untouched: the
queue calls the existing `suspendUser` and `setUserApproved`.

## Decisions

**Any active signed-in user may file.** Not tenants only — a landlord needs to
be able to report a caretaker who mismanaged their block. Not anonymous
visitors — without Cloud Functions there is no rate limit, and an open endpoint
that damages someone's livelihood is an obvious abuse target.

**Crossing the threshold flags; it never acts.** Three open complaints surface
the account in a queue with the complaints attached. A human still clicks
Suspend. Auto-suspension would let three coordinated tenants take a legitimate
landlord's listings offline, and `suspendUser` requires a reason the suspended
person can read — an automated trigger cannot write one honestly.

**One complaint per reporter per target, enforced by document id.** The id is
`${reporterUid}_${againstUid}`, so a second report is a create over an existing
document and the rules reject it. A query-based check would race and could be
bypassed by writing directly.

**The threshold counts `open` complaints only.** Dismissing bad-faith reports
clears the flag. Without this an account stays marked forever after one bad
week.

**Only admins read the collection.** The accused cannot see complaints against
them, not even the count. Letting a landlord learn who reported them is how
retaliation starts, and retaliation is what stops the next person reporting.

## Data model

`complaints/{reporterUid}_{againstUid}`

| field | type | note |
|---|---|---|
| `againstUid` | string | the landlord or caretaker |
| `againstRole` | `'landlord' \| 'caretaker'` | |
| `againstName` | string | denormalised so the queue renders without N reads |
| `reporterUid` | string | pinned to the caller by rule |
| `reporterName` | string | |
| `propertyId` | string \| null | which building the problem happened at |
| `propertyTitle` | string \| null | denormalised |
| `category` | `ComplaintCategory` | see below |
| `details` | string | 20–1000 chars, required |
| `status` | `'open' \| 'upheld' \| 'dismissed'` | |
| `resolvedBy` | string \| null | admin uid |
| `resolvedNote` | string \| null | |
| `createdAt` | timestamp | |
| `resolvedAt` | timestamp \| null | |

Categories: `misleading_listing`, `unresponsive`, `harassment`, `illegal_fee`,
`poor_maintenance`, `other`.

`COMPLAINT_THRESHOLD = 3`, exported from `src/types/backend.ts` beside the
existing media constants.

## Security rules

```
match /complaints/{complaintId} {
  allow read: if isAdmin();

  allow create: if isActive()
    && complaintId == uid() + '_' + request.resource.data.againstUid
    && request.resource.data.reporterUid == uid()
    && request.resource.data.againstUid != uid()
    && request.resource.data.status == 'open'
    && request.resource.data.resolvedBy == null
    && request.resource.data.details.size() >= 20
    && request.resource.data.details.size() <= 1000;

  allow update: if isAdmin()
    && onlyChanged(['status', 'resolvedBy', 'resolvedNote', 'resolvedAt']);

  allow delete: if false;
}
```

`isActive()` rather than `isApproved()`: an ordinary unvetted tenant is exactly
who files these, but a suspended user should not be able to file retaliatory
complaints. The update allow-list means nobody edits the accusation after the
fact — not the reporter, not the accused, not the admin resolving it.

## Site-wide activity

`watchAllActivity()` uses `collectionGroup(db, 'activity')` ordered by
`createdAt desc`. Two things this needs that are easy to miss:

1. A collection-group query is not evaluated against
   `match /properties/{propertyId}/activity/{entryId}`. It needs its own
   `match /{path=**}/activity/{entryId} { allow read: if isAdmin(); }`.
2. A `COLLECTION_GROUP`-scoped index on `activity` / `createdAt DESC`. The
   emulator does not enforce indexes — `firestore.indexes.json` says so in its
   own header comment — so omitting this passes every local test and fails only
   against the live project.

## Components

- `src/services/firebase/complaints.ts` — `fileComplaint`, `hasReported`,
  `listComplaints`, `complaintCountsByUser`, `resolveComplaint`.
- `src/services/firebase/admin.ts` — gains `adminStats()`, real counts for the
  Overview tab.
- `src/services/firebase/activity.ts` — gains `listAllActivity` /
  `watchAllActivity`.
- `src/components/common/ReportUserModal.tsx` — category, details, counter.
  Opened from the Management card on `PropertyDetailsPage`, once for the
  caretaker and once for the landlord. Hidden when `property.landlordId` is
  absent (mock data), and signed-out users get the existing
  `AuthRequiredModal`, matching the phone-reveal behaviour already there.
- `src/components/admin/ComplaintsQueue.tsx` — flagged accounts first with
  Suspend / Withdraw approval, then all open complaints with Uphold / Dismiss.
  Follows the `ReviewQueue` shape: `backendLive` guard, refresh, busy-id state,
  `friendlyError` toasts.
- `src/components/views/AdminDashboard.tsx` — new `complaints` tab, real
  Overview stats, site-wide activity feed replacing the invented growth chart
  and fake system log.
- `src/components/admin/UsersManager.tsx` — a complaint-count badge per user,
  passed in as a prop so the component stays a dumb display.

## Testing

`tests/complaints.rules.test.ts`, following the existing rules-test pattern:
a tenant can file; filing twice against the same person fails; self-reporting
fails; a suspended user cannot file; the accused cannot read; a non-admin
cannot resolve; an admin resolving cannot alter `details` or `againstUid`;
details shorter than 20 or longer than 1000 chars are rejected.

## Deliberately excluded

No auto-suspension. No notification to the accused. No appeals flow — the
suspension banner already carries the reason. No historical snapshots, so the
Overview reports current counts rather than a growth trend; the fabricated
chart is removed rather than kept as decoration.
