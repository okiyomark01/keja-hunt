import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { dashboardPageForRole } from './BackBar';
import { useTheme } from '../../context/ThemeContext';
import { usePortalTabs } from '../../context/PortalTabsContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import {
  Home, Search, Bell, Heart, Sun, Moon, Menu, X, ChevronDown, Shield,
  House, Key, Settings, User, LogOut, MessageSquare, Sparkles, PlusCircle, LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { UserRole, ViewPage } from '../../types';
import { ProfilePhoto } from './ProfilePhoto';

/** Under the avatar there is only room for one word. */
const firstName = (full: string) => full.trim().split(/\s+/)[0];

/**
 * Layout and focus shared by every row in the mobile sheet.
 *
 * `group` is what lets a row's icon answer the row's own hover — without it the
 * icon keeps its emerald and only the label moves, so the row highlights by
 * halves. Font weight is deliberately absent: `font-bold` and `font-semibold`
 * are the same CSS property, so a call site cannot override the base by adding
 * a class — Tailwind's own ordering would decide the winner, not ours.
 */
const MOBILE_ROW_BASE =
  'group px-3 py-2.5 rounded-xl text-xs text-left flex items-center gap-2 ' +
  'transition-all duration-150 focus:outline-none ' +
  'focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ' +
  'ring-offset-white dark:ring-offset-slate-900';

/**
 * Idle state for a row. The row carries no fill of its own — only the current
 * page is filled, so a sheet of grey pills does not read as eight equally
 * selected things.
 *
 * Hover has to register against a near-white panel, so it takes a solid
 * emerald-100 fill and a ring rather than the barely-there emerald-50 wash, and
 * nudges the row right so the state reads even at a glance.
 *
 * `active:` is not a nicety here. Tailwind v4 emits `hover:` inside
 * `@media (hover: hover)`, so on a phone — which is the only place this sheet
 * exists — the hover rules never match at all and the press state is the entire
 * feedback story.
 */
const MOBILE_ROW_IDLE =
  'bg-transparent text-slate-700 dark:text-slate-200 ring-1 ring-transparent ' +
  'hover:bg-emerald-100 hover:text-emerald-800 hover:ring-emerald-400 hover:translate-x-0.5 ' +
  'active:bg-emerald-200 active:text-emerald-900 active:translate-x-0.5 ' +
  'dark:hover:bg-emerald-500/20 dark:hover:text-emerald-200 dark:hover:ring-emerald-500/50 ' +
  'dark:active:bg-emerald-500/30 dark:active:text-emerald-100';

/** Current page: already high-contrast, but keep the press feedback consistent. */
const MOBILE_ROW_ACTIVE =
  'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white ring-1 ring-emerald-500/50';

/** The row icon follows the row, via the `group` on `MOBILE_ROW_BASE`. */
const mobileRowIcon = (isActive: boolean) =>
  `w-3.5 h-3.5 shrink-0 transition-colors ${
    isActive
      ? 'text-white'
      : 'text-emerald-600 dark:text-emerald-400 ' +
        'group-hover:text-emerald-800 group-active:text-emerald-900 ' +
        'dark:group-hover:text-emerald-200 dark:group-active:text-emerald-100'
  }`;

/**
 * The house-hunting rows, in the order a hunter wants them.
 *
 * Browse and Search share a destination — the listings page carries the filter
 * card — so Search is marked with an intent that opens and scrolls to that
 * card on arrival. Without it the two rows would be the same tap twice.
 *
 * "My Viewings / Bookings" is deliberately absent: there is no booking feature
 * behind it yet, and a menu row that opens an empty page is worse than no row.
 * Add it here when the feature lands.
 */
const PRIMARY_LINKS: {
  page: ViewPage;
  label: string;
  Icon: typeof Home;
  intent?: 'search';
  /** Raises the sign-in wall instead of navigating when nobody is signed in. */
  requiresAuth?: true;
}[] = [
  { page: 'property_list', label: 'Browse Homes', Icon: House },
  { page: 'property_list', label: 'Search Properties', Icon: Search, intent: 'search' },
  { page: 'favourites', label: 'Saved Homes', Icon: Heart },
  // Enquiries are conversations with a caretaker about a specific building —
  // `ChatConversation` carries the propertyId — so the chat page already *is*
  // the inquiries list, under a name that does not say so.
  //
  // The row stays visible to a signed-out visitor, the same as Saved Homes:
  // hiding it hides that the feature exists. What it must not do is what it
  // did at first — swap silently to the login screen, which reads as the menu
  // having sent you somewhere you did not ask for.
  { page: 'chat', label: 'My Inquiries', Icon: MessageSquare, requiresAuth: true },
];

/** Everything that is not house-hunting, kept below a rule. */
const SECONDARY_LINKS: { page: ViewPage; label: string }[] = [
  { page: 'about', label: 'About' },
  { page: 'contact', label: 'Contact' },
];

export const Navbar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    userRole,
    isLoggedIn,
    logout,
    savedPropertyIds,
    notifications,
    hasSearchHistory,
    markNotificationRead,
    navigateToProperty,
    addToast,
    siteContent,
    currentUser,
    requestSearchFocus,
    openAuthModal,
  } = useApp();

  // Read directly rather than through AppContext: this is about the raw
  // session state, not the app-level "is somebody signed in" the rest of the
  // navbar uses.
  const { status: authStatus, signOut: signOutIncomplete } = useAuth();
  const { theme, toggleTheme } = useTheme();
  /* Whatever portal is open publishes its tabs here; null on every other
     page. See PortalTabsContext for why this is not part of AppContext. */
  const portalTabs = usePortalTabs();
  const isOnOwnPortal = activePage === dashboardPageForRole(userRole);
  /**
   * The Dashboard row is emerald only when it is the thing on screen.
   *
   * On a portal that publishes tabs that means its landing tab — Dashboard and
   * that tab are the same destination, so the row carries the highlight and the
   * tab itself is not listed. On a portal without tabs, being on the page is
   * the whole answer.
   */
  const menuTabs = portalTabs?.tabs.filter(t => t.id !== portalTabs.rootTabId) ?? [];
  const isOnDashboardRoot = isOnOwnPortal && (
    portalTabs?.rootTabId ? portalTabs.activeId === portalTabs.rootTabId : !portalTabs
  );

  // The bar thins out over scrolled content and returns to a solid fill at the
  // top, so it never competes with the hero but still reads as a surface.
  const [isScrolled, setIsScrolled] = useState(false);
  // While the page is actually moving — either direction — the fill drops
  // further still, so content reads through the bar during the scroll and the
  // surface comes back once the page settles.
  const [isScrolling, setIsScrolling] = useState(false);

  useEffect(() => {
    let settleTimer: ReturnType<typeof setTimeout>;
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 8);
      setIsScrolling(true);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => setIsScrolling(false), 220);
    };
    setIsScrolled(window.scrollY > 8); // A reload can restore a scrolled position.
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      clearTimeout(settleTimer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  /** The sheet covers the page, so the page behind it must not drag along. */
  useScrollLock(isMobileMenuOpen);

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const notificationsRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setIsNotificationsOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setIsUserMenuOpen(false);
      }
      // The mobile menu is a dropdown now, so tapping the page should dismiss it.
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(target)) {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  // Messages is deliberately absent: it is account-scoped, so it lives in the
  // avatar menu next to Dashboard and Profile rather than being repeated in the
  // public nav bar.
  const navLinks: { label: string; page: ViewPage }[] = [
    { label: 'Show All', page: 'property_list' },
    { label: 'About', page: 'about' },
    { label: 'Contact', page: 'contact' },
  ];

  // Same fill as .glass-panel but a gentler radius, and only a bottom border —
  // the shared class rings all four sides, which drew a pale line across the
  // top of the bar.
  return (
    <header
      ref={mobileMenuRef}
      /*
       * pt-[env(safe-area-inset-top)] is what stands under the status bar.
       *
       * Installed to a home screen the page owns the full height of the
       * screen, clock and battery included, so without this the logo sits
       * under them. The padding is on the header rather than on a spacer above
       * it so that the bar's own glass fill covers the strip — a spacer would
       * leave a bare band of page background there. It resolves to 0 in any
       * browser on any device with no inset, which is every desktop.
       */
      className={`sticky top-0 z-40 w-full pt-[env(safe-area-inset-top)] rounded-xl text-slate-900 dark:text-white border-b transition-all duration-300 ${
        isScrolling
          ? 'bg-white/25 dark:bg-slate-900/20 backdrop-blur-xl border-slate-200/20 dark:border-slate-800/25'
          : isScrolled
            ? 'bg-white/55 dark:bg-slate-900/45 backdrop-blur-2xl border-slate-200/30 dark:border-slate-800/40 shadow-sm'
            : 'bg-white/85 dark:bg-slate-900/70 backdrop-blur-xl border-slate-200/50 dark:border-slate-800/70'
      }`}
    >
      {/* Dismiss layer. The document `mousedown` handler above already closed
          the menu on an outside tap, but the tap carried on to whatever sat
          under it — dismissing the menu over a listing opened that listing.
          This absorbs it instead. Transparent by design: it changes the
          behaviour, not the look.

          Deliberately `absolute`, not `fixed`: the header's `backdrop-blur`
          makes it the containing block for fixed descendants, so `fixed
          inset-0` collapsed to the 375x48 header box instead of the viewport.
          Centred on the header because the header is inset a couple of px.

          First child and no z-index on purpose — the bar below it and the
          panel (z-50) both paint over it, so the toggle and the menu items
          stay clickable while everything else is covered. */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden absolute top-0 left-1/2 -translate-x-1/2 w-screen h-[100dvh]"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="w-full px-2 sm:px-6 lg:px-8 xl:px-10 h-12 flex items-center justify-between gap-2 sm:gap-3">
        {/* Logo */}
        <div
          onClick={() => setActivePage('home')}
          className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group min-w-0"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-700 via-emerald-600 to-emerald-500 shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform flex-shrink-0 flex items-center justify-center">
            <House className="w-[18px] h-[18px] text-white" strokeWidth={2.25} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 leading-none min-w-0">
              {/* The brand name contains a hyphen, which CSS treats as a valid
                  line-break opportunity — without nowrap it splits into
                  "keja-" / "hunt" on narrow phones. */}
              {/* Below 360px four 44px touch targets leave no room for the
                  wordmark; the logo mark alone carries the brand there, and
                  tapping it still goes home. */}
              <span className="hidden min-[360px]:inline text-[15px] sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {siteContent.header.brandName}
              </span>
              {/* Fits on every current iPhone (375px and up); dropped below
                  that so the bar never overflows on 320/360px devices. */}
              <span className="hidden min-[375px]:inline-block px-1 py-0.2 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 text-[9px] font-extrabold uppercase tracking-wider border border-amber-500/30">
                KE
              </span>
            </div>
            <p className="text-[9px] font-medium text-slate-500 dark:text-slate-400 tracking-wider uppercase leading-none mt-0.5 hidden xl:block">
              {siteContent.header.tagline}
            </p>
          </div>
        </div>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-0.5 bg-slate-100/80 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
          {navLinks.map((link) => {
            const isActive = activePage === link.page;
            return (
              <button
                key={link.page}
                onClick={() => setActivePage(link.page)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-white/50 dark:hover:bg-slate-700/50'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Right Actions Block */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Favourites Shortcut — lives in the header at every width; the bottom
              tab bar gives its old phone slot to the browse group instead. */}
          <button
            onClick={() => setActivePage('favourites')}
            className="relative flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Wishlist"
          >
            <Heart className="w-4 h-4 text-rose-500" />
            {savedPropertyIds.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center border-2 border-white dark:border-slate-900">
                {savedPropertyIds.length}
              </span>
            )}
          </button>

          {/* Notifications Toggle */}
          <div className="relative" ref={notificationsRef}>
            <button
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              className="relative flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white text-[9px] font-extrabold flex items-center justify-center border-2 border-white dark:border-slate-900 animate-pulse">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {isNotificationsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute right-0 mt-2 w-80 rounded-2xl glass-card p-3 shadow-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 z-50 space-y-2"
                >
                  <div className="flex items-center justify-between px-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Hot Houses For You</h4>
                    <span className="text-[10px] text-emerald-600 font-semibold">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-center text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {hasSearchHistory
                          ? 'No new hot houses since your last search. We will alert you here the moment a caretaker posts one matching what you searched.'
                          : 'Nothing yet. Search for a house type and we will alert you here when a hot house of that type is posted.'}
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            setIsNotificationsOpen(false);
                            navigateToProperty(n.propertyId);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl text-xs cursor-pointer transition-colors ${
                            n.read ? 'bg-transparent text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/60' : 'bg-emerald-50/80 dark:bg-emerald-950/40 text-slate-800 dark:text-slate-200 border-l-2 border-emerald-500'
                          }`}
                        >
                          <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{n.message}</div>
                          <div className="text-[9px] text-slate-400 mt-1">{n.timestamp}</div>
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Theme Toggle Button */}
          <button
            onClick={toggleTheme}
            className="hidden sm:flex relative items-center justify-center w-9 h-9 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Toggle Light / Dark theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" />
            )}
          </button>

          {/* User Profile Avatar with Dropdown or Sign In Button.
              While a session is authenticated but has no profile yet, App is
              showing the completion screen and nothing else can be reached —
              so offering "Login" there is a button that does nothing. The
              honest option is to abandon the half-made account. */}
          {authStatus === 'incomplete' ? (
            <button
              onClick={() => void signOutIncomplete()}
              className="hidden sm:flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
              title="Abandon this sign-in"
            >
              <LogIn className="w-3.5 h-3.5 rotate-180" />
              <span>Sign out</span>
            </button>
          ) : isLoggedIn ? (
            <div className="relative hidden sm:block" ref={userMenuRef}>
              <button
                onClick={() => {
                  setIsUserMenuOpen(!isUserMenuOpen);
                  setIsNotificationsOpen(false);
                }}
                className="flex items-center gap-1.5 h-11 sm:h-9 px-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none group"
                title={`${currentUser.name} — signed in as ${userRole}`}
              >
                <span className="flex flex-col items-center gap-0.5 flex-shrink-0">
                  <span className="w-8 h-8 rounded-lg overflow-hidden border-2 border-emerald-500/60 shadow-sm block group-hover:border-emerald-500 transition-colors">
                    <ProfilePhoto className="w-full h-full" iconClassName="w-4 h-4" />
                  </span>
                  {/* First name only — a full name is wider than the avatar,
                      and the menu below carries the full name, email and role. */}
                  <span className="max-w-[3.25rem] text-[9px] font-bold leading-none text-slate-600 dark:text-slate-300 truncate">
                    {firstName(currentUser.name)}
                  </span>
                </span>
                <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180 text-emerald-600' : ''}`} />
              </button>

              <AnimatePresence>
                {isUserMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-900/10 dark:shadow-slate-950/50 p-2 z-50 text-slate-800 dark:text-slate-100"
                  >
                    {/* User Card Header */}
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 mb-1 flex items-center gap-3">
                      <ProfilePhoto
                        className="w-10 h-10 rounded-lg border border-emerald-500/40 flex-shrink-0"
                        iconClassName="w-5 h-5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate">
                          {currentUser.name}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {currentUser.email}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 text-[9px] font-extrabold capitalize border border-emerald-200 dark:border-emerald-800/60">
                            {userRole}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Menu Items */}
                    <div className="space-y-0.5">
                      <button
                        onClick={() => {
                          setActivePage(dashboardPageForRole(userRole));
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors group"
                      >
                        <div className="p-1 rounded-md bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                          <Home className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 text-left">
                          <span>Dashboard</span>
                          <span className="block text-[10px] text-slate-400 font-normal">
                            {userRole === 'tenant' ? 'Tenant Command Center' : userRole === 'landlord' ? 'Properties & Leases' : userRole === 'caretaker' ? 'Maintenance & Tenants' : 'System Overview'}
                          </span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setActivePage('profile');
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors group"
                      >
                        <div className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 text-left">
                          <span>My Profile</span>
                          <span className="block text-[10px] text-slate-400 font-normal">Account settings & verification</span>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setActivePage('chat');
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors group"
                      >
                        <div className="p-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          <MessageSquare className="w-3.5 h-3.5" />
                        </div>
                        <div className="flex-1 text-left">
                          <span>Messages</span>
                          <span className="block text-[10px] text-slate-400 font-normal">Direct inquiries & chats</span>
                        </div>
                      </button>
                    </div>

                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-800/80" />

                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <div className="p-1 rounded-md bg-rose-100/70 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                        <LogOut className="w-3.5 h-3.5" />
                      </div>
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            /* Hidden below lg — on mobile Login lives in the dropdown instead. */
            <button
              onClick={() => setActivePage('login')}
              className="hidden lg:flex px-3 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-all items-center gap-1.5 shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="lg:hidden flex items-center justify-center w-11 h-11 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            {/* Always the hamburger: the open panel carries its own close
                button, and showing an X here too gave the menu two of them. */}
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>
      </div>

      {/* Mobile menu — drops from the toggle over half the screen, rather than
          pushing the page down with a full-width panel.

          The height stops the panel just above the bottom tab bar instead of
          running under it: 7.5rem is the panel's own top offset plus the bar's
          50px, the 0.5rem it floats in, and a small cushion. The bar is
          `sm:hidden`, so from `sm` the panel only clears the header.

          Opaque, not `bg-white/95` + `backdrop-blur`: the page showed through
          the menu and made it hard to read against listing photos. */}
      {/* Deliberately NOT wrapped in <AnimatePresence>. Its exit never
          completed here: the panel stayed in the DOM at opacity 0 and went on
          swallowing taps across half the screen long after the menu had
          visually closed — tapping the page did nothing until the menu was
          reopened and closed again. Neither a key nor animating
          `pointerEvents` fixed it (motion does not animate that property), so
          the panel is now plainly conditional and React unmounts it outright.
          The cost is losing the 0.15s fade-out; the entrance still animates. */}
      {isMobileMenuOpen && (
          /* `no-scrollbar`, not `overflow-hidden`: the sheet is still a
             scrolling column — a portal with ten tabs does not fit — but the
             app's 10px custom scrollbar ate a tenth of a panel that is only
             half a phone wide, and drew a track down something already
             visibly a list. */
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="lg:hidden absolute right-3 sm:right-6 top-full mt-2 w-1/2 min-w-[190px] max-w-xs h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4.5rem)] origin-top-right rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-3 flex flex-col gap-3 overflow-y-auto overscroll-contain no-scrollbar z-50"
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Menu
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close menu"
                className="w-8 h-8 -mr-1 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {isLoggedIn && (
                <>
                  {/* Dashboard used to be painted emerald unconditionally, which
                      made every open of the sheet look like the user was already
                      on their portal. It gets the same active/idle treatment as
                      every other row, against whichever portal their role owns.

                      It steps back down to idle as soon as that portal publishes
                      tabs, though: the tab below is the precise answer to "where
                      am I", and two emerald rows both claiming it is one too
                      many. Dashboard stays in the list because it is still the
                      way back in from elsewhere. */}
                  <button
                    onClick={() => {
                      setActivePage(dashboardPageForRole(userRole));
                      // Already on the portal, just on some other tab: the page
                      // does not change, so without this the row would do
                      // nothing at all.
                      if (portalTabs?.rootTabId) portalTabs.onSelect(portalTabs.rootTabId);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`${MOBILE_ROW_BASE} font-bold ${
                      isOnDashboardRoot ? MOBILE_ROW_ACTIVE : MOBILE_ROW_IDLE
                    }`}
                  >
                    <Home className={mobileRowIcon(isOnDashboardRoot)} />
                    <span>Dashboard</span>
                  </button>

                  <button
                    onClick={() => {
                      setActivePage('profile');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`${MOBILE_ROW_BASE} font-semibold ${
                      activePage === 'profile' ? MOBILE_ROW_ACTIVE : MOBILE_ROW_IDLE
                    }`}
                  >
                    <User className={mobileRowIcon(activePage === 'profile')} />
                    <span>My Profile</span>
                  </button>
                </>
              )}

              {/* The open portal's own tabs.

                  They sit directly under Dashboard because that is what they
                  belong to, and above the separator because they are the most
                  specific thing in the sheet while the portal is open. On a
                  phone this is the only way in: the portals no longer carry a
                  tab menu of their own, which was a second menu one tap away
                  from this one. Absent entirely on any page that is not a
                  portal, so the sheet is unchanged everywhere else. */}
              {portalTabs && menuTabs.length > 0 && (
                <>
                  <div className="mt-1 px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {portalTabs.title}
                  </div>

                  {menuTabs.map(({ id, label, Icon, badge, urgent }) => {
                    const isActive = portalTabs.activeId === id;
                    return (
                      <button
                        key={id}
                        onClick={() => {
                          portalTabs.onSelect(id);
                          setIsMobileMenuOpen(false);
                        }}
                        className={`${MOBILE_ROW_BASE} font-semibold ${
                          isActive ? MOBILE_ROW_ACTIVE : MOBILE_ROW_IDLE
                        }`}
                      >
                        <Icon className={mobileRowIcon(isActive)} />
                        <span className="flex-1 text-left truncate">{label}</span>
                        {badge && (
                          <span
                            className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : urgent
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}

                </>
              )}

              {/* The sheet switches rather than stacks.

                  Inside a portal the house-hunting rows are not what the menu
                  is for, and leaving them there pushed the persona and Sign Out
                  below the fold of a scrolling sheet — with ten console tabs
                  above them, reaching Sign Out meant scrolling past the whole
                  portal. One Home row takes their place, because without it the
                  sheet would offer no way out of the portal at all: there has
                  never been a Home row in PRIMARY_LINKS. */}
              {portalTabs ? (
                <>
                  <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                  <button
                    onClick={() => {
                      setActivePage('home');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`${MOBILE_ROW_BASE} font-semibold ${MOBILE_ROW_IDLE}`}
                  >
                    <House className={mobileRowIcon(false)} />
                    <span>Home</span>
                  </button>
                </>
              ) : (
                <>
                {/* The primary group: the four places a house hunter actually
                    goes. Ordered by how often they are wanted, not by site
                    structure. */}
                {PRIMARY_LINKS.map(({ page, label, Icon, intent, requiresAuth }) => (
                  <button
                    key={label}
                    onClick={() => {
                      // Close first either way: leaving the sheet open behind the
                      // sign-in wall stacks two overlays, and both lock scroll.
                      setIsMobileMenuOpen(false);

                      if (requiresAuth && !isLoggedIn) {
                        openAuthModal('message');
                        addToast(
                          'Login Required',
                          'Please log in to see your inquiries with caretakers and landlords.',
                          'info'
                        );
                        return;
                      }

                      setActivePage(page);
                      // "Search Properties" and "Browse Homes" share a
                      // destination; the intent is what makes them differ, by
                      // opening the filter card on arrival.
                      if (intent === 'search') requestSearchFocus();
                    }}
                    className={`${MOBILE_ROW_BASE} font-semibold ${
                      activePage === page && intent !== 'search'
                        ? MOBILE_ROW_ACTIVE
                        : MOBILE_ROW_IDLE
                    }`}
                  >
                    <Icon className={mobileRowIcon(activePage === page && intent !== 'search')} />
                    <span>{label}</span>
                  </button>
                ))}

                {/* Secondary group. About, Contact and the theme switch are not
                    house-hunting, so they sit below a rule rather than competing
                    with the rows above. The separator is the whole point: it is
                    what stops the list reading as eight equal choices. */}
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                {SECONDARY_LINKS.map((link) => (
                  <button
                    key={link.page}
                    onClick={() => {
                      setActivePage(link.page);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`${MOBILE_ROW_BASE} font-semibold ${
                      activePage === link.page
                        ? MOBILE_ROW_ACTIVE
                        : MOBILE_ROW_IDLE
                    }`}
                  >
                    {link.label}
                  </button>
                ))}
                </>
              )}
            </div>

            {/* Theme lives here at every width. On phones it is the only
                switch — the header row cannot fit another 44px target without
                crushing the brand — and from `sm` it mirrors the header icon so
                the sheet's contents do not change between breakpoints. */}
            <button
              onClick={toggleTheme}
              /* The visible label is just the destination — "Dark mode" — but a
                 screen reader hearing that alone cannot tell a state from an
                 action, so the full phrasing stays in the accessible name. */
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`${MOBILE_ROW_BASE} font-semibold ${MOBILE_ROW_IDLE}`}
            >
              {/* The switch is never "the current page", so it takes the idle
                  icon treatment unconditionally — except for the sun, which
                  keeps amber because it is naming the light it turns on. */}
              {theme === 'dark'
                ? <Sun className="w-3.5 h-3.5 shrink-0 text-amber-400 transition-colors group-hover:text-amber-300" />
                : <Moon className={mobileRowIcon(false)} />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>

            {/* Foot of the sheet: Login for a visitor, active persona once they
                are signed in — a signed-out visitor has no persona yet. */}
            {isLoggedIn ? (
              <div className="mt-auto pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
                <div className="flex items-center justify-between flex-wrap gap-x-2 gap-y-1">
                  <span className="text-xs font-semibold text-slate-500">Active Persona:</span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold capitalize">
                    {userRole}
                  </span>
                </div>

                {/* Sign Out lives here because the avatar menu that used to
                    carry it is `hidden sm:block`, and the tab bar that used to
                    carry it on phones is now four destinations with no room
                    for an action. Without this row a phone cannot sign out at
                    all. It is last, and visually quieter than the rows above,
                    so it is never the thing a thumb finds by accident. */}
                <button
                  onClick={() => {
                    logout();
                    setIsMobileMenuOpen(false);
                  }}
                  className="px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-950/70 active:bg-rose-200 dark:active:bg-rose-900/60 flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 ring-offset-white dark:ring-offset-slate-900"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : authStatus === 'incomplete' ? (
              <button
                onClick={() => { void signOutIncomplete(); setIsMobileMenuOpen(false); }}
                className="mt-auto px-3 py-2.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 dark:active:bg-slate-600 text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 ring-offset-white dark:ring-offset-slate-900"
              >
                <LogIn className="w-3.5 h-3.5 rotate-180" />
                <span>Sign out</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setActivePage('login');
                  setIsMobileMenuOpen(false);
                }}
                className="mt-auto px-3 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-sm flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 ring-offset-white dark:ring-offset-slate-900"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </button>
            )}
          </motion.div>
      )}
    </header>
  );
};
