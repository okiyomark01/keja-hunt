# Keja Hunt

Rental housing platform for Nairobi — hunt houses from your seat.

Tenants search listings by zone, house type and price, save favourites and talk to
landlords without leaving the app. Landlords and caretakers manage their own buildings,
units and tenants. Admins run the whole thing.

**Live:** https://keja-hunt-ten.vercel.app

## What it does

Four distinct roles, each with its own dashboard and its own permissions:

| Role | Can do |
|---|---|
| **Tenant** | Search and filter listings, save favourites, review properties, raise complaints, message landlords |
| **Landlord** | List and edit buildings and units, manage media, handle tenant complaints, view activity |
| **Caretaker** | Day-to-day management of buildings delegated to them by a landlord |
| **Admin** | User management, listing moderation, house-type taxonomy, platform stats |

Listings are organised by eleven Nairobi zones — Westlands & Parklands, Kilimani &
Kileleshwa, Central & CBD, Karen & Langata, South, Eastlands, Embakasi & Airport,
Kasarani & Roysambu, Ruaraka & Thika Road, Dagoretti & Ngong Road, and Satellite Towns.
House types are not a fixed union in the code: admins add new ones at runtime.

People sign in with a **Kenyan phone number and a password**, not an email address,
because that is what the market actually uses.

## Stack

React 19 · TypeScript · Vite · Firebase (Auth, Firestore, Storage) · Recharts ·
Gemini API · Vitest

## Security model

Authorisation lives in `firestore.rules` (320 lines) and `storage.rules`, not in the
client. The client is treated as untrusted — a tenant cannot read another tenant's
record, and a landlord cannot touch a building they do not own, regardless of what the
UI allows.

Those rules are tested rather than assumed. `tests/adminstats.rules.test.ts` runs
against the Firestore emulator via `@firebase/rules-unit-testing` and asserts both the
permitted and the forbidden paths.

```bash
npm test          # spins up the emulator, runs the suite against it
npm run test:watch
```

## Running locally

**Prerequisites:** Node.js, Firebase CLI

```bash
npm install
cp .env.example .env.local     # then fill in your own Firebase + Gemini keys
npm run dev:local              # emulators + seed data + dev server
```

`npm run dev:local` boots the Auth, Firestore and Storage emulators, seeds them and
starts Vite, so you get a working app with data and no live Firebase project.

To run against a real project instead, set the Firebase config in `.env.local` and use
`npm run dev`.

## Useful scripts

| Script | Purpose |
|---|---|
| `npm run emulators` | Auth, Firestore and Storage emulators on their own |
| `npm run seed` | Seed the emulator with sample buildings, units and users |
| `npm run rules:deploy` | Deploy Firestore and Storage rules |
| `npm run promote` | Grant a user the admin role |
| `npm run grant` | Assign buildings to a landlord |
| `npm run lint` | `tsc --noEmit` |

## Layout

```
src/
  components/views/   19 page-level views, including the four role dashboards
  services/firebase/  auth, properties, units, users, media, complaints, activity, admin
  context/            app-wide state
  types/              shared domain types, zone taxonomy
firestore.rules       authorisation, tested in tests/
tests/                rules tests and unit tests
scripts/              seeding, migration and admin tooling
```

---

Built by [Mark Odhiambo Musumba](https://github.com/okiyomark01).
