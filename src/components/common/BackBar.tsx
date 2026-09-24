import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { UserRole, ViewPage } from '../../types';

/** The portal each role calls home. Single source of truth — the navbar's
 *  account menus read it from here. */
export const dashboardPageForRole = (role: UserRole): ViewPage => {
  switch (role) {
    case 'landlord':
      return 'landlord_dashboard';
    case 'caretaker':
      return 'caretaker_dashboard';
    case 'admin':
      return 'admin_dashboard';
    default:
      return 'tenant_dashboard';
  }
};

/**
 * What each destination is called in a back link.
 *
 * Having the wording live here rather than at each call site is what stops the
 * same place being "Back to Listings" on one page and "Back to Property
 * Listings" on the next.
 */
const PAGE_LABELS: Partial<Record<ViewPage, string>> = {
  home: 'Home',
  property_list: 'Property Listings',
  tenant_dashboard: 'Tenant Portal',
  landlord_dashboard: 'Landlord Dashboard',
  caretaker_dashboard: 'Caretaker Hub',
  admin_dashboard: 'Admin Console',
};

interface BackBarProps {
  /**
   * Where this page sits. Required, and deliberately so — see the note below
   * on what it replaced.
   */
  to: ViewPage;
  /** Overrides the wording. Rarely needed; `PAGE_LABELS` covers the usual. */
  label?: string;
  /** `dark` for surfaces that are dark in both themes — the admin console. */
  tone?: 'default' | 'dark';
  /**
   * Go back without changing page.
   *
   * A portal is several screens under one `ViewPage`: the admin console holds
   * ten sections, and from inside one of them "back" means its own overview,
   * not the landing page the whole portal sits on. `to` still names the
   * destination for the label, so the wording stays in `PAGE_LABELS` with
   * every other route's.
   */
  onBack?: () => void;
}

/**
 * The way out of a page.
 *
 * There is no router and therefore no browser back button that means anything
 * here, so every page a visitor can land on needs its own exit.
 *
 * `to` used to be optional, defaulting to the signed-in role's own portal.
 * That read plausibly and was wrong: it answered "who are you?" when the
 * question a back link answers is "where is this page?". An admin opening
 * their empty wishlist was offered "Back to Admin Console" — a link out of
 * house-hunting entirely, from a page that is nothing but house-hunting, and
 * which said something different for every role looking at the same screen.
 *
 * So the destination is now stated by the page and is the same for everybody.
 * The portals are reached from the account menu, which is where somebody
 * already looks for them, and making `to` required means a new page cannot
 * quietly reintroduce the guess.
 */
export const BackBar: React.FC<BackBarProps> = ({ to, label, tone = 'default', onBack }) => {
  const { setActivePage } = useApp();

  const text = label ?? `Back to ${PAGE_LABELS[to] ?? 'Home'}`;

  return (
    <button
      onClick={() => (onBack ? onBack() : setActivePage(to))}
      className={`flex items-center gap-2 text-xs font-bold hover:text-emerald-600 transition-colors ${
        tone === 'dark' ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{text}</span>
    </button>
  );
};
