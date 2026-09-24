/**
 * The tabs of whichever portal is currently open, published to the navbar.
 *
 * A portal's tab list is its own state — `AdminDashboard` owns `activeTab`,
 * `LandlordDashboard` owns its own — and the navbar sits above both in the
 * tree, so it cannot reach in and read it. This context is the seam: a portal
 * publishes its tabs while it is mounted, the navbar's mobile sheet renders
 * whatever is published, and a tap calls straight back into the portal's own
 * setter.
 *
 * Deliberately not part of `AppContext`. That provider wraps the whole app and
 * carries the catalogue; putting a value here that changes on every tab click
 * would re-render every consumer of it for a menu nobody has open.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

export interface PortalTab {
  id: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  /** Short count or status, e.g. "3 new". Rendered as a pill. */
  badge?: string;
  /** Draws the badge in amber — something is waiting on the user. */
  urgent?: boolean;
  /**
   * One line saying what the section is for, e.g. "Hero, features, FAQs".
   *
   * Only the launcher tiles use it. A tile is large enough to answer "what is
   * behind this" before the tap, which a menu row never had room to do — and
   * "Website CMS & Pages" alone does not tell an admin the hero copy is in
   * there. Menu rows and chips ignore it.
   */
  hint?: string;
}

export interface PortalTabsRegistration {
  /** Names the group in the menu, e.g. "Admin console". */
  title: string;
  tabs: PortalTab[];
  activeId: string;
  onSelect: (id: string) => void;
  /**
   * The tab the portal opens on — what "Dashboard" already means.
   *
   * The menu hides it from the group and hands it to the Dashboard row
   * instead, so the sheet does not offer the same destination twice under two
   * names. Leaving it unset lists every tab, for a portal whose landing state
   * is not one of them.
   */
  rootTabId?: string;
}

const PortalTabsContext = createContext<{
  registration: PortalTabsRegistration | null;
  publish: (reg: PortalTabsRegistration | null) => void;
} | null>(null);

export const PortalTabsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [registration, setRegistration] = useState<PortalTabsRegistration | null>(null);

  const publish = useCallback((reg: PortalTabsRegistration | null) => {
    setRegistration(reg);
  }, []);

  const value = useMemo(() => ({ registration, publish }), [registration, publish]);

  return <PortalTabsContext.Provider value={value}>{children}</PortalTabsContext.Provider>;
};

/** What the navbar reads. `null` when the open page is not a portal. */
export function usePortalTabs(): PortalTabsRegistration | null {
  const ctx = useContext(PortalTabsContext);
  if (!ctx) throw new Error('usePortalTabs must be used inside a PortalTabsProvider');
  return ctx.registration;
}

/**
 * What a portal calls to publish its tabs. Clears them on unmount, so leaving
 * the portal takes the group out of the menu rather than leaving a dead list
 * pointing at an unmounted component's setter.
 *
 * The signature guard is the point of the ref. A portal builds its tab array
 * inline during render, so the array and the `onSelect` closure are new objects
 * every time — an effect depending on them directly would publish on every
 * render, set state, and re-render for ever. Comparing a string built from the
 * parts that actually show on screen breaks that loop while still catching a
 * badge going from "1 new" to "2 new".
 */
export function usePublishPortalTabs(reg: PortalTabsRegistration): void {
  const ctx = useContext(PortalTabsContext);
  if (!ctx) throw new Error('usePublishPortalTabs must be used inside a PortalTabsProvider');

  const { publish } = ctx;
  const signature = `${reg.title}|${reg.activeId}|${reg.rootTabId ?? ''}|` +
    reg.tabs.map(t => `${t.id}:${t.label}:${t.badge ?? ''}:${t.urgent ? '!' : ''}`).join(',');

  // Held in a ref so the effect can publish the current closures without
  // depending on them — `onSelect` is a fresh function on every render.
  const latest = useRef(reg);
  latest.current = reg;

  useEffect(() => {
    publish(latest.current);
  }, [publish, signature]);

  useEffect(() => () => publish(null), [publish]);
}
