import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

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
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const isHero = variant === 'hero';
  const selected = options.find(o => o.value === value);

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
  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const active = listRef.current.querySelector('[data-selected="true"]');
    if (active instanceof HTMLElement) {
      listRef.current.scrollTop = Math.max(0, active.offsetTop - 40);
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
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
            !selected && placeholder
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
          <ul
            ref={listRef}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-[15rem] overflow-y-auto"
          >
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected}
                    onClick={() => {
                      onChange(option.value);
                      setIsOpen(false);
                    }}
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
