import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { PropertyCard } from '../common/PropertyCard';
import { BudgetDropdown } from '../common/BudgetDropdown';
import { SelectDropdown } from '../common/SelectDropdown';
import { ChipScroller } from '../common/ChipScroller';
import { AppPromoToast } from '../common/AppPromoToast';
import { HotMarquee } from '../common/HotMarquee';
import { hotFirst } from '../../utils/hotListing';
import { HouseType } from '../../types';
import { byName, bySize } from '../../utils/ordering';
import {
  Search, MapPin, Home as HomeIcon, Calendar, Banknote, ShieldCheck,
  CheckCircle2, Star, ArrowRight, ChevronDown, ChevronUp,
  UserCheck, Lock, Award, Heart, Eye, Map, Zap, Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
// A band of the hero artwork's foliage, cropped from landing-hero.webp at
// y=565 height=160 — below the drawn headline, so no lettering is in it, and
// below the skyline and glass frontage too. Phones use it behind the search
// card so the lower hero reads as dimmed photography rather than a flat dark
// block.
//
// Foliage only is deliberate. This strip is 13:1 and the box it fills is
// portrait, so object-cover scales it to the box's height and shows a narrow
// vertical sliver of it — whatever happens to sit at that horizontal position,
// full height. An earlier crop started higher and caught the building's dark
// glass along its top edge, which under the scrim read as the flat grey this
// layer exists to get rid of. Keep any replacement uniformly leafy top to
// bottom, or the same thing happens.
import heroFootArt from '../../assets/landing-hero-foot.webp';

export const LandingPage: React.FC = () => {
  const {
    setActivePage, setFilterState, resetFilters, navigateToProperty,
    filterState, siteContent, locations, houseTypes, properties, catalogueError
  } = useApp();

  // Hero Search Form State. Every field starts empty on purpose: a pre-filled
  // area, type and budget read as a search someone already ran, and a visitor
  // scanning the results below would not notice they were being shown
  // Westlands two-bedrooms rather than their own search. Empty means the
  // visitor states what they want; anything left blank simply goes unfiltered.
  const [heroLocation, setHeroLocation] = useState('');
  const [heroHouseType, setHeroHouseType] = useState<HouseType | 'All' | ''>('');
  const [heroBudget, setHeroBudget] = useState(0);
  const [heroMoveInDate, setHeroMoveInDate] = useState('');

  // FAQ Accordion State
  // Every answer starts collapsed — the reader picks what to open.
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const faqListRef = useRef<HTMLDivElement>(null);

  // An answer left open while the reader moves on is just dead space, so a
  // press anywhere outside the accordion collapses it. Only mousedown, not
  // touchstart: a touch that turns into a scroll should leave the answer be.
  useEffect(() => {
    if (expandedFaq === null) return;
    const handlePressOutside = (event: MouseEvent) => {
      if (faqListRef.current && !faqListRef.current.contains(event.target as Node)) {
        setExpandedFaq(null);
      }
    };
    document.addEventListener('mousedown', handlePressOutside);
    return () => document.removeEventListener('mousedown', handlePressOutside);
  }, [expandedFaq]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // A blank field is not a filter of "" — it is no filter at all, which the
    // list expresses as 'All' for the two selects and the top of the range for
    // price.
    setFilterState(prev => ({
      ...prev,
      location: heroLocation || 'All',
      houseType: heroHouseType || 'All',
      maxPrice: heroBudget > 0 ? heroBudget : 300000
    }));
    setActivePage('property_list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeLocations = useMemo(
    () => byName(locations.filter(l => l.active !== false)),
    [locations]
  );

  const activeTypes = useMemo(
    () => bySize(houseTypes.filter(t => t.active !== false)),
    [houseTypes]
  );

  /** Every estate in one scrollable row, A–Z like every other area list. */
  const chipLocations = activeLocations;

  const goToArea = (name: string) => {
    setHeroLocation(name);
    resetFilters();
    setFilterState(prev => ({ ...prev, location: name }));
    setActivePage('property_list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors relative">
      {/* --------------------------------------------------
          1. HERO SECTION
         -------------------------------------------------- */}
      {/* Runs up behind the header so the hero photo shows through and around
          the bar. The extra top padding is the header's own height (h-14).
          The -mt-14 is unconditional: an admin used to be exempt because the
          live CMS bar occupied that space, so leaving the exemption behind
          would open a header-height gap above the hero for admins only. */}
      {/* The -mt-14 that runs the artwork up behind the header is desktop-only.
          The band's height is a ratio of the viewport width, so on a phone it
          is only ~145px tall and the header's 56px would eat well over a third
          of it — taking the top of the artwork and pushing the lettering up
          under the nav. Phones get the banner in full, below the bar. */}
      <section
        className="relative rounded-b-sm sm:rounded-b-md pb-2 sm:pb-6 [@media(max-height:700px)]:pb-2 bg-slate-950 text-white sm:-mt-14"
      >
        {/* Hero artwork, headline and all.
            The lettering, the swoosh under 'Dream Home' and the pin are drawn
            into the image rather than set in CSS, so the image has to be shown
            whole: it sits in a band pinned to its own aspect ratio, not
            stretched behind the section as a cover background. Cover crops
            whichever axis does not fit, and this lettering runs nearly edge to
            edge — any crop takes 'Find' or the pin with it. Pinning the ratio
            in CSS also means the band's height is known before the image
            decodes, so the page below it does not jump on load.

            Replacing the artwork means matching that ratio, or updating it
            here — and it has to carry the headline, or the hero loses one. */}
        {/* Phones only: carries the photography down behind the search card and
            stats, so the lower half of the hero is dimmed greenery rather than
            a flat dark slab. It sits first in the section and unpositioned in
            z, so the opaque banner below simply paints over its top portion —
            only the part under the content shows.

            A separate crop, not the hero artwork reused: this box is portrait,
            and cover against the 2.99:1 artwork scales to fit the height, which
            keeps every row of pixels and would put a second copy of the drawn
            headline behind the card. The foot crop has no lettering in it to
            begin with. It is zoomed hard here, hence the blur — it is a texture
            under a scrim, not something anyone reads. */}
        <div className="sm:hidden absolute inset-0 overflow-hidden rounded-b-sm">
          <img
            loading="lazy"
            src={heroFootArt}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="w-full h-full object-cover scale-110 blur-[2px]"
          />
          {/* Lightest where the subtitle sits, just under the banner, so the
              photography visibly carries on past the seam instead of stopping
              at it. Deepens toward the foot, where the stats need the contrast
              more than the photo needs to show. */}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/40 via-slate-950/60 to-slate-950/85" />
        </div>

        <div className="relative w-full overflow-hidden aspect-[2170/725]">
          <img
            src={siteContent.hero.bgImageUrl}
            // The words are baked into the pixels here and repeated as real
            // text in the <h1> below, so announcing them off the image too
            // would have a screen reader read the headline twice.
            alt=""
            // Largest contentful paint on the landing page — fetch it ahead of
            // the below-the-fold card images rather than in DOM order.
            fetchPriority="high"
            decoding="async"
            style={{ opacity: (siteContent.hero.bgOpacityPct || 100) / 100 }}
            // No zoom and no cropping at any width: the band is pinned to the
            // artwork's own ratio, so cover fits it exactly and every pixel of
            // the drawn headline survives. The image scales with the viewport
            // rather than being re-framed for small screens.
            className="w-full h-full object-cover"
          />
          {/* Shades the strip the header floats over, keeping the nav legible
              if the artwork is ever swapped for something brighter along its
              top edge. Desktop only — on phones the banner sits below the bar,
              so there is nothing to shade and this would just clip the sky. */}
          <div className="hidden sm:block absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-slate-950/55 to-transparent" />
          {/* Shades only the greenery at the foot of the artwork, which is the
              strip the search card floats over. Desktop only: on phones the
              card sits below the banner rather than over it, so there is
              nothing to seat and this would just dim the artwork. */}
          <div className="hidden sm:block absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent" />

          {/* The headline is drawn into the artwork at every width, so there is
              nothing to render — but text baked into an image is invisible to a
              screen reader, a translator, a search crawler and anyone at 200%
              zoom. The words stay here as real text, hidden from sight rather
              than deleted, which also keeps the page's one h1 where the
              document outline expects it. */}
          <h1 className="sr-only">
            {siteContent.hero.titlePrefix} {siteContent.hero.titleHighlight}{' '}
            {siteContent.hero.titleSuffix}
          </h1>
        </div>

        {/* The card rides up over the foot of the artwork rather than sitting
            in a band beneath it — the floating-card look, but clear of the
            lettering. The artwork's swoosh bottoms out around 62% of the band's
            height, so the overlap is capped at the bottom ~28% of it: expressed
            in vw because the band's height is a ratio of the viewport width,
            not a fixed pixel value. Phones skip the overlap; at that size the
            band is short enough that pulling the card up would cover the type */}
        <div className="relative z-10 max-w-[90rem] mx-auto px-2 sm:px-6 lg:px-8 w-full mt-1.5 sm:mt-0 sm:-mt-[8.5vw]">
          <div className="text-center max-w-3xl mx-auto space-y-1.5 sm:space-y-2 [@media(max-height:700px)]:space-y-1.5">
            {/* Subtitle */}
            <p
              style={{ animationDelay: '200ms' }}
              // The shadow is for phones, where this line now sits on
              // photography rather than a flat dark fill and thin grey text
              // would otherwise fight the leaves behind it.
              className="hero-rise text-[11px] sm:text-sm text-slate-200 sm:text-slate-300 font-normal leading-snug line-clamp-2 sm:line-clamp-none [@media(max-height:700px)]:hidden [text-shadow:0_1px_6px_rgba(2,6,23,0.8)] sm:[text-shadow:none]"
            >
              {siteContent.hero.description}
            </p>
          </div>

          {/* Search Bar - Crisp high-contrast card */}
          <div
            style={{ animationDelay: '300ms', '--hero-rise-from': '30px' } as React.CSSProperties}
            // Slightly translucent on phones so the photography behind it
            // reads through as frosted glass — the backdrop-blur was already
            // here doing nothing against an effectively opaque fill. Desktop
            // keeps the near-solid card, where it sits on the artwork's own
            // shaded foot and needs the contrast.
            className="hero-rise mt-2 sm:mt-4 [@media(max-height:700px)]:mt-2 max-w-5xl mx-auto rounded-3xl bg-slate-900/85 sm:bg-slate-900/95 border border-slate-700/80 p-1.5 sm:p-3 shadow-2xl backdrop-blur-xl relative z-30 text-white"
          >
            {/* Three across at every width: the fields go compact on phones
                rather than stacking, so the card stays one screenful. */}
            {/* Same trigger-shrink as the browse search row: match the first
                child of each field, since the two dropdowns trigger from a
                `button` but the budget field triggers from a `div`. */}
            <form onSubmit={handleHeroSearch} className="grid grid-cols-3 gap-1.5 sm:gap-2 text-left sm:[&>div>:first-child]:py-1.5">
              <SelectDropdown
                value={heroLocation}
                onChange={setHeroLocation}
                label="Location"
                shortLabel="Area"
                placeholder="Where are you moving?"
                shortPlaceholder="Any area"
                compact
                ariaLabel="Location"
                searchable
                allowCustom
                searchPlaceholder="Type an area…"
                icon={<MapPin className="w-4 h-4 text-emerald-400 shrink-0" />}
                options={activeLocations.map((loc) => ({
                  value: loc.name,
                  label: `${loc.name}, ${loc.county}`,
                  short: loc.name,
                }))}
              />

              <SelectDropdown
                value={heroHouseType}
                onChange={(val) => setHeroHouseType(val as HouseType | 'All')}
                label="Property type"
                shortLabel="Type"
                placeholder="Any house type"
                shortPlaceholder="Any type"
                compact
                ariaLabel="Property type"
                searchable
                allowCustom
                searchPlaceholder="Type a house type…"
                icon={<HomeIcon className="w-4 h-4 text-emerald-400 shrink-0" />}
                options={[
                  { value: 'All', label: 'All House Types', short: 'Any type' },
                  ...activeTypes.map((t) => ({ value: t.name, label: t.name, short: t.name })),
                ]}
              />

              <BudgetDropdown
                value={heroBudget}
                onChange={(val) => setHeroBudget(val)}
                variant="hero"
                label="Monthly budget"
                shortLabel="Budget"
                placeholder="Your max rent"
                shortPlaceholder="Any rent"
                compact
                menuAlign="right"
              />

              <button
                type="submit"
                className="col-span-3 w-full mt-0.5 py-2 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold tracking-tight shadow-lg shadow-emerald-900/40 transition-colors flex items-center justify-center gap-2"
              >
                <Search className="w-4 h-4" />
                <span>Find Homes</span>
              </button>
            </form>

            {/* Two single-dimension shortcuts. Each clears the other filters so
                "browse by location" means every house in that area, and
                "search by type" means every unit of that type anywhere. */}
            <div className="mt-1.5 sm:mt-2 space-y-0.5 sm:space-y-1 text-left">
              <div>
                <div className="flex items-center justify-between gap-3 mb-0.5 sm:mb-1">
                  <p className="text-[11px] font-medium text-slate-400">Browse by location</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage('locations');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 transition-colors shrink-0"
                  >
                    All {activeLocations.length} areas →
                  </button>
                </div>

                <ChipScroller
                  ariaLabel="Browse by location"
                  variant="vivid"
                  items={chipLocations.map((loc) => ({ id: loc.id, label: loc.name }))}
                  onSelect={goToArea}
                />
              </div>

              <div>
                <p className="text-[11px] font-medium text-slate-400 mb-0.5 sm:mb-1">Search by type</p>
                <ChipScroller
                  ariaLabel="Search by house type"
                  variant="vivid"
                  colorOffset={3}
                  items={activeTypes.map((type) => ({ id: type.id, label: type.name }))}
                  onSelect={(type) => {
                    setHeroHouseType(type as HouseType);
                    resetFilters();
                    setFilterState(prev => ({ ...prev, houseType: type as HouseType }));
                    setActivePage('property_list');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </div>
            </div>
          </div>

          {/* Paid promotion slot — cycles through every live feature run */}
          <HotMarquee />

          {/* Live Statistics.
              The three tiles are the last thing in the hero section, so every
              pixel they give back is a pixel of the screen the artwork above
              keeps. They have now been shrunk twice: first the vertical values
              were halved on a phone, and then the figure itself came down a
              step and the padding went with it, taking the tile from roughly
              46px to roughly 36px.

              The label lines came down a step after that, to 9px and 8px on a
              phone. That is below what this file would otherwise set for text
              meant to be read, and it is a deliberate call: these two lines are
              a caption under a figure, scanned rather than read, and the figure
              is what carries the meaning.

              The weights came down with the sizes, which is most of what makes
              the block read as lighter. Three lines of `font-black` stacked at
              10px was a solid slab; a black figure over a bold label over a
              medium detail gives the tile a top to bottom, which is what the
              eye follows. `tracking-wide` on the label is the usual correction
              for small bold type — letterforms need more room from each other
              as they lose size, not less. */}
          <div className="mt-1.5 sm:mt-4 grid grid-cols-3 gap-1.5 sm:gap-3 max-w-4xl mx-auto pt-1.5 sm:pt-4 border-t border-slate-800">
            {[
              { number: '50,000+', label: 'Verified Properties', detail: 'In Nairobi & Towns' },
              { number: '12,000+', label: 'Verified Landlords', detail: 'Ownership Checked' },
              { number: '20,000+', label: 'Happy Tenants', detail: 'No Viewing Fees' },
            ].map((stat, idx) => (
              <div key={idx} className="text-center px-1.5 py-0.5 sm:p-2 rounded-lg sm:rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg text-white">
                {/* leading-none is safe on the figure — numerals have no
                    descenders, so the glyphs sit inside a line box set to the
                    font size exactly. The two label lines below get 1.1
                    instead: at leading-none the "p" of "Properties" and the
                    "y" of "Happy" hung into the cap-height of the line under
                    them. The couple of pixels that buys back is worth not
                    having the two rows touch. */}
                <div className="text-xs sm:text-lg font-black text-emerald-400 leading-none sm:leading-tight tracking-tight">
                  {stat.number}
                </div>
                <div className="text-[9px] sm:text-[11px] font-bold text-white leading-[1.15] sm:leading-tight tracking-wide">{stat.label}</div>
                <div className="text-[8px] sm:text-[10px] font-medium text-slate-400 leading-[1.15] sm:leading-tight">{stat.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------
          2. LISTINGS
         -------------------------------------------------- */}
      <section className="py-5 max-w-[90rem] mx-auto px-2 sm:px-6 lg:px-8">
        {/* One row at every width: the heading block and the action sat
            stacked on a phone, which pushed the first card off screen. */}
        <div className="flex items-end justify-between gap-3 mb-3">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Keja listings
          </h2>
          <button
            onClick={() => setActivePage('property_list')}
            className="shrink-0 px-3 sm:px-4 py-2 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold hover:bg-emerald-600 transition-colors flex items-center gap-2 shadow-md"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Three rows of three on a wide screen. The grid does the wrapping, so
            the extra rows need no markup of their own. Hot units lead: the top
            of this section is what the slot is sold on. */}
        {/* An empty grid is ambiguous: it looks the same whether there are no
            listings or the query that fetches them failed. Say which. */}
        {catalogueError ? (
          <div className="p-8 rounded-3xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-center">
            <p className="text-sm font-extrabold text-red-800 dark:text-red-300">
              Listings could not be loaded
            </p>
            <p className="text-xs text-red-700 dark:text-red-400 mt-1">{catalogueError}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-3 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold"
            >
              Try again
            </button>
          </div>
        ) : properties.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No listings yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Houses appear here as landlords and caretakers add them.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {hotFirst(properties).slice(0, 9).map((prop, i) => (
              <PropertyCard key={prop.id} property={prop} index={i} />
            ))}
          </div>
        )}
      </section>

      {/* --------------------------------------------------
          5. WHY CHOOSE US / GUARANTEES
         -------------------------------------------------- */}
      <section className="py-3 sm:py-5 bg-slate-950 text-white relative overflow-hidden">
        <div className="max-w-[90rem] mx-auto px-2 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-1.5 sm:mb-4 space-y-0.5 sm:space-y-1.5">
            <span className="inline-block px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-emerald-900/80 border border-emerald-700 text-emerald-400 text-[10px] sm:text-xs font-bold uppercase tracking-wider">
              {siteContent.features.sectionBadge}
            </span>
            <h2 className="text-lg sm:text-3xl font-extrabold text-white leading-tight">
              {siteContent.features.sectionTitle}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 leading-snug">
              {siteContent.features.sectionSubtitle}
            </p>
          </div>

          {/* Four across at every width. On a phone that leaves ~90px a tile,
              so each one keeps its icon and title and drops the body copy. */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
            {siteContent.features.items.map((feat, idx) => (
              <div
                key={feat.id || idx}
                className="p-1.5 sm:p-3.5 rounded-xl sm:rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/50 transition-all space-y-0.5 sm:space-y-2 relative group text-center sm:text-left"
              >
                {feat.badge && (
                  <span className="hidden sm:inline absolute top-3 right-3 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-extrabold border border-emerald-500/30 uppercase">
                    {feat.badge}
                  </span>
                )}
                <div className="w-7 h-7 sm:w-9 sm:h-9 mx-auto sm:mx-0 rounded-lg sm:rounded-xl bg-slate-800 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h3 className="text-[10px] sm:text-sm font-bold text-white leading-tight">{feat.title}</h3>
                <p className="hidden sm:block text-xs text-slate-400 leading-snug">{feat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------
          6. TESTIMONIALS
         -------------------------------------------------- */}
      <section className="py-3 sm:py-5 max-w-[90rem] mx-auto px-2 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-1.5 sm:mb-3">
          <h2 className="text-lg sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
            {siteContent.testimonials.sectionTitle}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">
            {siteContent.testimonials.sectionSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-3">
          {siteContent.testimonials.items.map((t) => (
            <div
              key={t.id}
              className="p-2 sm:p-3.5 rounded-xl sm:rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 space-y-1.5 sm:space-y-2 flex flex-col justify-between"
            >
              <div className="space-y-1 sm:space-y-1.5">
                <div className="flex items-center gap-1 text-amber-400">
                  {[...Array(t.rating || 5)].map((_, i) => (
                    <Star key={i} className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 fill-current" />
                  ))}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-700 dark:text-slate-300 leading-snug italic">
                  "{t.comment}"
                </p>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-800">
                <img
                  loading="lazy"
                  decoding="async"
                  src={t.avatar}
                  alt={t.authorName}
                  className="w-6 h-6 sm:w-8 sm:h-8 rounded-full object-cover border border-emerald-500"
                />
                <div>
                  <h4 className="text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white leading-tight">{t.authorName}</h4>
                  <p className="text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-medium leading-tight">{t.location}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------
          7. FAQ ACCORDION
         -------------------------------------------------- */}
      <section className="py-3 sm:py-4 bg-slate-100/80 dark:bg-slate-900/40 border-y border-slate-200/60 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-2 sm:px-6 lg:px-8">
          <div className="text-center mb-2 sm:mb-3">
            <h2 className="text-lg sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
              {siteContent.faqs.sectionTitle}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-1 leading-snug">
              {siteContent.faqs.sectionSubtitle}
            </p>
          </div>

          <div ref={faqListRef} className="space-y-2 sm:space-y-3">
            {siteContent.faqs.items.map((faq, idx) => {
              const isOpen = expandedFaq === idx;
              return (
                <div
                  key={faq.id || idx}
                  className="rounded-xl sm:rounded-2xl glass-card border border-slate-200/80 dark:border-slate-800 overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedFaq(isOpen ? null : idx)}
                    className="w-full p-3 sm:p-4 text-left flex items-center justify-between gap-2 sm:gap-4 focus:outline-none"
                  >
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <span className="shrink-0 px-1.5 py-0.5 sm:px-2 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[9px] sm:text-[10px] font-bold uppercase">
                        {faq.category || 'FAQ'}
                      </span>
                      <span className="text-[11px] sm:text-sm font-bold text-slate-900 dark:text-white leading-tight">
                        {faq.question}
                      </span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="px-3 sm:px-4 pb-3 sm:pb-4 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug sm:leading-relaxed border-t border-slate-100 dark:border-slate-800/60 pt-2 sm:pt-2.5"
                      >
                        {faq.answer}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------
          8. DOWNLOAD MOBILE APP TOAST
         -------------------------------------------------- */}
      <AppPromoToast />
    </div>
  );
};
