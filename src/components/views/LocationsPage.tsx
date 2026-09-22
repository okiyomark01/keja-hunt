import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ZONE_ORDER, ZONE_LABELS } from '../../types';
import { byName } from '../../utils/ordering';
import { ArrowLeft, Search, Star, X } from 'lucide-react';
import { imageSrcSet, MAX_WIDTH } from '../../utils/images';

/**
 * A wall of identical emerald discs made 166 estates impossible to tell apart,
 * so each area draws its own tone from the same five-chip palette the type
 * filters and the tab bar already use. The tone is derived from the name, so an
 * estate keeps its colour between visits without anything being stored.
 */
const AREA_TONES = [
  {
    wash: 'from-emerald-50 to-white dark:from-emerald-500/20 dark:to-emerald-500/5',
    mark: 'text-emerald-600/30 dark:text-emerald-300/25',
    edge: 'group-hover:border-emerald-500/70',
  },
  {
    wash: 'from-sky-50 to-white dark:from-sky-500/20 dark:to-sky-500/5',
    mark: 'text-sky-600/30 dark:text-sky-300/25',
    edge: 'group-hover:border-sky-500/70',
  },
  {
    wash: 'from-violet-50 to-white dark:from-violet-500/20 dark:to-violet-500/5',
    mark: 'text-violet-600/30 dark:text-violet-300/25',
    edge: 'group-hover:border-violet-500/70',
  },
  {
    wash: 'from-amber-50 to-white dark:from-amber-500/20 dark:to-amber-500/5',
    mark: 'text-amber-600/30 dark:text-amber-300/25',
    edge: 'group-hover:border-amber-500/70',
  },
  {
    wash: 'from-rose-50 to-white dark:from-rose-500/20 dark:to-rose-500/5',
    mark: 'text-rose-600/30 dark:text-rose-300/25',
    edge: 'group-hover:border-rose-500/70',
  },
];

const toneFor = (name: string) =>
  AREA_TONES[
    [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AREA_TONES.length
  ];

export const LocationsPage: React.FC = () => {
  const { setActivePage, setFilterState, resetFilters, locations, locationCounts } = useApp();
  const [query, setQuery] = useState('');

  // Picking an area shows every house there, so the other filters are cleared.
  const openArea = (name: string) => {
    resetFilters();
    setFilterState(prev => ({ ...prev, location: name }));
    setActivePage('property_list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const visible = useMemo(
    () => locations.filter(l => l.active !== false),
    [locations]
  );

  const groups = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matched = term
      ? visible.filter(
          l =>
            l.name.toLowerCase().includes(term) ||
            l.county.toLowerCase().includes(term)
        )
      : visible;

    return ZONE_ORDER.map(zone => {
      const items = byName(matched.filter(l => l.zone === zone));
      return {
        zone,
        label: ZONE_LABELS[zone],
        items,
        counties: [...new Set(items.map(l => l.county))].join(' · ')
      };
    }).filter(g => g.items.length > 0);
  }, [visible, query]);

  const matchCount = groups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <button
          onClick={() => setActivePage('home')}
          className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>

        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Browse Rentals by Location
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {visible.length} estates and neighbourhoods across Nairobi, Kiambu, Kajiado and Machakos counties.
          </p>
        </div>

        <div className="max-w-md mx-auto relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search an estate or county…"
            aria-label="Search locations"
            className="w-full pl-10 pr-10 py-3 rounded-2xl text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {groups.length === 0 ? (
          <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-10">
            No areas match “{query}”.
          </p>
        ) : (
          <>
            {query && (
              <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                {matchCount} {matchCount === 1 ? 'area' : 'areas'} found
              </p>
            )}

            <div className="space-y-8">
              {groups.map(group => (
                <section key={group.zone} className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                      {group.label}
                    </h2>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      {group.items.length}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {group.counties}
                    </span>
                    <span className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5">
                    {group.items.map(loc => {
                      const count = locationCounts[loc.id] || 0;
                      const tone = toneFor(loc.name);
                      const hasPhoto = Boolean(loc.image);

                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => openArea(loc.name)}
                          aria-label={`${loc.name}, ${loc.county} — ${
                            count > 0
                              ? `${count} ${count === 1 ? 'house' : 'houses'}`
                              : 'no listings yet'
                          }`}
                          className={`group relative h-14 sm:h-16 w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-left shadow-sm transition-all duration-300 hover:shadow-lg motion-safe:hover:-translate-y-1 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 dark:focus-visible:ring-offset-slate-950 ${tone.edge}`}
                        >
                          {hasPhoto ? (
                            <>
                              <img
                                src={loc.image}
                                // A tile is 56–64px tall and a fraction of a
                                // row wide. The stored URL is 800px, and this
                                // page shows dozens of them at once.
                                srcSet={imageSrcSet(loc.image, MAX_WIDTH.thumb)}
                                sizes="(min-width: 1024px) 180px, (min-width: 640px) 25vw, 33vw"
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                              />
                              <span className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
                            </>
                          ) : (
                            <>
                              <span
                                className={`absolute inset-0 bg-gradient-to-br ${tone.wash}`}
                              />
                              {/* The initial as a set letterform bleeding off the
                                  corner: an identity mark rather than a badge. */}
                              <span
                                aria-hidden="true"
                                className={`absolute -right-1 -bottom-3.5 font-serif-display leading-none text-[2.75rem] sm:text-[3.25rem] select-none transition-transform duration-500 motion-safe:group-hover:-translate-y-1 ${tone.mark}`}
                              >
                                {loc.name.charAt(0).toUpperCase()}
                              </span>
                            </>
                          )}

                          <span
                            className={`absolute top-1 right-1 text-[9px] font-extrabold leading-none ${
                              count > 0
                                ? 'px-1.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-sm'
                                : hasPhoto
                                  ? 'text-white/60'
                                  : 'text-slate-400 dark:text-slate-600'
                            }`}
                          >
                            {/* Bare count at this size — "12 houses" no longer
                                fits a third-of-a-row card. The full phrase is
                                still on the button's aria-label. */}
                            {count > 0 ? count.toLocaleString() : 'None yet'}
                          </span>

                          <div className="absolute inset-x-0 bottom-0 p-1.5 sm:p-2">
                            <h3
                              className={`flex items-center gap-0.5 text-[11px] sm:text-xs font-extrabold leading-tight ${
                                hasPhoto ? 'text-white' : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              <span className="truncate">{loc.name}</span>
                              {loc.popular && (
                                <Star
                                  className="w-2.5 h-2.5 shrink-0 fill-amber-400 text-amber-400"
                                  aria-label="Popular area"
                                />
                              )}
                            </h3>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
