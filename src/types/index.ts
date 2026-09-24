export type UserRole = 'tenant' | 'landlord' | 'caretaker' | 'admin';

/**
 * Widened from a fixed union to `string` so an admin can add house types at
 * runtime. The seeded set lives in src/data/houseTypes.ts and the live,
 * admin-edited set is `houseTypes` on AppContext.
 */
export type HouseType = string;

export type LocationZoneId =
  | 'westlands'
  | 'kilimani'
  | 'central'
  | 'karen'
  | 'south'
  | 'eastlands'
  | 'embakasi'
  | 'kasarani'
  | 'ruaraka'
  | 'dagoretti'
  | 'satellite';

/** Display order of zones everywhere they are listed. */
export const ZONE_ORDER: LocationZoneId[] = [
  'westlands', 'kilimani', 'central', 'karen', 'south', 'eastlands',
  'embakasi', 'kasarani', 'ruaraka', 'dagoretti', 'satellite'
];

export const ZONE_LABELS: Record<LocationZoneId, string> = {
  westlands: 'Westlands & Parklands',
  kilimani: 'Kilimani & Kileleshwa',
  central: 'Central & CBD',
  karen: 'Karen & Langata',
  south: 'South',
  eastlands: 'Eastlands',
  embakasi: 'Embakasi & Airport',
  kasarani: 'Kasarani & Roysambu',
  ruaraka: 'Ruaraka & Thika Road',
  dagoretti: 'Dagoretti & Ngong Road',
  satellite: 'Satellite Towns'
};

export interface LocationArea {
  id: string;
  name: string;
  county: string;
  zone: LocationZoneId;
  /** Optional — a lettered tile is rendered when absent. */
  image?: string;
  /** Sorts first within its zone and shows a star. */
  popular?: boolean;
  /** Defaults to true. False hides it from public UI but keeps it in admin. */
  active?: boolean;
  coordinates: { lat: number; lng: number };
}

export interface HouseTypeDef {
  id: string;
  name: string;
  /** Emoji. */
  icon: string;
  image?: string;
  order: number;
  active?: boolean;
}

export interface Amenity {
  id: string;
  name: string;
  iconName: string;
}

export interface CaretakerInfo {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  avatar: string;
  rating: number;
  reviewsCount: number;
  propertiesManaged: number;
  assignedPropertyTitles?: string[];
  verified: boolean;
  joinedYear: string;
  responseTime: string;
}

export interface LandlordInfo {
  id: string;
  name: string;
  phone?: string;
  companyName?: string;
  avatar: string;
  verified: boolean;
  kraVerified?: boolean;
  propertiesListed: number;
  rating: number;
  joinedYear: string;
}

/**
 * How closely the listings a reviewer visited matched what was posted.
 * This is the signal house hunters care about most: whether keja-hunt's
 * units are real.
 */
export type ListingAccuracy = 'As listed' | 'Mostly accurate' | 'Not as listed';

export const LISTING_ACCURACY_OPTIONS: ListingAccuracy[] = [
  'As listed',
  'Mostly accurate',
  'Not as listed',
];

/** A review of keja-hunt itself, not of any one property. */
export interface SiteReview {
  id: string;
  authorName: string;
  authorAvatar: string;
  authorRole: string;
  /** Overall experience of using keja-hunt, 1–5. */
  rating: number;
  listingAccuracy: ListingAccuracy;
  comment: string;
  date: string;
}

export interface HouseTypeInventory {
  houseType: HouseType;
  totalUnits: number;
  availableUnits: number; // Vacant / Ready for viewing
  occupiedUnits?: number; // Currently occupied by tenants
  maintenanceUnits?: number; // Under maintenance / repairs
  rentKsh?: number;
}

export interface PropertyHouseUnit {
  id: string;
  propertyId: string;
  unitNumber: string;
  houseType: HouseType;
  rentKsh: number;
  depositKsh: number;
  status: 'Occupied' | 'Vacant - Ready for Viewing' | 'Cleaning in Progress' | 'Maintenance / Repairs';
  tenantName?: string;
  tenantPhone?: string;
  leaseEnd?: string;
  floor: number;
  unitVideoUrl?: string;
  unitVideoDurationSeconds?: number;
  unitImages?: string[];
}

export interface Property {
  id: string;
  title: string;
  description: string;
  priceKsh: number;
  depositKsh: number;
  serviceChargeKsh?: number;
  location: {
    area: string;
    county: string;
    street: string;
    coordinates: { lat: number; lng: number };
    nearbyLandmarks: { name: string; distance: string; category: string }[];
  };
  type: HouseType;
  bedrooms: number;
  bathrooms: number;
  squareMeters: number;
  images: string[];
  virtualTour360Url?: string;
  videoTourUrl?: string;
  verified: boolean;
  /**
   * Set when an admin approves a paid hot request. Always read through
   * `isHotActive` rather than directly — a listing stays flagged after its
   * slot lapses, and only the expiry date says whether it still counts.
   */
  hot?: boolean;
  /** ISO timestamp the paid hot slot lapses. Absent means never hot. */
  hotUntil?: string;
  waterSupply: 'Continuous 24/7' | 'Borehole' | 'Rationed (3 days/wk)' | 'Water Tank';
  electricityMeter: 'Prepaid Token' | 'Postpaid' | 'Submeter';
  amenities: string[];
  buildingName?: string;
  buildingExteriorImage?: string;
  availableUnitsCount?: number;
  totalUnitsInBuilding?: number;
  unitInventory?: HouseTypeInventory[];
  houseDetails: {
    floorNumber?: number;
    totalFloors?: number;
    furnishing: 'Unfurnished' | 'Semi-Furnished' | 'Fully Furnished';
    parkingSpaces: number;
    petsAllowed: boolean;
    availableFrom: string;
  };
  /**
   * Rooms inside this specific unit, in the order a viewer walks them.
   * Omit to fall back to a list derived from bedrooms, bathrooms and amenities.
   */
  unitLayout?: string[];
  floorPlans?: { title: string; image: string; size: string }[];
  caretaker: CaretakerInfo;
  landlord: LandlordInfo;
  managedBy?: 'On-Site Caretaker' | 'Landlord Directly' | 'Property Management Agent';
  managementNotes?: string;
  createdAt: string;

  // --- Ownership and trust -------------------------------------------------
  // Added with the Firebase backend. These are what the security rules read:
  // authority over a building comes from these fields, never from the actor's
  // role, so a caretaker on one block cannot touch another. Optional because
  // the seeded mock catalogue predates them.

  /** uid of the owning landlord. Null while a caretaker-created block is unclaimed. */
  landlordId?: string | null;
  /** uids allowed to manage this building. Only the landlord or an admin edits this. */
  caretakerIds?: string[];
  /** uid of whoever added it — may be a caretaker. */
  createdBy?: string;
  /** The landlord's details as typed by a caretaker who added the block. */
  landlordClaim?: { name: string; phone: string; email: string | null; confirmedByUid?: string | null } | null;
  /** Caretaker-created blocks start 'pending_review' and an admin clears them. */
  reviewStatus?: 'ok' | 'pending_review';
  /**
   * Denormalised from the owner's account status, because Firestore cannot
   * filter a query on a field in another document. Suspending an owner flips
   * this false and the listing drops out of public browse.
   */
  publiclyVisible?: boolean;
  updatedAt?: string;
}

export type HotRequestStatus = 'pending' | 'approved' | 'rejected';

/**
 * A caretaker's paid application to have a unit promoted on the home page.
 * Admin decides; approval buys a fixed run that lapses on its own.
 */
export interface HotRequest {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  requestedByName: string;
  requestedAt: string;
  feeKsh: number;
  status: HotRequestStatus;
  /** True when the unit was still running a slot — approval extends it. */
  isRenewal?: boolean;
  decidedAt?: string;
  /** Set on approval — when the promoted slot lapses. */
  expiresAt?: string;
  /** Reason shown back to the caretaker when an application is turned down. */
  adminNote?: string;
}

export interface FilterState {
  searchQuery: string;
  location: string;
  houseType: HouseType | 'All';
  minPrice: number;
  maxPrice: number;
  bedrooms: number | 'Any';
  amenities: string[];
  verifiedOnly: boolean;
  waterContinuousOnly: boolean;
  sortBy: 'recommended' | 'price_asc' | 'price_desc' | 'newest';
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderRole: UserRole;
  text: string;
  timestamp: string;
  attachments?: { type: 'image' | 'file'; url: string }[];
  isViewingInvite?: boolean;
  viewingDetails?: { propertyTitle: string; date: string; time: string };
  seen: boolean;
}

export interface ChatConversation {
  id: string;
  participantId: string;
  participantName: string;
  participantAvatar: string;
  participantRole: UserRole;
  participantPhone?: string;
  propertyTitle?: string;
  propertyId?: string;
  unreadCount: number;
  lastMessageText: string;
  lastMessageTimestamp: string;
  /**
   * Epoch ms of the last activity, used to order the thread list. The display
   * timestamp above is a free-form label ("Yesterday", "10:20 AM") and cannot
   * be sorted; this is the sortable companion to it.
   */
  updatedAt?: number;
  messages: ChatMessage[];
  targetRoles?: UserRole[]; // Which user roles can see this conversation thread
}

/**
 * The bell carries one kind of alert only: a newly listed hot house of a
 * type this visitor has already searched for. Anything else is noise they did
 * not ask for.
 */
export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'hot_match';
  /** The listing the alert is about — opened when the row is clicked. */
  propertyId: string;
  /** The searched house type that produced this match. */
  matchedHouseType: HouseType;
  timestamp: string;
  read: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
  /**
   * Makes the toast body itself tappable. Set it and the toast becomes a
   * button that runs this and then dismisses — used by the demo OTP, where
   * tapping the notice fills the code rather than making it be retyped.
   */
  onSelect?: () => void;
}

export type ViewPage =
  | 'home'
  | 'property_list'
  | 'locations'
  | 'house_types'
  | 'property_details'
  | 'tenant_dashboard'
  | 'landlord_dashboard'
  | 'caretaker_dashboard'
  | 'admin_dashboard'
  | 'chat'
  | 'favourites'
  | 'profile'
  | 'reviews'
  | 'settings'
  | 'about'
  | 'contact'
  | 'login'
  | 'register'
  | 'error_404'
  | 'error_403'
  | 'error_500';

export interface SiteHeaderConfig {
  brandName: string;
  tagline: string;
  badgeText: string;
  supportPhone: string;
  supportEmail: string;
  showBadge: boolean;
}

export interface SiteHeroConfig {
  badgeText: string;
  titlePrefix: string;
  titleHighlight: string;
  titleSuffix: string;
  description: string;
  bgImageUrl: string;
  bgOpacityPct: number;
  stats: {
    number: string;
    label: string;
    detail: string;
  }[];
}

export interface SiteFeatureItem {
  id: string;
  iconName: string;
  title: string;
  description: string;
  badge?: string;
}

export interface SiteFeaturesConfig {
  sectionBadge: string;
  sectionTitle: string;
  sectionSubtitle: string;
  items: SiteFeatureItem[];
}

export interface SiteLocationsConfig {
  sectionBadge: string;
  sectionTitle: string;
  sectionSubtitle: string;
}

export interface SiteHowItWorksStep {
  number: string;
  title: string;
  description: string;
}

export interface SiteHowItWorksConfig {
  sectionBadge: string;
  sectionTitle: string;
  sectionSubtitle: string;
  tenantSteps: SiteHowItWorksStep[];
  landlordSteps: SiteHowItWorksStep[];
}

export interface SiteTestimonialItem {
  id: string;
  authorName: string;
  /** Building or area the reviewer rented in — what a reader actually checks. */
  location: string;
  avatar: string;
  rating: number;
  comment: string;
}

export interface SiteTestimonialsConfig {
  sectionBadge: string;
  sectionTitle: string;
  sectionSubtitle: string;
  items: SiteTestimonialItem[];
}

export interface SiteFaqItem {
  id: string;
  question: string;
  answer: string;
  category: 'Tenants' | 'Landlords' | 'General';
}

export interface SiteFaqsConfig {
  sectionBadge: string;
  sectionTitle: string;
  sectionSubtitle: string;
  items: SiteFaqItem[];
}

export interface SiteCtaBannerConfig {
  badgeText: string;
  title: string;
  description: string;
  primaryBtnText: string;
  secondaryBtnText: string;
  bgImageUrl: string;
}

export interface SiteFooterConfig {
  companyName: string;
  tagline: string;
  description: string;
  supportPhone: string;
  supportEmail: string;
  officeLocation: string;
  mpesaTillNumber: string;
  copyrightText: string;
  socialLinks: {
    facebook: string;
    twitter: string;
    instagram: string;
    whatsapp: string;
  };
}

export interface SiteAboutPageConfig {
  heroTitle: string;
  heroSubtitle: string;
  storyTitle: string;
  storyBody: string;
  missionTitle: string;
  missionBody: string;
  visionTitle: string;
  visionBody: string;
}

export interface SiteContactPageConfig {
  title: string;
  subtitle: string;
  phone: string;
  email: string;
  officeAddress: string;
  workingHours: string;
}

export interface SiteContent {
  header: SiteHeaderConfig;
  hero: SiteHeroConfig;
  features: SiteFeaturesConfig;
  locations: SiteLocationsConfig;
  howItWorks: SiteHowItWorksConfig;
  testimonials: SiteTestimonialsConfig;
  faqs: SiteFaqsConfig;
  ctaBanner: SiteCtaBannerConfig;
  footer: SiteFooterConfig;
  aboutPage: SiteAboutPageConfig;
  contactPage: SiteContactPageConfig;
}
