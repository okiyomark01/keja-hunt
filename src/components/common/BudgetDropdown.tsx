import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Wallet } from 'lucide-react';

export interface BudgetOption {
  value: number;
  label: string;
}

export const BUDGET_OPTIONS: BudgetOption[] = [
  { value: 300000, label: 'Any Budget (Up to 300k)' },
  { value: 2500, label: 'Under KSh 2,500' },
  { value: 3000, label: 'Under KSh 3,000' },
  { value: 4000, label: 'Under KSh 4,000' },
  { value: 5000, label: 'Under KSh 5,000' },
  { value: 6000, label: 'Under KSh 6,000' },
  { value: 6500, label: 'Under KSh 6,500' },
  { value: 7000, label: 'Under KSh 7,000' },
  { value: 7500, label: 'Under KSh 7,500' },
  { value: 8000, label: 'Under KSh 8,000' },
  { value: 9000, label: 'Under KSh 9,000' },
  { value: 10000, label: 'Under KSh 10,000' },
  { value: 15000, label: 'Under KSh 15,000' },
  { value: 20000, label: 'Under KSh 20,000' },
  { value: 30000, label: 'Under KSh 30,000' },
  { value: 50000, label: 'Under KSh 50,000' },
  { value: 75000, label: 'Under KSh 75,000' },
  { value: 100000, label: 'Under KSh 100,000' },
  { value: 150000, label: 'Under KSh 150,000' },
  { value: 200000, label: 'Under KSh 200,000' }
];

interface BudgetDropdownProps {
  value: number;
  onChange: (val: number) => void;
  className?: string;
  variant?: 'hero' | 'sidebar';
  /** Field name shown above the value, inside the control. */
  label?: string;
  /**
   * Shrinks the closed control on phones — tighter padding, no wallet icon,
   * an abbreviated amount — so it can share a row. `sm` and up are unchanged.
   */
  compact?: boolean;
  /** Field name used in place of `label` on phones when `compact` is set. */
  shortLabel?: string;
  /** Edge the open panel hangs from on phones in `compact` mode. */
  menuAlign?: 'left' | 'right';
  /**
   * Shown in muted type while `value` is 0 — the unset state, so the field
   * reads as something to fill in rather than an amount already chosen.
   * Without it a 0 would render as "Under KSh 0".
   */
  placeholder?: string;
  /** Placeholder used on phones when `compact` is set. */
  shortPlaceholder?: string;
}

export const BudgetDropdown: React.FC<BudgetDropdownProps> = ({
  value,
  onChange,
  className = '',
  variant = 'hero',
  label,
  compact = false,
  shortLabel,
  menuAlign = 'left',
  placeholder,
  shortPlaceholder
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [typedText, setTypedText] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // 0 is "nothing chosen yet" and 300000 is "any budget"; neither belongs in
  // the text box as a number to edit.
  const isUnset = value <= 0;

  useEffect(() => {
    if (!isFocused) {
      setTypedText(value >= 300000 || value <= 0 ? '' : value.toString());
    }
  }, [value, isFocused]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    setTypedText(rawVal);
    const cleaned = rawVal.replace(/[^0-9]/g, '');
    if (cleaned === '') {
      // A field that started empty goes back to empty, so the placeholder
      // returns; elsewhere an emptied box has always meant "any budget".
      onChange(placeholder !== undefined ? 0 : 300000);
    } else {
      const num = parseInt(cleaned, 10);
      if (!isNaN(num)) {
        onChange(num);
      }
    }
  };

  const handleSelectPreset = (val: number) => {
    onChange(val);
    setTypedText(val >= 300000 ? '' : val.toString());
    setIsOpen(false);
    setIsFocused(false);
  };

  const isHero = variant === 'hero';

  // Label display when not editing
  const displayLabel = isUnset && placeholder
    ? placeholder
    : value >= 300000
      ? 'Any Budget (Up to 300k)'
      : `Under KSh ${value.toLocaleString()}`;

  // "Under KSh 70,000" cannot fit a third of a phone screen; "70k" can.
  const shortDisplayLabel = isUnset && placeholder
    ? (shortPlaceholder ?? placeholder)
    : value >= 300000
      ? 'Any'
      : `${value % 1000 === 0 ? value / 1000 : (value / 1000).toFixed(1)}k`;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Input / Display Control */}
      <div
        onClick={() => {
          inputRef.current?.focus();
          setIsFocused(true);
          setIsOpen(true);
        }}
        className={`w-full rounded-xl flex items-center transition-all text-left focus-within:ring-2 focus-within:ring-emerald-500/50 cursor-text ${
          compact
            ? 'h-full px-2 py-1 gap-1.5 rounded-lg sm:rounded-xl sm:px-3.5 sm:py-2 sm:gap-2.5'
            : 'px-3.5 py-2 gap-2.5'
        } ${
          isHero
            ? 'bg-slate-950/80 border border-sky-500/70 text-white hover:border-sky-400'
            : 'bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-emerald-500'
        }`}
      >
        <Wallet className={`w-4 h-4 text-emerald-400 shrink-0 ${compact ? 'hidden sm:block' : ''}`} />

        <div className="flex-1 min-w-0">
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

          {isFocused ? (
            <div className="flex items-center min-w-0">
              <span className={`text-slate-400 mr-1 select-none font-semibold text-[13px] ${
                compact ? 'hidden sm:inline' : ''
              }`}>KSh</span>
              <input
                ref={inputRef}
                type="text"
                value={typedText}
                onChange={handleInputChange}
                onFocus={() => {
                  setIsFocused(true);
                  setIsOpen(true);
                }}
                placeholder={compact ? 'e.g. 15000' : 'Type amount e.g. 15000'}
                className={`w-full bg-transparent focus:outline-none font-semibold ${
                  compact
                    ? 'text-[16px] leading-[1.15rem] sm:text-[13px] sm:leading-tight'
                    : 'text-[13px] leading-tight'
                } ${
                  isHero ? 'text-white placeholder-slate-500' : 'text-slate-900 dark:text-white placeholder-slate-400'
                }`}
              />
            </div>
          ) : (
            <span className={`block font-semibold truncate ${
              compact
                ? 'text-[11px] leading-[1.15rem] sm:text-[13px] sm:leading-tight'
                : 'text-[13px] leading-tight'
            } ${
              isUnset && placeholder
                ? (isHero ? 'text-slate-500' : 'text-slate-400 dark:text-slate-500')
                : ''
            }`}>
              {compact ? (
                <>
                  <span className="sm:hidden">{shortDisplayLabel}</span>
                  <span className="hidden sm:inline">{displayLabel}</span>
                </>
              ) : displayLabel}
            </span>
          )}
        </div>

        <div className={`flex items-center gap-1 shrink-0 ${compact ? 'ml-0 sm:ml-1' : 'ml-1'}`}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            className={`hover:text-emerald-400 text-slate-400 transition-colors ${compact ? 'p-0 sm:p-1' : 'p-1'}`}
            title="Toggle presets"
          >
            <ChevronDown
              className={`transition-transform duration-200 ${
                compact ? 'w-3.5 h-3.5 sm:w-4 sm:h-4' : 'w-4 h-4'
              } ${
                isOpen ? 'rotate-180 text-emerald-400' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Dropdown Menu with Custom Input & Quick Presets */}
      {isOpen && (
        <div
          className={`absolute top-full mt-1.5 rounded-2xl shadow-2xl z-[100] p-2 space-y-1 border text-xs ${
            compact
              ? menuAlign === 'right'
                ? 'right-0 w-[15rem] sm:left-0 sm:w-auto'
                : 'left-0 w-[15rem] sm:right-0 sm:w-auto'
              : 'left-0 right-0'
          } ${
            isHero
              ? 'bg-slate-900 border-slate-700 text-white shadow-emerald-950/50'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-xl'
          }`}
        >
          {/* Quick Custom Input bar inside dropdown */}
          <div className="p-2 bg-slate-800/50 dark:bg-slate-800/80 rounded-xl mb-1.5 border border-slate-700/50 space-y-1">
            <label className="text-[10px] font-bold tracking-wider text-amber-400 uppercase block">
              Custom Max Rent (KSh)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-semibold">KSh</span>
                <input
                  type="number"
                  value={value >= 300000 || value <= 0 ? '' : value}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    onChange(isNaN(val) ? (placeholder !== undefined ? 0 : 300000) : val);
                  }}
                  placeholder="e.g. 18500"
                  className={`w-full pl-10 pr-2 py-1.5 rounded-lg border text-[16px] sm:text-xs font-bold focus:outline-none focus:border-emerald-500 ${
                    isHero
                      ? 'bg-slate-950 border-slate-700 text-white'
                      : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  setIsFocused(false);
                }}
                className="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg text-xs hover:bg-emerald-700 transition-colors"
              >
                Set
              </button>
            </div>
          </div>

          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 pt-1">
            Or Choose Preset:
          </div>

          <div className="max-h-[15rem] overflow-y-auto">
            {BUDGET_OPTIONS.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleSelectPreset(option.value)}
                className={`w-full h-10 text-left px-3 rounded-xl flex items-center justify-between font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-600 text-white font-bold'
                    : isHero
                    ? 'hover:bg-slate-800 text-slate-200'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>{option.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

