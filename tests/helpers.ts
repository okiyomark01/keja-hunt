import {
  initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { setDoc, doc } from 'firebase/firestore';

export const PROJECT_ID = 'keja-hunt-rules-test';

export async function makeTestEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
    storage: {
      rules: readFileSync('storage.rules', 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });
}

export const TENANT = 'uid-tenant';
export const LANDLORD = 'uid-landlord';
export const LANDLORD_2 = 'uid-landlord-2';
export const CARETAKER = 'uid-caretaker';
export const CARETAKER_2 = 'uid-caretaker-2';
export const ADMIN = 'uid-admin';
export const SUSPENDED = 'uid-suspended';

export const UNAPPROVED = 'uid-unapproved';

export const userDoc = (uid: string, role: string, status = 'active', approved?: boolean) => ({
  uid,
  name: `Test ${role}`,
  phone: '+254712345678',
  email: `${uid}@example.co.ke`,
  role,
  photoURL: null,
  // Tenants need no vetting; anyone who can list starts unapproved unless the
  // fixture says otherwise.
  approved: approved ?? (role === 'tenant' || role === 'admin' ? true : true),
  verified: false,
  status,
  suspendedReason: status === 'suspended' ? 'Broke the rules' : null,
  suspendedAt: null,
  suspendedBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

/** A building owned by LANDLORD and managed by CARETAKER. */
export const buildingDoc = (over: Record<string, unknown> = {}) => ({
  title: 'Greenwood Heights Block C',
  buildingName: 'Greenwood Heights',
  description: 'A modern six-storey block on Wood Avenue with 24/7 water and backup power.',
  type: 'Two Bedroom',
  location: {
    county: 'Nairobi', area: 'Kilimani', street: 'Wood Avenue',
    coordinates: { lat: -1.2921, lng: 36.7845 }, nearbyLandmarks: [],
  },
  priceKsh: 45000,
  depositKsh: 45000,
  bedrooms: 2,
  bathrooms: 1,
  squareMeters: 78,
  waterSupply: 'Continuous 24/7',
  electricityMeter: 'Prepaid Token',
  amenities: ['24/7 Water'],
  houseDetails: {
    totalFloors: 6, floorNumber: 3, furnishing: 'Unfurnished',
    parkingSpaces: 12, petsAllowed: false, availableFrom: 'Immediate',
  },
  images: ['https://example.com/a.jpg'],
  unitInventory: [],
  totalUnitsInBuilding: 24,
  availableUnitsCount: 4,
  managedBy: 'On-Site Caretaker',
  landlordId: LANDLORD,
  caretakerIds: [CARETAKER],
  createdBy: LANDLORD,
  landlordClaim: null,
  reviewStatus: 'ok',
  verified: false,
  hot: false,
  hotUntil: null,
  publiclyVisible: true,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

/**
 * Seeds the fixtures with rules disabled. Every test starts from the same
 * cast: one of each role, one suspended landlord, and one building.
 */
export async function seed(env: RulesTestEnvironment): Promise<void> {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users', TENANT), userDoc(TENANT, 'tenant'));
    await setDoc(doc(db, 'users', LANDLORD), userDoc(LANDLORD, 'landlord'));
    await setDoc(doc(db, 'users', LANDLORD_2), userDoc(LANDLORD_2, 'landlord'));
    await setDoc(doc(db, 'users', CARETAKER), userDoc(CARETAKER, 'caretaker'));
    await setDoc(doc(db, 'users', CARETAKER_2), userDoc(CARETAKER_2, 'caretaker'));
    await setDoc(doc(db, 'users', ADMIN), userDoc(ADMIN, 'admin'));
    await setDoc(doc(db, 'users', SUSPENDED), userDoc(SUSPENDED, 'landlord', 'suspended'));
    // Registered, signed in, not yet vetted by an admin.
    await setDoc(doc(db, 'users', UNAPPROVED), userDoc(UNAPPROVED, 'landlord', 'active', false));

    await setDoc(doc(db, 'properties', 'bld-1'), buildingDoc());
    await setDoc(doc(db, 'properties', 'bld-2'), buildingDoc({
      landlordId: LANDLORD_2, caretakerIds: [CARETAKER_2], createdBy: LANDLORD_2,
    }));
    await setDoc(doc(db, 'properties', 'bld-suspended'), buildingDoc({
      landlordId: SUSPENDED, caretakerIds: [], createdBy: SUSPENDED, publiclyVisible: false,
    }));
    // A block a caretaker added themselves, still awaiting admin review. The
    // flag must be theirs to earn, not to clear.
    await setDoc(doc(db, 'properties', 'bld-pending'), buildingDoc({
      landlordId: null,
      caretakerIds: [CARETAKER],
      createdBy: CARETAKER,
      landlordClaim: { name: 'Jane Wairimu', phone: '+254722000222', email: null, confirmedByUid: null },
      reviewStatus: 'pending_review',
    }));
    await setDoc(doc(db, 'properties', 'bld-1', 'units', 'unit-1'), {
      id: 'unit-1', propertyId: 'bld-1', unitNumber: 'B4', houseType: 'Two Bedroom',
      rentKsh: 45000, depositKsh: 45000, floor: 3, status: 'Vacant - Ready for Viewing',
      unitImages: ['https://example.com/u.jpg'], unitVideoUrl: null,
    });
    await setDoc(doc(db, 'properties', 'bld-1', 'units', 'unit-1', 'private', 'tenancy'), {
      tenantName: 'Wanjiru Kamau', tenantPhone: '+254722000111', leaseEnd: null,
    });
  });
}
