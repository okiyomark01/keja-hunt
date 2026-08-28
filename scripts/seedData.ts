/**
 * The cast and catalogue the emulator seed builds.
 *
 * Kept apart from the writing logic in seedEmulator.ts so the data reads as
 * data: who exists, what they own, and who manages it. Everything here is
 * fictional but shaped like the real thing — Nairobi estates at their actual
 * coordinates, rents at plausible local rates, and Kenyan names throughout.
 */

/** Unsplash ids, grouped by what the photo actually shows. */
const U = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const EXTERIORS = [
  '1545324418-cc1a3fa10c00', '1560518883-ce09059eeffa', '1512917774080-9991f1c4c750',
  '1580587771525-78b9dba3b914', '1570129477492-45c003edd2be', '1486406146926-c627a92ad1ab',
  '1542314831-068cd1dbfeeb', '1568605117036-5fe5e7bab0b7',
].map(id => U(id));

export const INTERIORS = {
  living:   ['1502672260266-1c1ef2d93688', '1617806118233-18e1de247200', '1493809842364-78817add7ffb'].map(id => U(id, 900)),
  kitchen:  ['1556911220-e15b29be8c8f', '1600585154340-be6161a56a0c', '1556909212-d5b604d0c90d'].map(id => U(id, 900)),
  bedroom:  ['1616594039964-ae9021a400a0', '1595526114035-0d45ed16cfbf', '1560448204-e02f11c3d0e2'].map(id => U(id, 900)),
  bathroom: ['1584622650111-993a426fbf0a', '1552321554-5fefe8c9ef14'].map(id => U(id, 900)),
  balcony:  ['1512917774080-9991f1c4c750', '1522708323590-d24dbb6b0267'].map(id => U(id, 900)),
};

/**
 * Real, publicly hosted clips — the same ones the unit upload dialog offers as
 * samples. Durations are the true length of each file, and all are well under
 * the 120-second cap the app enforces.
 */
export const WALKTHROUGHS = [
  { url: 'https://assets.mixkit.co/videos/3112/3112-720.mp4', duration: 10 },
  { url: 'https://assets.mixkit.co/videos/4046/4046-720.mp4', duration: 8 },
  { url: 'https://assets.mixkit.co/videos/3113/3113-720.mp4', duration: 10 },
];

export interface Person {
  uid: string; phone: string; name: string;
  role: 'admin' | 'landlord' | 'caretaker' | 'tenant';
  email: string; verified?: boolean;
}

export const ADMIN: Person = {
  uid: 'seed-admin', phone: '+254700000001', name: 'Site Admin',
  role: 'admin', email: 'admin@keja-hunt.test', verified: true,
};

export const LANDLORDS: Person[] = [
  { uid: 'seed-ll-grace', phone: '+254700000002', name: 'Grace Wanjiku',  role: 'landlord', email: 'grace@keja-hunt.test',  verified: true },
  { uid: 'seed-ll-peter', phone: '+254700000003', name: 'Peter Mwangi',   role: 'landlord', email: 'peter@keja-hunt.test',  verified: true },
  { uid: 'seed-ll-alice', phone: '+254700000004', name: 'Alice Njeri',    role: 'landlord', email: 'alice@keja-hunt.test',  verified: false },
];

export const CARETAKERS: Person[] = [
  { uid: 'seed-ct-samuel', phone: '+254700000005', name: 'Samuel Ochieng', role: 'caretaker', email: 'samuel@keja-hunt.test', verified: true },
  { uid: 'seed-ct-mercy',  phone: '+254700000006', name: 'Mercy Akinyi',   role: 'caretaker', email: 'mercy@keja-hunt.test',  verified: true },
  { uid: 'seed-ct-david',  phone: '+254700000007', name: 'David Kiprop',   role: 'caretaker', email: 'david@keja-hunt.test',  verified: true },
  { uid: 'seed-ct-faith',  phone: '+254700000008', name: 'Faith Chebet',   role: 'caretaker', email: 'faith@keja-hunt.test',  verified: false },
  { uid: 'seed-ct-john',   phone: '+254700000009', name: 'John Mutiso',    role: 'caretaker', email: 'john@keja-hunt.test',   verified: false },
];

export const TENANT: Person = {
  uid: 'seed-tenant', phone: '+254700000010', name: 'Kevin Otieno',
  role: 'tenant', email: 'kevin@keja-hunt.test',
};

/** Occupants for the units marked Occupied. Never public — private subcollection only. */
export const OCCUPANTS = [
  { name: 'Wanjiru Kamau',    phone: '+254722000111', leaseEnd: '2027-01-31' },
  { name: 'Brian Otieno',     phone: '+254733000222', leaseEnd: '2026-11-30' },
  { name: 'Aisha Hassan',     phone: '+254711000333', leaseEnd: '2027-04-30' },
  { name: 'Collins Kiptoo',   phone: '+254720000444', leaseEnd: '2026-12-31' },
  { name: 'Njeri Mwaura',     phone: '+254701000555', leaseEnd: '2027-06-30' },
  { name: 'Dennis Barasa',    phone: '+254745000666', leaseEnd: '2026-10-31' },
  { name: 'Faith Wambui',     phone: '+254799000777', leaseEnd: '2027-02-28' },
  { name: 'Sharon Chelangat', phone: '+254768000888', leaseEnd: '2027-03-31' },
  { name: 'Zawadi Mwangi',    phone: '+254757000999', leaseEnd: '2026-09-30' },
  { name: 'Ali Noor',         phone: '+254738001010', leaseEnd: '2027-05-31' },
];

export type Furnishing = 'Unfurnished' | 'Semi-Furnished' | 'Fully Furnished';
export type UnitStatus =
  | 'Occupied' | 'Vacant - Ready for Viewing' | 'Cleaning in Progress' | 'Maintenance / Repairs';

export interface UnitSpec {
  number: string;
  houseType: string;
  floor: number;
  status: UnitStatus;
  rent: number;
  /** Every unit gets photos; most get a walkthrough. */
  video: boolean;
}

export interface BuildingSpec {
  id: string;
  title: string;
  buildingName: string;
  description: string;
  type: string;
  area: string; street: string; lat: number; lng: number;
  priceKsh: number; depositKsh: number; serviceChargeKsh: number | null;
  bedrooms: number; bathrooms: number; squareMeters: number;
  totalFloors: number;
  furnishing: Furnishing;
  parkingSpaces: number;
  petsAllowed: boolean;
  waterSupply: string;
  electricityMeter: string;
  amenities: string[];
  managedBy: string;
  landlordUid: string | null;
  caretakerUids: string[];
  createdByUid: string;
  landlordClaim: { name: string; phone: string; email: string | null } | null;
  reviewStatus: 'ok' | 'pending_review';
  verified: boolean;
  hot: boolean;
  units: UnitSpec[];
}

const A = {
  base: ['24/7 Water', 'Prepaid Electricity', 'CCTV Security', 'Resident Parking'],
  premium: ['24/7 Water', 'Prepaid Electricity', 'CCTV Security', 'Resident Parking',
            'Elevator', 'Backup Generator', 'Gated Compound', 'Fibre Internet', 'Balcony'],
  budget: ['Prepaid Electricity', 'Perimeter Wall', 'Garbage Collection', 'Laundry Area'],
  family: ['24/7 Water', 'Borehole', 'CCTV Security', 'Resident Parking',
           'Gated Compound', 'Kids Play Area', 'Backup Generator'],
};

/** Builds a floor plan of units with a realistic occupancy mix. */
function units(
  prefix: string,
  plan: { type: string; rent: number; count: number }[],
  occupancy: UnitStatus[]
): UnitSpec[] {
  const out: UnitSpec[] = [];
  let i = 0;
  plan.forEach(({ type, rent, count }) => {
    for (let n = 0; n < count; n++) {
      const floor = Math.floor(i / 2) + 1;
      out.push({
        number: `${prefix}${floor}${String.fromCharCode(65 + (i % 2))}`,
        houseType: type,
        floor,
        status: occupancy[i % occupancy.length],
        rent,
        // Roughly two in three carry a walkthrough, which is what a real
        // portfolio looks like — not every unit has been filmed.
        video: i % 3 !== 2,
      });
      i++;
    }
  });
  return out;
}

const MOSTLY_FULL: UnitStatus[] = ['Occupied', 'Occupied', 'Vacant - Ready for Viewing', 'Occupied'];
const MIXED: UnitStatus[] = ['Occupied', 'Vacant - Ready for Viewing', 'Occupied', 'Cleaning in Progress'];
const TURNING_OVER: UnitStatus[] = ['Vacant - Ready for Viewing', 'Occupied', 'Maintenance / Repairs', 'Vacant - Ready for Viewing'];

export const BUILDINGS: BuildingSpec[] = [
  // ── Grace Wanjiku ──────────────────────────────────────────────────────
  {
    id: 'bld-greenwood', title: 'Greenwood Heights Block C', buildingName: 'Greenwood Heights',
    description:
      'A six-storey block on Wood Avenue with borehole water around the clock, a backup generator that ' +
      'carries the lifts, and a manned gate. Walking distance to Yaya Centre and the Ngong Road stage.',
    type: 'Two Bedroom', area: 'Kilimani', street: 'Wood Avenue', lat: -1.2901, lng: 36.7865,
    priceKsh: 45000, depositKsh: 45000, serviceChargeKsh: 3500,
    bedrooms: 2, bathrooms: 2, squareMeters: 78, totalFloors: 6,
    furnishing: 'Semi-Furnished', parkingSpaces: 14, petsAllowed: false,
    waterSupply: 'Borehole', electricityMeter: 'Prepaid Token', amenities: A.premium,
    managedBy: 'On-Site Caretaker',
    landlordUid: 'seed-ll-grace', caretakerUids: ['seed-ct-samuel'], createdByUid: 'seed-ll-grace',
    landlordClaim: null, reviewStatus: 'ok', verified: true, hot: true,
    units: units('K', [
      { type: 'Two Bedroom', rent: 45000, count: 6 },
      { type: 'One Bedroom', rent: 32000, count: 2 },
    ], MOSTLY_FULL),
  },
  {
    id: 'bld-sunrise', title: 'Sunrise Apartments, Westlands', buildingName: 'Sunrise Apartments',
    description:
      'Modern one-bedroom and studio units off Waiyaki Way with prepaid tokens, a lift, CCTV throughout ' +
      'and secure basement parking. Five minutes from Sarit Centre and the expressway ramp.',
    type: 'One Bedroom', area: 'Westlands', street: 'Waiyaki Way', lat: -1.2676, lng: 36.8122,
    priceKsh: 38000, depositKsh: 38000, serviceChargeKsh: 3000,
    bedrooms: 1, bathrooms: 1, squareMeters: 55, totalFloors: 8,
    furnishing: 'Fully Furnished', parkingSpaces: 20, petsAllowed: true,
    waterSupply: 'Continuous 24/7', electricityMeter: 'Prepaid Token', amenities: A.premium,
    managedBy: 'On-Site Caretaker',
    landlordUid: 'seed-ll-grace', caretakerUids: ['seed-ct-mercy'], createdByUid: 'seed-ll-grace',
    landlordClaim: null, reviewStatus: 'ok', verified: true, hot: false,
    units: units('W', [
      { type: 'One Bedroom', rent: 38000, count: 4 },
      { type: 'Studio', rent: 26000, count: 4 },
    ], MIXED),
  },
  // ── Peter Mwangi ───────────────────────────────────────────────────────
  {
    id: 'bld-riverside', title: 'Riverside Court, Kasarani', buildingName: 'Riverside Court',
    description:
      'Affordable bedsitters and one-bedrooms a short walk from Kasarani stadium. Water is rationed three ' +
      'days a week and stored in tanks, there is a shared laundry yard, and the caretaker lives on site.',
    type: 'Bedsitter', area: 'Kasarani', street: 'Thika Road', lat: -1.2222, lng: 36.8973,
    priceKsh: 15000, depositKsh: 15000, serviceChargeKsh: null,
    bedrooms: 1, bathrooms: 1, squareMeters: 32, totalFloors: 4,
    furnishing: 'Unfurnished', parkingSpaces: 6, petsAllowed: false,
    waterSupply: 'Rationed (3 days/wk)', electricityMeter: 'Submeter', amenities: A.budget,
    managedBy: 'On-Site Caretaker',
    landlordUid: 'seed-ll-peter', caretakerUids: ['seed-ct-david'], createdByUid: 'seed-ll-peter',
    landlordClaim: null, reviewStatus: 'ok', verified: true, hot: false,
    units: units('R', [
      { type: 'Bedsitter', rent: 15000, count: 6 },
      { type: 'One Bedroom', rent: 22000, count: 2 },
    ], MOSTLY_FULL),
  },
  {
    id: 'bld-thika-heights', title: 'Thika Road Heights, Roysambu', buildingName: 'Thika Road Heights',
    description:
      'A newly finished block beside the Roysambu overpass with two- and three-bedroom units, prepaid ' +
      'tokens, a rooftop terrace and lift standby power. Matatus to town run all night from the stage below.',
    type: 'Two Bedroom', area: 'Roysambu', street: 'Thika Superhighway', lat: -1.2190, lng: 36.8890,
    priceKsh: 34000, depositKsh: 34000, serviceChargeKsh: 2500,
    bedrooms: 2, bathrooms: 2, squareMeters: 68, totalFloors: 7,
    furnishing: 'Semi-Furnished', parkingSpaces: 16, petsAllowed: false,
    waterSupply: 'Continuous 24/7', electricityMeter: 'Prepaid Token',
    amenities: [...A.base, 'Elevator', 'Rooftop Terrace', 'Lift Standby Power', 'Fibre Internet'],
    managedBy: 'On-Site Caretaker',
    landlordUid: 'seed-ll-peter', caretakerUids: ['seed-ct-david', 'seed-ct-john'], createdByUid: 'seed-ll-peter',
    landlordClaim: null, reviewStatus: 'ok', verified: false, hot: true,
    units: units('T', [
      { type: 'Two Bedroom', rent: 34000, count: 4 },
      { type: 'Three Bedroom', rent: 48000, count: 2 },
    ], MIXED),
  },
  // ── Alice Njeri ────────────────────────────────────────────────────────
  {
    id: 'bld-karen-woods', title: 'Karen Woods Villas', buildingName: 'Karen Woods',
    description:
      'Six standalone villas inside a gated compound off Karen Road, each on its own quarter acre with ' +
      'mature garden, borehole water, solar hot water and staff quarters. Pets are welcome.',
    type: 'Villa', area: 'Karen', street: 'Karen Road', lat: -1.3204, lng: 36.7029,
    priceKsh: 180000, depositKsh: 360000, serviceChargeKsh: 12000,
    bedrooms: 4, bathrooms: 3, squareMeters: 240, totalFloors: 2,
    furnishing: 'Fully Furnished', parkingSpaces: 12, petsAllowed: true,
    waterSupply: 'Borehole', electricityMeter: 'Postpaid', amenities: A.family,
    managedBy: 'Property Management Agent',
    landlordUid: 'seed-ll-alice', caretakerUids: ['seed-ct-faith'], createdByUid: 'seed-ll-alice',
    landlordClaim: null, reviewStatus: 'ok', verified: true, hot: false,
    units: units('V', [
      { type: 'Villa', rent: 180000, count: 4 },
      { type: 'Maisonette', rent: 140000, count: 2 },
    ], TURNING_OVER),
  },
  {
    id: 'bld-langata-gardens', title: 'Langata Gardens Maisonettes', buildingName: 'Langata Gardens',
    description:
      'Family maisonettes in a gated court off Langata Road, with a fenced play area, borehole backup and ' +
      'a shared generator. Close to Nairobi National Park gate and the Carnivore stage.',
    type: 'Maisonette', area: 'Langata', street: 'Langata Road', lat: -1.3540, lng: 36.7560,
    priceKsh: 95000, depositKsh: 190000, serviceChargeKsh: 7000,
    bedrooms: 3, bathrooms: 3, squareMeters: 165, totalFloors: 2,
    furnishing: 'Semi-Furnished', parkingSpaces: 10, petsAllowed: true,
    waterSupply: 'Borehole', electricityMeter: 'Postpaid', amenities: A.family,
    managedBy: 'Landlord Directly',
    landlordUid: 'seed-ll-alice', caretakerUids: ['seed-ct-faith'], createdByUid: 'seed-ll-alice',
    landlordClaim: null, reviewStatus: 'ok', verified: false, hot: false,
    units: units('L', [
      { type: 'Maisonette', rent: 95000, count: 4 },
      { type: 'Three Bedroom', rent: 75000, count: 2 },
    ], MOSTLY_FULL),
  },
  // ── Caretaker-created: the admin review queue ──────────────────────────
  {
    id: 'bld-umoja-terraces', title: 'Umoja Terraces Phase 2', buildingName: 'Umoja Terraces',
    description:
      'A four-storey walk-up in Umoja with one- and two-bedroom units, a shared borehole and a perimeter ' +
      'wall with a night guard. Stage for town matatus is directly outside the gate.',
    type: 'One Bedroom', area: 'Donholm', street: 'Outer Ring Road', lat: -1.2930, lng: 36.8830,
    priceKsh: 21000, depositKsh: 21000, serviceChargeKsh: null,
    bedrooms: 1, bathrooms: 1, squareMeters: 45, totalFloors: 4,
    furnishing: 'Unfurnished', parkingSpaces: 4, petsAllowed: false,
    waterSupply: 'Borehole', electricityMeter: 'Submeter',
    amenities: [...A.budget, 'Perimeter Wall', 'Gated Compound'],
    managedBy: 'On-Site Caretaker',
    // No landlord account: John added this himself and named the owner.
    landlordUid: null, caretakerUids: ['seed-ct-john'], createdByUid: 'seed-ct-john',
    landlordClaim: { name: 'Joseph Kimani', phone: '+254722334455', email: null },
    reviewStatus: 'pending_review', verified: false, hot: false,
    units: units('U', [
      { type: 'One Bedroom', rent: 21000, count: 4 },
      { type: 'Two Bedroom', rent: 28000, count: 2 },
    ], MIXED),
  },
  {
    id: 'bld-southb-court', title: 'South B Court Apartments', buildingName: 'South B Court',
    description:
      'Well-kept two-bedroom apartments off Mombasa Road with a lift, covered parking and 24-hour water ' +
      'from the mains. Ten minutes to the CBD outside rush hour, and walkable to Capital Centre.',
    type: 'Two Bedroom', area: 'South B', street: 'Mombasa Road', lat: -1.3115, lng: 36.8378,
    priceKsh: 40000, depositKsh: 40000, serviceChargeKsh: 3000,
    bedrooms: 2, bathrooms: 2, squareMeters: 72, totalFloors: 5,
    furnishing: 'Semi-Furnished', parkingSpaces: 12, petsAllowed: false,
    waterSupply: 'Continuous 24/7', electricityMeter: 'Prepaid Token',
    amenities: [...A.base, 'Elevator', 'Backup Generator', 'Fibre Internet'],
    managedBy: 'On-Site Caretaker',
    landlordUid: 'seed-ll-grace', caretakerUids: ['seed-ct-samuel', 'seed-ct-mercy'], createdByUid: 'seed-ll-grace',
    landlordClaim: null, reviewStatus: 'ok', verified: true, hot: false,
    units: units('S', [
      { type: 'Two Bedroom', rent: 40000, count: 4 },
      { type: 'Apartment', rent: 46000, count: 2 },
    ], TURNING_OVER),
  },
];
