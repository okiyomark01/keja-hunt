import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';
import { PropertyHouseUnit } from '../../types';

type UnitStatus = PropertyHouseUnit['status'];

interface UnitStatusSelectProps {
  value: UnitStatus;
  onChange: (status: UnitStatus) => void;
  className?: string;
}

/**
 * Status colours, kept in one place so the closed pill and the open list agree.
 * `dot` is the swatch in the list; `pill` styles the control itself.
 */
const STATUS_STYLES: Record<UnitStatus, { pill: string; dot: string }> = {
  'Occupied': {
    pill: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
    dot: 'bg-emerald-500',
  },
  'Vacant - Ready for Viewing': {
    pill: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500',
  },
  'Cleaning in Progress': {
    pill: 'bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border-sky-300 dark:border-sky-800',
    dot: 'bg-sky-500',
  },
  'Maintenance / Repairs': {
    pill: 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800',
    dot: 'bg-rose-500',
  },
};

const STATUSES = Object.keys(STATUS_STYLES) as UnitStatus[];

/**
 * A native <select> hands the option list to the operating system, which draws
 * it with square corners and its own fonts — nothing CSS can reach. This is a
 * listbox instead, so the open panel matches the rest of the app: rounded,
 * shadowed, colour-coded, and it animates.
 */
export const UnitStatusSelect: React.FC<UnitStatusSelectProps> = ({
  value,
  onChange,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const style = STATUS_STYLES[value];

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={(e) => {
          // Unit rows sit inside clickable cards on some screens.
          e.stopPropagation();
          setIsOpen(open => !open);
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Unit status: ${value}`}
        className={`w-full px-3 py-1.5 rounded-full border text-[11px] font-extrabold flex items-center justify-between gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 ${style.pill}`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
          <span className="truncate">{value}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="absolute top-full right-0 mt-1.5 z-50 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-1.5"
          >
            <ul role="listbox" aria-label="Unit status">
              {STATUSES.map(status => {
                const isSelected = status === value;
                const s = STATUS_STYLES[status];
                return (
                  <li key={status}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange(status);
                        setIsOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-[11px] font-bold text-left transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-white' : s.dot}`} />
                        <span className="truncate">{status}</span>
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
