/**
 * Buildings.
 *
 * The validator below is the point of this module. The old AddBuildingModal
 * collected fifteen fields and invented the rest — a hardcoded caretaker and
 * landlord on every block, the same CBD coordinates for every building in
 * Nairobi, bedrooms/bathrooms/floor-area fixed at 1/1/65, an amenities array
 * written in full regardless of its own checkboxes, and `verified: true`
 * awarded by the form itself. Every one of those is now either entered by the
 * person setting the building up, derived from what they entered, or set by an
 * admin.
 */
import {
  collection, doc, addDoc, getDoc, getDocs, updateDoc, deleteDoc,
  query, where, orderBy, limit as fsLimit, serverTimestamp, onSnapshot,
  type QueryConstraint,
} from 'firebase/firestore';
import type { Property, HouseTypeInventory, UserRole } from '../../types';
import type { LandlordClaim, InventoryDraft } from '../../types/backend';
import { BUILDING_MIN_IMAGES, BUILDING_MAX_IMAGES } from '../../types/backend';
import { getDbOrThrow } from './app';
import { toE164 } from './auth';

const propsCol = () => collection(getDbOrThrow(), 'properties');
const propRef = (id: string) => doc(getDbOrThrow(), 'properties', id);

/**
 * Everything a landlord or caretaker types to set up a building. Compare with
 * `Property`: the draft has no id, no timestamps, no ownership and no trust
 * fields, because none of those are the operator's to decide.
 */
export interface BuildingDraft {
  // Identity
  title: string;
  buildingName: string;
  description: string;
  type: string;

  // Location — coordinates included, because a map pin that is always the CBD
  // is worse than no pin at all.
  county: string;
  area: string;
  street: string;
  coordinates: { lat: number; lng: number };
  nearbyLandmarks: { name: string; distance: string; category: string }[];

  // Money
  priceKsh: number;
  depositKsh: number;
  serviceChargeKsh?: number;

  // Specs shown on the listing card
  bedrooms: number;
  bathrooms: number;
  squareMeters: number;

  // Services
  waterSupply: Property['waterSupply'];
  electricityMeter: Property['electricityMeter'];
  amenities: string[];
  totalFloors: number;
  floorNumber?: number;
  furnishing: Property['houseDetails']['furnishing'];
  parkingSpaces: number;
  petsAllowed: boolean;
  availableFrom: string;
  unitLayout?: string[];

  // Media — already-uploaded Storage URLs, not File objects. Uploading is
  // media.ts's job; this module only stores what came back.
  images: string[];
  buildingExteriorImage?: string;
  videoTourUrl?: string;

  // Inventory
  inventory: InventoryDraft[];
  managedBy: NonNullable<Property['managedBy']>;

  /** Required when a caretaker is the one adding the building. */
  landlordClaim?: LandlordClaim;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

/** Nairobi's bounding box, generously drawn to include the satellite towns. */
const NAIROBI_BOUNDS = { minLat: -1.55, maxLat: -1.05, minLng: 36.6, maxLng: 37.15 };

/**
 * Checks a draft before it reaches Firestore.
 *
 * Returns every problem at once rather than the first, so a caretaker filling
 * a long form is told everything that is wrong in one pass instead of
 * discovering it a field at a time.
 */
export function validateBuildingDraft(draft: BuildingDraft, role: UserRole): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const req = (value: string | undefined, field: string, label: string) => {
    if (!value || !value.trim()) issues.push({ field, message: `${label} is required.` });
  };
  const positive = (value: number, field: string, label: string) => {
    if (!Number.isFinite(value) || value <= 0) {
      issues.push({ field, message: `${label} must be greater than zero.` });
    }
  };

  req(draft.title, 'title', 'Listing title');
  req(draft.buildingName, 'buildingName', 'Building name');
  req(draft.type, 'type', 'House type');
  req(draft.county, 'county', 'County');
  req(draft.area, 'area', 'Area');
  req(draft.street, 'street', 'Street');
  req(draft.availableFrom, 'availableFrom', 'Available from');
  req(draft.managedBy, 'managedBy', 'Managed by');

  // The description used to be generated from a template, so every listing
  // read identically. It is the only prose a house hunter gets.
  if (!draft.description || draft.description.trim().length < 40) {
    issues.push({
      field: 'description',
      message: 'Describe the building in at least 40 characters — this is what house hunters read.',
    });
  }

  const { lat, lng } = draft.coordinates ?? {};
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    issues.push({ field: 'coordinates', message: 'Drop a pin on the map so hunters can find the building.' });
  } else if (
    lat < NAIROBI_BOUNDS.minLat || lat > NAIROBI_BOUNDS.maxLat ||
    lng < NAIROBI_BOUNDS.minLng || lng > NAIROBI_BOUNDS.maxLng
  ) {
    issues.push({ field: 'coordinates', message: 'That pin is outside the Nairobi metro area. Check the location.' });
  }

  positive(draft.priceKsh, 'priceKsh', 'Rent');
  positive(draft.depositKsh, 'depositKsh', 'Deposit');
  positive(draft.bedrooms, 'bedrooms', 'Bedrooms');
  positive(draft.bathrooms, 'bathrooms', 'Bathrooms');
  positive(draft.squareMeters, 'squareMeters', 'Floor area');
  positive(draft.totalFloors, 'totalFloors', 'Number of floors');

  if (draft.parkingSpaces < 0) {
    issues.push({ field: 'parkingSpaces', message: 'Parking spaces cannot be negative.' });
  }
  if (draft.floorNumber !== undefined && draft.floorNumber > draft.totalFloors) {
    issues.push({ field: 'floorNumber', message: 'The unit floor is above the top of the building.' });
  }
  if (!draft.amenities?.length) {
    issues.push({ field: 'amenities', message: 'Select at least one amenity.' });
  }

  if (!draft.images?.length || draft.images.length < BUILDING_MIN_IMAGES) {
    issues.push({ field: 'images', message: 'Add at least one photo of the building.' });
  } else if (draft.images.length > BUILDING_MAX_IMAGES) {
    issues.push({ field: 'images', message: `At most ${BUILDING_MAX_IMAGES} building photos.` });
  }

  if (!draft.inventory?.length) {
    issues.push({ field: 'inventory', message: 'Break the building down by house type.' });
  } else {
    draft.inventory.forEach((row, i) => {
      const total = row.availableUnits + row.occupiedUnits + row.maintenanceUnits;
      if (total <= 0) {
        issues.push({ field: `inventory.${i}`, message: `${row.houseType}: enter how many units there are.` });
      }
      if (row.rentKsh <= 0) {
        issues.push({ field: `inventory.${i}.rentKsh`, message: `${row.houseType}: set the rent.` });
      }
    });
    const seen = new Set<string>();
    draft.inventory.forEach((row, i) => {
      if (seen.has(row.houseType)) {
        issues.push({ field: `inventory.${i}`, message: `${row.houseType} is listed twice.` });
      }
      seen.add(row.houseType);
    });
  }

  // A caretaker must say whose building it is. This is what puts the listing in
  // the admin review queue and what lets the real landlord claim it later.
  if (role === 'caretaker') {
    if (!draft.landlordClaim?.name?.trim()) {
      issues.push({ field: 'landlordClaim.name', message: "Enter the landlord's name." });
    }
    if (!draft.landlordClaim?.phone || !toE164(draft.landlordClaim.phone)) {
      issues.push({ field: 'landlordClaim.phone', message: "Enter the landlord's phone number, e.g. 0712 345 678." });
    }
  }

  return issues;
}

/** Totals are summed from the inventory, never typed — the two cannot disagree. */
export function deriveInventoryTotals(inventory: InventoryDraft[]): {
  unitInventory: HouseTypeInventory[];
  totalUnitsInBuilding: number;
  availableUnitsCount: number;
} {
  const unitInventory: HouseTypeInventory[] = inventory.map(row => ({
    houseType: row.houseType,
    availableUnits: row.availableUnits,
    occupiedUnits: row.occupiedUnits,
    maintenanceUnits: row.maintenanceUnits,
    totalUnits: row.availableUnits + row.occupiedUnits + row.maintenanceUnits,
    rentKsh: row.rentKsh,
  }));
  return {
    unitInventory,
    totalUnitsInBuilding: unitInventory.reduce((n, r) => n + r.totalUnits, 0),
    availableUnitsCount: unitInventory.reduce((n, r) => n + r.availableUnits, 0),
  };
}

export interface Actor {
  uid: string;
  name: string;
  role: UserRole;
}

/**
 * Creates a building. The ownership and trust fields are set here from who the
 * actor is, not from anything they submitted:
 *
 *   - a landlord owns what they create;
 *   - a caretaker is attached to what they create but does not own it, and the
 *     listing is flagged for admin review;
 *   - `verified` is false either way. A badge the form awards itself is not a
 *     badge, and the rules reject `verified: true` on create regardless.
 */
export async function createBuilding(draft: BuildingDraft, actor: Actor): Promise<string> {
  const issues = validateBuildingDraft(draft, actor.role);
  if (issues.length) {
    throw Object.assign(new Error(issues[0].message), { issues });
  }

  const totals = deriveInventoryTotals(draft.inventory);
  const isCaretaker = actor.role === 'caretaker';

  const payload = {
    title: draft.title.trim(),
    buildingName: draft.buildingName.trim(),
    description: draft.description.trim(),
    type: draft.type,
    location: {
      county: draft.county.trim(),
      area: draft.area.trim(),
      street: draft.street.trim(),
      coordinates: draft.coordinates,
      nearbyLandmarks: draft.nearbyLandmarks ?? [],
    },
    priceKsh: draft.priceKsh,
    depositKsh: draft.depositKsh,
    serviceChargeKsh: draft.serviceChargeKsh ?? null,
    bedrooms: draft.bedrooms,
    bathrooms: draft.bathrooms,
    squareMeters: draft.squareMeters,
    waterSupply: draft.waterSupply,
    electricityMeter: draft.electricityMeter,
    amenities: draft.amenities,
    houseDetails: {
      totalFloors: draft.totalFloors,
      floorNumber: draft.floorNumber ?? null,
      furnishing: draft.furnishing,
      parkingSpaces: draft.parkingSpaces,
      petsAllowed: draft.petsAllowed,
      availableFrom: draft.availableFrom,
    },
    unitLayout: draft.unitLayout ?? [],
    images: draft.images,
    buildingExteriorImage: draft.buildingExteriorImage ?? draft.images[0] ?? null,
    videoTourUrl: draft.videoTourUrl ?? null,
    ...totals,
    managedBy: draft.managedBy,

    /**
     * The contact card shown on listings, denormalised from the actor.
     *
     * This is what lets a logged-out house hunter see who manages a building
     * without being able to read the users collection, which the rules keep
     * behind sign-in.
     */
    caretaker: isCaretaker ? {
      id: actor.uid, name: actor.name, phone: '', whatsapp: '',
      avatar: PLACEHOLDER_AVATAR, rating: 0, reviewsCount: 0, propertiesManaged: 1,
      verified: false, joinedYear: String(new Date().getFullYear()), responseTime: '—',
    } : null,
    landlord: isCaretaker ? null : {
      id: actor.uid, name: actor.name, avatar: PLACEHOLDER_AVATAR,
      verified: false, propertiesListed: 1, rating: 0,
      joinedYear: String(new Date().getFullYear()),
    },

    // Ownership — derived from the actor, never submitted.
    landlordId: isCaretaker ? null : actor.uid,
    caretakerIds: isCaretaker ? [actor.uid] : [],
    createdBy: actor.uid,
    landlordClaim: isCaretaker
      ? {
          name: draft.landlordClaim!.name.trim(),
          phone: toE164(draft.landlordClaim!.phone)!,
          email: draft.landlordClaim!.email?.trim() || null,
          confirmedByUid: null,
        }
      : null,
    reviewStatus: isCaretaker ? 'pending_review' : 'ok',

    // Trust — admin's to grant.
    verified: false,
    hot: false,
    hotUntil: null,
    publiclyVisible: true,

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const created = await addDoc(propsCol(), payload);
  return created.id;
}

/** The listing fields a manager may edit. Trust and ownership are absent by design. */
export type BuildingPatch = Partial<Omit<BuildingDraft, 'landlordClaim'>>;

export async function updateBuilding(propertyId: string, patch: BuildingPatch): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };

  const passthrough = [
    'title', 'buildingName', 'description', 'type', 'priceKsh', 'depositKsh',
    'serviceChargeKsh', 'bedrooms', 'bathrooms', 'squareMeters', 'waterSupply',
    'electricityMeter', 'amenities', 'unitLayout', 'images',
    'buildingExteriorImage', 'videoTourUrl', 'managedBy',
  ] as const;
  passthrough.forEach(key => {
    if (patch[key] !== undefined) payload[key] = patch[key];
  });

  if (patch.county || patch.area || patch.street || patch.coordinates || patch.nearbyLandmarks) {
    const existing = await getDoc(propRef(propertyId));
    const current = (existing.data()?.location ?? {}) as Property['location'];
    payload.location = {
      county: patch.county?.trim() ?? current.county,
      area: patch.area?.trim() ?? current.area,
      street: patch.street?.trim() ?? current.street,
      coordinates: patch.coordinates ?? current.coordinates,
      nearbyLandmarks: patch.nearbyLandmarks ?? current.nearbyLandmarks ?? [],
    };
  }

  if (patch.inventory) Object.assign(payload, deriveInventoryTotals(patch.inventory));

  if (
    patch.totalFloors !== undefined || patch.floorNumber !== undefined ||
    patch.furnishing || patch.parkingSpaces !== undefined ||
    patch.petsAllowed !== undefined || patch.availableFrom
  ) {
    const existing = await getDoc(propRef(propertyId));
    const current = (existing.data()?.houseDetails ?? {}) as Property['houseDetails'];
    payload.houseDetails = {
      ...current,
      ...(patch.totalFloors !== undefined && { totalFloors: patch.totalFloors }),
      ...(patch.floorNumber !== undefined && { floorNumber: patch.floorNumber }),
      ...(patch.furnishing && { furnishing: patch.furnishing }),
      ...(patch.parkingSpaces !== undefined && { parkingSpaces: patch.parkingSpaces }),
      ...(patch.petsAllowed !== undefined && { petsAllowed: patch.petsAllowed }),
      ...(patch.availableFrom && { availableFrom: patch.availableFrom }),
    };
  }

  await updateDoc(propRef(propertyId), payload);
}

/**
 * Attaches or detaches a caretaker. Only a landlord or admin can call this
 * successfully — the update rule leaves `caretakerIds` out of the caretaker's
 * allow-list, so a caretaker adding themselves to another block is rejected by
 * the server, not merely hidden in the UI.
 */
export async function setCaretakers(propertyId: string, caretakerIds: string[]): Promise<void> {
  await updateDoc(propRef(propertyId), {
    caretakerIds: Array.from(new Set(caretakerIds)),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteBuilding(propertyId: string): Promise<void> {
  // Storage objects under properties/{id} and units/{id} are not removed here.
  // Deleting a folder needs a listAll walk that can exceed a single client
  // call, and an orphaned file costs storage but breaks nothing; a scheduled
  // cleanup is the right fix and belongs with Cloud Functions.
  await deleteDoc(propRef(propertyId));
}

/**
 * A Firestore document to the `Property` shape the components expect.
 *
 * The important part is `caretaker` and `landlord`. `Property` declares them
 * required and twenty-odd components read `property.caretaker.avatar` straight
 * out, but a Firestore building stores authority as `landlordId` and
 * `caretakerIds` — ids, not display cards. A building can also legitimately
 * have no caretaker assigned yet, and a caretaker-created one has no landlord
 * account at all until the claim is confirmed.
 *
 * So the contact cards are denormalised onto the document when it is written,
 * and filled in with placeholders here when they are missing. Doing it in this
 * one function is what keeps every consuming component unchanged — the
 * alternative was optional chaining in twenty files and a different empty state
 * in each.
 */
const PLACEHOLDER_AVATAR =
  'https://images.unsplash.com/photo-1633332755192-727a05c4013d?auto=format&fit=crop&w=200&q=80';

const toProperty = (id: string, data: Record<string, unknown>): Property => {
  const d = data as Partial<Property> & Record<string, unknown>;

  const caretaker: Property['caretaker'] = d.caretaker ?? {
    id: (d.caretakerIds as string[] | undefined)?.[0] ?? 'unassigned',
    name: 'No caretaker assigned',
    phone: '',
    whatsapp: '',
    avatar: PLACEHOLDER_AVATAR,
    rating: 0,
    reviewsCount: 0,
    propertiesManaged: 0,
    verified: false,
    joinedYear: '',
    responseTime: '—',
  };

  const claim = d.landlordClaim as { name?: string; phone?: string } | null | undefined;
  const landlord: Property['landlord'] = d.landlord ?? {
    id: (d.landlordId as string | undefined) ?? 'unclaimed',
    // A caretaker-created block names its landlord before that person has an
    // account; showing that name is better than showing nothing.
    name: claim?.name || 'Owner',
    phone: claim?.phone,
    avatar: PLACEHOLDER_AVATAR,
    verified: false,
    propertiesListed: 0,
    rating: 0,
    joinedYear: '',
  };

  return {
    ...(d as unknown as Property),
    id,
    caretaker,
    landlord,
    // Timestamps come back as Firestore Timestamps; the app formats strings.
    createdAt: typeof d.createdAt === 'string'
      ? d.createdAt
      : (d.createdAt as { toDate?: () => Date } | undefined)?.toDate?.().toISOString()
        ?? new Date().toISOString(),
    amenities: d.amenities ?? [],
    images: d.images ?? [],
  };
};

/** Public browse. The rules also enforce this; the filter is what makes the query legal. */
export async function listPublicBuildings(max = 60): Promise<Property[]> {
  const snap = await getDocs(query(
    propsCol(),
    where('publiclyVisible', '==', true),
    orderBy('createdAt', 'desc'),
    fsLimit(max)
  ));
  return snap.docs.map(d => toProperty(d.id, d.data()));
}

/** Everything one person manages: what they own plus what they caretake. */
export async function listManagedBuildings(uid: string): Promise<Property[]> {
  // Firestore has no OR across different fields, so this is two queries merged.
  const [owned, caretaken] = await Promise.all([
    getDocs(query(propsCol(), where('landlordId', '==', uid))),
    getDocs(query(propsCol(), where('caretakerIds', 'array-contains', uid))),
  ]);
  const byId = new Map<string, Property>();
  [...owned.docs, ...caretaken.docs].forEach(d => byId.set(d.id, toProperty(d.id, d.data())));
  return Array.from(byId.values());
}

export async function getBuilding(propertyId: string): Promise<Property | null> {
  const snap = await getDoc(propRef(propertyId));
  return snap.exists() ? toProperty(snap.id, snap.data()) : null;
}

/**
 * Live public catalogue, so a new listing appears without a refresh.
 *
 * `onError` matters more than it looks. When this query fails — a missing
 * index is the usual cause, and the emulator does not enforce indexes so it
 * fails only against the real project — the catalogue simply stays empty. A
 * blank page with an error buried in the console is indistinguishable from
 * "there are no listings yet", so the caller is given the failure to show.
 */
export function watchPublicBuildings(
  cb: (props: Property[]) => void,
  max = 60,
  onError?: (err: unknown) => void
): () => void {
  const constraints: QueryConstraint[] = [
    where('publiclyVisible', '==', true),
    orderBy('createdAt', 'desc'),
    fsLimit(max),
  ];
  return onSnapshot(
    query(propsCol(), ...constraints),
    snap => cb(snap.docs.map(d => toProperty(d.id, d.data()))),
    err => {
      console.error('[keja-hunt] properties subscription failed:', err);
      onError?.(err);
    }
  );
}

/** Buildings a caretaker created that an admin has not yet cleared. */
export async function listPendingReview(): Promise<Property[]> {
  const snap = await getDocs(query(propsCol(), where('reviewStatus', '==', 'pending_review')));
  return snap.docs.map(d => toProperty(d.id, d.data()));
}

/**
 * Every building on the platform, hidden ones included. Admin only.
 *
 * Deliberately not served from `useApp().properties`, which is the public
 * catalogue — `publiclyVisible == true`, capped at 60 — merged with whatever
 * the signed-in person personally manages. An admin manages nothing, so that
 * list omits exactly the buildings an admin most needs to see: the ones
 * belonging to a suspended landlord, which suspension flipped out of public
 * browse. A directory built on it would quietly go blind at the moment
 * enforcement happened.
 *
 * The rules permit this because `canManage` short-circuits on isAdmin(), so
 * the unfiltered list is allowed for an admin and refused for everybody else.
 */
export async function listAllBuildings(max = 500): Promise<Property[]> {
  const snap = await getDocs(
    query(propsCol(), orderBy('createdAt', 'desc'), fsLimit(max))
  );
  return snap.docs.map(d => toProperty(d.id, d.data()));
}
