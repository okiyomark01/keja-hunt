import React from 'react';
import { useApp } from '../../context/AppContext';
import { PropertyCard } from '../common/PropertyCard';
import { Heart, ArrowLeft, LogIn, UserPlus, Lock } from 'lucide-react';

/**
 * The blocks behind the sign-in card: a row of storey buildings with a few
 * windows lit. It anchors the page to what the wishlist actually holds, and
 * it is the only decoration here — everything else stays quiet.
 *
 * `slice` keeps the buildings in proportion and crops the ends on narrow
 * screens rather than squashing them.
 */
const BLOCKS = [
  { x: 0, w: 150, h: 120 },
  { x: 162, w: 118, h: 186 },
  { x: 292, w: 140, h: 148 },
  { x: 444, w: 106, h: 226 },
  { x: 562, w: 158, h: 132 },
  { x: 732, w: 124, h: 196 },
  { x: 868, w: 146, h: 158 },
  { x: 1026, w: 112, h: 236 },
  { x: 1150, w: 152, h: 128 },
  { x: 1314, w: 120, h: 180 },
  { x: 1446, w: 144, h: 146 },
  { x: 1602, w: 110, h: 208 },
  { x: 1724, w: 156, h: 134 },
];

const BASE = 260;

const Skyline: React.FC = () => (
  <svg
    viewBox={`0 0 1880 ${BASE}`}
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    className="absolute inset-x-0 bottom-0 w-full h-48 sm:h-64 text-emerald-700/15 dark:text-emerald-300/10"
  >
    {BLOCKS.map((block, blockIndex) => {
      const columns = Math.floor((block.w - 16) / 30);
      const rows = Math.floor((block.h - 26) / 34);
      const top = BASE - block.h;
      const gutter = (block.w - columns * 30 + 12) / 2;

      return (
        <g key={block.x}>
          <rect x={block.x} y={top} width={block.w} height={block.h} rx={8} fill="currentColor" />
          {Array.from({ length: rows * columns }, (_, cell) => {
            const column = cell % columns;
            const row = Math.floor(cell / columns);
            // A fixed scatter, so the lit windows land the same way every render.
            const isLit = (blockIndex * 5 + cell * 3) % 13 === 0;
            return (
              <rect
                key={cell}
                x={block.x + gutter + column * 30}
                y={top + 20 + row * 34}
                width={18}
                height={22}
                rx={3}
                className={
                  isLit
                    ? 'fill-amber-400/60 dark:fill-amber-300/70'
                    : 'fill-white/60 dark:fill-slate-950/40'
                }
              />
            );
          })}
        </g>
      );
    })}
  </svg>
);

export const FavouritesPage: React.FC = () => {
  const { savedPropertyIds, setActivePage, isLoggedIn, properties } = useApp();
  const savedHouses = properties.filter(p => savedPropertyIds.includes(p.id));

  if (!isLoggedIn) {
    return (
      <div className="relative flex-1 flex items-center justify-center overflow-hidden px-4 py-8 sm:py-14 bg-gradient-to-b from-emerald-50 via-slate-50 to-emerald-100/70 dark:from-slate-950 dark:via-slate-950 dark:to-emerald-950/40 transition-colors">
        <Skyline />
        <div className="relative w-full max-w-md text-center space-y-6 mb-8 sm:mb-20">
          <div className="p-8 rounded-3xl glass-card border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl shadow-emerald-900/10 dark:shadow-black/40 ring-1 ring-emerald-600/10 space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto border border-rose-500/20">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">Sign In to View Your Wishlist</h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                To save properties to your wishlist or view your saved units, please log in or register for a free keja-hunt account.
              </p>
            </div>
            <div className="space-y-3 pt-2">
              <button
                onClick={() => setActivePage('login')}
                className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>Log In Now</span>
              </button>
              <button
                onClick={() => setActivePage('register')}
                className="w-full py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span>Register Account</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-5 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <button
              onClick={() => setActivePage('property_list')}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-emerald-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Heart className="w-6 h-6 text-rose-500 fill-current" />
              <span>Saved Houses Wishlist ({savedHouses.length})</span>
            </h1>
          </div>
        </div>

        {savedHouses.length === 0 ? (
          <div className="text-center py-16 glass-card rounded-3xl space-y-3">
            <div className="text-4xl">❤️</div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Your Wishlist is Empty</h3>
            <p className="text-xs text-slate-500">Tap the heart icon on any property to save it here for easy viewing and price alerts.</p>
            <button
              onClick={() => setActivePage('property_list')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              Explore Rentals
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedHouses.map(p => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
