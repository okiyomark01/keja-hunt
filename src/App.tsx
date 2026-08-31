import React, { useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AppProvider, useApp } from './context/AppContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthGate } from './components/common/AuthGate';
import { SuspensionBanner } from './components/common/SuspensionBanner';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { MobileTabBar } from './components/common/MobileTabBar';
import { ToastContainer } from './components/common/ToastContainer';
import { AuthRequiredModal } from './components/common/AuthRequiredModal';

// Views
import { LandingPage } from './components/views/LandingPage';
import { PropertyListPage } from './components/views/PropertyListPage';
import { LocationsPage } from './components/views/LocationsPage';
import { HouseTypesPage } from './components/views/HouseTypesPage';
import { PropertyDetailsPage } from './components/views/PropertyDetailsPage';
import { TenantDashboard } from './components/views/TenantDashboard';
import { LandlordDashboard } from './components/views/LandlordDashboard';
import { CaretakerDashboard } from './components/views/CaretakerDashboard';
import { AdminDashboard } from './components/views/AdminDashboard';
import { ChatPage } from './components/views/ChatPage';
import { FavouritesPage } from './components/views/FavouritesPage';
import { ProfilePage } from './components/views/ProfilePage';
import { ReviewsPage } from './components/views/ReviewsPage';
import { SettingsPage } from './components/views/SettingsPage';
import { AboutPage } from './components/views/AboutPage';
import { ContactPage } from './components/views/ContactPage';
import { LoginPage } from './components/views/LoginPage';
import { RegisterPage } from './components/views/RegisterPage';
import { ErrorPage } from './components/views/ErrorPage';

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
          {renderView()}
        </main>
        {!isAuthScreen && <Footer />}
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
            <AppContent />
          </AppProvider>
        </AuthGate>
      </AuthProvider>
    </ThemeProvider>
  );
}
