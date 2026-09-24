import React, { useEffect, lazy, Suspense } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PortalTabsProvider } from './context/PortalTabsContext';
import { AuthGate } from './components/common/AuthGate';
import { SuspensionBanner } from './components/common/SuspensionBanner';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { MobileTabBar } from './components/common/MobileTabBar';
import { ToastContainer } from './components/common/ToastContainer';
import { AuthRequiredModal } from './components/common/AuthRequiredModal';
import { CmsPreviewBar } from './components/admin/CmsPreviewBar';

// Views
//
// Only the landing page is imported eagerly. There is no router, so every
// visit starts on 'home' — code-splitting that view would buy nothing and
// cost an extra round-trip before the first paint. Everything else is a
// `lazy` chunk the browser only fetches once the visitor asks for it, which
// keeps recharts (dashboards), the admin console and the upload modals out of
// the bundle a first-time visitor has to download and parse.
import { LandingPage } from './components/views/LandingPage';

const PropertyListPage = lazy(() =>
  import('./components/views/PropertyListPage').then((m) => ({ default: m.PropertyListPage })));
const LocationsPage = lazy(() =>
  import('./components/views/LocationsPage').then((m) => ({ default: m.LocationsPage })));
const HouseTypesPage = lazy(() =>
  import('./components/views/HouseTypesPage').then((m) => ({ default: m.HouseTypesPage })));
const PropertyDetailsPage = lazy(() =>
  import('./components/views/PropertyDetailsPage').then((m) => ({ default: m.PropertyDetailsPage })));
const TenantDashboard = lazy(() =>
  import('./components/views/TenantDashboard').then((m) => ({ default: m.TenantDashboard })));
const LandlordDashboard = lazy(() =>
  import('./components/views/LandlordDashboard').then((m) => ({ default: m.LandlordDashboard })));
const CaretakerDashboard = lazy(() =>
  import('./components/views/CaretakerDashboard').then((m) => ({ default: m.CaretakerDashboard })));
const AdminDashboard = lazy(() =>
  import('./components/views/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const ChatPage = lazy(() =>
  import('./components/views/ChatPage').then((m) => ({ default: m.ChatPage })));
const FavouritesPage = lazy(() =>
  import('./components/views/FavouritesPage').then((m) => ({ default: m.FavouritesPage })));
const ProfilePage = lazy(() =>
  import('./components/views/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const ReviewsPage = lazy(() =>
  import('./components/views/ReviewsPage').then((m) => ({ default: m.ReviewsPage })));
const SettingsPage = lazy(() =>
  import('./components/views/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AboutPage = lazy(() =>
  import('./components/views/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() =>
  import('./components/views/ContactPage').then((m) => ({ default: m.ContactPage })));
const LoginPage = lazy(() =>
  import('./components/views/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import('./components/views/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ErrorPage = lazy(() =>
  import('./components/views/ErrorPage').then((m) => ({ default: m.ErrorPage })));

/**
 * Placeholder shown while a view's chunk is in flight.
 *
 * A spinner is deliberately not used: on a warm cache the chunk resolves in a
 * few milliseconds and a spinner would flash. This is a quiet skeleton that
 * only reads as content-shaped, and it reserves roughly a screen of height so
 * the page does not collapse under the header mid-navigation.
 */
const ViewLoading: React.FC = () => (
  <div className="flex-1 min-h-[60vh] p-4 sm:p-6 space-y-4" aria-busy="true" aria-live="polite">
    <span className="sr-only">Loading page</span>
    <div className="h-8 w-1/3 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ))}
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { activePage, selectedPropertyId, isLoggedIn } = useApp();
  const { status } = useAuth();

  // There is no router, so nothing resets the scroll position when the view
  // swaps — clicking "Contact" from a card halfway down the page landed you
  // halfway down the login page. Every view starts at the top.
  //
  // selectedPropertyId is in the deps because opening a similar property from
  // the bottom of a details page keeps activePage on 'property_details'; only
  // the id changes, and that is still a new page to the reader.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [activePage, selectedPropertyId]);

  // Warm the two chunks a visitor almost always asks for next — the listings
  // grid and a property's details — once the browser is idle and the landing
  // page has settled. Deferring to idle keeps these off the critical path;
  // fetching them at all means the first navigation does not pay a round-trip.
  useEffect(() => {
    if (activePage !== 'home' && activePage !== 'landing') return;

    const warm = () => {
      void import('./components/views/PropertyListPage');
      void import('./components/views/PropertyDetailsPage');
    };

    // requestIdleCallback is still missing on Safari < 17; a timeout is a fine
    // stand-in because this work is optional either way.
    const idle = window.requestIdleCallback;
    if (idle) {
      const handle = idle(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback?.(handle);
    }
    const handle = window.setTimeout(warm, 1500);
    return () => window.clearTimeout(handle);
  }, [activePage]);

  const renderView = () => {
    /*
     * Authenticated with no profile document — a number that has verified but
     * has no account. Both doors lead to registration.
     *
     * This used to fork on `intent`: someone arriving from the login screen
     * got an interstitial saying the number was not registered, on the
     * reasoning that being dropped into a sign-up form reads as login being
     * broken. In practice it was a dead-end click — every visitor pressed
     * "create an account" — so the explanation now rides along on the
     * registration form itself, which still names the verified number and
     * still offers "Not you? Sign out" for a mistyped one.
     *
     * It takes over the view either way: every other page would be acting on
     * behalf of a half-made account.
     */
    if (status === 'incomplete') {
      return <RegisterPage />;
    }

    switch (activePage) {
      case 'home':
      case 'landing':
        return <LandingPage />;
      case 'property_list':
        return <PropertyListPage />;
      case 'locations':
        return <LocationsPage />;
      case 'house_types':
        return <HouseTypesPage />;
      case 'property_details':
        return <PropertyDetailsPage />;
      case 'tenant_dashboard':
        return <TenantDashboard />;
      case 'landlord_dashboard':
        return <LandlordDashboard />;
      case 'caretaker_dashboard':
        return <CaretakerDashboard />;
      case 'admin_dashboard':
        return <AdminDashboard />;
      // A visitor has no inbox — the threads belong to a signed-in account.
      // The nav hides the entry point, and this covers the case where someone
      // is sitting on the page when they sign out.
      case 'chat':
        return isLoggedIn ? <ChatPage /> : <LoginPage />;
      case 'favourites':
        return <FavouritesPage />;
      case 'profile':
        return <ProfilePage />;
      case 'reviews':
        return <ReviewsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutPage />;
      case 'contact':
        return <ContactPage />;
      case 'login':
        return <LoginPage />;
      case 'register':
        return <RegisterPage />;
      default:
        return <ErrorPage />;
    }
  };

  // Sign-in screens are a single card and a decision. The footer's four
  // columns of links add more height than the card itself and push the page
  // into a scroll for nothing, so they sit these ones out.
  const isAuthScreen =
    activePage === 'login' ||
    activePage === 'register' ||
    // The registration form takes the whole view while a profile is missing,
    // whatever activePage says underneath it, so it is an auth screen too.
    status === 'incomplete' ||
    (activePage === 'favourites' && !isLoggedIn);

  return (
    <div className="min-h-screen font-sans bg-slate-200/60 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 selection:bg-emerald-500 selection:text-white flex justify-center">
      {/* The footer carries its own phone-side clearance for the tab bar, so
          padding here would only add a blank strip under it. Auth screens hide
          the footer, so those still need the pad. */}
      <div
        className={`w-full max-w-[1360px] min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 shadow-2xl border-x border-slate-200/80 dark:border-slate-800/80 relative ${
          isAuthScreen ? 'pb-16 sm:pb-0' : ''
        }`}
      >
        <Navbar />
        <SuspensionBanner />
        <main className="flex-1 flex flex-col">
          {/* Every view but the landing page arrives as its own chunk, so there
              is a gap between the tap and the view. The fallback holds the
              main area's height rather than collapsing it, which would yank
              the footer up the screen and back down again on every
              navigation. */}
          <Suspense fallback={<ViewLoading />}>
            {renderView()}
          </Suspense>
        </main>
        {!isAuthScreen && <Footer />}
        <CmsPreviewBar />
        <ToastContainer />
        <AuthRequiredModal />
        <MobileTabBar />
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        {/* Firebase resolves auth asynchronously on every load, so there is a
            moment where nobody knows who is signed in. Without this gate the
            app renders the logged-out view first and then swaps, which reads
            as being signed out and then signed back in on every refresh. */}
        <AuthGate>
          <AppProvider>
            {/* Inside AppProvider so a portal can publish tabs whose badges are
                derived from app state, and outside AppContent so the navbar and
                the portal read the same registration. */}
            <PortalTabsProvider>
              <AppContent />
            </PortalTabsProvider>
          </AppProvider>
        </AuthGate>
      </AuthProvider>
    </ThemeProvider>
  );
}
