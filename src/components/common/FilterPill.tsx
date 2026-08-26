import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';

interface FilterPillProps {
  /** Shown on the pill. Should read as the current value once one is set. */
  label: string;
  /** Draws the pill in its active state and shows the dot. */
  isActive?: boolean;
  icon?: LucideIcon;
  /** Hidden when the pill opens a panel rather than a value list. */
  showChevron?: boolean;
  /** Panel contents. Receives `close` so a choice can dismiss the popover. */
  children: (close: () => void) => React.ReactNode;
  /** Panel width. Wide panels align to their right edge near the row's end. */
  panelClassName?: string;
  align?: 'left' | 'right';
}

/**
 * A filter chip that drops a panel beneath itself.
 *
 * The panel is absolutely positioned inside the pill rather than portalled, so
 * the filter row must not clip it — the row scrolls horizontally on phones and
 * `overflow-x-auto` would cut the panel off. The row therefore switches to
 * wrapping rather than scrolling once panels are in play.
 */
export const FilterPill: React.FC<FilterPillProps> = ({
  label,
  isActive = false,
  icon: Icon,
  showChevron = true,
  children,
  panelClassName = 'w-64',
  align = 'left',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen(open => !open)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={`h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
          isActive
            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
        }`}
      >
        {Icon && <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
        <span>{label}</span>
        {/* The dot repeats the active state for anyone who cannot separate the
            two border colours. */}
        {isActive && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
        {showChevron && (
          <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          className={`absolute top-full mt-2 z-50 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-3 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${panelClassName}`}
        >
          {children(() => setIsOpen(false))}
        </div>
      )}
    </div>
  );
};

/** A single choice inside a pill panel. */
export const FilterOption: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
}> = ({ label, selected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left px-3 h-9 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between gap-2 ${
      selected
        ? 'bg-emerald-600 text-white'
        : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800'
    }`}
  >
    <span className="truncate">{label}</span>
  </button>
);
