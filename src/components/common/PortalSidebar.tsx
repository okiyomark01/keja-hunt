import React, { useEffect } from 'react';
import { PanelLeft, X } from 'lucide-react';

interface PortalSidebarProps {
  /** Phone only — from `lg` up the panel is a column and this is ignored. */
  open: boolean;
  onClose: () => void;
  /** Heading on the drawer's own bar, e.g. "Buildings & Tools". */
  title: string;
  children: React.ReactNode;
}

/**
 * The landlord and caretaker navigation panel.
 *
 * One element in two guises. From `lg` up it is a sticky column inside the
 * dashboard grid, exactly as before. Below `lg` it leaves the flow entirely and
 * becomes a drawer pinned to the left edge, sliding over the content instead of
 * pushing it down the page — stacked above the content it navigates to, the
 * panel buried whatever you had just opened.
 *
 * The dashboards close it whenever the tab changes, so a selection made in here
 * or in the pill bar behind it both put it away.
 */
export const PortalSidebar: React.FC<PortalSidebarProps> = ({ open, onClose, title, children }) => {
  // Escape closes, matching every other overlay in the app.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Rotating a phone into the desktop layout would otherwise leave the drawer
  // "open" behind a panel that is now a plain column, so the next tap on the
  // trigger — invisible at this width — would appear to do nothing.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    if (desktop.matches) {
      onClose();
      return;
    }
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) onClose();
    };
    desktop.addEventListener('change', onChange);
    return () => desktop.removeEventListener('change', onChange);
  }, [open, onClose]);

  return (
    <>
      {/* Backdrop. `touch-none` rather than a body scroll lock: the dashboards
          scroll to the top when a tab is picked, and a lock that restores the
          old offset on release would drag the page straight back down. */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`lg:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] transition-opacity duration-300 ${
          open ? 'opacity-100 touch-none' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        aria-label={title}
        aria-hidden={!open ? undefined : false}
        className={`fixed inset-y-0 left-0 z-50 w-[86%] max-w-xs overflow-y-auto overscroll-contain
          bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl
          p-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] space-y-5 transition-transform duration-300 ease-out
          ${open ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 lg:sticky lg:top-[7.5rem] lg:z-auto lg:inset-auto
          lg:col-span-4 xl:col-span-3 lg:w-auto lg:max-w-none
          lg:max-h-[calc(100vh-9.5rem)] lg:rounded-3xl lg:border lg:shadow-sm lg:pb-4`}
      >
        {/* The drawer's own bar. On a phone there is no visible trigger left
            once the panel covers it, so it carries its own way out. */}
        <div className="lg:hidden flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-8 h-8 -mr-1 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </aside>
    </>
  );
};

interface PortalSidebarTriggerProps {
  onClick: () => void;
  /** Names the panel for screen readers, e.g. "Buildings & Portfolio Tools". */
  label: string;
  /** `dark` for the caretaker's gradient header, where the row is white on green. */
  tone?: 'default' | 'dark';
}

/**
 * Opens the drawer. An icon, not a labelled bar: it lives as the first item in
 * the portal header — the row directly under the site header — so the menu is
 * where a phone user reaches for it without spending a whole row on saying so.
 * Hidden from `lg`, where the panel is always on screen.
 */
export const PortalSidebarTrigger: React.FC<PortalSidebarTriggerProps> = ({ onClick, label, tone = 'default' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={`Open ${label}`}
    className={`lg:hidden w-9 h-9 rounded-xl flex items-center justify-center shrink-0 active:scale-95 transition-transform ${
      tone === 'dark'
        ? 'bg-white/15 text-white'
        : 'bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400'
    }`}
  >
    <PanelLeft className="w-4 h-4" />
  </button>
);
