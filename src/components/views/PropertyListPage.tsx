import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { LOCATIONS } from '../../data/mockData';
import { PropertyCard } from '../common/PropertyCard';
import { BudgetDropdown } from '../common/BudgetDropdown';
import { SelectDropdown } from '../common/SelectDropdown';
import { hotFirst } from '../../utils/hotListing';
import { HouseType, FilterState } from '../../types';
import { byName, HOUSE_TYPE_SIZE_ORDER } from '../../utils/ordering';
import { useIncrementalList } from '../../hooks/useIncrementalList';
import {
  Search, MapPin, Sparkles, Home as HomeIcon
} from 'lucide-react';

/** Ceiling of the budget filter — at or above it, price is unconstrained. */
const MAX_BUDGET = 300000;

/**
 * Green-terraced apartment blocks behind the browse headline. Deliberately not
 * `siteContent.hero.bgImageUrl` — that one is the landing page's house photo,
 * and this band is meant to place the search in the city, not on a property.
 * It leads with apartments rather than an office skyline: this page browses
 * rentals, so the buildings behind the headline should be ones people live in.
 *
 * Served from `public/`, not a CDN — it is the one image the app owns rather
 * than hotlinks. The source is a 2.7 MB PNG; `public/browse-hero.webp` is the
 * same frame re-encoded to WebP at q82 (310 KB). Re-encode rather than drop a
 * raw export in here if it is ever replaced.
 *
 * The image is a synthetic render, not a photograph of a real Nairobi estate,
 * so keep it decorative — `alt=""` below is correct and it should never carry
 * a caption naming a neighbourhood.
 */
const BROWSE_HERO_IMAGE = '/browse-hero.webp';

export const PropertyListPage: React.FC = () => {
  const {
    filterState,
    setFilterState,
    showAllInLocation,
    properties,
    searchIntentToken,
  } = useApp();

  /**
   * What the search card is holding, before anybody has asked for it.
   *
   * The three fields used to write straight to `filterState`, so the results
   * re-filtered on every individual change. Choosing an area was therefore a
   * complete search on its own — and because most areas hold nothing at all
   * once nothing else is set, the answer to picking "Allsops" was a
   * no-matches screen, arriving before the reader had said what they were
   * looking for or what they could pay. The search button had nothing left to
   * do and admitted as much: it only scrolled.
   *
   * Now the fields fill this in, and `Search Properties` is what commits it.
   * The reader states the whole question before getting an answer to it.
   */
  const [draft, setDraft] = useState({
    location: filterState.location,
    houseType: filterState.houseType,
    maxPrice: filterState.maxPrice,
  });

  /*
   * Follows the applied filters whenever they move for any other reason — the
   * hero's search, an area chip, "Show All in X", the no-matches card's own
   * buttons. Without this the card would keep showing the last thing typed
   * into it while the listings below answered a different question entirely.
   */
  useEffect(() => {
    setDraft({
      location: filterState.location,
      houseType: filterState.houseType,
      maxPrice: filterState.maxPrice,
    });
  }, [filterState.location, filterState.houseType, filterState.maxPrice]);

  /** True once the card holds something the listings below are not showing. */
  const hasPendingSearch =
    draft.location !== filterState.location ||
    draft.houseType !== filterState.houseType ||
    draft.maxPrice !== filterState.maxPrice;

  const runSearch = () => {
    setFilterState(prev => ({ ...prev, ...draft }));
    document.getElementById('browse-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /**
   * "Show All in X" drops every filter but the area, so it only helps when the
   * area has houses at all. In an empty area it swaps one no-matches screen for
   * another, and the reader's only real move is to search elsewhere.
   */
  const hasListingsInLocation = filterState.location === 'All'
    ? properties.length > 0
    : properties.some(
        p => (p.location?.area || '').trim().toLowerCase()
          === filterState.location.trim().toLowerCase()
      );

  // Pressing "Search Other Locations" on the no-matches card opens the search
  // card; see `showSearchCard` for when it shows without being asked.
  const [isSearchCardOpen, setIsSearchCardOpen] = useState(false);

  /**
   * Arriving via "Search Properties" rather than "Browse Homes".
   *
   * Both land on this page, so without this they would be the same row twice
   * in the menu. The search intent opens the filter card and scrolls it under
   * the header, which is the difference between being shown a catalogue and
   * being asked what you are looking for.
   *
   * The initial token is skipped: every visitor to this page carries whatever
   * count the session has reached, and only a *change* means someone just
   * asked to search.
   */
  const searchCardRef = useRef<HTMLDivElement | null>(null);
  const seenSearchToken = useRef(searchIntentToken);

  useEffect(() => {
    if (searchIntentToken === seenSearchToken.current) return;
    seenSearchToken.current = searchIntentToken;

    setIsSearchCardOpen(true);
    // Next frame: the card may have only just been told to render, and
    // scrolling to a ref that is still null does nothing.
    requestAnimationFrame(() => {
      searchCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [searchIntentToken]);

  // Filter Logic
  const filteredProperties = properties.filter((prop) => {
    // Search Query
    if (
      filterState.searchQuery &&
      !prop.title.toLowerCase().includes(filterState.searchQuery.toLowerCase()) &&
      !prop.location.area.toLowerCase().includes(filterState.searchQuery.toLowerCase()) &&
      !prop.location.county.toLowerCase().includes(filterState.searchQuery.toLowerCase())
    ) {
      return false;
    }

    // Location
    if (filterState.location !== 'All' && prop.location.area !== filterState.location) {
      return false;
    }

    // House Type
    if (filterState.houseType !== 'All' && prop.type !== filterState.houseType) {
      return false;
    }

    // Price
    if (prop.priceKsh < filterState.minPrice || prop.priceKsh > filterState.maxPrice) {
      return false;
    }

    // Bedrooms — 4 is the top bucket, so it reads as "4 or more".
    if (filterState.bedrooms !== 'Any') {
      const wanted = filterState.bedrooms;
      if (wanted === 4 ? prop.bedrooms < 4 : prop.bedrooms !== wanted) return false;
    }

    // Verified Only
    if (filterState.verifiedOnly && !prop.verified) {
      return false;
    }

    // Water continuous
    if (filterState.waterContinuousOnly && prop.waterSupply !== 'Continuous 24/7') {
      return false;
    }

    // Amenities
    if (filterState.amenities.length > 0) {
      const hasAllAmenities = filterState.amenities.every(a => prop.amenities.includes(a));
      if (!hasAllAmenities) return false;
    }

    return true;
  }).sort((a, b) => {
    if (filterState.sortBy === 'price_asc') return a.priceKsh - b.priceKsh;
    if (filterState.sortBy === 'price_desc') return b.priceKsh - a.priceKsh;
    if (filterState.sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt);
    return 0; // Default recommended
  });

  // A paid hot slot buys the top of the list. Applied after the chosen sort and
  // stable, so within the hot group and the rest, that sort still holds.
  const orderedProperties = hotFirst(filteredProperties);

  // The grid mounts a screenful at a time and grows as the visitor scrolls,
  // rather than building all sixty cards before the first one can paint.
  const {
    visible: visibleProperties,
    sentinelRef,
    hasMore,
  } = useIncrementalList(orderedProperties, { initial: 9, step: 9 });

  // Fallback similar properties when exact filter returns 0 results
  const similarProperties = React.useMemo(() => {
    if (filteredProperties.length > 0) return [];

    // Filter by same house type first if houseType is specified
    if (filterState.houseType !== 'All') {
      const sameType = properties.filter(p => p.type === filterState.houseType);
      if (sameType.length > 0) return sameType;
    }

    // Filter by location if location is specified
    if (filterState.location !== 'All') {
      const sameLoc = properties.filter(p => p.location.area === filterState.location);
      if (sameLoc.length > 0) return sameLoc;
    }

    // Filter by budget
    const withinBudget = properties.filter(p => p.priceKsh <= filterState.maxPrice + 10000);
    if (withinBudget.length > 0) return withinBudget;

    // Fallback: return the most recently listed properties
    return properties.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [filteredProperties.length, filterState.houseType, filterState.location, filterState.maxPrice]);

  const locationOptions = [
    { value: 'All', label: 'All Locations in Kenya', short: 'All Kenya' },
    ...byName(LOCATIONS).map(loc => ({
      value: loc.name,
      label: `${loc.name} (${loc.county})`,
      short: loc.name,
    })),
  ];

  const houseTypeOptions = [
    { value: 'All', label: 'All House Types', short: 'Any type' },
    ...HOUSE_TYPE_SIZE_ORDER.map(t => ({ value: t, label: t, short: t })),
  ];

  const showSearchCard = isSearchCardOpen || filteredProperties.length > 0;

  return (
    <div className="bg-slate-50 dark:bg-slate-950 pb-8 transition-colors">
      <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
        {/* ---------------------------------------------------------------- */}
        {/* Hero band                                                        */}
        {/* ---------------------------------------------------------------- */}
        {/* A floor on the phone height, set to match the band when the search
            card is showing — without it the no-matches screen collapsed to a
            title strip and the photo behind it vanished. */}
        <section className="relative rounded-b-sm sm:rounded-b-md -mx-2 sm:-mx-6 lg:-mx-8 px-2 sm:px-6 lg:px-8 pt-2 pb-2 sm:pt-3 sm:pb-3 min-h-[7.5rem] sm:min-h-0 flex flex-col justify-center">
          {/* Only the backdrop is clipped to the rounded corners. Clipping the
              section itself cut the search bar's dropdown panels off at the
              hero's bottom edge. */}
          <div className="absolute inset-0 overflow-hidden rounded-b-sm sm:rounded-b-md">
            <img
              loading="lazy"
              decoding="async"
              src={BROWSE_HERO_IMAGE}
              alt=""
              aria-hidden="true"
              // The band is a ~5:1 slice of a 1.9:1 frame, so most of the
              // height is cropped away. 35% lands on the roof gardens and the
              // balconies under them; lower drifts into repetitive facade, and
              // higher gives the slice over to empty sky.
              className="absolute inset-0 w-full h-full object-cover object-[center_35%]"
            />
            {/* The headline sits on the left over a bright skyline, so the wash
                is opaque there and clears towards the right edge. */}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-50 from-25% via-slate-50/75 via-55% to-transparent dark:from-slate-950 dark:via-slate-950/75 dark:to-transparent" />
          </div>

          <div className="relative">
            {/* One line at every width. The headline used to break in two on
                desktop, which cost the band a whole 41px line; `max-w-xl` is
                sized off the rendered text (509px at this size) so it stays
                one line without drifting past the wash that makes it legible.
                Below `sm` it wraps on its own, and the band grows to suit. */}
            <h1 className="text-base sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight sm:leading-[1.15] max-w-xl">
              Find a place you'll love{' '}
              to call <span className="text-emerald-600 dark:text-emerald-400">home.</span>
            </h1>
            <p className="hidden sm:block text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Discover verified rental homes across Kenya.
            </p>

            {/* Search bar. Browsing — from the navbar, "View All", or any
                search that found something — leads with it. The no-matches
                screen is the one case that hides it, so the card explaining
                the miss is all there is until the reader asks to search on. */}
            {showSearchCard && (
            <div ref={searchCardRef} className="mt-1.5 sm:mt-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 sm:p-2">
              {/* items-stretch, not items-center: the fields size themselves to the
                    row so the budget box matches the others exactly. */}
              {/* Reaches the first child of each field — the trigger — and not the
                    icon buttons nested deeper inside the budget field. It has to
                    match on position rather than tag: the two dropdowns trigger
                    from a `button`, the budget field from a `div`, and missing
                    the odd one out just leaves it pinning the row height.
                    Scoped here rather than in SelectDropdown so the landing
                    page's search bar, which shares `compact`, is untouched. */}
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5 sm:gap-2 items-stretch sm:[&>div>:first-child]:py-1.5">
                <SelectDropdown
                  value={draft.location}
                  onChange={(v) => setDraft(prev => ({ ...prev, location: v }))}
                  options={locationOptions}
                  variant="sidebar"
                  label="Location"
                  shortLabel="Area"
                  compact
                  ariaLabel="Location"
                  searchable
                  allowCustom
                  searchPlaceholder="Type an area…"
                  icon={<MapPin className="w-4 h-4 text-emerald-600 shrink-0" />}
                />
                <SelectDropdown
                  value={draft.houseType}
                  onChange={(v) => setDraft(prev => ({ ...prev, houseType: v as HouseType | 'All' }))}
                  options={houseTypeOptions}
                  variant="sidebar"
                  label="Property type"
                  shortLabel="Type"
                  compact
                  ariaLabel="Property type"
                  searchable
                  allowCustom
                  searchPlaceholder="Type a house type…"
                  icon={<HomeIcon className="w-4 h-4 text-emerald-600 shrink-0" />}
                />
                <BudgetDropdown
                  value={draft.maxPrice}
                  onChange={(val) => setDraft(prev => ({ ...prev, maxPrice: val }))}
                  variant="sidebar"
                  label="Price range"
                  shortLabel="Budget"
                  compact
                  menuAlign="right"
                />

                {/* Inline beside the fields on a phone (where it is icon-only) and
                      again from `lg`, where the row is wide enough for its label.
                      In between it takes its own row: four items across a tablet
                      squeezed the fields until "All Locations in Kenya" truncated
                      to "All L…". */}
                <div className="sm:col-span-3 lg:col-span-1 flex items-stretch gap-2">
                  <button
                    type="button"
                    onClick={runSearch}
                    aria-label="Search properties"
                    /* A ring while the card holds something unapplied. The
                       button is the only thing standing between the fields and
                       the results now, so it has to look like the next step
                       rather than like decoration beside three dropdowns. */
                    className={`h-full w-11 sm:w-auto flex-1 px-0 sm:px-5 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                      hasPendingSearch
                        ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
                        : ''
                    }`}
                  >
                    <Search className="w-4 h-4" />
                    <span className="hidden sm:inline">Search Properties</span>
                  </button>
                </div>
              </div>
            </div>
            )}
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        {/* Listings                                                         */}
        {/* ---------------------------------------------------------------- */}
        {/* Pulled out to the container edges so the cards line up with the
            hero band above, which is full-bleed for the same reason. The
            negative margins mirror the container's `px-*` exactly — change
            one and the other has to follow or the two stop agreeing. Left
            alone below `sm`, where the phone keeps its gutter. */}
        <div id="browse-results" className="mt-5 scroll-mt-16 sm:-mx-6 lg:-mx-8">
          {filteredProperties.length === 0 ? (
            <div className="space-y-8">
              <div className="text-center py-3.5 px-3 sm:py-10 sm:px-6 rounded-2xl sm:rounded-3xl glass-card border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 space-y-2 sm:space-y-4">
                <div className="w-8 h-8 sm:w-14 sm:h-14 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-500 flex items-center justify-center mx-auto text-sm sm:text-2xl shadow-inner">
                  🔍
                </div>
                <div>
                  <h3 className="text-sm sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                    No exact matches found for {filterState.location === 'All' ? 'your criteria' : filterState.location}
                  </h3>
                  <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 leading-snug">
                    We couldn't find exact listings in {filterState.location !== 'All' ? filterState.location : 'selected filters'} {filterState.houseType !== 'All' ? `(${filterState.houseType})` : ''} under KSh {filterState.maxPrice.toLocaleString()}.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-0.5 sm:pt-1">
                  <button
                    onClick={() => {
                      setFilterState(prev => ({ ...prev, location: 'All' }));
                      setIsSearchCardOpen(true);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-emerald-600 text-white text-[11px] sm:text-xs font-bold hover:bg-emerald-700 transition-colors shadow-md flex items-center gap-1.5"
                  >
                    <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    Search Other Locations
                  </button>
                  {hasListingsInLocation && (
                    <button
                      onClick={showAllInLocation}
                      className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] sm:text-xs font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
                    >
                      {filterState.location !== 'All' ? `Show All in ${filterState.location}` : 'Show All Houses'}
                    </button>
                  )}
                </div>
              </div>

              {similarProperties.length > 0 && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      {filterState.houseType !== 'All'
                        ? `Similar ${filterState.houseType} Listings in Other Locations`
                        : 'Similar Properties You Might Like'}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Verified homes matching your criteria across Kenya
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {/* Always below the fold — the offset keeps every one of
                        these on the lazy path. */}
                    {similarProperties.map((prop, i) => (
                      <PropertyCard key={prop.id} property={prop} index={i + 3} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {visibleProperties.map((prop, i) => (
                  <PropertyCard key={prop.id} property={prop} index={i} />
                ))}
              </div>

              {/* Sentinel: crossing into view (600px early) mounts the next
                  batch, so the grid never visibly runs out. */}
              {hasMore && (
                <div ref={sentinelRef} className="py-8 flex justify-center" aria-hidden="true">
                  <div className="h-8 w-8 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-emerald-500 animate-spin" />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
