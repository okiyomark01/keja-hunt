/**
 * Every field a landlord or caretaker enters when setting up a building or a
 * unit, marked with where it surfaces and whether it is required.
 *
 * This exists because the entry forms and the display pages drifted: before
 * the backend, `AddBuildingModal` collected fifteen fields and fabricated the
 * rest — a hardcoded caretaker, a hardcoded landlord, CBD coordinates for
 * every block in Nairobi, and an amenities list that ignored its own
 * checkboxes. A single table of what is asked for and where it shows up is
 * what stops that happening again.
 *
 * Read it three ways:
 *   - forms use `required` and `enteredBy` to validate and to decide who sees
 *     which input;
 *   - the display map (`surfaces`) says which page renders the value, so no
 *     one is asked for data nothing shows;
 *   - the audit trail uses `label` for readable summaries.
 */
import type { UserRole } from '../types';

/**
 * Where a value is visible.
 *   card    — the PropertyCard on the landing page and search results
 *   details — the property details page
 *   unit    — the unit gallery / inventory views
 *   admin   — dashboards only; never public
 *   none    — stored but rendered nowhere today
 */
export type Surface = 'card' | 'details' | 'unit' | 'admin' | 'none';

export interface FieldSpec {
  /** Dotted path on the stored document. */
  path: string;
  label: string;
  required: boolean;
  /** 'system' means derived or set by rules — never a form input. */
  enteredBy: UserRole | 'both' | 'system' | 'admin';
  surfaces: Surface[];
  note?: string;
}

/**
 * Building setup. `surfaces: ['card','details']` is the answer to "what shows
 * on the landing page" — the landing page renders PropertyCard for the first
 * nine listings, hot ones first, so anything marked `card` is what a house
 * hunter sees before clicking.
 */
export const BUILDING_FIELDS: FieldSpec[] = [
  // --- Identity -----------------------------------------------------------
  { path: 'title', label: 'Listing title', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'buildingName', label: 'Building name', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'description', label: 'Description', required: true, enteredBy: 'both', surfaces: ['details'],
    note: 'Was auto-generated from a template. Now typed, because it is the only prose a hunter reads.' },
  { path: 'type', label: 'Primary house type', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },

  // --- Location -----------------------------------------------------------
  { path: 'location.county', label: 'County', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'location.area', label: 'Area / estate', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'location.street', label: 'Street', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'location.coordinates', label: 'Map pin', required: true, enteredBy: 'both', surfaces: ['details'],
    note: 'Every building previously stored the same CBD coordinates, so every map pin was wrong.' },
  { path: 'location.nearbyLandmarks', label: 'Nearby landmarks', required: false, enteredBy: 'both', surfaces: ['card', 'details'] },

  // --- Money --------------------------------------------------------------
  { path: 'priceKsh', label: 'Rent from (KSh)', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'depositKsh', label: 'Deposit (KSh)', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'serviceChargeKsh', label: 'Service charge (KSh)', required: false, enteredBy: 'both', surfaces: ['details'] },

  // --- Unit specs shown on the card --------------------------------------
  { path: 'bedrooms', label: 'Bedrooms', required: true, enteredBy: 'both', surfaces: ['card', 'details'],
    note: 'Was hardcoded to 1 on every building created through the form.' },
  { path: 'bathrooms', label: 'Bathrooms', required: true, enteredBy: 'both', surfaces: ['card', 'details'],
    note: 'Was hardcoded to 1.' },
  { path: 'squareMeters', label: 'Floor area (m²)', required: true, enteredBy: 'both', surfaces: ['card', 'details'],
    note: 'Was hardcoded to 65.' },

  // --- Building services --------------------------------------------------
  { path: 'waterSupply', label: 'Water supply', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'electricityMeter', label: 'Electricity meter', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'amenities', label: 'Amenities', required: true, enteredBy: 'both', surfaces: ['card', 'details'],
    note: 'The form had five checkboxes and then wrote all five amenities regardless of them.' },
  { path: 'houseDetails.totalFloors', label: 'Floors in block', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'houseDetails.floorNumber', label: 'Floor of this unit', required: false, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'houseDetails.furnishing', label: 'Furnishing', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'houseDetails.parkingSpaces', label: 'Parking spaces', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'houseDetails.petsAllowed', label: 'Pets allowed', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'houseDetails.availableFrom', label: 'Available from', required: true, enteredBy: 'both', surfaces: ['details'] },
  { path: 'unitLayout', label: 'Rooms in walking order', required: false, enteredBy: 'both', surfaces: ['details'] },

  // --- Media --------------------------------------------------------------
  { path: 'images', label: 'Building photos', required: true, enteredBy: 'both', surfaces: ['card', 'details'],
    note: 'The card shows images[0]; the details gallery shows all. Min 1, max 10.' },
  { path: 'buildingExteriorImage', label: 'Exterior photo', required: false, enteredBy: 'both', surfaces: ['details'] },
  { path: 'videoTourUrl', label: 'Building video tour', required: false, enteredBy: 'both', surfaces: ['details'] },

  // --- Inventory ----------------------------------------------------------
  { path: 'unitInventory', label: 'Units by house type', required: true, enteredBy: 'both', surfaces: ['details', 'admin'] },
  { path: 'totalUnitsInBuilding', label: 'Total units', required: false, enteredBy: 'system', surfaces: ['details', 'admin'],
    note: 'Summed from unitInventory — never typed.' },
  { path: 'availableUnitsCount', label: 'Vacant units', required: false, enteredBy: 'system', surfaces: ['card', 'details'],
    note: 'Summed from unitInventory — never typed.' },

  // --- People -------------------------------------------------------------
  { path: 'managedBy', label: 'Managed by', required: true, enteredBy: 'both', surfaces: ['card', 'details'] },
  { path: 'landlordId', label: 'Landlord account', required: true, enteredBy: 'system', surfaces: ['admin'],
    note: 'The signed-in landlord, or resolved from landlordClaim when a caretaker adds the block.' },
  { path: 'landlordClaim', label: 'Landlord details', required: true, enteredBy: 'caretaker', surfaces: ['admin'],
    note: 'Required only when a caretaker creates the building. Triggers pending_review.' },
  { path: 'caretakerIds', label: 'Assigned caretakers', required: false, enteredBy: 'landlord', surfaces: ['admin'] },
  { path: 'createdBy', label: 'Created by', required: true, enteredBy: 'system', surfaces: ['admin'] },

  // --- Trust, set by rules or by an admin ---------------------------------
  { path: 'verified', label: 'Verified listing', required: false, enteredBy: 'admin', surfaces: ['card', 'details'],
    note: 'Was written as true by the create form. Now admin-only — a self-awarded badge is not a badge.' },
  { path: 'reviewStatus', label: 'Review status', required: false, enteredBy: 'system', surfaces: ['admin'] },
  { path: 'publiclyVisible', label: 'Publicly visible', required: false, enteredBy: 'system', surfaces: ['admin'] },
  { path: 'hot', label: 'Hot listing', required: false, enteredBy: 'admin', surfaces: ['card'] },
  { path: 'hotUntil', label: 'Hot slot expiry', required: false, enteredBy: 'admin', surfaces: ['card', 'admin'] },
  { path: 'createdAt', label: 'Listed on', required: false, enteredBy: 'system', surfaces: ['card', 'details'] },
];

/** Per-unit entry, including the images and the single recommended video. */
export const UNIT_FIELDS: FieldSpec[] = [
  { path: 'unitNumber', label: 'Unit number', required: true, enteredBy: 'both', surfaces: ['unit', 'admin'] },
  { path: 'houseType', label: 'House type', required: true, enteredBy: 'both', surfaces: ['unit', 'details'] },
  { path: 'rentKsh', label: 'Rent (KSh)', required: true, enteredBy: 'both', surfaces: ['unit', 'details'] },
  { path: 'depositKsh', label: 'Deposit (KSh)', required: true, enteredBy: 'both', surfaces: ['unit', 'details'] },
  { path: 'floor', label: 'Floor', required: true, enteredBy: 'both', surfaces: ['unit', 'details'] },
  { path: 'status', label: 'Occupancy status', required: true, enteredBy: 'both', surfaces: ['unit', 'admin'] },
  { path: 'tenantName', label: 'Tenant name', required: false, enteredBy: 'both', surfaces: ['admin'],
    note: 'Required when status is Occupied. Never public — tenant privacy.' },
  { path: 'tenantPhone', label: 'Tenant phone', required: false, enteredBy: 'both', surfaces: ['admin'],
    note: 'Required when status is Occupied. Never public.' },
  { path: 'leaseEnd', label: 'Lease ends', required: false, enteredBy: 'both', surfaces: ['admin'] },
  { path: 'unitImages', label: 'Unit photos', required: true, enteredBy: 'both', surfaces: ['unit', 'details'],
    note: 'Min 1, max 12. The first is the unit thumbnail.' },
  { path: 'unitVideoUrl', label: 'Walkthrough video', required: false, enteredBy: 'both', surfaces: ['unit', 'details'],
    note: 'One per unit, 120s maximum. Recommended, not required — a unit with one gets ranked above one without.' },
  { path: 'unitVideoDurationSeconds', label: 'Video length', required: false, enteredBy: 'system', surfaces: ['unit'] },
];

/** Fields declared in `types/index.ts` that no component renders. */
export const UNRENDERED_FIELDS = ['virtualTour360Url', 'floorPlans', 'managementNotes'] as const;

const bySurface = (fields: FieldSpec[], surface: Surface) =>
  fields.filter(f => f.surfaces.includes(surface));

/** What a house hunter sees on the landing page before clicking through. */
export const landingPageFields = () => bySurface(BUILDING_FIELDS, 'card');
/** What the property details page renders. */
export const detailsPageFields = () => bySurface(BUILDING_FIELDS, 'details');
/** What a form must collect from this role before it can submit. */
export const requiredFieldsFor = (fields: FieldSpec[], role: UserRole) =>
  fields.filter(f => f.required && (f.enteredBy === 'both' || f.enteredBy === role));
