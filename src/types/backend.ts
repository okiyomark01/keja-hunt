/**
 * Types that exist because there is a server now.
 *
 * Everything in `./index.ts` describes what the UI renders. This file
 * describes what Firestore stores and who is allowed to change it — the two
 * overlap but are not the same, and keeping them apart stops display concerns
 * leaking into the security model.
 */
import type { UserRole, HouseType } from './index';

/** Firestore `Timestamp`, kept structural so this file needs no SDK import. */
export interface FirestoreTimestamp {
  seconds: number;
  nanoseconds: number;
  toDate(): Date;
}

/**
 * An account is suspended rather than deleted, so the activity trail keeps its
 * subjects. A suspended user still signs in and reads; every write in the
 * database is rejected for them by `isActive()` in the rules.
 */
export type AccountStatus = 'active' | 'suspended';

/**
 * The one record of who someone is. `role` decides which dashboard they see;
 * it does NOT decide what they may change — see `PropertyOwnership`.
 *
 * Owner-immutable: uid, role, verified, status, createdAt. A user writes only
 * name, email, phone and photoURL; the rules reject anything else, which is
 * what stops a browser console from minting an admin.
 */
export interface UserDoc {
  uid: string;
  name: string;
  /** E.164 ('+254712345678'), because that is what Firebase Auth returns. */
  phone: string | null;
  email: string | null;
  role: UserRole;
  /** Cloud Storage download URL, or null while the default silhouette shows. */
  photoURL: string | null;
  /**
   * Whether an admin has let this account operate.
   *
   * Distinct from `verified`, and the two are deliberately different levels:
   * approval is permission to list at all, verification is a badge earned
   * later by showing a title deed or KRA PIN. A landlord can be approved and
   * working while their documents are still being checked.
   *
   * Tenants are approved on creation — they only browse. Landlords and
   * caretakers start false and wait, because their listings are what house
   * hunters trust the site for.
   */
  approved: boolean;
  /** Admin-set. Drives the verified badge on listings this person owns. */
  verified: boolean;
  status: AccountStatus;
  /**
   * A written warning from an admin, shown to the account on every page until
   * they dismiss it.
   *
   * The step below suspension: a report can be substantiated and still not
   * warrant taking someone's listings down, and with nothing between "note it
   * internally" and "suspend", an admin faced with a first offence either
   * over-punishes or does nothing. Optional because accounts created before
   * this existed have no such field.
   */
  warning?: string | null;
  warnedAt?: FirestoreTimestamp | null;
  /** uid of the admin who sent it. */
  warnedBy?: string | null;
  suspendedReason: string | null;
  suspendedAt: FirestoreTimestamp | null;
  /** uid of the admin who suspended them. */
  suspendedBy: string | null;
  createdAt: FirestoreTimestamp;
  updatedAt: FirestoreTimestamp;
}

/** What a caretaker types about the landlord when they add a building themselves. */
export interface LandlordClaim {
  name: string;
  /** E.164. Used to match the claim to a real account when the landlord joins. */
  phone: string;
  email: string | null;
  /** Set once the named landlord registers and claims the building. */
  confirmedByUid?: string | null;
}

/**
 * A caretaker-created building is live immediately but flagged, and an admin
 * either confirms it or removes it.
 */
export type ReviewStatus = 'ok' | 'pending_review';

/**
 * Who may change a building. This — not `UserDoc.role` — is the security
 * boundary: a caretaker attached to Building A holds the caretaker role
 * everywhere but may write only to the buildings listing their uid.
 */
export interface PropertyOwnership {
  /** The owner. Null only while a caretaker-created building is unclaimed. */
  landlordId: string | null;
  /** uids permitted to manage this building. */
  caretakerIds: string[];
  /** Who added it — may be a caretaker. */
  createdBy: string;
  /** Present when a caretaker added the building naming a landlord. */
  landlordClaim: LandlordClaim | null;
  reviewStatus: ReviewStatus;
  /**
   * Denormalised from the owner's account status: Firestore cannot filter a
   * query by a field on another document, so hiding a suspended landlord's
   * listings needs the flag on the listing itself. Public queries filter on it.
   */
  publiclyVisible: boolean;
}

/** Management actions only — not views, saves or enquiries. */
export type ActivityAction =
  | 'building_added'
  | 'building_edited'
  | 'listing_edited'
  | 'unit_added'
  | 'unit_edited'
  | 'unit_removed'
  | 'unit_status_changed'
  | 'unit_media_changed'
  | 'caretaker_assigned'
  | 'caretaker_removed'
  | 'hot_requested';

/**
 * One entry in a building's audit trail, at `properties/{id}/activity/{id}`.
 * Create-only for everyone including admins, and `actorId` is forced to the
 * caller's uid by rule, so a caretaker can neither erase nor misattribute
 * their own actions.
 */
export interface ActivityEntry {
  id: string;
  propertyId: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: ActivityAction;
  /** The unit or caretaker the action was about, where there is one. */
  targetId: string | null;
  /** Human-readable one-liner, so the feed renders without re-deriving it. */
  summary: string;
  before: unknown | null;
  after: unknown | null;
  createdAt: FirestoreTimestamp;
}

/** Media limits, enforced in the form, the service layer and Storage rules. */
export const UNIT_MAX_IMAGES = 12;
export const UNIT_MIN_IMAGES = 1;
/** One walkthrough per unit — the "recommended video". */
export const UNIT_MAX_VIDEOS = 1;
export const UNIT_MAX_VIDEO_SECONDS = 120;
export const BUILDING_MIN_IMAGES = 1;
export const BUILDING_MAX_IMAGES = 10;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

/** A unit's inventory row as entered per house type when setting up a block. */
export interface InventoryDraft {
  houseType: HouseType;
  availableUnits: number;
  occupiedUnits: number;
  maintenanceUnits: number;
  rentKsh: number;
}

// ---------------------------------------------------------------------------
// Complaints
// ---------------------------------------------------------------------------

/**
 * Why someone is being reported. A closed list rather than free text alone,
 * because an admin triaging a queue needs to sort by kind before reading
 * prose, and because "illegal_fee" is the one that warrants acting fastest.
 */
export type ComplaintCategory =
  | 'misleading_listing'
  | 'unresponsive'
  | 'harassment'
  | 'illegal_fee'
  | 'poor_maintenance'
  | 'other';

/** Human-readable labels, so neither the form nor the queue re-derives them. */
export const COMPLAINT_CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  misleading_listing: 'Listing does not match reality',
  unresponsive: 'Does not answer calls or show the unit',
  harassment: 'Harassment or intimidation',
  illegal_fee: 'Demanding viewing fees or a deposit scam',
  poor_maintenance: 'Refuses to repair or maintain',
  other: 'Something else',
};

/**
 * `open` counts towards the threshold; the other two do not.
 *
 * That is what makes the flag clearable. Dismissing a batch of bad-faith
 * reports genuinely un-flags the account instead of leaving it marked for
 * good, which is the difference between a signal and a permanent stain.
 */
export type ComplaintStatus = 'open' | 'upheld' | 'dismissed';

/**
 * One report filed against a landlord or caretaker.
 *
 * Document id is `${reporterUid}_${againstUid}`, which is how one-report-per-
 * person-per-target is enforced by the database rather than by a query: a
 * second report is a create over an existing document, and the rules reject
 * it. A query-based check would race, and could be skipped entirely by writing
 * the document by hand.
 *
 * Readable only by admins. The accused never sees these, not even the count —
 * telling a landlord who reported them is how retaliation starts, and
 * retaliation is what stops the next person reporting at all.
 */
export interface ComplaintDoc {
  id: string;
  againstUid: string;
  againstRole: 'landlord' | 'caretaker';
  /** Denormalised, so the queue renders without a read per complaint. */
  againstName: string;
  /** Pinned to the caller by rule — a complaint cannot be misattributed. */
  reporterUid: string;
  reporterName: string;
  /** Where the problem happened. Null if the building was since deleted. */
  propertyId: string | null;
  propertyTitle: string | null;
  category: ComplaintCategory;
  details: string;
  status: ComplaintStatus;
  /** uid of the admin who upheld or dismissed it. */
  resolvedBy: string | null;
  resolvedNote: string | null;
  createdAt: FirestoreTimestamp;
  resolvedAt: FirestoreTimestamp | null;
}

/** Enough substance to act on, short enough to read a queue of them. */
export const COMPLAINT_MIN_DETAILS = 20;
export const COMPLAINT_MAX_DETAILS = 1000;

/**
 * Open complaints that flag an account for admin attention.
 *
 * A flag, never an action: crossing this surfaces the account in the queue
 * with the evidence attached, and a human still decides. Three coordinated
 * tenants must not be able to take a working landlord offline by themselves.
 */
export const COMPLAINT_THRESHOLD = 3;

/** The deterministic id that makes duplicate reports impossible. */
export const complaintId = (reporterUid: string, againstUid: string): string =>
  `${reporterUid}_${againstUid}`;
