import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Search, CornerDownLeft } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  /** Shown in the closed control on phones when `compact` is set. */
  short?: string;
}

interface SelectDropdownProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /**
   * Shown in muted type when `value` matches no option — an empty control the
   * visitor has to fill in, rather than a pre-made choice they might not notice
   * they are accepting.
   */
  placeholder?: string;
  /** Placeholder used on phones when `compact` is set. */
  shortPlaceholder?: string;
  /** Icon rendered inside the control, ahead of the label. */
  icon?: React.ReactNode;
  /** Field name shown above the value, inside the control. */
  label?: string;
  variant?: 'hero' | 'sidebar';
  ariaLabel: string;
  className?: string;
  /**
   * Shrinks the closed control on phones — tighter padding, no leading icon,
   * smaller type — so three of these fit on one row. Above `sm` it renders
   * exactly as it does without the flag.
   */
  compact?: boolean;
  /** Field name used in place of `label` on phones when `compact` is set. */
  shortLabel?: string;
  /**
   * Which edge the open panel hangs from on phones in `compact` mode, where it
   * is wider than its own column. Use 'right' for the last field in a row so
   * the list cannot run off screen.
   */
  menuAlign?: 'left' | 'right';
  /**
   * Puts a filter box at the top of the open panel.
   *
   * Worth it once a list stops being scannable — the area field carries 166
   * options, and finding one meant scrolling six rows at a time.
   */
  searchable?: boolean;
  /**
   * Lets the typed text be chosen even when it matches no option.
   *
   * The lists here are not closed sets. Nairobi has more estates than any
   * taxonomy will hold, and somebody whose area is missing was previously told
   * only that it was not on the menu. Committing the raw text hands it to the
   * filter, which finds nothing and says so on a screen built for exactly that
   * — with "show everything nearby" to fall back on. That is a better answer
   * than no way to ask the question.
   *
   * Requires `searchable`; there is nowhere to type without it.
   */
  allowCustom?: boolean;
  /** Placeholder for the filter box. Defaults to a generic "Search…". */
  searchPlaceholder?: string;
}

/**
 * Replaces a native <select>, which hands the browser control over where the
 * list opens and how tall it is. This always drops downwards and shows exactly
 * six options before scrolling, on every platform.
 *
 * The six-option height is the scroller's `max-h-[15rem]`: options are a fixed
 * `h-10` (2.5rem) with no gaps, so 6 x 2.5rem = 15rem lands on an exact row
 * boundary and the seventh peeks in as a scroll cue. Padding lives on the panel
 * rather than the scroller so it cannot eat into that measurement.
 */
export const SelectDropdown: React.FC<SelectDropdownProps> = ({
  value,
  options,
  onChange,
  placeholder,
  shortPlaceholder,
  icon,
  label,
  variant = 'hero',
  ariaLabel,
  className = '',
  compact = false,
  shortLabel,
  menuAlign = 'left',
  searchable = false,
  allowCustom = false,
  searchPlaceholder,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isHero = variant === 'hero';
  const selected = options.find(o => o.value === value);

  /**
   * A value typed rather than picked. Without this the control falls back to
   * its placeholder whenever `value` matches no option — so a visitor who
   * typed their own area would watch it vanish from the closed field and
   * reasonably conclude it had not been accepted.
   */
  const customValue = !selected && value ? value : null;

  const needle = query.trim().toLowerCase();
  const matches = needle
    ? options.filter(o =>
        o.label.toLowerCase().includes(needle) ||
        o.value.toLowerCase().includes(needle) ||
        (o.short?.toLowerCase().includes(needle) ?? false))
    : options;

  // An exact hit means the list already offers it, so the "use what I typed"
  // row would be a second button doing the same thing.
  const hasExact = options.some(
    o => o.label.toLowerCase() === needle || o.value.toLowerCase() === needle
  );
  const showCustomRow = allowCustom && needle.length > 0 && !hasExact;

  const commit = (next: string) => {
    onChange(next);
    setIsOpen(false);
    /*
     * Focus goes back to the field it came from. Closing the panel unmounts
     * whatever held focus, which otherwise drops it on <body> — and from there
     * a keyboard visitor has to tab in from the top of the page again to reach
     * the next field. Landing on the trigger means the next Tab is the next
     * filter along, which is the order somebody filling this in is working in.
     */
    triggerRef.current?.focus();
  };

  /*
   * Enter picks a value. It does not run the search.
   *
   * This panel usually sits inside the hero's <form>, whose submit button is
   * the magnifying glass — so an Enter that reaches the form submits it, and
   * choosing an area would fire the search before the visitor had said
   * anything about type or budget. Enter here means "yes, that one", and the
   * search waits for the button.
   *
   * Both calls are needed and they do different jobs: preventDefault stops the
   * browser's implicit form submission, and stopPropagation keeps the keypress
   * from reaching any handler the surrounding page has on the form. Answering
   * one and not the other leaves the other route open.
   */
  const handleSearchKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();

    /*
     * An empty box means nothing has been chosen, so Enter must not choose.
     * It used to commit `matches[0]` — and with no query every option matches,
     * so pressing Enter on an untouched field silently selected whatever
     * happened to sort first. A filter nobody set is the worst kind.
     */
    if (!needle) return;

    if (matches.length > 0) commit(matches[0].value);
    else if (showCustomRow) commit(query.trim());
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  // Opening on a long list should land on the current choice, not the top.
  // Skipped while filtering: the results are a short list of their own, and
  // scrolling it to wherever the old selection sits hides the top match.
  useEffect(() => {
    if (!isOpen || !listRef.current || needle) return;
    const active = listRef.current.querySelector('[data-selected="true"]');
    if (active instanceof HTMLElement) {
      listRef.current.scrollTop = Math.max(0, active.offsetTop - 40);
    }
  }, [isOpen, needle]);

  /*
   * The filter box starts empty every time and takes focus on open.
   *
   * Keeping the last query would mean reopening the field to a filtered list
   * with no obvious reason for the missing options. Focusing is what makes
   * this typable without a second tap — the point of the feature.
   */
  useEffect(() => {
    if (!isOpen) { setQuery(''); return; }
    if (searchable) inputRef.current?.focus();
  }, [isOpen, searchable]);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(open => !open)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        className={`w-full rounded-xl flex items-center text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 ${
          compact
            ? 'h-full px-2 py-1 gap-1.5 rounded-lg sm:rounded-xl sm:px-3.5 sm:py-2 sm:gap-2.5'
            : 'px-3.5 py-2 gap-2.5'
        } ${
          isHero
            ? 'bg-slate-950/80 border border-sky-500/70 text-white hover:border-sky-400'
            : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-500'
        }`}
      >
        {icon && (compact
          ? <span className="hidden sm:flex items-center shrink-0">{icon}</span>
          : icon)}
        <span className="flex-1 min-w-0">
          {label && (
            <span
              className={`block text-[9px] font-semibold uppercase tracking-[0.14em] leading-none truncate ${
                compact ? 'mb-px sm:mb-0.5' : 'mb-0.5'
              } ${
                isHero ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {compact && shortLabel ? (
                <>
                  <span className="sm:hidden">{shortLabel}</span>
                  <span className="hidden sm:inline">{label}</span>
                </>
              ) : label}
            </span>
          )}
          <span className={`block font-semibold truncate leading-tight ${
            compact ? 'text-[11px] sm:text-[13px]' : 'text-[13px]'
          } ${
            !selected && !customValue && placeholder
              ? (isHero ? 'text-slate-500' : 'text-slate-400 dark:text-slate-500')
              : ''
          }`}>
            {selected ? (
              compact && selected.short ? (
                <>
                  <span className="sm:hidden">{selected.short}</span>
                  <span className="hidden sm:inline">{selected.label}</span>
                </>
              ) : selected.label
            ) : customValue ? (
              customValue
            ) : (
              compact && shortPlaceholder ? (
                <>
                  <span className="sm:hidden">{shortPlaceholder}</span>
                  <span className="hidden sm:inline">{placeholder}</span>
                </>
              ) : (placeholder ?? '')
            )}
          </span>
        </span>
        <ChevronDown
          className={`shrink-0 transition-transform duration-200 ${
            compact ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'
          } ${
            isOpen ? 'rotate-180 text-emerald-400' : 'text-slate-400'
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute top-full mt-1.5 z-[100] rounded-2xl border shadow-2xl p-1.5 ${
            compact
              ? menuAlign === 'right'
                ? 'right-0 w-[13rem] sm:left-0 sm:w-auto'
                : 'left-0 w-[13rem] sm:right-0 sm:w-auto'
              : 'left-0 right-0'
          } ${
            isHero
              ? 'bg-slate-900 border-slate-700 text-white'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
          }`}
        >
          {searchable && (
            <div className={`relative mb-1.5 ${isHero ? '' : ''}`}>
              <Search className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${
                isHero ? 'text-slate-500' : 'text-slate-400'
              }`} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleSearchKey}
                placeholder={searchPlaceholder ?? 'Search…'}
                aria-label={`Search ${ariaLabel}`}
                /*
                 * 13px and medium, against the 16px semibold this started at.
                 *
                 * The 16px was an iOS guard, not a choice — Safari zooms the
                 * whole page when a focused input is under 16px, and this one
                 * sits in an absolutely positioned panel that the zoom drags
                 * off screen. It is given up deliberately: at 16px semibold
                 * the query was set larger and heavier than the options it
                 * filters, so the thing being typed shouted over the list it
                 * was meant to be searching.
                 *
                 * Android Chrome does not do this, which is most of the phones
                 * here. If it needs reverting for iOS, `text-base sm:text-xs`
                 * is the line that was here.
                 */
                className={`w-full h-9 pl-8 pr-2.5 rounded-xl text-[13px] sm:text-xs font-medium outline-none transition-colors ${
                  isHero
                    ? 'bg-slate-950 border border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500'
                    : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-emerald-500'
                }`}
              />
            </div>
          )}

          <ul
            ref={listRef}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-[15rem] overflow-y-auto"
          >
            {/*
              * The escape hatch, first in the list rather than last.
              *
              * It appears exactly when the filter has found nothing or nothing
              * exact, which is the moment somebody is deciding whether this
              * field can take their answer at all. At the bottom of a scrolled
              * list it would be below the fold precisely when it is needed.
              */}
            {showCustomRow && (
              <li>
                <button
                  type="button"
                  onClick={() => commit(query.trim())}
                  className={`w-full h-10 px-3 rounded-xl flex items-center justify-between gap-2 text-xs font-semibold text-left transition-colors ${
                    isHero
                      ? 'text-emerald-400 hover:bg-slate-800'
                      : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">Use “{query.trim()}”</span>
                  <CornerDownLeft className="w-3.5 h-3.5 shrink-0 opacity-70" />
                </button>
              </li>
            )}

            {matches.length === 0 && !showCustomRow && (
              <li className={`h-10 px-3 flex items-center text-xs font-semibold ${
                isHero ? 'text-slate-500' : 'text-slate-400'
              }`}>
                Nothing matches “{query.trim()}”
              </li>
            )}

            {matches.map((option) => {
              const isSelected = option.value === value;
              return (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected}
                    onClick={() => commit(option.value)}
                    className={`w-full h-10 px-3 rounded-xl flex items-center justify-between gap-2 text-xs font-semibold text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : isHero
                          ? 'text-slate-200 hover:bg-slate-800 hover:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-700 dark:hover:text-emerald-400'
                    }`}
                  >
                    <span className="truncate">{option.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
