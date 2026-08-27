import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { UserRole, ViewPage } from '../../types';

/** The portal each role calls home. Single source of truth — the navbar's
 *  account menus and every BackBar read it from here. */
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

const PORTAL_LABELS: Record<UserRole, string> = {
  tenant: 'Tenant Portal',
  landlord: 'Landlord Dashboard',
  caretaker: 'Caretaker Hub',
  admin: 'Admin Console',
};

interface BackBarProps {
  /** Overrides the default target. Use where a page has a more specific parent
   *  than the signed-in role's portal. */
  to?: ViewPage;
  /** Overrides the label. Required reading if `to` is set — "Back to Tenant
   *  Portal" pointing at the property list would be a lie. */
  label?: string;
  /** `dark` for surfaces that are dark in both themes — the admin console. */
  tone?: 'default' | 'dark';
}

/**
 * The way out of an opened portal page.
 *
 * There is no router and therefore no browser back button that means anything
 * here, so every page a signed-in person can land on needs its own exit. The
 * default target is that person's own portal; signed-out visitors get Home,
 * because a tenant dashboard they cannot see is not somewhere to send them.
 */
export const BackBar: React.FC<BackBarProps> = ({ to, label, tone = 'default' }) => {
  const { setActivePage, isLoggedIn, userRole } = useApp();

  const target: ViewPage = to ?? (isLoggedIn ? dashboardPageForRole(userRole) : 'home');
  const text = label ?? (isLoggedIn ? `Back to ${PORTAL_LABELS[userRole]}` : 'Back to Home');

  return (
    <button
      onClick={() => setActivePage(target)}
      className={`flex items-center gap-2 text-xs font-bold hover:text-emerald-600 transition-colors ${
        tone === 'dark' ? 'text-slate-300' : 'text-slate-600 dark:text-slate-300'
      }`}
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{text}</span>
    </button>
  );
};
