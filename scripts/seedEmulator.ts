/**
 * Seeds the emulator suite with accounts and buildings to test against.
 *
 * Only ever runs against emulators: the host variables below are set here
 * rather than read from the environment, and the project id is a "demo-"
 * one that Firebase SDKs refuse to use against real cloud services. There is
 * no code path from this script to production data.
 *
 *   npm run seed
 */
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199';

import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const PROJECT_ID = 'demo-keja-hunt';

/**
 * The Auth emulator accepts any phone number and shows the code in its UI, but
 * fixed numbers make the flow repeatable. Sign in with any of these and use
 * the code printed at the end.
 */
const PEOPLE = [
  { uid: 'seed-admin',      phone: '+254700000001', name: 'Admin (you)',      role: 'admin',     email: 'admin@keja-hunt.test' },
  { uid: 'seed-landlord',   phone: '+254700000002', name: 'Grace Wanjiku',    role: 'landlord',  email: 'grace@keja-hunt.test' },
  { uid: 'seed-landlord-2', phone: '+254700000003', name: 'Peter Mwangi',     role: 'landlord',  email: 'peter@keja-hunt.test' },
  { uid: 'seed-caretaker',  phone: '+254700000004', name: 'Samuel Ochieng',   role: 'caretaker', email: 'samuel@keja-hunt.test' },
  { uid: 'seed-caretaker-2',phone: '+254700000005', name: 'Mercy Akinyi',     role: 'caretaker', email: 'mercy@keja-hunt.test' },
  { uid: 'seed-tenant',     phone: '+254700000006', name: 'Kevin Otieno',     role: 'tenant',    email: 'kevin@keja-hunt.test' },
] as const;

const BUILDINGS = [
  {
    id: 'seed-bld-kilimani',
    title: 'Greenwood Heights Block C',
    buildingName: 'Greenwood Heights',
    description:
      'A six-storey block on Wood Avenue with 24/7 borehole water, a backup generator and a manned gate. ' +
      'Walking distance to Yaya Centre and the Ngong Road matatu stage.',
    type: 'Two Bedroom',
    area: 'Kilimani', street: 'Wood Avenue', lat: -1.2921, lng: 36.7845,
    priceKsh: 45000, depositKsh: 45000, bedrooms: 2, bathrooms: 1, squareMeters: 78,
    landlordId: 'seed-landlord', caretakerIds: ['seed-caretaker'],
    reviewStatus: 'ok', landlordClaim: null, verified: true,
  },
  {
    id: 'seed-bld-westlands',
    title: 'Sunrise Apartments, Westlands',
    buildingName: 'Sunrise Apartments',
    description:
      'Modern one-bedroom units off Waiyaki Way with prepaid tokens, a lift, CCTV throughout ' +
      'and secure basement parking. Five minutes from Sarit Centre.',
    type: 'One Bedroom',
    area: 'Westlands', street: 'Waiyaki Way', lat: -1.2650, lng: 36.8030,
    priceKsh: 38000, depositKsh: 38000, bedrooms: 1, bathrooms: 1, squareMeters: 55,
    landlordId: 'seed-landlord', caretakerIds: [],
    reviewStatus: 'ok', landlordClaim: null, verified: false,
  },
  {
    id: 'seed-bld-pending',
    title: 'Riverside Court, Kasarani',
    buildingName: 'Riverside Court',
    description:
      'Affordable bedsitters and one-bedrooms near Kasarani stadium, with rationed water, ' +
      'a shared laundry yard and a resident caretaker on site daily.',
    type: 'Bedsitter',
    area: 'Kasarani', street: 'Thika Road', lat: -1.2210, lng: 36.8950,
    priceKsh: 15000, depositKsh: 15000, bedrooms: 1, bathrooms: 1, squareMeters: 32,
    // Added by a caretaker naming a landlord who is not on the platform:
    // this is what lands in the admin review queue.
    landlordId: null, caretakerIds: ['seed-caretaker-2'],
    reviewStatus: 'pending_review',
    landlordClaim: { name: 'Joseph Kimani', phone: '+254722334455', email: null, confirmedByUid: null },
    verified: false,
  },
] as const;

const IMG = (seed: string) =>
  `https://images.unsplash.com/photo-${seed}?auto=format&fit=crop&w=1200&q=80`;

const PHOTOS = ['1545324418-cc1a3fa10c00', '1560518883-ce09059eeffa', '1512917774080-9991f1c4c750'];

async function main() {
  const app = initializeApp({ projectId: PROJECT_ID });
  const auth = getAuth(app);
  const db = getFirestore(app);

  console.log(`\nSeeding the emulator suite (${PROJECT_ID})…\n`);

  for (const person of PEOPLE) {
    // Recreate from scratch so re-running the seed is idempotent.
    await auth.deleteUser(person.uid).catch(() => undefined);
    await auth.createUser({
      uid: person.uid,
      phoneNumber: person.phone,
      email: person.email,
      displayName: person.name,
    });

    await db.doc(`users/${person.uid}`).set({
      uid: person.uid,
      name: person.name,
      phone: person.phone,
      email: person.email,
      role: person.role,
      photoURL: null,
      verified: person.role === 'landlord',
      status: 'active',
      suspendedReason: null,
      suspendedAt: null,
      suspendedBy: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log(`  user  ${person.phone}  ${person.name} (${person.role})`);
  }

  for (const b of BUILDINGS) {
    await db.doc(`properties/${b.id}`).set({
      title: b.title,
      buildingName: b.buildingName,
      description: b.description,
      type: b.type,
      location: {
        county: 'Nairobi', area: b.area, street: b.street,
        coordinates: { lat: b.lat, lng: b.lng },
        nearbyLandmarks: [{ name: 'Shopping centre', distance: '600m', category: 'Shopping' }],
      },
      priceKsh: b.priceKsh,
      depositKsh: b.depositKsh,
      serviceChargeKsh: null,
      bedrooms: b.bedrooms,
      bathrooms: b.bathrooms,
      squareMeters: b.squareMeters,
      waterSupply: 'Continuous 24/7',
      electricityMeter: 'Prepaid Token',
      amenities: ['24/7 Water', 'Prepaid Electricity', 'CCTV Security', 'Resident Parking'],
      houseDetails: {
        totalFloors: 6, floorNumber: 3, furnishing: 'Unfurnished',
        parkingSpaces: 10, petsAllowed: false, availableFrom: 'Immediate',
      },
      unitLayout: [],
      images: PHOTOS.map(IMG),
      buildingExteriorImage: IMG(PHOTOS[0]),
      videoTourUrl: null,
      unitInventory: [
        { houseType: b.type, availableUnits: 3, occupiedUnits: 8, maintenanceUnits: 1, totalUnits: 12, rentKsh: b.priceKsh },
      ],
      totalUnitsInBuilding: 12,
      availableUnitsCount: 3,
      managedBy: 'On-Site Caretaker',
      landlordId: b.landlordId,
      caretakerIds: b.caretakerIds,
      createdBy: b.landlordId ?? b.caretakerIds[0],
      landlordClaim: b.landlordClaim,
      reviewStatus: b.reviewStatus,
      verified: b.verified,
      hot: false,
      hotUntil: null,
      publiclyVisible: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    // A couple of units each, one occupied so the private tenancy record and
    // the landlord's tenant directory both have something in them.
    for (let i = 1; i <= 3; i++) {
      const unitId = `${b.id}-u${i}`;
      const occupied = i === 1;
      await db.doc(`properties/${b.id}/units/${unitId}`).set({
        id: unitId, propertyId: b.id,
        unitNumber: `${b.area.slice(0, 1).toUpperCase()}${i}`,
        houseType: b.type,
        rentKsh: b.priceKsh, depositKsh: b.depositKsh,
        floor: i, status: occupied ? 'Occupied' : 'Vacant - Ready for Viewing',
        unitImages: [IMG(PHOTOS[i % PHOTOS.length])],
        unitVideoUrl: null, unitVideoDurationSeconds: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
      await db.doc(`properties/${b.id}/units/${unitId}/private/tenancy`).set({
        tenantName: occupied ? 'Wanjiru Kamau' : null,
        tenantPhone: occupied ? '+254722000111' : null,
        leaseEnd: occupied ? '2027-01-31' : null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    console.log(`  block ${b.title}${b.reviewStatus === 'pending_review' ? '  [pending review]' : ''}`);
  }

  // One activity entry so the landlord's feed is not empty on first look.
  await db.collection('properties/seed-bld-kilimani/activity').add({
    propertyId: 'seed-bld-kilimani',
    actorId: 'seed-caretaker', actorName: 'Samuel Ochieng', actorRole: 'caretaker',
    action: 'unit_status_changed', targetId: 'seed-bld-kilimani-u2',
    summary: 'Moved unit K2 from Occupied to Vacant - Ready for Viewing',
    before: 'Occupied', after: 'Vacant - Ready for Viewing',
    createdAt: FieldValue.serverTimestamp(),
  });

  console.log(`
Done. Sign in at http://localhost:5173 with any of these numbers:

  0700000001   admin      — user directory, suspensions, review queue
  0700000002   landlord   — owns 2 blocks, can assign caretakers, sees activity
  0700000004   caretaker  — assigned to Greenwood Heights only
  0700000005   caretaker  — added Riverside Court, which is pending review
  0700000006   tenant     — browsing only

The Auth emulator does not send SMS. After you request a code, read it from
the emulator UI at http://127.0.0.1:4000/auth — or just check the terminal
running the emulators, which prints it.
`);

  await deleteApp(app);
}

main().catch(err => {
  console.error('\nSeeding failed:', err?.message ?? err);
  console.error('Are the emulators running? Try: npm run emulators\n');
  process.exit(1);
});
