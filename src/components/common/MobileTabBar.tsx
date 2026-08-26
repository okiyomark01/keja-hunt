import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ViewPage } from '../../types';
import { Home, Compass, MapPin, LayoutGrid, LogIn, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

/**
 * Each tab keeps its own colour so the row reads at a glance; the current one
 * fills its icon chip with that colour instead of only tinting it.
 */
const TABS = {
  home: {
    label: 'text-emerald-700 dark:text-emerald-400',
    chipIdle: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    chipActive: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30',
  },
  browse: {
    label: 'text-sky-700 dark:text-sky-400',
    chipIdle: 'bg-sky-100 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400',
    chipActive: 'bg-sky-600 text-white shadow-md shadow-sky-600/30',
  },
  explore: {
    label: 'text-violet-700 dark:text-violet-400',
    chipIdle: 'bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400',
    chipActive: 'bg-violet-600 text-white shadow-md shadow-violet-600/30',
  },
  login: {
    label: 'text-amber-700 dark:text-amber-400',
    chipIdle: 'bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400',
    chipActive: 'bg-amber-500 text-white shadow-md shadow-amber-500/30',
  },
  logout: {
    label: 'text-rose-700 dark:text-rose-400',
    chipIdle: 'bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400',
    chipActive: 'bg-rose-600 text-white shadow-md shadow-rose-600/30',
  },
} as const;

/** The pair that used to sit as two separate rows in the header sheet. */
const EXPLORE_LINKS: { page: ViewPage; label: string; Icon: typeof Home }[] = [
  { page: 'locations', label: 'By location', Icon: MapPin },
  { page: 'house_types', label: 'By type', Icon: LayoutGrid },
];

/**
 * Frosted glass without the gloss: a blurred, saturated backdrop under an even
 * tint. No specular highlight along the top edge — it read as a shine sitting
 * on the bar rather than as glass.
 */
const GLASS =
  'backdrop-blur-2xl backdrop-saturate-[1.8] border ' +
  'bg-white/45 border-white/50 ' +
  'dark:bg-white/[0.07] dark:border-white/15 ' +
  'shadow-[0_10px_30px_-6px_rgba(2,6,23,0.35)]';

/** The bar floats this far above the bottom edge, clear of the home indicator. */
const BOTTOM_OFFSET = 'calc(0.5rem + env(safe-area-inset-bottom))';

const Tab = ({
  tone,
  active,
  label,
  Icon,
  onClick,
  expanded,
}: {
  tone: keyof typeof TABS;
  active: boolean;
  label: string;
  Icon: typeof Home;
  onClick: () => void;
  /** Set only on a tab that opens a sheet rather than navigating. */
  expanded?: boolean;
}) => {
  const t = TABS[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      /* 9px semibold went thin and grey on a high-DPI phone once the bar turned
         to glass; a step up in size, weight and contrast holds it. */
      className={`flex-1 h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold transition-colors ${
        active ? t.label : 'text-slate-800 dark:text-slate-100'
      }`}
    >
      <span
        className={`w-10 h-6 rounded-full flex items-center justify-center transition-all duration-200 ${
          active ? t.chipActive : t.chipIdle
        }`}
      >
        <Icon className="w-5 h-5" />
      </span>
      {/* leading-none: the inherited 1.5 line-height padded the label's box
          below the glyphs, which tipped the whole stack visually upward. */}
      <span className="leading-none">{label}</span>
    </button>
  );
};

/**
 * Phone-only tab bar pinned to the bottom of the screen: home, browse, the
 * explore pair, and the account tab, which signs a visitor in and signs an
 * account out. Sign Out otherwise lives only in the desktop user menu, which a
 * phone never shows. Saved sits in the header at every width.
 */
export const MobileTabBar: React.FC = () => {
  const { activePage, setActivePage, isLoggedIn, logout } = useApp();

  /**
   * The bar drops away while the reader scrolls into the page and comes back
   * the moment they scroll up, so a phone screen spends its height on listings.
   * The threshold rides out the jitter of a slow drag, and the bar is always
   * shown near the top of the page.
   */
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);

  /**
   * The Explore tab is a pair, not a page, so it opens a small sheet above the
   * bar rather than navigating. It closes on a pick, on an outside tap, and
   * whenever the bar itself slides away on scroll.
   */
  const [isExploreOpen, setIsExploreOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isExploreOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setIsExploreOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isExploreOpen]);

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      if (Math.abs(delta) < 6) return;

      const hide = y > 80 && delta > 0;
      setIsHidden(hide);
      if (hide) setIsExploreOpen(false);
      lastScrollY.current = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (page: ViewPage) => {
    setIsExploreOpen(false);
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const explorePages: ViewPage[] = EXPLORE_LINKS.map((l) => l.page);
  const accountPages: ViewPage[] = ['profile', 'login', 'register'];

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className={`sm:hidden fixed left-2 right-2 z-50 rounded-2xl transition-transform duration-300 ${GLASS}`}
      style={{
        bottom: BOTTOM_OFFSET,
        /* A percentage translate only clears the bar's own height, which leaves
           it peeking above the home indicator on an iPhone. Travelling its
           height plus the gap it sits in, the safe-area inset, and a cushion for
           the drop shadow puts it fully off screen on any device. */
        transform: isHidden
          ? `translateY(calc(100% + ${BOTTOM_OFFSET} + 1.5rem))`
          : 'translateY(0)',
      }}
    >
      <AnimatePresence>
        {isExploreOpen && (
          <motion.div
            /* x is animated rather than set with a class: motion writes the
               whole transform, so a Tailwind -translate-x-1/2 would be lost. */
            initial={{ opacity: 0, y: 8, scale: 0.98, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: 8, scale: 0.98, x: '-50%' }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            /* Centred over the third of four tabs — the Explore chip sits at
               62.5% of the bar — and never wider than half the screen. */
            className={`absolute bottom-full mb-2 left-[62.5%] w-1/2 min-w-[180px] max-w-[240px] origin-bottom rounded-2xl p-2 flex flex-col gap-1.5 ${GLASS}`}
          >
            {EXPLORE_LINKS.map(({ page, label, Icon }) => (
              <button
                key={page}
                type="button"
                onClick={() => go(page)}
                className={`px-3 py-2.5 rounded-xl text-xs font-bold text-left flex items-center gap-2 transition-colors ${
                  activePage === page
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:bg-violet-100 dark:active:bg-violet-500/20'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    activePage === page ? 'text-white' : 'text-violet-600 dark:text-violet-400'
                  }`}
                />
                <span>{label}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="h-12 flex items-stretch">
        <Tab
          tone="home"
          active={activePage === 'home'}
          label="Home"
          Icon={Home}
          onClick={() => go('home')}
        />
        <Tab
          tone="browse"
          active={activePage === 'property_list'}
          label="Show All"
          /* Not a magnifier: this tab does not search, it opens the full
             listings page, so it takes the grid the page actually renders.
             Shares LayoutGrid with "By type" in the Explore sheet below —
             chosen deliberately, the two never appear side by side. */
          Icon={LayoutGrid}
          onClick={() => go('property_list')}
        />
        <Tab
          tone="explore"
          active={explorePages.includes(activePage) || isExploreOpen}
          label="Explore"
          Icon={Compass}
          onClick={() => setIsExploreOpen((open) => !open)}
          expanded={isExploreOpen}
        />
        {isLoggedIn ? (
          <Tab
            tone="logout"
            active={false}
            label="Log Out"
            Icon={LogOut}
            onClick={() => {
              logout();
              // Signing out from a dashboard would otherwise leave the
              // signed-in page on screen.
              go('home');
            }}
          />
        ) : (
          <Tab
            tone="login"
            active={accountPages.includes(activePage)}
            label="Login"
            Icon={LogIn}
            onClick={() => go('login')}
          />
        )}
      </div>
    </nav>
  );
};
