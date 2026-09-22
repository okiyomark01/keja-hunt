import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ViewPage } from '../../types';
import { Home, Search, Heart, User } from 'lucide-react';

/**
 * Each tab keeps its own colour, but only the current one wears it as a filled
 * chip. Idle chips are transparent and carry the tone on the glyph alone: a
 * tinted pill on every tab read as five active tabs at once — Home in
 * particular looked selected on every page. Hover (pointer devices only, which
 * is what Tailwind's `hover:` compiles to) brings the tint up as a preview of
 * the filled state.
 */
const TABS = {
  home: {
    label: 'text-emerald-700 dark:text-emerald-400',
    iconIdle: 'text-emerald-600/70 dark:text-emerald-400/70',
    labelHover: 'group-hover:text-emerald-700 dark:group-hover:text-emerald-400',
    chipHover:
      'group-hover:bg-emerald-100 dark:group-hover:bg-emerald-500/15 group-hover:text-emerald-600 dark:group-hover:text-emerald-400',
    chipActive: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30',
    ring: 'focus-visible:outline-emerald-600',
  },
  search: {
    label: 'text-sky-700 dark:text-sky-400',
    iconIdle: 'text-sky-600/70 dark:text-sky-400/70',
    labelHover: 'group-hover:text-sky-700 dark:group-hover:text-sky-400',
    chipHover:
      'group-hover:bg-sky-100 dark:group-hover:bg-sky-500/15 group-hover:text-sky-600 dark:group-hover:text-sky-400',
    chipActive: 'bg-sky-600 text-white shadow-md shadow-sky-600/30',
    ring: 'focus-visible:outline-sky-600',
  },
  saved: {
    label: 'text-rose-700 dark:text-rose-400',
    iconIdle: 'text-rose-600/70 dark:text-rose-400/70',
    labelHover: 'group-hover:text-rose-700 dark:group-hover:text-rose-400',
    chipHover:
      'group-hover:bg-rose-100 dark:group-hover:bg-rose-500/15 group-hover:text-rose-600 dark:group-hover:text-rose-400',
    chipActive: 'bg-rose-600 text-white shadow-md shadow-rose-600/30',
    ring: 'focus-visible:outline-rose-600',
  },
  account: {
    label: 'text-amber-700 dark:text-amber-400',
    iconIdle: 'text-amber-600/70 dark:text-amber-400/70',
    labelHover: 'group-hover:text-amber-700 dark:group-hover:text-amber-400',
    chipHover:
      'group-hover:bg-amber-100 dark:group-hover:bg-amber-500/15 group-hover:text-amber-600 dark:group-hover:text-amber-400',
    chipActive: 'bg-amber-500 text-white shadow-md shadow-amber-500/30',
    ring: 'focus-visible:outline-amber-500',
  },
} as const;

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
  count = 0,
}: {
  tone: keyof typeof TABS;
  active: boolean;
  label: string;
  Icon: typeof Home;
  onClick: () => void;
  /** Rendered as a badge on the chip when above zero. */
  count?: number;
}) => {
  const t = TABS[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      /* Marks the tab a screen reader should announce as the page you are on. */
      aria-current={active ? 'page' : undefined}
      /* The badge itself is aria-hidden — read on its own it is a bare number
         next to a word. Folding it into the tab's name is what makes the count
         reach a screen reader at all, as "Saved, 3 saved houses". */
      aria-label={count > 0 ? `${label}, ${count} saved ${count === 1 ? 'house' : 'houses'}` : undefined}
      /* 9px semibold went thin and grey on a high-DPI phone once the bar turned
         to glass; a step up in size, weight and contrast holds it. */
      className={`group flex-1 h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-extrabold transition-colors rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-[-3px] ${t.ring} ${
        active ? t.label : `text-slate-800 dark:text-slate-100 ${t.labelHover}`
      }`}
    >
      {/* `relative` so the badge can hang off the chip's corner. It sits on
          this span rather than the button because the button is a flex column
          the full height of the bar — anchoring there put the badge level with
          the label instead of the glyph. */}
      <span
        className={`relative w-10 h-6 rounded-full flex items-center justify-center transition-all duration-200 group-active:scale-90 ${
          active
            ? t.chipActive
            : `bg-transparent ${t.iconIdle} ${t.chipHover} group-hover:scale-105`
        }`}
      >
        <Icon className="w-5 h-5" />
        {/*
          * The same count the header heart carries, in the same rose, because
          * it is the same number — a wishlist that reads 1 up top and nothing
          * down here looks like one of the two is broken.
          *
          * Capped at 9+: the badge is a fixed 16px circle, and a third digit
          * either overflows it or shrinks the type past reading. Past nine the
          * exact figure is not what anybody is using this for anyway.
          */}
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center border-2 border-white dark:border-slate-900"
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </span>
      {/* leading-none: the inherited 1.5 line-height padded the label's box
          below the glyphs, which tipped the whole stack visually upward. */}
      <span className="leading-none">{label}</span>
    </button>
  );
};

/**
 * Phone-only tab bar pinned to the bottom of the screen.
 *
 * Four destinations, each a place rather than an action: Home, Search, Saved
 * and Account. It previously carried Show All, an Explore sheet and a Log Out
 * button — a mix of navigation and commands, with the two browse entry points
 * competing for the same intent. Locations and House Types did not disappear
 * with the Explore sheet; they are still linked from the footer, and the
 * search page filters on both anyway.
 *
 * Sign Out moved to the header menu. It cannot live here: a tab bar is for
 * going places, and an irreversible action sitting a thumb's width from Saved
 * is a mis-tap waiting to happen.
 */
export const MobileTabBar: React.FC = () => {
  const { activePage, setActivePage, isLoggedIn, savedPropertyIds } = useApp();

  /**
   * The bar drops away while the reader scrolls into the page and comes back
   * the moment they scroll up, so a phone screen spends its height on listings.
   * The threshold rides out the jitter of a slow drag, and the bar is always
   * shown near the top of the page.
   */
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      if (Math.abs(delta) < 6) return;

      setIsHidden(y > 80 && delta > 0);
      lastScrollY.current = y;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (page: ViewPage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /*
   * Which pages light which tab. A tab stays lit for the pages that belong to
   * it, not just its own landing page, so a visitor filtering listings or
   * reading their settings can still see where they are.
   */
  const searchPages: ViewPage[] = ['property_list', 'locations', 'house_types', 'property_details'];
  const accountPages: ViewPage[] = [
    'profile', 'login', 'register', 'settings', 'chat',
    'tenant_dashboard', 'landlord_dashboard', 'caretaker_dashboard', 'admin_dashboard',
  ];

  return (
    <nav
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
      <div className="h-12 flex items-stretch">
        <Tab
          tone="home"
          active={activePage === 'home'}
          label="Home"
          Icon={Home}
          onClick={() => go('home')}
        />
        <Tab
          tone="search"
          active={searchPages.includes(activePage)}
          label="Search"
          /* The listings page carries the filter card — location, price, house
             type, bedrooms — so searching and browsing are the same
             destination. They used to be two tabs competing for one intent. */
          Icon={Search}
          onClick={() => go('property_list')}
        />
        <Tab
          tone="saved"
          active={activePage === 'favourites'}
          label="Saved"
          Icon={Heart}
          /* Straight off the same context value the header heart reads, so the
             two cannot drift: there is one wishlist and it is counted once. */
          count={savedPropertyIds.length}
          onClick={() => go('favourites')}
        />
        <Tab
          tone="account"
          active={accountPages.includes(activePage)}
          label="Account"
          Icon={User}
          /* One tab, two doors: a signed-in visitor gets their profile, and
             everyone else gets the sign-in screen that leads to one. */
          onClick={() => go(isLoggedIn ? 'profile' : 'login')}
        />
      </div>
    </nav>
  );
};
