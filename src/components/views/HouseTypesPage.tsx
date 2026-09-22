import React, { useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { HouseType } from '../../types';
import { bySize } from '../../utils/ordering';
import { ArrowLeft } from 'lucide-react';
import { imageSrcSet, MAX_WIDTH } from '../../utils/images';

export const HouseTypesPage: React.FC = () => {
  const { setActivePage, setFilterState, resetFilters, houseTypes, houseTypeCounts } = useApp();

  const activeTypes = useMemo(
    () => bySize(houseTypes.filter(t => t.active !== false)),
    [houseTypes]
  );

  // Picking a type shows every unit of it, anywhere, so location is cleared.
  const openType = (type: HouseType) => {
    resetFilters();
    setFilterState(prev => ({ ...prev, houseType: type }));
    setActivePage('property_list');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
            Find by House Category
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-medium">
            Whether you need an affordable bedsitter or a 5-bedroom villa in Karen.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {activeTypes.map((item) => {
            const count = houseTypeCounts[item.name.toLowerCase()] || 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openType(item.name)}
                aria-label={`${item.name} — ${
                  count > 0
                    ? `${count} ${count === 1 ? 'house' : 'houses'}`
                    : 'no listings yet'
                }`}
                className="group relative h-36 sm:h-44 w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-left shadow-sm transition-all duration-300 hover:shadow-lg hover:border-emerald-500/70 motion-safe:hover:-translate-y-1 active:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 dark:focus-visible:ring-offset-slate-950"
              >
                {item.image ? (
                  <>
                    <img
                      src={item.image}
                      srcSet={imageSrcSet(item.image, MAX_WIDTH.card)}
                      sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 90vw"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                  </>
                ) : (
                  <>
                    <span className="absolute inset-0 bg-gradient-to-br from-emerald-50 to-white dark:from-emerald-500/20 dark:to-emerald-500/5" />
                    <span
                      aria-hidden="true"
                      className="absolute -right-3 -bottom-4 text-[5rem] leading-none opacity-25 select-none transition-transform duration-500 motion-safe:group-hover:-translate-y-1"
                    >
                      {item.icon}
                    </span>
                  </>
                )}

                {/* The emoji is the type's own mark in the admin data, so it
                    stays — once, as a chip, not twice as it used to. */}
                <span
                  aria-hidden="true"
                  className={`absolute top-2 left-2 w-7 h-7 rounded-full flex items-center justify-center text-sm backdrop-blur-sm ${
                    item.image
                      ? 'bg-white/20 ring-1 ring-white/30'
                      : 'bg-white/80 dark:bg-slate-900/70 ring-1 ring-slate-200 dark:ring-slate-700'
                  }`}
                >
                  {item.icon}
                </span>

                <span
                  className={`absolute top-2 right-2 text-[10px] font-extrabold ${
                    count > 0
                      ? 'px-2 py-0.5 rounded-full bg-emerald-600 text-white shadow-sm'
                      : item.image
                        ? 'text-white/60'
                        : 'text-slate-400 dark:text-slate-600'
                  }`}
                >
                  {count > 0
                    ? `${count.toLocaleString()} ${count === 1 ? 'house' : 'houses'}`
                    : 'None yet'}
                </span>

                <h2
                  className={`absolute inset-x-0 bottom-0 p-2.5 sm:p-3 text-sm sm:text-base font-extrabold leading-tight truncate ${
                    item.image ? 'text-white' : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {item.name}
                </h2>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
