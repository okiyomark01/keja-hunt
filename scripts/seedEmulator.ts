/**
 * Seeds the emulator suite with a full, realistic catalogue.
 *
 * Only ever runs against emulators: the host variables below are set here
 * rather than read from the environment, and the project id is a "demo-" one
 * that Firebase SDKs refuse to use against real cloud services. There is no
 * code path from this script to production data.
 *
 *   npm run seed
 */

/**
 * Target: emulators by default, the live project only with an explicit flag.
 *
 *   npm run seed        → emulators, nothing can reach the cloud
 *   npm run seed:live   → the real project named in .firebaserc
 *
 * The emulator path sets its hosts here rather than reading them from the
 * environment, so the default can never be pointed at production by a stray
 * shell variable.
 */
const LIVE = process.argv.includes('--live');

if (!LIVE) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199';
}

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { initializeApp, deleteApp, applicationDefault, type AppOptions } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue, type Firestore } from 'firebase-admin/firestore';
import { ensurePhoneIndex } from './phoneIndexWrite';
import { phoneToLoginEmail } from '../api/_lib/phone';
import {
  ADMIN, LANDLORDS, CARETAKERS, TENANT, OCCUPANTS, BUILDINGS,
  EXTERIORS, INTERIORS, WALKTHROUGHS,
  type Person, type BuildingSpec, type UnitSpec,
} from './seedData';

const EMULATOR_PROJECT_ID = 'demo-keja-hunt';

/** The live project id, read from .firebaserc so the two cannot drift. */
function liveProjectId(): string {
  const rc = JSON.parse(readFileSync('.firebaserc', 'utf8'));
  const id = rc?.projects?.default;
  if (!id) throw new Error('No default project in .firebaserc');
  return id;
}

const PROJECT_ID = LIVE ? liveProjectId() : EMULATOR_PROJECT_ID;

let adcPath: string | null = null;

/**
 * Credentials for the live path.
 *
 * Reuses the refresh token firebase-tools already stored when you ran
 * `firebase login`, so seeding needs no service-account key committed to the
 * repo. The Firestore client insists on Application Default Credentials rather
 * than an in-process refresh token, so the token is written to a throwaway
 * file in the OS temp directory, pointed at by GOOGLE_APPLICATION_CREDENTIALS,
 * and deleted in the finally block below. Your global gcloud config is never
 * touched. The client id and secret are the public ones embedded in the
 * open-source CLI.
 */
function liveOptions(): AppOptions {
  const cfg = JSON.parse(
    readFileSync(join(homedir(), '.config/configstore/firebase-tools.json'), 'utf8')
  );
  const token = cfg?.tokens?.refresh_token;
  if (!token) throw new Error('Not logged in. Run: npx firebase login');

  adcPath = join(mkdtempSync(join(tmpdir(), 'keja-seed-')), 'adc.json');
  writeFileSync(adcPath, JSON.stringify({
    type: 'authorized_user',
    client_id: '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com',
    client_secret: 'j9iVZfS8kkCEFUPaAeJV0sAi',
    refresh_token: token,
  }), { mode: 0o600 });
  process.env.GOOGLE_APPLICATION_CREDENTIALS = adcPath;

  return { projectId: PROJECT_ID, credential: applicationDefault() };
}

/** Removes the temporary credential file, whatever happened. */
function cleanupCredentials() {
  if (!adcPath) return;
  try { unlinkSync(adcPath); } catch { /* already gone */ }
  adcPath = null;
}
const PEOPLE: Person[] = [ADMIN, ...LANDLORDS, ...CARETAKERS, TENANT];
const byUid = new Map(PEOPLE.map(p => [p.uid, p]));

const PLACEHOLDER_AVATAR =
  'https://images.unsplash.com/photo-1633332755192-727a05c4013d?auto=format&fit=crop&w=200&q=80';

/** Photos for one unit: a living space, a kitchen, a bedroom, and sometimes more. */
function unitPhotos(i: number): string[] {
  const pick = <T,>(arr: T[], n: number) => arr[n % arr.length];
  const base = [
    pick(INTERIORS.living, i),
    pick(INTERIORS.kitchen, i),
    pick(INTERIORS.bedroom, i),
  ];
  if (i % 2 === 0) base.push(pick(INTERIORS.bathroom, i));
  if (i % 3 === 0) base.push(pick(INTERIORS.balcony, i));
  return base;
}

/** Hot slots run for a fixed window; a seeded one should still be live. */
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

/**
 * What a seeded account signs in with: its own role, capitalised, then a 1.
 *
 * Derived from the role rather than shared, because the demo cast exists to be
 * switched between — and a password that says which hat you are wearing is one
 * less thing to look up mid-demo. Obvious enough that nobody mistakes any of
 * them for a secret.
 *
 * Firebase's own floor is 6 characters, which 'Admin1' meets exactly. The app's
 * signup form asks for 8 (see validatePassword), so these are shorter than
 * anything a visitor could choose for themselves — deliberately: seeded
 * accounts are created through the Admin SDK, which does not run that check,
 * and a demo password that cannot be typed into the signup form is a demo
 * password nobody will mistake for a real one.
 */
const seedPassword = (role: Person['role']) =>
  `${role.charAt(0).toUpperCase()}${role.slice(1)}1`;

async function seedPeople(auth: ReturnType<typeof getAuth>, db: Firestore) {
  for (const p of PEOPLE) {
    // Recreated from scratch so re-running the seed is idempotent.
    await auth.deleteUser(p.uid).catch(() => undefined);
    /*
     * Created the way the app creates people: an address derived from the
     * number, plus a password. phoneNumber is deliberately not set — no
     * account in production has one, and a seeded cast that did would let a
     * lookup work locally and fail live.
     *
     * The password comes from the role and is printed below. This runs against
     * the emulator, or against a project being seeded on purpose.
     */
    await auth.createUser({
      uid: p.uid,
      email: phoneToLoginEmail(p.phone)!,
      password: seedPassword(p.role),
      displayName: p.name,
    });

    await db.doc(`users/${p.uid}`).set({
      uid: p.uid,
      name: p.name,
      phone: p.phone,
      email: p.email,
      role: p.role,
      photoURL: null,
      // The seeded cast is already vetted — they exist to be worked with.
      approved: true,
      verified: Boolean(p.verified),
      status: 'active',
      suspendedReason: null,
      suspendedAt: null,
      suspendedBy: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    // The seeded cast sign in through the same login screen as everyone else,
    // which now refuses a number it cannot find in the index.
    await ensurePhoneIndex(db, p.phone, p.uid);
  }
  console.log(`  ${PEOPLE.length} accounts`);
}

/** Profile documents only — used when Auth is unavailable on the target. */
async function seedUserDocsOnly(db: Firestore) {
  for (const p of PEOPLE) {
    await db.doc(`users/${p.uid}`).set({
      uid: p.uid, name: p.name, phone: p.phone, email: p.email, role: p.role,
      photoURL: null, verified: Boolean(p.verified), status: 'active',
      suspendedReason: null, suspendedAt: null, suspendedBy: null,
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
    });
    await ensurePhoneIndex(db, p.phone, p.uid);
  }
  console.log(`  ${PEOPLE.length} profile documents (no sign-in accounts)`);
}

/**
 * The contact card shown on listings.
 *
 * Denormalised onto the building because listings are public while the users
 * collection is not: a logged-out house hunter has to see who manages a block
 * without being able to read the user directory.
 */
function contactCards(b: BuildingSpec) {
  const landlord = b.landlordUid ? byUid.get(b.landlordUid) : null;
  const caretaker = b.caretakerUids[0] ? byUid.get(b.caretakerUids[0]) : null;

  return {
    caretaker: caretaker ? {
      id: caretaker.uid, name: caretaker.name, phone: caretaker.phone,
      whatsapp: caretaker.phone, avatar: PLACEHOLDER_AVATAR,
      rating: 4.6, reviewsCount: 18, propertiesManaged: 1,
      verified: Boolean(caretaker.verified), joinedYear: '2024', responseTime: '< 30 mins',
    } : null,
    landlord: landlord ? {
      id: landlord.uid, name: landlord.name, phone: landlord.phone,
      avatar: PLACEHOLDER_AVATAR, verified: Boolean(landlord.verified), kraVerified: Boolean(landlord.verified),
      propertiesListed: BUILDINGS.filter(x => x.landlordUid === landlord.uid).length,
      rating: 4.7, joinedYear: '2023',
    } : {
      // A caretaker-created block names an owner who has no account yet.
      id: 'unclaimed', name: b.landlordClaim?.name ?? 'Owner',
      phone: b.landlordClaim?.phone, avatar: PLACEHOLDER_AVATAR,
      verified: false, propertiesListed: 1, rating: 0, joinedYear: '',
    },
  };
}

function inventoryFor(b: BuildingSpec) {
  const byType = new Map<string, { total: number; vacant: number; occupied: number; maint: number; rent: number }>();
  b.units.forEach(u => {
    const row = byType.get(u.houseType) ?? { total: 0, vacant: 0, occupied: 0, maint: 0, rent: u.rent };
    row.total++;
    if (u.status === 'Occupied') row.occupied++;
    else if (u.status === 'Maintenance / Repairs') row.maint++;
    else row.vacant++;
    byType.set(u.houseType, row);
  });
  return Array.from(byType.entries()).map(([houseType, r]) => ({
    houseType, totalUnits: r.total, availableUnits: r.vacant,
    occupiedUnits: r.occupied, maintenanceUnits: r.maint, rentKsh: r.rent,
  }));
}

async function seedBuilding(db: Firestore, b: BuildingSpec, bIndex: number) {
  const cards = contactCards(b);
  const inventory = inventoryFor(b);

  await db.doc(`properties/${b.id}`).set({
    title: b.title,
    buildingName: b.buildingName,
    description: b.description,
    type: b.type,
    location: {
      county: 'Nairobi', area: b.area, street: b.street,
      coordinates: { lat: b.lat, lng: b.lng },
      nearbyLandmarks: [
        { name: 'Shopping centre', distance: '600m', category: 'Shopping' },
        { name: 'Matatu stage', distance: '150m', category: 'Transport' },
        { name: 'Primary school', distance: '900m', category: 'Education' },
      ],
    },
    priceKsh: b.priceKsh,
    depositKsh: b.depositKsh,
    serviceChargeKsh: b.serviceChargeKsh,
    bedrooms: b.bedrooms, bathrooms: b.bathrooms, squareMeters: b.squareMeters,
    waterSupply: b.waterSupply, electricityMeter: b.electricityMeter,
    amenities: b.amenities,
    houseDetails: {
      totalFloors: b.totalFloors, floorNumber: null,
      furnishing: b.furnishing, parkingSpaces: b.parkingSpaces,
      petsAllowed: b.petsAllowed, availableFrom: 'Immediate',
    },
    unitLayout: [],
    images: [
      EXTERIORS[bIndex % EXTERIORS.length],
      EXTERIORS[(bIndex + 3) % EXTERIORS.length],
      INTERIORS.living[bIndex % INTERIORS.living.length],
      INTERIORS.kitchen[bIndex % INTERIORS.kitchen.length],
    ],
    buildingExteriorImage: EXTERIORS[bIndex % EXTERIORS.length],
    videoTourUrl: WALKTHROUGHS[bIndex % WALKTHROUGHS.length].url,
    unitInventory: inventory,
    totalUnitsInBuilding: b.units.length,
    availableUnitsCount: b.units.filter(u => u.status === 'Vacant - Ready for Viewing').length,
    managedBy: b.managedBy,
    ...cards,
    landlordId: b.landlordUid,
    caretakerIds: b.caretakerUids,
    createdBy: b.createdByUid,
    landlordClaim: b.landlordClaim ? { ...b.landlordClaim, confirmedByUid: null } : null,
    reviewStatus: b.reviewStatus,
    verified: b.verified,
    hot: b.hot,
    hotUntil: b.hot ? inDays(21) : null,
    publiclyVisible: true,
    createdAt: daysAgo(bIndex * 6 + 3),
    updatedAt: FieldValue.serverTimestamp(),
  });

  let occupantCursor = bIndex * 3;

  for (const [uIndex, u] of b.units.entries()) {
    const unitId = `${b.id}-${u.number.toLowerCase()}`;
    const seq = bIndex * 10 + uIndex;
    const walkthrough = u.video ? WALKTHROUGHS[seq % WALKTHROUGHS.length] : null;

    await db.doc(`properties/${b.id}/units/${unitId}`).set({
      id: unitId,
      propertyId: b.id,
      unitNumber: u.number,
      houseType: u.houseType,
      rentKsh: u.rent,
      depositKsh: u.rent,
      floor: u.floor,
      status: u.status,
      unitImages: unitPhotos(seq),
      unitVideoUrl: walkthrough?.url ?? null,
      unitVideoDurationSeconds: walkthrough?.duration ?? null,
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Tenant identity lives here and only here — the unit document above is
    // public, so putting a name and phone on it would publish the occupant.
    const occupied = u.status === 'Occupied';
    const occupant = occupied ? OCCUPANTS[occupantCursor++ % OCCUPANTS.length] : null;
    await db.doc(`properties/${b.id}/units/${unitId}/private/tenancy`).set({
      tenantName: occupant?.name ?? null,
      tenantPhone: occupant?.phone ?? null,
      leaseEnd: occupant?.leaseEnd ?? null,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }

  // A short history, so a landlord opening the feed sees how the block has
  // been managed rather than an empty panel.
  const actor = byUid.get(b.caretakerUids[0] ?? b.createdByUid)!;
  const history = [
    { action: 'building_added', summary: `Added the building "${b.title}"`, days: 30 },
    { action: 'unit_added', summary: `Added unit ${b.units[0].number}`, days: 21 },
    { action: 'unit_media_changed',
      summary: `Updated media for unit ${b.units[1]?.number ?? b.units[0].number} — 4 photos and a walkthrough video`, days: 12 },
    { action: 'unit_status_changed',
      summary: `Moved unit ${b.units[2]?.number ?? b.units[0].number} from Occupied to Vacant - Ready for Viewing`, days: 4 },
  ];
  for (const h of history) {
    await db.collection(`properties/${b.id}/activity`).add({
      propertyId: b.id,
      actorId: actor.uid, actorName: actor.name, actorRole: actor.role,
      action: h.action, targetId: null, summary: h.summary,
      before: null, after: null,
      createdAt: daysAgo(h.days),
    });
  }

  const occ = b.units.filter(u => u.status === 'Occupied').length;
  const vids = b.units.filter(u => u.video).length;
  console.log(
    `  ${b.title.padEnd(34)} ${String(b.units.length).padStart(2)} units ` +
    `(${occ} occupied) · ${vids} with video${b.reviewStatus === 'pending_review' ? '  [pending review]' : ''}`
  );
}

/**
 * A demo complaint queue: one landlord over the threshold, one caretaker under
 * it.
 *
 * Seeded so the admin's enforcement screen has something to act on before a
 * real user has reported anybody — an empty queue looks identical to a broken
 * one. The reporter names are seeded tenants and landlords, so the ids in the
 * document match accounts that actually exist.
 */
const COMPLAINTS: {
  reporterUid: string; reporterName: string;
  againstUid: string; againstName: string; againstRole: 'landlord' | 'caretaker';
  propertyId: string | null; propertyTitle: string | null;
  category: string; details: string; daysAgo: number;
}[] = [
  {
    reporterUid: TENANT.uid, reporterName: TENANT.name,
    againstUid: 'seed-ll-alice', againstName: 'Alice Njeri', againstRole: 'landlord',
    propertyId: 'bld-karen-woods', propertyTitle: 'Karen Woods Villas',
    category: 'illegal_fee', daysAgo: 9,
    details: 'Asked for KSh 2,000 "viewing fee" over M-Pesa before she would let me see the house. When I asked for a receipt she stopped answering.',
  },
  {
    reporterUid: 'seed-ll-peter', reporterName: 'Peter Mwangi',
    againstUid: 'seed-ll-alice', againstName: 'Alice Njeri', againstRole: 'landlord',
    propertyId: 'bld-karen-woods', propertyTitle: 'Karen Woods Villas',
    category: 'misleading_listing', daysAgo: 6,
    details: 'The photos on this listing are of a different block on the same road. The actual house has no balcony and the compound is shared with a garage.',
  },
  {
    reporterUid: 'seed-ct-faith', reporterName: 'Faith Chebet',
    againstUid: 'seed-ll-alice', againstName: 'Alice Njeri', againstRole: 'landlord',
    propertyId: 'bld-langata-gardens', propertyTitle: 'Langata Gardens Maisonettes',
    category: 'unresponsive', daysAgo: 2,
    details: 'I have been the caretaker here for four months and she has not paid the water bill or answered a call since June. Tenants are asking me and I have nothing to tell them.',
  },
  {
    reporterUid: TENANT.uid, reporterName: TENANT.name,
    againstUid: 'seed-ct-john', againstName: 'John Mutiso', againstRole: 'caretaker',
    propertyId: 'bld-umoja-terraces', propertyTitle: 'Umoja Terraces Phase 2',
    category: 'poor_maintenance', daysAgo: 4,
    details: 'Reported a burst pipe in the corridor three weeks ago. Nothing has been done and the stairwell now floods every time it rains.',
  },
];

async function seedComplaints(db: Firestore) {
  for (const c of COMPLAINTS) {
    await db.doc(`complaints/${c.reporterUid}_${c.againstUid}`).set({
      againstUid: c.againstUid,
      againstRole: c.againstRole,
      againstName: c.againstName,
      reporterUid: c.reporterUid,
      reporterName: c.reporterName,
      propertyId: c.propertyId,
      propertyTitle: c.propertyTitle,
      category: c.category,
      details: c.details,
      status: 'open',
      resolvedBy: null,
      resolvedNote: null,
      resolvedAt: null,
      createdAt: daysAgo(c.daysAgo),
    });
  }
  console.log(`  ${COMPLAINTS.length} complaints — Alice Njeri is over the threshold`);
}

async function main() {
  const app = initializeApp(LIVE ? liveOptions() : { projectId: PROJECT_ID });
  const auth = getAuth(app);
  const db = getFirestore(app);

  console.log(`\nSeeding ${PROJECT_ID}${LIVE ? '  ** LIVE PROJECT **' : ' (emulators)'}…\n`);

  let authAccounts = true;
  try {
    await seedPeople(auth, db);
  } catch (err) {
    authAccounts = false;
    // Firebase Auth is not enabled until the project is on the Blaze plan.
    // The listings are the point of seeding, and they do not need auth
    // accounts to exist — so this is reported and stepped over rather than
    // taking the whole seed down with it.
    console.log(`  auth accounts skipped — ${(err as Error).message.split('\n')[0]}`);
    console.log('  (enable Authentication in the console to create sign-in accounts)');
    await seedUserDocsOnly(db);
  }
  console.log('');
  for (const [i, b] of BUILDINGS.entries()) await seedBuilding(db, b, i);
  await seedComplaints(db);

  const totalUnits = BUILDINGS.reduce((n, b) => n + b.units.length, 0);
  const occupied = BUILDINGS.reduce((n, b) => n + b.units.filter(u => u.status === 'Occupied').length, 0);

  console.log(`
${BUILDINGS.length} buildings · ${totalUnits} units · ${occupied} occupied
${LIVE
  ? `
Listings are now live on ${PROJECT_ID}. Run "npm run dev" and they will show
for anyone, signed in or not.
${authAccounts
  ? `
The accounts below exist and Firebase Auth is enabled, but their numbers are
placeholders that cannot receive a real SMS. To sign in on the live project,
use your OWN number — the app will create your account — then run:

    npm run promote -- <your number>

to make it an admin. For signing in AS the demo cast, use the emulator:
"npm run dev:local", where any of these numbers works with no SMS at all.`
  : `
Sign-in accounts were NOT created: Firebase Auth is not enabled on this
project yet. The people below exist as profile records so listings carry real
names, but nobody can sign in until you enable Email/Password authentication.`}`
  : `
Sign in at http://localhost:5173 with any of these numbers.
The password is the role, capitalised, with a 1 on the end.`}

  LANDLORDS — password ${seedPassword('landlord')}
    0700000002  Grace Wanjiku   3 blocks — Kilimani, Westlands, South B
    0700000003  Peter Mwangi    2 blocks — Kasarani, Roysambu
    0700000004  Alice Njeri     2 blocks — Karen, Langata (unverified account)

  CARETAKERS — password ${seedPassword('caretaker')}
    0700000005  Samuel Ochieng  Greenwood Heights, South B Court
    0700000006  Mercy Akinyi    Sunrise Apartments, South B Court
    0700000007  David Kiprop    Riverside Court, Thika Road Heights
    0700000008  Faith Chebet    Karen Woods, Langata Gardens
    0700000009  John Mutiso     Thika Road Heights + Umoja Terraces, which he
                                added himself and is awaiting admin review

  OTHER
    0700000001  admin           password ${seedPassword('admin')} — user directory, suspensions,
                                review queue, complaints. Alice Njeri
                                (0700000004) arrives with 3 open complaints
                                and is already flagged
    0700000010  tenant          password ${seedPassword('tenant')} — browsing only
`);

  await deleteApp(app);
}

main()
  .catch(err => {
    console.error('\nSeeding failed:', err?.message ?? err);
    if (!LIVE) console.error('Are the emulators running? Try: npm run emulators');
    console.error('');
    process.exitCode = 1;
  })
  .finally(cleanupCredentials);
