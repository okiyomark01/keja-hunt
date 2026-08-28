/**
 * Units, at `properties/{propertyId}/units/{unitId}`.
 *
 * Tenant identity is deliberately NOT in that document. A unit is publicly
 * readable — the details page lists what is vacant and at what rent — so
 * storing the current occupant's name and phone there would publish them to
 * anyone who opened the listing. They live in a `private/tenancy` document
 * that only the building's managers can read, which makes the privacy a
 * property of the database rather than a promise the UI makes.
 */
import {
  collection, doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc,
  serverTimestamp, onSnapshot, query, orderBy,
} from 'firebase/firestore';
import type { PropertyHouseUnit, HouseType } from '../../types';
import { UNIT_MAX_IMAGES, UNIT_MIN_IMAGES, UNIT_MAX_VIDEO_SECONDS } from '../../types/backend';
import { getDbOrThrow } from './app';
import type { ValidationIssue } from './properties';

const unitsCol = (propertyId: string) =>
  collection(getDbOrThrow(), 'properties', propertyId, 'units');
const unitRef = (propertyId: string, unitId: string) =>
  doc(getDbOrThrow(), 'properties', propertyId, 'units', unitId);
const tenancyRef = (propertyId: string, unitId: string) =>
  doc(getDbOrThrow(), 'properties', propertyId, 'units', unitId, 'private', 'tenancy');

/** What a caretaker or landlord enters for one unit. */
export interface UnitDraft {
  unitNumber: string;
  houseType: HouseType;
  rentKsh: number;
  depositKsh: number;
  floor: number;
  status: PropertyHouseUnit['status'];
  /** Storage URLs from media.ts. Min 1, max 12; the first is the thumbnail. */
  unitImages: string[];
  /** The one recommended walkthrough. Optional, but a unit with one ranks higher. */
  unitVideoUrl?: string;
  unitVideoDurationSeconds?: number;
  /** Kept private. Required only when the unit is Occupied. */
  tenantName?: string;
  tenantPhone?: string;
  leaseEnd?: string;
}

export function validateUnitDraft(draft: UnitDraft, buildingFloors?: number): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!draft.unitNumber?.trim()) {
    issues.push({ field: 'unitNumber', message: 'Unit number is required (e.g. B4, 12A).' });
  }
  if (!draft.houseType) {
    issues.push({ field: 'houseType', message: 'Choose the house type.' });
  }
  if (!(draft.rentKsh > 0)) {
    issues.push({ field: 'rentKsh', message: 'Set the rent for this unit.' });
  }
  if (!(draft.depositKsh > 0)) {
    issues.push({ field: 'depositKsh', message: 'Set the deposit for this unit.' });
  }
  if (!Number.isInteger(draft.floor) || draft.floor < 0) {
    issues.push({ field: 'floor', message: 'Enter the floor (0 for ground).' });
  } else if (buildingFloors !== undefined && draft.floor > buildingFloors) {
    issues.push({ field: 'floor', message: `This building has ${buildingFloors} floors.` });
  }

  const images = draft.unitImages ?? [];
  if (images.length < UNIT_MIN_IMAGES) {
    issues.push({ field: 'unitImages', message: 'Add at least one photo of the unit.' });
  } else if (images.length > UNIT_MAX_IMAGES) {
    issues.push({ field: 'unitImages', message: `At most ${UNIT_MAX_IMAGES} photos per unit.` });
  }

  if (draft.unitVideoUrl) {
    const seconds = draft.unitVideoDurationSeconds ?? 0;
    if (seconds <= 0) {
      issues.push({ field: 'unitVideoUrl', message: 'The walkthrough length could not be read. Re-upload it.' });
    } else if (seconds > UNIT_MAX_VIDEO_SECONDS) {
      issues.push({
        field: 'unitVideoUrl',
        message: `The walkthrough is ${(seconds / 60).toFixed(1)} minutes. The limit is ${UNIT_MAX_VIDEO_SECONDS / 60} minutes.`,
      });
    }
  }

  // An occupied unit with no tenant on record is how a building's occupancy
  // silently stops matching reality.
  if (draft.status === 'Occupied') {
    if (!draft.tenantName?.trim()) {
      issues.push({ field: 'tenantName', message: 'An occupied unit needs the tenant on record.' });
    }
    if (!draft.tenantPhone?.trim()) {
      issues.push({ field: 'tenantPhone', message: "Enter the tenant's phone number." });
    }
  }

  return issues;
}

/**
 * Writes the public unit document and its private tenancy record.
 *
 * These are two writes rather than a batch: the tenancy document sits under
 * the unit, so it cannot be created before its parent path exists, and a
 * failure between them leaves a unit with stale tenant details rather than an
 * orphaned tenancy record — the safer of the two half-states.
 */
export async function saveUnit(
  propertyId: string, unitId: string, draft: UnitDraft, buildingFloors?: number
): Promise<void> {
  const issues = validateUnitDraft(draft, buildingFloors);
  if (issues.length) throw Object.assign(new Error(issues[0].message), { issues });

  await setDoc(unitRef(propertyId, unitId), {
    id: unitId,
    propertyId,
    unitNumber: draft.unitNumber.trim(),
    houseType: draft.houseType,
    rentKsh: draft.rentKsh,
    depositKsh: draft.depositKsh,
    floor: draft.floor,
    status: draft.status,
    unitImages: draft.unitImages,
    unitVideoUrl: draft.unitVideoUrl ?? null,
    unitVideoDurationSeconds: draft.unitVideoDurationSeconds ?? null,
    updatedAt: serverTimestamp(),
  }, { merge: true });

  const occupied = draft.status === 'Occupied';
  await setDoc(tenancyRef(propertyId, unitId), {
    tenantName: occupied ? draft.tenantName?.trim() ?? null : null,
    tenantPhone: occupied ? draft.tenantPhone?.trim() ?? null : null,
    leaseEnd: occupied ? draft.leaseEnd ?? null : null,
    updatedAt: serverTimestamp(),
  });
}

export async function setUnitStatus(
  propertyId: string, unitId: string, status: PropertyHouseUnit['status']
): Promise<void> {
  await updateDoc(unitRef(propertyId, unitId), { status, updatedAt: serverTimestamp() });
  // Vacating clears the tenant record rather than leaving the last occupant
  // attached to an empty house.
  if (status !== 'Occupied') {
    await setDoc(tenancyRef(propertyId, unitId), {
      tenantName: null, tenantPhone: null, leaseEnd: null, updatedAt: serverTimestamp(),
    }, { merge: true });
  }
}

export async function deleteUnit(propertyId: string, unitId: string): Promise<void> {
  await deleteDoc(tenancyRef(propertyId, unitId)).catch(() => undefined);
  await deleteDoc(unitRef(propertyId, unitId));
}

/** Public unit list — no tenant details, by construction. */
export async function listUnits(propertyId: string): Promise<PropertyHouseUnit[]> {
  const snap = await getDocs(query(unitsCol(propertyId), orderBy('floor'), orderBy('unitNumber')));
  return snap.docs.map(d => ({ ...(d.data() as PropertyHouseUnit), id: d.id }));
}

/** Managers only — the rules reject this for anyone else. */
export async function getTenancy(
  propertyId: string, unitId: string
): Promise<{ tenantName: string | null; tenantPhone: string | null; leaseEnd: string | null } | null> {
  const snap = await getDoc(tenancyRef(propertyId, unitId));
  return snap.exists() ? (snap.data() as never) : null;
}

export function watchUnits(propertyId: string, cb: (units: PropertyHouseUnit[]) => void): () => void {
  return onSnapshot(
    query(unitsCol(propertyId), orderBy('floor'), orderBy('unitNumber')),
    snap => cb(snap.docs.map(d => ({ ...(d.data() as PropertyHouseUnit), id: d.id }))),
    err => console.error('[keja-hunt] units subscription failed:', err)
  );
}
