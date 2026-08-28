import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { PropertyCard } from '../common/PropertyCard';
import { BudgetDropdown } from '../common/BudgetDropdown';
import { SelectDropdown } from '../common/SelectDropdown';
import { ChipScroller } from '../common/ChipScroller';
import { HotMarquee } from '../common/HotMarquee';
import { hotFirst } from '../../utils/hotListing';
import { HouseType } from '../../types';
import { byName, bySize } from '../../utils/ordering';
import {
  Search, MapPin, Home as HomeIcon, Calendar, Banknote, ShieldCheck,
  CheckCircle2, Star, Smartphone, ArrowRight, Sparkles, ChevronDown, ChevronUp,
  UserCheck, Lock, Award, Heart, Eye, Map, Zap, Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const LandingPage: React.FC = () => {
  const {
    setActivePage, setFilterState, resetFilters, navigateToProperty,
    filterState, siteContent, userRole, locations, houseTypes, properties, catalogueError
  } = useApp();

  // Hero Search Form State
  const [heroLocation, setHeroLocation] = useState('Westlands');
  const [heroHouseType, setHeroHouseType] = useState<HouseType | 'All'>('Two Bedroom');
  const [heroBudget, setHeroBudget] = useState(70000);
  const [heroMoveInDate, setHeroMoveInDate] = useState('2026-08-15');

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
    setFilterState(prev => ({
      ...prev,
      location: heroLocation,
      houseType: heroHouseType,
      maxPrice: heroBudget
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
      {/* Admin Floating Live CMS Bar */}
      {userRole === 'admin' && (
        <div className="sticky top-14 z-30 bg-amber-500 text-slate-950 px-4 py-2 shadow-lg flex items-center justify-between gap-3 text-xs font-bold border-b border-amber-600">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-950 fill-current" />
            <span>Admin Live CMS Mode Active — You can edit all sections, headers, footers & pages.</span>
          </div>
          <button
            onClick={() => setActivePage('admin_dashboard')}
            className="px-3 py-1 rounded-xl bg-slate-950 text-white hover:bg-slate-900 text-xs font-black transition-all shadow-md flex items-center gap-1.5 shrink-0"
          >
            <span>Open Website CMS Editor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* --------------------------------------------------
          1. HERO SECTION
         -------------------------------------------------- */}
      {/* Runs up behind the header so the hero photo shows through and around
          the bar. The extra top padding is the header's own height (h-14). */}
      <section
        className={`relative flex items-center justify-center rounded-b-sm sm:rounded-b-md pt-[3.75rem] pb-4 sm:pt-16 sm:pb-6 [@media(max-height:700px)]:pt-16 [@media(max-height:700px)]:pb-4 bg-slate-950 text-white ${
          userRole === 'admin' ? '' : '-mt-14'
        }`}
      >
        {/* Background Image with Glass Overlay. The clipping that keeps the
            scaled-up photo inside the band lives here rather than on the
            section, which would also cut off the search bar's dropdowns.
            The radius has to match the section's or the photo paints straight
            back over the corners the section just rounded. */}
        <div className="absolute inset-0 z-0 overflow-hidden rounded-b-sm sm:rounded-b-md">
          <img
            src={siteContent.hero.bgImageUrl}
            alt="Hero Background"
            style={{ opacity: (siteContent.hero.bgOpacityPct || 75) / 100 }}
            className="w-full h-full object-cover object-center scale-105 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-slate-950/20" />
        </div>

        <div className="relative z-10 max-w-[90rem] mx-auto px-2 sm:px-6 lg:px-8 w-full">
          <div className="text-center max-w-3xl mx-auto space-y-1.5 sm:space-y-2 [@media(max-height:700px)]:space-y-1.5">
            {/* Headline */}
            <h1
              style={{ animationDelay: '100ms' }}
              className="hero-rise text-[18px] sm:text-4xl [@media(max-height:700px)]:text-[18px] font-extrabold tracking-tight text-white leading-[1.15] sm:leading-tight"
            >
              {siteContent.hero.titlePrefix}{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-emerald-300 to-amber-400">
                {siteContent.hero.titleHighlight}
              </span>{' '}
              {siteContent.hero.titleSuffix}
            </h1>

            {/* Subtitle */}
            <p
              style={{ animationDelay: '200ms' }}
              className="hero-rise text-[11px] sm:text-sm text-slate-300 font-normal leading-snug line-clamp-2 sm:line-clamp-none [@media(max-height:700px)]:hidden"
            >
              {siteContent.hero.description}
            </p>
          </div>

          {/* Search Bar - Crisp high-contrast card */}
          <div
            style={{ animationDelay: '300ms', '--hero-rise-from': '30px' } as React.CSSProperties}
            className="hero-rise mt-3 sm:mt-4 [@media(max-height:700px)]:mt-3 max-w-5xl mx-auto rounded-3xl bg-slate-900/95 border border-slate-700/80 p-1.5 sm:p-3 shadow-2xl backdrop-blur-xl relative z-30 text-white"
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
                compact
                ariaLabel="Location"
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
                compact
                ariaLabel="Property type"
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
            <div className="mt-2 space-y-1 text-left">
              <div>
                <div className="flex items-center justify-between gap-3 mb-1">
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
                <p className="text-[11px] font-medium text-slate-400 mb-1">Search by type</p>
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

          {/* Live Statistics */}
          <div className="mt-3 sm:mt-4 grid grid-cols-3 gap-2 sm:gap-4 max-w-4xl mx-auto pt-3 sm:pt-4 border-t border-slate-800">
            {[
              { number: '50,000+', label: 'Verified Properties', detail: 'In Nairobi & Towns' },
              { number: '12,000+', label: 'Verified Landlords', detail: 'Ownership Checked' },
              { number: '20,000+', label: 'Happy Tenants', detail: 'No Viewing Fees' },
            ].map((stat, idx) => (
              <div key={idx} className="text-center p-1.5 sm:p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg text-white">
                <div className="text-sm sm:text-xl font-black text-emerald-400 leading-tight">
                  {stat.number}
                </div>
                <div className="text-[10px] sm:text-xs font-black text-white mt-0.5 leading-tight">{stat.label}</div>
                <div className="text-[9px] sm:text-[11px] font-bold text-slate-300 mt-0.5 leading-tight">{stat.detail}</div>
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
            Lobby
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
            {hotFirst(properties).slice(0, 9).map((prop) => (
              <PropertyCard key={prop.id} property={prop} />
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
                  src={t.avatar}
                  alt={t.authorName}
                  className="w-6 h-6 sm:w-8 sm:h-8 rounded-full object-cover border border-emerald-500"
                />
                <div>
                  <h4 className="text-[11px] sm:text-xs font-bold text-slate-900 dark:text-white leading-tight">{t.authorName}</h4>
                  <p className="text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-medium leading-tight">{t.role} • {t.location}</p>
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
          8. DOWNLOAD MOBILE APP SHOWCASE
         -------------------------------------------------- */}
      <section className="py-2 sm:py-5 max-w-[90rem] mx-auto px-2 sm:px-6 lg:px-8">
        <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-900 via-emerald-800 to-slate-900 text-white p-3.5 sm:p-5 overflow-hidden relative shadow-2xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-6 items-center">
            <div className="space-y-1.5 sm:space-y-4 text-center sm:text-left">
              <h2 className="text-base sm:text-3xl font-extrabold text-white leading-tight">
                House Hunting in Your Pocket
              </h2>
              {/* The pitch and the mock phone are what made this the tallest
                  block on the page; on a phone the badge, title and two store
                  buttons carry it on their own. */}
              <p className="hidden sm:block text-xs text-emerald-100/80 leading-relaxed">
                Download the keja-hunt KE Android & iOS app for instant push alerts when new listings drop in your target area, offline viewing directions, and one-tap caretaker calling.
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-3 pt-0.5 sm:pt-1">
                <button className="px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-950 text-white font-bold border border-slate-800 hover:bg-slate-900 transition-colors flex items-center gap-1.5 sm:gap-2.5 shadow-lg">
                  <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
                  <div className="text-left">
                    <div className="text-[8px] sm:text-[9px] text-slate-400 uppercase leading-tight">Get it on</div>
                    <div className="text-[10px] sm:text-xs font-extrabold leading-tight">Google Play</div>
                  </div>
                </button>
                <button className="px-2.5 py-1.5 sm:px-4 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-950 text-white font-bold border border-slate-800 hover:bg-slate-900 transition-colors flex items-center gap-1.5 sm:gap-2.5 shadow-lg">
                  <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
                  <div className="text-left">
                    <div className="text-[8px] sm:text-[9px] text-slate-400 uppercase leading-tight">Download on</div>
                    <div className="text-[10px] sm:text-xs font-extrabold leading-tight">Apple App Store</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Mock Phone Visualizer */}
            <div className="hidden sm:flex justify-center relative">
              <div className="w-48 rounded-[32px] border-4 border-slate-800 bg-slate-950 p-2 pb-4 shadow-2xl relative overflow-hidden transform rotate-2 hover:rotate-0 transition-transform">
                <div className="w-12 h-2.5 bg-slate-800 rounded-full mx-auto mb-2" />
                <div className="rounded-2xl bg-slate-900 p-2 text-left space-y-2">
                  <div className="flex justify-between items-center text-[10px] text-emerald-400 font-bold">
                    <span>📍 Kilimani 2BR</span>
                    <span>KSh 65,000</span>
                  </div>
                  <img
                    src={properties[0]?.images[0]}
                    alt="Phone Mock"
                    className="w-full h-24 rounded-xl object-cover"
                  />
                  <div className="p-2 rounded-xl bg-slate-800 text-[10px] text-slate-300">
                    ✅ Verified caretaker on site • Borehole water 24/7
                  </div>
                  <button className="w-full py-1 rounded-xl bg-emerald-600 text-white text-xs font-bold">
                    Call Caretaker Juma
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
