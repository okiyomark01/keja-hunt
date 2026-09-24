import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { PortalTab } from '../../context/PortalTabsContext';

interface PortalLauncherProps {
  /** Names the group above the grid. */
  title?: string;
  tabs: PortalTab[];
  /**
   * The tab whose page the launcher is sitting on — dropped from the grid.
   *
   * A tile routing to the screen it is already on is a dead target, and the
   * launcher lives on the portal's landing tab, so that tab is always the one
   * to leave out.
   */
  excludeId?: string;
  onSelect: (id: string) => void;
}

/**
 * The portal's sections as a grid of tiles, rendered inside the portal's own
 * landing page.
 *
 * This is where a portal's navigation belongs on a phone. It used to live only
 * in the site header's menu sheet — a half-width column where every label was
 * clipped mid-word ("Website CM…", "Complaints & Enfo…"), so the one thing a
 * row had to do, say where it goes, was the thing it could not do. A tile is
 * wide enough for the whole label, a line of explanation under it, and a tap
 * target you do not have to aim at.
 *
 * Purely presentational: the portal owns the tab state and passes `onSelect`.
 */
export const PortalLauncher: React.FC<PortalLauncherProps> = ({
  title = 'Jump to',
  tabs,
  excludeId,
  onSelect,
}) => {
  const tiles = tabs.filter(t => t.id !== excludeId);
  if (tiles.length === 0) return null;
  const isSingle = tiles.length === 1;

  return (
    <section className="space-y-2.5">
      <h2 className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {title}
      </h2>

      {/* One tile gets the full width rather than half of it with a hole
          beside it — a lone card in a two-column grid reads as a row that
          failed to load its second item.

          `auto-rows-fr` for the rest, so a tile whose hint wraps to two lines
          does not leave its neighbour short. */}
      <div
        className={
          isSingle
            ? 'grid grid-cols-1'
            : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 auto-rows-fr gap-2.5 sm:gap-3'
        }
      >
        {tiles.map(({ id, label, Icon, badge, urgent, hint }) => {
          const badgePill = badge && (
            <span
              className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold leading-none ${
                urgent
                  ? 'bg-red-500/15 text-red-600 dark:bg-red-950/60 dark:text-red-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {badge}
            </span>
          );

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`group relative text-left p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900
                border border-slate-200 dark:border-slate-800
                shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-emerald-500/50
                active:translate-y-0 active:scale-[0.98]
                transition-all duration-150
                focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isSingle ? 'flex items-center gap-3' : 'flex flex-col gap-2'
                }`}
            >
              {/* Alone, the tile is a row: icon, then the words, then the
                  badge — stacking them would leave a full-width card mostly
                  empty above a line of text. In a grid it stacks, because at
                  half a phone's width a row has no room for both. */}
              {isSingle ? (
                <>
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-extrabold text-slate-900 dark:text-white leading-tight">
                      {label}
                    </span>
                    {hint && (
                      <span className="block mt-0.5 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {hint}
                      </span>
                    )}
                  </span>
                  {badgePill}
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-300 dark:text-slate-600 group-hover:text-emerald-500 transition-colors" />
                </>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    {badgePill}
                  </div>

                  <div className="min-w-0">
                    {/* The full label, on as many lines as it needs. Nothing
                        here is truncated: a tile that clips its own name is
                        the menu sheet again, only bigger. */}
                    <div className="text-[12px] sm:text-[13px] font-extrabold text-slate-900 dark:text-white leading-tight">
                      {label}
                    </div>
                    {hint && (
                      <div className="mt-1 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                        {hint}
                      </div>
                    )}
                  </div>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};
