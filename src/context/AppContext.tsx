import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from 'react';
import { ViewPage, UserRole, FilterState, HouseType, HotRequest, NotificationItem, ToastMessage, Property, SiteReview, ListingAccuracy, HouseTypeInventory, SiteContent, ChatConversation, ChatMessage, LocationArea, HouseTypeDef, PropertyHouseUnit } from '../types';
import { PROPERTIES, MOCK_CONVERSATIONS, MOCK_HOT_REQUESTS, SITE_REVIEWS } from '../data/mockData';
import { getUnitsForProperty } from '../data/mockUnitsData';
import { DEFAULT_SITE_CONTENT } from '../data/defaultSiteContent';
import { DEFAULT_LOCATIONS } from '../data/nairobiLocations';
import { DEFAULT_HOUSE_TYPES } from '../data/houseTypes';
import { PROPERTY_PARAM } from '../utils/share';
import {
  HOT_FEE_KSH, HOT_DURATION_DAYS, isHotActive, nextHotExpiry, hotExpiryLabel
} from '../utils/hotListing';
import { useAuth } from './AuthContext';
import { friendlyError } from '../services/firebase/errors';
import { isFirebaseConfigured } from '../services/firebase/app';
import { watchPublicBuildings, listManagedBuildings } from '../services/firebase/properties';
import { watchUnits } from '../services/firebase/units';

const SITE_CONTENT_KEY = 'keja-hunt_site_content';
const SITE_CONTENT_VERSION_KEY = 'keja-hunt_site_content_version';

/**
 * Bump this whenever DEFAULT_SITE_CONTENT changes in a way an editor should
 * see rather than keep their old copy of — new hero art, a re-split headline,
 * a renamed field. A browser holding content stamped with an older version
 * throws it away on the next load and takes the new defaults.
 *
 * '2' re-split the hero headline (the green phrase moved from 'Nairobi' to
 * 'Dream Home') and moved the hero image off Unsplash onto /landing-hero.webp.
 * '3' took the hero photo to full opacity — the scrims handle contrast now.
 * '4' moved to hero artwork with the headline baked in (/landing-hero-v2.webp).
 * '5' renamed that artwork to a content-hashed filename.
 * '6' moved it into src/assets so the bundler owns its URL.
 */
const SITE_CONTENT_VERSION = '6';

/**
 * Section-wise merge of saved copy over the defaults.
 *
 * The old spread merged only top-level keys, so a saved `hero` replaced the
 * default `hero` whole: add a field to the default hero and nobody who had
 * ever opened the CMS editor would see it, because their stored object had no
 * such key and still won. Merging one level deeper means a stored section
 * overrides field by field and anything it does not mention falls through to
 * the default. Arrays (stats, feature items) stay replace-not-merge — an
 * editor who deleted the third stat means three stats, not two plus a default.
 */
function mergeSiteContent(defaults: SiteContent, saved: Partial<SiteContent>): SiteContent {
  const merged: Record<string, unknown> = { ...defaults };
  const defaultSections = defaults as unknown as Record<string, unknown>;
  for (const [key, savedSection] of Object.entries(saved)) {
    const defaultSection = defaultSections[key];
    const mergeable =
      savedSection && typeof savedSection === 'object' && !Array.isArray(savedSection) &&
      defaultSection && typeof defaultSection === 'object' && !Array.isArray(defaultSection);
    merged[key] = mergeable
      ? { ...(defaultSection as object), ...(savedSection as object) }
      : savedSection;
  }
  return merged as unknown as SiteContent;
}

const initialFilterState: FilterState = {
  searchQuery: '',
  location: 'All',
  houseType: 'All',
  minPrice: 0,
  maxPrice: 300000,
  bedrooms: 'Any',
  amenities: [],
  verifiedOnly: false,
  waterContinuousOnly: false,
  sortBy: 'recommended'
};

/**
 * Why the sign-in wall went up.
 *
 * The wall is the same component either way; only its wording changes. Three
 * intents rather than a free-text string so a new caller has to pick one that
 * already has copy written for it, instead of inventing a sentence at the call
 * site.
 */
export type AuthIntent = 'save' | 'message' | 'review';

interface AppContextType {
  activePage: ViewPage;
  setActivePage: (page: ViewPage) => void;
  properties: Property[];
  /**
   * Only the buildings the signed-in person is responsible for: those they own
   * plus those they are an assigned caretaker on. This is what the landlord and
   * caretaker dashboards list.
   *
   * An admin gets everything, since managing the whole platform is the job. In
   * local prototype mode there are no accounts to attribute buildings to, so
   * this is the full catalogue and the dashboards behave as they always did.
   */
  managedProperties: Property[];
  /** Non-null when the listings query failed — an empty list then means an error, not an empty catalogue. */
  catalogueError: string | null;
  /** Every house unit in the portfolio, keyed by the building it belongs to. */
  unitsMap: Record<string, PropertyHouseUnit[]>;
  /** Inserts a new unit or replaces an existing one, by id. */
  saveUnit: (unit: PropertyHouseUnit) => void;
  /** Moves one unit between Occupied / Vacant / Cleaning / Maintenance. */
  setUnitStatus: (propertyId: string, unitId: string, status: PropertyHouseUnit['status']) => void;
  selectedPropertyId: string | null;
  selectedProperty: Property | null;
  setSelectedPropertyId: (id: string | null) => void;
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  isLoggedIn: boolean;
  setIsLoggedIn: (loggedIn: boolean) => void;
  login: (role?: UserRole, details?: { name?: string; email?: string; phone?: string }) => void;
  logout: () => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  /** What the visitor was trying to do when the sign-in wall appeared. */
  authIntent: AuthIntent;
  /**
   * Raise the sign-in wall, naming the thing that needs an account.
   *
   * Prefer this over `setIsAuthModalOpen(true)`: the modal's wording is chosen
   * from the intent, and the default wording is about the wishlist. Opening it
   * without one told somebody trying to message a caretaker that they needed
   * an account "to add units to your wishlist".
   */
  openAuthModal: (intent: AuthIntent) => void;
  pendingSavePropertyId: string | null;
  setPendingSavePropertyId: (id: string | null) => void;
  filterState: FilterState;
  setFilterState: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  /** Drop every narrowing filter but stay in the chosen area. */
  showAllInLocation: () => void;
  /**
   * Bumped whenever something asks to *search* rather than merely browse — the
   * header menu's "Search Properties" row, for one.
   *
   * A counter rather than a boolean because the request has to survive being
   * made twice in a row: tapping Search, scrolling away, then tapping Search
   * again is the same value under a boolean and so would not re-fire. The
   * listings page watches this and opens and focuses its filter card.
   */
  searchIntentToken: number;
  requestSearchFocus: () => void;
  savedPropertyIds: string[];
  toggleSaveProperty: (id: string) => void;
  isSaved: (id: string) => boolean;
  /** Who is signed in: the one record the whole app reads names from. */
  currentUser: AccountIdentity;
  /** Updates the signed-in account's own details. Blank fields are ignored. */
  updateAccount: (details: Partial<Pick<AccountIdentity, 'name' | 'email' | 'phone'>>) => void;
  /** The account's own photo as a data URL, or null while it is the default. */
  profileImage: string | null;
  /** Pass null to go back to the default silhouette. Throws if storage is full. */
  setProfileImage: (image: string | null) => void;
  /**
   * True when the app is talking to Firebase rather than running on local
   * state. Screens that offer a server-only action — assigning a caretaker,
   * suspending an account — check this so they can explain their absence
   * instead of silently doing nothing.
   */
  backendLive: boolean;
  /** The signed-in uid, or null. Needed to attribute writes and audit entries. */
  currentUid: string | null;
  siteReviews: SiteReview[];
  hasReviewedSite: boolean;
  addSiteReview: (rating: number, listingAccuracy: ListingAccuracy, comment: string) => boolean;
  notifications: NotificationItem[];
  /** True once the visitor has searched at least one house type. */
  hasSearchHistory: boolean;
  markNotificationRead: (id: string) => void;
  toasts: ToastMessage[];
  addToast: (title: string, message: string, type?: 'success' | 'error' | 'info', onSelect?: () => void) => void;
  removeToast: (id: string) => void;
  navigateToProperty: (propertyId: string) => void;
  updatePropertyInventory: (propertyId: string, inventory: HouseTypeInventory[]) => void;
  updatePropertyDetails: (
    propertyId: string,
    updatedData: {
      title?: string;
      buildingName?: string;
      floorsCount?: number;
      area?: string;
      county?: string;
      street?: string;
      totalUnitsInBuilding?: number;
      unitInventory?: HouseTypeInventory[];
    }
  ) => void;
  addProperty: (newProperty: Property) => void;
  /**
   * The facts a house hunter reads on the listing card — title, room counts,
   * floor area, floor and amenities. Separate from building specs because a
   * caretaker edits these to fix what the public sees, not the block's data.
   */
  updateListingCard: (
    propertyId: string,
    data: {
      title?: string;
      bedrooms?: number;
      bathrooms?: number;
      squareMeters?: number;
      floorNumber?: number;
      amenities?: string[];
    }
  ) => void;
  deleteProperty: (propertyId: string) => void;
  hotRequests: HotRequest[];
  /** Caretaker applies to promote a unit; admin approves and bills. */
  requestHotSlot: (propertyId: string, requestedByName: string) => void;
  approveHotRequest: (requestId: string) => void;
  rejectHotRequest: (requestId: string, adminNote?: string) => void;
  /**
   * What the site renders. While the CMS is previewing an unsaved edit this is
   * the draft, so every page shows the pending change without it being written
   * anywhere. `savedSiteContent` is the copy that is actually persisted.
   */
  siteContent: SiteContent;
  savedSiteContent: SiteContent;
  updateSiteContent: (updated: Partial<SiteContent> | ((prev: SiteContent) => SiteContent)) => void;
  resetSiteContent: () => void;
  /** Non-null while an unsaved CMS section is being previewed on the live site. */
  sitePreviewDraft: SiteContent | null;
  /** Which CMS section the preview came from, so the editor can be restored. */
  sitePreviewSection: string | null;
  startSitePreview: (draft: SiteContent, section: string) => void;
  endSitePreview: () => void;
  locations: LocationArea[];
  addLocation: (loc: LocationArea) => void;
  updateLocation: (id: string, patch: Partial<LocationArea>) => void;
  deleteLocation: (id: string) => void;
  resetLocations: () => void;
  /** Listing counts per location id, derived from `properties` — never stored. */
  locationCounts: Record<string, number>;
  houseTypes: HouseTypeDef[];
  addHouseType: (type: HouseTypeDef) => void;
  updateHouseType: (id: string, patch: Partial<HouseTypeDef>) => void;
  reorderHouseTypes: (orderedIds: string[]) => void;
  deleteHouseType: (id: string) => void;
  resetHouseTypes: () => void;
  /** Listing counts per lowercased house-type name, derived from `properties`. */
  houseTypeCounts: Record<string, number>;
  /** Every thread in the account. Views filter by `targetRoles`. */
  conversations: ChatConversation[];
  /** Threads the signed-in role is a party to, newest activity first. */
  visibleConversations: ChatConversation[];
  activeConversationId: string | null;
  /** Opening a thread also marks it read. */
  setActiveConversationId: (id: string | null) => void;
  sendChatMessage: (conversationId: string, text: string) => void;
  /**
   * Opens the thread with this person about this building, creating it the
   * first time. Keyed on participant + property, so the same caretaker managing
   * two buildings gets one thread per building rather than a merged one.
   */
  startOrOpenChat: (participant: ChatParticipant) => void;
}

/** Who a thread is with, and which listing it is about. */
export interface ChatParticipant {
  id: string;
  name: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  propertyId?: string;
  propertyTitle?: string;
}

/**
 * The seeded threads carry display labels ("Yesterday") rather than real dates,
 * so they get synthetic timestamps a second apart in their authored order. That
 * keeps the demo inbox in its intended order while letting any thread the user
 * actually replies to overtake it.
 */
const seedConversations = (): ChatConversation[] => {
  const base = Date.now();
  return MOCK_CONVERSATIONS.map((c, idx) => ({ ...c, updatedAt: base - idx * 1000 }));
};

/**
 * The signed-in account. One record, so the navbar, the profile page and the
 * dashboard greeting cannot drift into naming three different people.
 *
 * Name, email and phone follow what was typed at sign-in or registration, and
 * the role is fixed at registration. The whole record persists under
 * ACCOUNT_KEY, so an edit survives a reload; the photo and password persist
 * separately under their own keys.
 */
export interface AccountIdentity {
  name: string;
  email: string;
  phone: string;
  /**
   * Assigned at registration and fixed thereafter. Signing in reads this
   * rather than asking, so a tenant cannot arrive as a caretaker by picking a
   * different tab on the login screen.
   */
  role: UserRole;
}

const DEFAULT_ACCOUNT: AccountIdentity = {
  name: 'Kevin Otieno',
  email: 'kevin.otieno@example.co.ke',
  phone: '+254 733 214 567',
  role: 'tenant',
};

/**
 * '0712345678', '+254712345678' or '254 712 345 678' → '+254 712 345 678'.
 * Returns null for anything that is not nine digits after the country code, so
 * a half-typed number never replaces the one on the account.
 */
const formatKenyanPhone = (raw: string): string | null => {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('254') ? digits.slice(3) : digits.replace(/^0/, '');
  if (local.length !== 9) return null;
  return `+254 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
};

/** The signed-in account's own avatar, as used by the profile and navbar. */
const CURRENT_USER_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80';

const PROPERTIES_KEY = 'keja-hunt_properties';
const UNITS_KEY = 'keja-hunt_units';
const LOCATIONS_KEY = 'keja-hunt_locations';
const HOUSE_TYPES_KEY = 'keja-hunt_house_types';
const SEARCHED_TYPES_KEY = 'keja-hunt_searched_house_types';
const READ_NOTIFICATIONS_KEY = 'keja-hunt_read_notifications';

/** How many past searches keep producing alerts. */
const SEARCH_MEMORY_LIMIT = 5;

/** Ceiling on live unit listeners, so a large portfolio cannot open dozens. */
const MAX_WATCHED_BUILDINGS = 12;

/** A house type this visitor searched, and when — the cutoff for "new". */
interface HouseTypeSearch {
  type: HouseType;
  /** ISO timestamp. Listings created after this are what gets alerted. */
  searchedAt: string;
}

/**
 * Earlier builds stored a bare list of type names with no timestamp. Those
 * entries are treated as searched right now, so a returning visitor starts
 * getting alerts from this point rather than being flooded with the back
 * catalogue.
 */
const normaliseSearches = (raw: unknown[]): HouseTypeSearch[] => {
  const now = new Date().toISOString();
  return raw
    .map(entry => {
      if (typeof entry === 'string') return { type: entry, searchedAt: now };
      const e = entry as Partial<HouseTypeSearch>;
      return e?.type ? { type: e.type, searchedAt: e.searchedAt ?? now } : null;
    })
    .filter((e): e is HouseTypeSearch => e !== null);
};

/** '2026-07-28' → 'Listed 2 weeks ago'. */
const listedAgo = (isoDate: string): string => {
  const days = Math.floor((Date.now() - new Date(isoDate).getTime()) / 86_400_000);
  if (!Number.isFinite(days) || days < 0) return 'Just listed';
  if (days === 0) return 'Listed today';
  if (days === 1) return 'Listed yesterday';
  if (days < 7) return `Listed ${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `Listed ${weeks} week${weeks === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  return `Listed ${months} month${months === 1 ? '' : 's'} ago`;
};

/**
 * A stored list replaces the defaults wholesale rather than merging into them,
 * so an admin deleting a seeded entry does not get it back on the next reload.
 */
function loadList<T>(key: string, fallback: T[]): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch (e) {
    console.error(`Failed to parse ${key} from localStorage:`, e);
  }
  return fallback;
}

function saveList<T>(key: string, value: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to save ${key} to localStorage:`, e);
  }
}


/**
 * Units for every building, hydrated from storage where a landlord has touched
 * them and seeded from the mock catalogue where they have not.
 *
 * A building the user created themselves starts empty rather than seeded: the
 * seeder invents eight plausible units for any id it does not recognise, and a
 * block someone added a minute ago should not come back from a refresh with
 * eight tenants in it.
 */
function loadUnits(props: Property[]): Record<string, PropertyHouseUnit[]> {
  let stored: Record<string, PropertyHouseUnit[]> | null = null;
  try {
    const raw = localStorage.getItem(UNITS_KEY);
    if (raw) stored = JSON.parse(raw) as Record<string, PropertyHouseUnit[]>;
  } catch (e) {
    console.error(`Failed to parse ${UNITS_KEY} from localStorage:`, e);
  }

  const seeded = new Set(PROPERTIES.map(p => p.id));
  const map: Record<string, PropertyHouseUnit[]> = {};
  props.forEach(p => {
    const fromStore = stored?.[p.id];
    map[p.id] = fromStore ?? (seeded.has(p.id) ? getUnitsForProperty(p.id, p.priceKsh) : []);
  });
  return map;
}

/** An object URL: alive only as long as the page that minted it. */
const isSessionMedia = (url: string) => url.startsWith('blob:');

/** The picture itself, inline. Storable, but heavy. */
const isInlineMedia = (url: string) => url.startsWith('data:');

/**
 * Rewrites a unit's media for storage, dropping whatever the given test marks
 * as unstorable. Kept generic because two different things need dropping:
 * object URLs always, since they cannot outlive the page, and inline data only
 * when the quota says so.
 */
function stripMedia(
  map: Record<string, PropertyHouseUnit[]>,
  unstorable: (url: string) => boolean
): Record<string, PropertyHouseUnit[]> {
  const out: Record<string, PropertyHouseUnit[]> = {};
  Object.entries(map).forEach(([propertyId, units]) => {
    out[propertyId] = units.map(u => ({
      ...u,
      unitImages: (u.unitImages || []).filter(url => !unstorable(url)),
      unitVideoUrl: u.unitVideoUrl && unstorable(u.unitVideoUrl) ? undefined : u.unitVideoUrl,
    }));
  });
  return out;
}

const ACCOUNT_KEY = 'keja-hunt_account';
const PROFILE_IMAGE_KEY = 'keja-hunt_profile_image';
function loadValue(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.error(`Failed to read ${key} from localStorage:`, e);
    return null;
  }
}

function saveValue(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch (e) {
    // A data URL can push the origin over its quota. The upload is rejected
    // rather than half-applied, so the caller can tell the user.
    console.error(`Failed to save ${key} to localStorage:`, e);
    throw e;
  }
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  /**
   * Identity comes from AuthContext when Firebase is configured, and from the
   * local state further down when it is not.
   *
   * Both paths exist because keja-hunt was a working localStorage prototype
   * before it had a backend, and a missing .env.local should degrade to that
   * rather than white-screen. The names this context exposes — isLoggedIn,
   * userRole, currentUser, profileImage — are unchanged either way, which is
   * what lets the twenty-two components reading them stay untouched.
   */
  const auth = useAuth();
  const backendLive = isFirebaseConfigured;

  const [activePage, setActivePage] = useState<ViewPage>('home');
  /**
   * Seeded from the mock catalogue, then owned by whoever is signed in: a
   * landlord who adds a block, edits its specs or deletes a listing expects it
   * to still be that way after a refresh. A stored list replaces the seed
   * wholesale, the same way locations and house types do, so a deleted listing
   * does not come back on the next load.
   *
   * Buildings carry image URLs rather than uploaded data, so the whole list
   * stays small enough to sit in localStorage. Unit photos and videos, which
   * can be data URLs, are deliberately not stored with it.
   */
  const [properties, setProperties] = useState<Property[]>(
    // With a backend the catalogue is whatever Firestore holds, so it starts
    // empty and the subscription fills it. Seeding from the mock list first
    // would show listings that do not exist, and — because the default
    // selection is a mock id — would make the app subscribe to a building the
    // server has never heard of.
    () => (isFirebaseConfigured ? [] : loadList(PROPERTIES_KEY, PROPERTIES))
  );

  /**
   * The only way listings should change. Seven call sites write to this list;
   * routing them all through one wrapper is what keeps the stored copy from
   * drifting out of step with the one on screen.
   */
  const mutateProperties = (fn: (prev: Property[]) => Property[]) => {
    setProperties(prev => {
      const next = fn(prev);
      saveList(PROPERTIES_KEY, next);
      return next;
    });
  };

  /**
   * One copy of the units for the whole app. The landlord, caretaker and admin
   * consoles each used to hold their own, so a unit added in one was invisible
   * in the others until a reload — and gone entirely after one.
   */
  const [unitsMap, setUnitsMap] = useState<Record<string, PropertyHouseUnit[]>>(
    () => (isFirebaseConfigured ? {} : loadUnits(loadList(PROPERTIES_KEY, PROPERTIES)))
  );

  const persistUnits = (map: Record<string, PropertyHouseUnit[]>) => {
    // Object URLs never survive the reload they would be read back on, so they
    // are dropped on the way out rather than restored as a broken image.
    const storable = stripMedia(map, isSessionMedia);
    try {
      localStorage.setItem(UNITS_KEY, JSON.stringify(storable));
      return;
    } catch {
      // Almost always the quota, and almost always an uploaded photo filling
      // it. Keep the units, drop the pictures, and say so rather than failing
      // silently and losing the unit itself on the next reload.
    }
    try {
      localStorage.setItem(UNITS_KEY, JSON.stringify(stripMedia(storable, isInlineMedia)));
      addToast(
        'Photos not saved offline',
        'Unit details were saved, but the uploaded photos are too large to keep on this device.',
        'info'
      );
    } catch (e) {
      console.error(`Failed to save ${UNITS_KEY} to localStorage:`, e);
    }
  };

  const mutateUnits = (fn: (prev: Record<string, PropertyHouseUnit[]>) => Record<string, PropertyHouseUnit[]>) => {
    setUnitsMap(prev => {
      const next = fn(prev);
      persistUnits(next);
      return next;
    });
  };

  /** Insert or replace, by unit id, under the building the unit names. */
  const saveUnit = (unit: PropertyHouseUnit) => {
    mutateUnits(prev => {
      const units = prev[unit.propertyId] || [];
      const exists = units.some(u => u.id === unit.id);
      return {
        ...prev,
        [unit.propertyId]: exists
          ? units.map(u => (u.id === unit.id ? unit : u))
          : [unit, ...units],
      };
    });
  };

  const setUnitStatus = (
    propertyId: string,
    unitId: string,
    status: PropertyHouseUnit['status']
  ) => {
    mutateUnits(prev => ({
      ...prev,
      [propertyId]: (prev[propertyId] || []).map(u => (u.id === unitId ? { ...u, status } : u)),
    }));
  };
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    // 'prop-1' is a mock id. With a backend nothing is selected until the
    // catalogue has loaded and the visitor picks something.
    isFirebaseConfigured ? null : 'prop-1'
  );
  /**
   * With a backend the catalogue comes from Firestore and replaces the seeded
   * one entirely.
   *
   * Public listings arrive through a live subscription, so a block added by
   * another caretaker appears without a refresh. Buildings the signed-in
   * person manages are fetched separately and merged, because a listing hidden
   * from public browse — a suspended owner's, or one pending review — is still
   * theirs to see and edit.
   */
  useEffect(() => {
    if (!backendLive) return;

    const unsub = watchPublicBuildings(async live => {
      let merged = live;

      const uid = auth.fbUser?.uid;
      if (uid && (auth.role === 'landlord' || auth.role === 'caretaker' || auth.role === 'admin')) {
        try {
          const mine = await listManagedBuildings(uid);
          const byId = new Map(live.map(p => [p.id, p]));
          mine.forEach(p => byId.set(p.id, p));
          merged = Array.from(byId.values());
        } catch (err) {
          // A failure here costs the manager sight of their hidden listings,
          // not the public catalogue — so the public list still renders.
          console.error('[keja-hunt] could not load managed buildings:', err);
        }
      }

      setProperties(merged);
      setCatalogueError(null);
    }, 60, err => {
      // A silently empty catalogue reads as "no listings yet", which is the
      // wrong story when the real cause is a query that could not run.
      const message = friendlyError(err, 'Listings could not be loaded.');
      setCatalogueError(message);
      addToast('Listings unavailable', message, 'error');
    });

    return unsub;
  }, [backendLive, auth.fbUser?.uid, auth.role]);

  /**
   * Units for whichever building is open.
   *
   * Only one building is subscribed at a time: the catalogue runs to dozens of
   * blocks with a couple of dozen units each, and holding a listener on every
   * one of them would be hundreds of reads for data nobody is looking at.
   */
  /**
   * Clears cached building data when the signed-in account changes.
   *
   * Units are keyed by building id and accumulate as buildings are opened.
   * Without this, signing out and back in as someone else leaves the previous
   * person's units in state — the new account's dashboard counted six units
   * across zero blocks, and those units belonged to a landlord who had just
   * signed out.
   */
  const lastUid = React.useRef<string | null>(null);
  useEffect(() => {
    if (!backendLive) return;
    const uid = auth.fbUser?.uid ?? null;
    if (lastUid.current !== uid) {
      lastUid.current = uid;
      setUnitsMap({});
    }
  }, [backendLive, auth.fbUser?.uid]);

  const managedProperties = useMemo(() => {
    // No backend means no ownership to filter on; the prototype treats the
    // whole seeded catalogue as the signed-in person's portfolio.
    if (!backendLive) return properties;

    const uid = auth.fbUser?.uid;
    if (!uid) return [] as Property[];
    if (auth.role === 'admin') return properties;

    return properties.filter(
      p => p.landlordId === uid || (p.caretakerIds ?? []).includes(uid)
    );
  }, [backendLive, properties, auth.fbUser?.uid, auth.role]);

  const managedIds = useMemo(
    () => managedProperties.map(p => p.id),
    [managedProperties]
  );

  /**
   * Units for the buildings currently worth watching.
   *
   * Two sources, because the app selects buildings in two different places:
   * the details page drives `selectedPropertyId` here, while each dashboard
   * keeps its own local selection and never reports it upward. Rather than
   * make three dashboards publish their state, this subscribes to everything
   * the signed-in person manages — a handful of blocks — plus whichever public
   * one is open.
   *
   * Capped, because a large portfolio would otherwise open a listener per
   * building and read every unit in it on load.
   */
  const watchedIds = useMemo(() => {
    const ids = new Set(managedIds.slice(0, MAX_WATCHED_BUILDINGS));
    if (selectedPropertyId && properties.some(p => p.id === selectedPropertyId)) {
      ids.add(selectedPropertyId);
    }
    return Array.from(ids);
  }, [managedIds, selectedPropertyId, properties]);

  // Joined into a string so the effect compares by value: a new array with the
  // same ids would otherwise tear down and rebuild every listener each render.
  const watchedKey = watchedIds.join(',');

  useEffect(() => {
    if (!backendLive || !watchedKey) return;
    const unsubs = watchedKey.split(',').map(id =>
      watchUnits(id, units => setUnitsMap(prev => ({ ...prev, [id]: units })))
    );
    return () => unsubs.forEach(fn => fn());
  }, [backendLive, watchedKey]);

  /** Set when the live catalogue query fails, so the UI can say so. */
  const [catalogueError, setCatalogueError] = useState<string | null>(null);

  const [localRole, setLocalRole] = useState<UserRole>('tenant');
  const [localIsLoggedIn, setLocalIsLoggedIn] = useState<boolean>(false);

  const isLoggedIn = backendLive ? auth.status === 'ready' : localIsLoggedIn;
  const userRole = backendLive ? auth.role : localRole;

  /**
   * Local mode only. With a backend the role is written on the user document
   * and changed by an admin, so a client-side setter would be a lie: the write
   * would be rejected by the rules.
   */
  const setUserRole = (role: UserRole) => {
    if (backendLive) {
      console.warn('[keja-hunt] setUserRole ignored — roles are assigned by an admin on the server.');
      return;
    }
    setLocalRole(role);
  };

  const setIsLoggedIn = (next: boolean) => {
    if (backendLive) {
      console.warn('[keja-hunt] setIsLoggedIn ignored — sign in through AuthContext.');
      return;
    }
    setLocalIsLoggedIn(next);
  };
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authIntent, setAuthIntent] = useState<AuthIntent>('save');

  const openAuthModal = (intent: AuthIntent) => {
    setAuthIntent(intent);
    setIsAuthModalOpen(true);
  };
  const [pendingSavePropertyId, setPendingSavePropertyId] = useState<string | null>(null);
  const [filterState, setFilterState] = useState<FilterState>(initialFilterState);
  // Starts empty for everyone. The wishlist only ever holds what this account
  // added itself, so a visitor arrives to a blank list and a bare heart icon.
  const [savedPropertyIds, setSavedPropertyIds] = useState<string[]>([]);
  const [localAccount, setLocalAccount] = useState<AccountIdentity>(() => {
    // Merged onto the default rather than replacing it, so a stored record
    // written before a field existed still yields a complete account.
    const stored = loadValue(ACCOUNT_KEY);
    if (!stored) return DEFAULT_ACCOUNT;
    try {
      return { ...DEFAULT_ACCOUNT, ...JSON.parse(stored) as Partial<AccountIdentity> };
    } catch {
      return DEFAULT_ACCOUNT;
    }
  });
  // Local mode only. With a backend the photo is a Cloud Storage URL on the
  // user document, so it outlives the browser rather than the session.
  const [localProfileImage, setLocalProfileImageState] = useState<string | null>(() => loadValue(PROFILE_IMAGE_KEY));

  /**
   * One record the whole app reads names from. Backed by the Firestore user
   * document when there is one, so the navbar, profile page and dashboard
   * greeting cannot drift into naming three different people.
   */
  const currentUser: AccountIdentity = backendLive
    ? {
        name: auth.profile?.name ?? '',
        email: auth.profile?.email ?? '',
        phone: auth.displayPhone,
        role: auth.role,
      }
    : localAccount;

  const profileImage = backendLive ? (auth.profile?.photoURL ?? null) : localProfileImage;
  const [siteReviews, setSiteReviews] = useState<SiteReview[]>(SITE_REVIEWS);
  const [hasReviewedSite, setHasReviewedSite] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [hotRequests, setHotRequests] = useState<HotRequest[]>(MOCK_HOT_REQUESTS);

  // --- Messaging -----------------------------------------------------------
  // Threads belong to the signed-in account, so they live in memory and are
  // cleared on logout alongside the wishlist. There is no backend yet: the
  // other party's reply is simulated so the thread reads as a conversation.
  const [conversations, setConversations] = useState<ChatConversation[]>(seedConversations);
  const [activeConversationId, setActiveConversationIdState] = useState<string | null>(null);
  const replyTimers = React.useRef<number[]>([]);

  useEffect(() => () => {
    replyTimers.current.forEach(id => window.clearTimeout(id));
  }, []);

  const nowLabel = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  /**
   * Every caretaker or landlord this account has a thread with, most recent
   * first, so replying to someone lifts them back to the top of the list.
   */
  const visibleConversations = useMemo(
    () =>
      conversations
        .filter(c => !c.targetRoles || c.targetRoles.includes(userRole))
        .slice()
        .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)),
    [conversations, userRole]
  );

  /** Opening a thread is what marks it read — the badge must not outlive the click. */
  const setActiveConversationId = (id: string | null) => {
    setActiveConversationIdState(id);
    if (!id) return;
    setConversations(prev =>
      prev.map(c =>
        c.id === id
          ? { ...c, unreadCount: 0, messages: c.messages.map(m => ({ ...m, seen: true })) }
          : c
      )
    );
  };

  const appendMessage = (conversationId: string, message: ChatMessage) => {
    setConversations(prev =>
      prev.map(c =>
        c.id === conversationId
          ? {
              ...c,
              messages: [...c.messages, message],
              lastMessageText: message.text,
              lastMessageTimestamp: message.timestamp,
              updatedAt: Date.now(),
              // Only the other party's message can arrive unread, and only
              // while the reader is looking at a different thread.
              unreadCount:
                message.senderId === 'user-me' || activeConversationId === conversationId
                  ? 0
                  : c.unreadCount + 1
            }
          : c
      )
    );
  };

  const sendChatMessage = (conversationId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (!isLoggedIn) {
      openAuthModal('message');
      addToast('Login Required', 'Please log in to message a caretaker or landlord.', 'info');
      return;
    }

    appendMessage(conversationId, {
      id: `m-${Date.now()}`,
      senderId: 'user-me',
      senderName: 'You',
      senderAvatar: profileImage ?? CURRENT_USER_AVATAR,
      senderRole: userRole,
      text: trimmed,
      timestamp: nowLabel(),
      seen: false
    });

    // Stand-in for the other side until messaging is served by a backend.
    const conversation = conversations.find(c => c.id === conversationId);
    if (!conversation) return;

    const timer = window.setTimeout(() => {
      appendMessage(conversationId, {
        id: `m-reply-${Date.now()}`,
        senderId: conversation.participantId,
        senderName: conversation.participantName,
        senderAvatar: conversation.participantAvatar,
        senderRole: conversation.participantRole,
        text: conversation.propertyTitle
          ? `Asante for the message about ${conversation.propertyTitle}. I will get back to you shortly — you can also call me directly.`
          : 'Asante for the message. I will get back to you shortly — you can also call me directly.',
        timestamp: nowLabel(),
        seen: false
      });
    }, 1600);
    replyTimers.current.push(timer);
  };

  const startOrOpenChat = (participant: ChatParticipant) => {
    if (!isLoggedIn) {
      openAuthModal('message');
      addToast('Login Required', 'Please log in to message a caretaker or landlord.', 'info');
      return;
    }

    // One thread per person per building: the same caretaker managing two
    // blocks should not have both buildings' questions in one stream.
    const existing = conversations.find(
      c =>
        c.participantId === participant.id &&
        (c.propertyId ?? null) === (participant.propertyId ?? null)
    );

    if (existing) {
      setActiveConversationId(existing.id);
      setActivePage('chat');
      return;
    }

    const conversation: ChatConversation = {
      id: `conv-${participant.id}-${participant.propertyId ?? 'general'}`,
      participantId: participant.id,
      participantName: participant.name,
      participantAvatar: participant.avatar ?? '',
      participantRole: participant.role,
      participantPhone: participant.phone,
      propertyId: participant.propertyId,
      propertyTitle: participant.propertyTitle,
      unreadCount: 0,
      lastMessageText: 'No messages yet — say hello.',
      lastMessageTimestamp: nowLabel(),
      updatedAt: Date.now(),
      messages: [],
      targetRoles: [userRole, 'admin']
    };

    setConversations(prev => [conversation, ...prev]);
    setActiveConversationIdState(conversation.id);
    setActivePage('chat');
  };

  // House types this visitor has searched and when, most recent first.
  // Persisted so the alerts survive a reload — "searched before" has to mean
  // before this visit.
  const [searchedHouseTypes, setSearchedHouseTypes] = useState<HouseTypeSearch[]>(
    () => normaliseSearches(loadList<unknown>(SEARCHED_TYPES_KEY, []))
  );
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(
    () => loadList<string>(READ_NOTIFICATIONS_KEY, [])
  );

  const [siteContent, setSiteContent] = useState<SiteContent>(() => {
    try {
      const savedVersion = localStorage.getItem(SITE_CONTENT_VERSION_KEY);
      if (savedVersion !== SITE_CONTENT_VERSION) {
        // Copy written against an older shape of DEFAULT_SITE_CONTENT. Merging
        // it would pin the stale values, so drop it and start from the current
        // defaults instead.
        localStorage.removeItem(SITE_CONTENT_KEY);
        localStorage.setItem(SITE_CONTENT_VERSION_KEY, SITE_CONTENT_VERSION);
        return DEFAULT_SITE_CONTENT;
      }
      const saved = localStorage.getItem(SITE_CONTENT_KEY);
      if (saved) {
        return mergeSiteContent(DEFAULT_SITE_CONTENT, JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to parse site content from localStorage:', e);
    }
    return DEFAULT_SITE_CONTENT;
  });

  const updateSiteContent = (updated: Partial<SiteContent> | ((prev: SiteContent) => SiteContent)) => {
    setSiteContent(prev => {
      const next = typeof updated === 'function' ? updated(prev) : { ...prev, ...updated };
      try {
        localStorage.setItem(SITE_CONTENT_KEY, JSON.stringify(next));
        // Stamp on write too: copy saved now matches the defaults it was
        // edited against, so the next load merges it instead of discarding it.
        localStorage.setItem(SITE_CONTENT_VERSION_KEY, SITE_CONTENT_VERSION);
      } catch (e) {
        console.error('Failed to save site content to localStorage:', e);
      }
      return next;
    });
  };

  const resetSiteContent = () => {
    setSiteContent(DEFAULT_SITE_CONTENT);
    try {
      localStorage.removeItem(SITE_CONTENT_KEY);
      localStorage.setItem(SITE_CONTENT_VERSION_KEY, SITE_CONTENT_VERSION);
    } catch (e) {
      console.error('Failed to reset site content in localStorage:', e);
    }
  };

  /*
   * CMS preview draft.
   *
   * The admin can look at an edited section on the real page before committing
   * it. The draft is held here and handed to consumers in place of the saved
   * copy, so nothing is written to localStorage until Save — closing the tab
   * mid-preview loses the draft, which is the point.
   */
  const [sitePreview, setSitePreview] = useState<{ content: SiteContent; section: string } | null>(null);

  const startSitePreview = (draft: SiteContent, section: string) => {
    setSitePreview({ content: draft, section });
  };

  const endSitePreview = () => setSitePreview(null);

  const [locations, setLocations] = useState<LocationArea[]>(
    () => loadList(LOCATIONS_KEY, DEFAULT_LOCATIONS)
  );
  const [houseTypes, setHouseTypes] = useState<HouseTypeDef[]>(
    () => loadList(HOUSE_TYPES_KEY, DEFAULT_HOUSE_TYPES)
  );

  /**
   * Every mutation goes through the functional updater form. Two CRUD calls in
   * the same event handler (a reorder swaps two rows) would otherwise both read
   * the same stale array and the second would clobber the first.
   */
  const mutateLocations = (fn: (prev: LocationArea[]) => LocationArea[]) => {
    setLocations(prev => {
      const next = fn(prev);
      saveList(LOCATIONS_KEY, next);
      return next;
    });
  };

  const addLocation = (loc: LocationArea) => mutateLocations(prev => [...prev, loc]);

  const updateLocation = (id: string, patch: Partial<LocationArea>) =>
    mutateLocations(prev => prev.map(l => (l.id === id ? { ...l, ...patch } : l)));

  const deleteLocation = (id: string) =>
    mutateLocations(prev => prev.filter(l => l.id !== id));

  const resetLocations = () => {
    setLocations(DEFAULT_LOCATIONS);
    try {
      localStorage.removeItem(LOCATIONS_KEY);
    } catch (e) {
      console.error('Failed to reset locations in localStorage:', e);
    }
  };

  const mutateHouseTypes = (fn: (prev: HouseTypeDef[]) => HouseTypeDef[]) => {
    setHouseTypes(prev => {
      const next = fn(prev);
      saveList(HOUSE_TYPES_KEY, next);
      return next;
    });
  };

  const addHouseType = (type: HouseTypeDef) => mutateHouseTypes(prev => [...prev, type]);

  const updateHouseType = (id: string, patch: Partial<HouseTypeDef>) =>
    mutateHouseTypes(prev => prev.map(t => (t.id === id ? { ...t, ...patch } : t)));

  /** Rewrites every `order` from the given id sequence in one atomic update. */
  const reorderHouseTypes = (orderedIds: string[]) =>
    mutateHouseTypes(prev =>
      prev.map(t => {
        const idx = orderedIds.indexOf(t.id);
        return idx === -1 ? t : { ...t, order: idx };
      })
    );

  const deleteHouseType = (id: string) =>
    mutateHouseTypes(prev => prev.filter(t => t.id !== id));

  const resetHouseTypes = () => {
    setHouseTypes(DEFAULT_HOUSE_TYPES);
    try {
      localStorage.removeItem(HOUSE_TYPES_KEY);
    } catch (e) {
      console.error('Failed to reset house types in localStorage:', e);
    }
  };

  /** Derived, never stored — no invented numbers to drift out of date. */
  const locationCounts = useMemo(() => {
    const idByName = new Map<string, string>();
    locations.forEach(l => idByName.set(l.name.trim().toLowerCase(), l.id));

    const counts: Record<string, number> = {};
    locations.forEach(l => { counts[l.id] = 0; });

    properties.forEach(p => {
      const id = idByName.get((p.location?.area || '').trim().toLowerCase());
      if (id) counts[id] = (counts[id] || 0) + 1;
    });
    return counts;
  }, [locations, properties]);

  const houseTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    properties.forEach(p => {
      const key = (p.type || '').trim().toLowerCase();
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [properties]);

  const selectedProperty = properties.find(p => p.id === selectedPropertyId) || properties[0];

  // Every search path — hero form, type chips, list-page dropdowns — lands on
  // filterState.houseType, so recording here catches all of them without each
  // call site having to remember to log the search.
  useEffect(() => {
    const type = filterState.houseType;
    if (type === 'All') return;

    setSearchedHouseTypes(prev => {
      // Re-searching the same type resets its cutoff — the visitor has just
      // seen those results, so only what is posted from now on is news.
      if (prev[0]?.type === type) return prev;
      const entry: HouseTypeSearch = { type, searchedAt: new Date().toISOString() };
      const next = [entry, ...prev.filter(e => e.type !== type)].slice(0, SEARCH_MEMORY_LIMIT);
      saveList(SEARCHED_TYPES_KEY, next);
      return next;
    });
  }, [filterState.houseType]);

  /**
   * Alerts are derived, never stored: a hot listing of a type this visitor
   * searched, posted *after* that search. Anything already on the site when
   * they searched was in their results, so alerting on it would be noise.
   *
   * Only the read flag is persisted, so a listing that stops being hot
   * simply stops alerting.
   */
  const notifications = useMemo<NotificationItem[]>(() => {
    if (searchedHouseTypes.length === 0) return [];

    return properties
      .filter(p => {
        if (!isHotActive(p)) return false;
        const search = searchedHouseTypes.find(e => e.type === p.type);
        // String compare works across both stamp formats: a date-only
        // '2026-08-13' sorts before any timestamp from later that same day.
        return !!search && p.createdAt > search.searchedAt;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(p => ({
        id: `hot-${p.id}`,
        title: `New hot ${p.type} in ${p.location.area}`,
        message: `${p.title} — KSh ${p.priceKsh.toLocaleString()}/mo. Matches your ${p.type} search.`,
        type: 'hot_match' as const,
        propertyId: p.id,
        matchedHouseType: p.type,
        timestamp: listedAgo(p.createdAt),
        read: readNotificationIds.includes(`hot-${p.id}`),
      }));
  }, [properties, searchedHouseTypes, readNotificationIds]);

  /** Drives the empty-state copy: never searched vs searched but nothing new. */
  const hasSearchHistory = searchedHouseTypes.length > 0;

  /**
   * Open a shared link (`?property=<id>`) straight onto that unit.
   *
   * Checked against the live catalogue rather than the mock one: with a
   * backend the listings come from Firestore and none of their ids appear in
   * the seeded array, so validating against it rejected every real shared
   * link. The catalogue arrives asynchronously, so this waits for it, and the
   * ref makes sure it only ever navigates once — otherwise a later snapshot
   * would yank someone back to the shared unit mid-browse.
   */
  const sharedLinkHandled = React.useRef(false);
  useEffect(() => {
    if (sharedLinkHandled.current) return;
    const sharedId = new URLSearchParams(window.location.search).get(PROPERTY_PARAM);
    if (!sharedId) { sharedLinkHandled.current = true; return; }
    if (!properties.length) return; // still loading; try again on the next snapshot
    sharedLinkHandled.current = true;
    if (!properties.some(p => p.id === sharedId)) return;
    setSelectedPropertyId(sharedId);
    setActivePage('property_details');
  }, [properties]);

  /**
   * Signing out returns to the landing page.
   *
   * Driven by the session going away rather than by `logout()`, because the
   * navbar and the not-registered screen call auth.signOut() directly and
   * would otherwise leave someone sitting on a landlord dashboard they are no
   * longer signed in to.
   *
   * Only a real transition counts. Firing on the initial 'signed-out' would
   * navigate every first-time visitor home, which would undo the shared link
   * handled just above.
   */
  const wasSignedIn = React.useRef(false);
  useEffect(() => {
    if (!backendLive) return;
    const signedInNow = auth.status === 'ready' || auth.status === 'incomplete';
    if (wasSignedIn.current && auth.status === 'signed-out') {
      setActivePage('home');
      setSelectedPropertyId(null);
    }
    wasSignedIn.current = signedInNow;
  }, [backendLive, auth.status]);

  const resetFilters = () => {
    setFilterState(initialFilterState);
  };

  /** See `searchIntentToken` on the context type for why this counts up. */
  const [searchIntentToken, setSearchIntentToken] = useState(0);
  const requestSearchFocus = () => setSearchIntentToken(n => n + 1);

  /**
   * "Show all" widens the search without leaving the area the hunter picked —
   * that choice is the one thing they rarely want undone. Everything else,
   * sort order included, goes back to its default.
   */
  const showAllInLocation = () => {
    setFilterState(prev => ({
      ...initialFilterState,
      location: prev.location,
    }));
  };

  const addSiteReview = (rating: number, listingAccuracy: ListingAccuracy, comment: string): boolean => {
    if (!isLoggedIn) {
      addToast('Sign In Required', 'Please log in or register to review keja-hunt.', 'info');
      openAuthModal('review');
      return false;
    }

    if (hasReviewedSite) {
      addToast('Already Reviewed', 'You have already reviewed keja-hunt.', 'error');
      return false;
    }

    const newReview: SiteReview = {
      id: `sr-${Date.now()}`,
      authorName: 'Verified User',
      authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      authorRole: userRole.charAt(0).toUpperCase() + userRole.slice(1),
      rating,
      listingAccuracy,
      comment,
      date: new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    };

    setSiteReviews(prev => [newReview, ...prev]);
    setHasReviewedSite(true);
    addToast('Review posted', 'Thank you — your review of keja-hunt is now live.', 'success');
    return true;
  };

  /**
   * `role` is passed by registration only, where it is chosen once and becomes
   * part of the account. Signing in passes nothing and inherits whatever the
   * account already holds.
   */
  /**
   * Finishes a sign-in: greets, and completes whatever the visitor was doing
   * when they were interrupted by the login wall.
   *
   * With a backend this is the tail of the flow only — LoginPage authenticates
   * through AuthContext and the effect below calls this when the session turns
   * ready. In local mode it also does the signing in.
   */
  const login = (role?: UserRole, details?: { name?: string; email?: string; phone?: string }) => {
    if (!backendLive) {
      setLocalIsLoggedIn(true);
      setLocalRole(role ?? localAccount.role);
      if (role || details) {
        setLocalAccount(prev => persistAccount({
          ...prev,
          role: role ?? prev.role,
          name: details?.name?.trim() || prev.name,
          email: details?.email?.trim() || prev.email,
          phone: (details?.phone && formatKenyanPhone(details.phone)) || prev.phone,
        }));
      }
    }

    addToast('Welcome Back!', 'Logged in successfully.', 'success');
    if (pendingSavePropertyId) {
      const targetId = pendingSavePropertyId;
      setPendingSavePropertyId(null);
      if (!savedPropertyIds.includes(targetId)) {
        setSavedPropertyIds(prev => prev.includes(targetId) ? prev : [...prev, targetId]);
        addToast('Saved to Wishlist', 'Property added to your saved units.', 'success');
      }
    }
  };

  /**
   * Runs the post-sign-in tail exactly once per session.
   *
   * The sign-in itself happens in AuthContext, which this context cannot see
   * the completion of directly — so the transition to 'ready' is the signal.
   * The ref stops a re-render or a profile edit from re-greeting someone who
   * has been signed in for ten minutes.
   */
  const greeted = React.useRef(false);
  useEffect(() => {
    if (!backendLive) return;
    if (auth.status === 'ready' && !greeted.current) {
      greeted.current = true;
      login();
    }
    if (auth.status === 'signed-out') greeted.current = false;
  }, [backendLive, auth.status]);

  /** Single writer for the stored account, so every path persists the same way. */
  const persistAccount = (next: AccountIdentity) => {
    try {
      saveValue(ACCOUNT_KEY, JSON.stringify(next));
    } catch {
      // Quota is the only realistic failure and the account is tiny; the
      // change still applies for this session.
    }
    return next;
  };

  /**
   * Note the type: name, email and phone only. `role` is deliberately not
   * reachable here — the profile screen must not be able to change it.
   *
   * Against a live backend `phone` is dropped rather than sent. The number is
   * half of the account's Firebase credential now, so moving it means moving
   * the credential, which no browser client can do; the admin API owns that.
   * The local prototype still edits it freely — nothing signs in there.
   */
  const updateAccount = (details: Partial<Pick<AccountIdentity, 'name' | 'email' | 'phone'>>) => {
    if (backendLive) {
      // The server stores E.164; formatKenyanPhone produces the spaced display
      // form, so the raw value goes up and formatting happens on the way out.
      void auth.updateProfile({
        name: details.name?.trim() || undefined,
        email: details.email?.trim() || undefined,
      }).catch(err => {
        console.error('[keja-hunt] profile update failed:', err);
        addToast('Could not save', friendlyError(err), 'error');
      });
      return;
    }

    setLocalAccount(prev => {
      const next: AccountIdentity = {
        ...prev,
        // Trimmed, and a field left blank keeps what was there — the form must
        // not be able to wipe a name by submitting an empty box.
        name: details.name?.trim() || prev.name,
        email: details.email?.trim() || prev.email,
        phone: details.phone?.trim() ? formatKenyanPhone(details.phone) : prev.phone,
      };
      return persistAccount(next);
    });
  };

  /**
   * In local mode this is a data URL in localStorage, which is why the app had
   * a photo-shaped hole in its storage quota. With a backend the picker uploads
   * to Cloud Storage first and passes the resulting URL, so nothing large is
   * ever held here.
   */
  const setProfileImage = (image: string | null) => {
    if (backendLive) {
      void auth.updateProfile({ photoURL: image }).catch(err => {
        console.error('[keja-hunt] avatar update failed:', err);
        addToast('Could not save photo', friendlyError(err), 'error');
      });
      return;
    }
    // Storage first: a quota failure must not leave the screen showing a photo
    // that will be gone on the next reload.
    saveValue(PROFILE_IMAGE_KEY, image);
    setLocalProfileImageState(image);
  };

  const logout = () => {
    if (backendLive) {
      void auth.signOut().catch(err => {
        console.error('[keja-hunt] sign out failed:', err);
        addToast('Could not sign out', friendlyError(err), 'error');
      });
    } else {
      setLocalIsLoggedIn(false);
    }
    // The wishlist belongs to the account, not the browser — whoever uses the
    // app next is a visitor again, with an empty list and a count of zero.
    setSavedPropertyIds([]);
    setPendingSavePropertyId(null);
    // The inbox is account data too — the next visitor must not read it.
    setConversations(seedConversations());
    setActiveConversationIdState(null);
    // Whoever is at the keyboard is a visitor now, and a visitor belongs on
    // the landing page rather than on the dashboard they just left.
    setActivePage('home');
    addToast('Signed Out', 'You have been logged out of your account.', 'info');
  };

  const toggleSaveProperty = (id: string) => {
    if (!isLoggedIn) {
      setPendingSavePropertyId(id);
      openAuthModal('save');
      addToast('Login or Register Required', 'Please register or log in to save properties to your wishlist.', 'info');
      return;
    }

    // The toast lives outside the updater: React re-runs updaters under
    // StrictMode to surface impurity, which fired the toast twice per save.
    const alreadySaved = savedPropertyIds.includes(id);
    setSavedPropertyIds(prev =>
      alreadySaved ? prev.filter(item => item !== id) : [...prev, id]
    );

    if (alreadySaved) {
      addToast('Removed from Favourites', 'Property removed from your saved list.', 'info');
    } else {
      addToast('Saved to Wishlist', 'Property added to your wishlist.', 'success');
    }
  };

  const isSaved = (id: string) => savedPropertyIds.includes(id);

  const markNotificationRead = (id: string) => {
    setReadNotificationIds(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveList(READ_NOTIFICATIONS_KEY, next);
      return next;
    });
  };

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  /**
   * Stable across renders, and it has to be.
   *
   * A component that loads on mount typically wraps its fetch in
   * useCallback([addToast]) and drives it from useEffect. While this function
   * was rebuilt every render, a fetch that failed and toasted its error
   * re-rendered the provider, handed that component a new addToast, gave it a
   * new callback, refired the effect, and toasted again — a loop that only
   * appears on the error path, which is exactly where nobody looks until a
   * screen fills with the same message.
   *
   * setToasts and removeToast are both stable, so there is nothing to close
   * over that changes.
   */
  const addToast = useCallback((
    title: string,
    message: string,
    type: 'success' | 'error' | 'info' = 'info',
    onSelect?: () => void
  ) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts(prev => [...prev, { id, title, message, type, onSelect }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  }, [removeToast]);

  const navigateToProperty = (propertyId: string) => {
    setSelectedPropertyId(propertyId);
    setActivePage('property_details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updatePropertyInventory = (propertyId: string, inventory: HouseTypeInventory[]) => {
    mutateProperties(prev =>
      prev.map(p => {
        if (p.id === propertyId) {
          const totalAvailable = inventory.reduce((sum, item) => sum + (item.availableUnits || 0), 0);
          const totalBuilding = inventory.reduce((sum, item) => sum + (item.totalUnits || 0), 0);
          return {
            ...p,
            unitInventory: inventory,
            availableUnitsCount: totalAvailable,
            totalUnitsInBuilding: totalBuilding > 0 ? totalBuilding : p.totalUnitsInBuilding,
          };
        }
        return p;
      })
    );
  };

  const updatePropertyDetails = (
    propertyId: string,
    updatedData: {
      title?: string;
      buildingName?: string;
      floorsCount?: number;
      area?: string;
      county?: string;
      street?: string;
      totalUnitsInBuilding?: number;
      unitInventory?: HouseTypeInventory[];
    }
  ) => {
    mutateProperties(prev =>
      prev.map(p => {
        if (p.id === propertyId) {
          const inventory = updatedData.unitInventory || p.unitInventory || [];
          const totalAvailable = inventory.length > 0
            ? inventory.reduce((sum, item) => sum + (item.availableUnits || 0), 0)
            : p.availableUnitsCount;
          const totalBuilding = inventory.length > 0
            ? inventory.reduce((sum, item) => sum + (item.totalUnits || 0), 0)
            : (updatedData.totalUnitsInBuilding || p.totalUnitsInBuilding);

          return {
            ...p,
            title: updatedData.title !== undefined ? updatedData.title : p.title,
            buildingName: updatedData.buildingName !== undefined ? updatedData.buildingName : p.buildingName,
            totalUnitsInBuilding: totalBuilding,
            availableUnitsCount: totalAvailable,
            unitInventory: inventory.length > 0 ? inventory : p.unitInventory,
            location: {
              ...p.location,
              area: updatedData.area !== undefined ? updatedData.area : p.location.area,
              county: updatedData.county !== undefined ? updatedData.county : p.location.county,
              street: updatedData.street !== undefined ? updatedData.street : p.location.street,
            },
            houseDetails: {
              ...p.houseDetails,
              totalFloors: updatedData.floorsCount !== undefined ? updatedData.floorsCount : p.houseDetails?.totalFloors,
            }
          };
        }
        return p;
      })
    );
  };

  const addProperty = (newProperty: Property) => {
    mutateProperties(prev => [newProperty, ...prev]);
  };

  const updateListingCard: AppContextType['updateListingCard'] = (propertyId, data) => {
    mutateProperties(prev =>
      prev.map(p => {
        if (p.id !== propertyId) return p;
        return {
          ...p,
          title: data.title ?? p.title,
          bedrooms: data.bedrooms ?? p.bedrooms,
          bathrooms: data.bathrooms ?? p.bathrooms,
          squareMeters: data.squareMeters ?? p.squareMeters,
          amenities: data.amenities ?? p.amenities,
          houseDetails: {
            ...p.houseDetails,
            floorNumber: data.floorNumber ?? p.houseDetails.floorNumber,
          },
        };
      })
    );
    addToast('Listing Updated', 'The details shown on the listing card have been saved.', 'success');
  };

  const deleteProperty = (propertyId: string) => {
    const property = properties.find(p => p.id === propertyId);
    mutateProperties(prev => prev.filter(p => p.id !== propertyId));
    // Anything still pointing at the deleted listing has to let go of it, or
    // the details page falls back to showing an unrelated house.
    setSavedPropertyIds(prev => prev.filter(id => id !== propertyId));
    setHotRequests(prev => prev.filter(r => r.propertyId !== propertyId));
    if (selectedPropertyId === propertyId) setSelectedPropertyId(null);
    addToast('Listing Deleted', `${property?.title ?? 'The listing'} has been removed from keja-hunt.`, 'info');
  };

  /** Caretaker applies to promote a unit. Admin still has to approve and bill. */
  const requestHotSlot = (propertyId: string, requestedByName: string) => {
    const property = properties.find(p => p.id === propertyId);
    if (!property) return;

    if (hotRequests.some(r => r.propertyId === propertyId && r.status === 'pending')) {
      addToast('Already Pending', 'This unit already has a hot request awaiting admin review.', 'info');
      return;
    }

    // Renewing while a run is still going is allowed and encouraged — the new
    // period stacks onto the days already paid for, so nothing is lost by
    // renewing early rather than waiting for the slot to lapse.
    const isRenewal = isHotActive(property);

    const request: HotRequest = {
      id: `feat-req-${Date.now()}`,
      propertyId,
      propertyTitle: property.title,
      propertyArea: property.location.area,
      requestedByName,
      requestedAt: new Date().toISOString(),
      feeKsh: HOT_FEE_KSH,
      status: 'pending',
      isRenewal,
    };

    setHotRequests(prev => [request, ...prev]);
    addToast(
      isRenewal ? 'Renewal Request Sent' : 'Hot Slot Requested',
      isRenewal
        ? `Admin will review it. On approval KSh ${HOT_FEE_KSH.toLocaleString()} adds ${HOT_DURATION_DAYS} days on top of the days you have left.`
        : `Admin will review your request. KSh ${HOT_FEE_KSH.toLocaleString()} is payable on approval for ${HOT_DURATION_DAYS} days on the home page.`,
      'success'
    );
  };

  const approveHotRequest = (requestId: string) => {
    const request = hotRequests.find(r => r.id === requestId);
    if (!request || request.status !== 'pending') return;

    const property = properties.find(p => p.id === request.propertyId);
    // Stacks onto any days still running rather than restarting from today.
    const expiresAt = nextHotExpiry(property?.hotUntil);
    const decidedAt = new Date().toISOString();

    setHotRequests(prev =>
      prev.map(r => (r.id === requestId ? { ...r, status: 'approved' as const, decidedAt, expiresAt } : r))
    );
    // The listing carries its own expiry so the marquee, badges and alerts can
    // all drop it the moment the slot lapses, with nothing left to sweep.
    mutateProperties(prev =>
      prev.map(p => (p.id === request.propertyId ? { ...p, hot: true, hotUntil: expiresAt } : p))
    );

    // The fee is stated as owed, not as collected. There is no payment
    // integration in this app — nothing charges the caretaker's M-Pesa — so a
    // toast reading "KSh 3,000 billed" told an admin a payment had been taken
    // when none had. Collect it out of band until that exists.
    addToast(
      request.isRenewal ? 'Hot Slot Renewed' : 'Hot Slot Approved',
      request.isRenewal
        ? `${request.propertyTitle} extended by ${HOT_DURATION_DAYS} days (${hotExpiryLabel(expiresAt).toLowerCase()}). KSh ${request.feeKsh.toLocaleString()} is now due from the caretaker — collect it separately.`
        : `${request.propertyTitle} is hot for ${HOT_DURATION_DAYS} days. KSh ${request.feeKsh.toLocaleString()} is now due from the caretaker — collect it separately.`,
      'success'
    );
  };

  const rejectHotRequest = (requestId: string, adminNote?: string) => {
    const request = hotRequests.find(r => r.id === requestId);
    if (!request || request.status !== 'pending') return;

    setHotRequests(prev =>
      prev.map(r =>
        r.id === requestId
          ? { ...r, status: 'rejected' as const, decidedAt: new Date().toISOString(), adminNote }
          : r
      )
    );
    addToast('Hot Slot Declined', `${request.propertyTitle} was not approved for promotion. No charge applied.`, 'info');
  };

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        properties,
        selectedPropertyId,
        selectedProperty,
        setSelectedPropertyId,
        userRole,
        setUserRole,
        isLoggedIn,
        setIsLoggedIn,
        login,
        logout,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authIntent,
        openAuthModal,
        pendingSavePropertyId,
        setPendingSavePropertyId,
        filterState,
        setFilterState,
        resetFilters,
        showAllInLocation,
        searchIntentToken,
        requestSearchFocus,
        savedPropertyIds,
        toggleSaveProperty,
        isSaved,
        currentUser,
        updateAccount,
        profileImage,
        setProfileImage,
        backendLive,
        currentUid: auth.fbUser?.uid ?? null,
        managedProperties,
        catalogueError,
        siteReviews,
        hasReviewedSite,
        addSiteReview,
        notifications,
        hasSearchHistory,
        markNotificationRead,
        toasts,
        addToast,
        removeToast,
        navigateToProperty,
        updatePropertyInventory,
        updatePropertyDetails,
        addProperty: (newProperty: Property) => mutateProperties(prev => [newProperty, ...prev]),
        unitsMap,
        saveUnit,
        setUnitStatus,
        updateListingCard,
        deleteProperty,
        hotRequests,
        requestHotSlot,
        approveHotRequest,
        rejectHotRequest,
        siteContent: sitePreview ? sitePreview.content : siteContent,
        savedSiteContent: siteContent,
        updateSiteContent,
        resetSiteContent,
        sitePreviewDraft: sitePreview ? sitePreview.content : null,
        sitePreviewSection: sitePreview ? sitePreview.section : null,
        startSitePreview,
        endSitePreview,
        locations,
        addLocation,
        updateLocation,
        deleteLocation,
        resetLocations,
        locationCounts,
        houseTypes,
        addHouseType,
        updateHouseType,
        reorderHouseTypes,
        deleteHouseType,
        resetHouseTypes,
        houseTypeCounts,
        conversations,
        visibleConversations,
        activeConversationId,
        setActiveConversationId,
        sendChatMessage,
        startOrOpenChat
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
