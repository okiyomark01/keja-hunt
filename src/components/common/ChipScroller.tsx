import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface ChipItem {
  id: string;
  label: string;
}

interface ChipScrollerProps {
  items: ChipItem[];
  onSelect: (label: string) => void;
  className?: string;
  ariaLabel: string;
  /**
   * 'vivid' paints each chip with its own colour from the palette below, so a
   * long row of place names reads as a lively strip instead of grey text.
   */
  variant?: 'muted' | 'vivid';
  /**
   * Shifts where a vivid row starts in the palette, so two stacked rows don't
   * line up the same colour in the same column.
   */
  colorOffset?: number;
}

/**
 * Tailwind only ships classes it can see as whole strings, so these are spelled
 * out rather than built from an index at runtime.
 */
const VIVID_CHIP_CLASSES = [
  'border-emerald-500/60 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/25 hover:text-emerald-200 hover:border-emerald-400/80 hover:shadow-emerald-500/20',
  'border-sky-500/60 bg-sky-500/10 text-sky-300 hover:bg-sky-500/25 hover:text-sky-200 hover:border-sky-400/80 hover:shadow-sky-500/20',
  'border-amber-500/60 bg-amber-500/10 text-amber-300 hover:bg-amber-500/25 hover:text-amber-200 hover:border-amber-400/80 hover:shadow-amber-500/20',
  'border-fuchsia-500/60 bg-fuchsia-500/10 text-fuchsia-300 hover:bg-fuchsia-500/25 hover:text-fuchsia-200 hover:border-fuchsia-400/80 hover:shadow-fuchsia-500/20',
  'border-cyan-500/60 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/25 hover:text-cyan-200 hover:border-cyan-400/80 hover:shadow-cyan-500/20',
  'border-rose-500/60 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25 hover:text-rose-200 hover:border-rose-400/80 hover:shadow-rose-500/20',
  'border-violet-500/60 bg-violet-500/10 text-violet-300 hover:bg-violet-500/25 hover:text-violet-200 hover:border-violet-400/80 hover:shadow-violet-500/20',
  'border-lime-500/60 bg-lime-500/10 text-lime-300 hover:bg-lime-500/25 hover:text-lime-200 hover:border-lime-400/80 hover:shadow-lime-500/20',
];

const MUTED_CHIP_CLASSES =
  'border-slate-700 bg-slate-950/60 text-slate-200 hover:border-emerald-500 hover:text-emerald-400';

/**
 * A single non-wrapping row of chips. Swipeable everywhere, and backed by arrow
 * buttons at every width, which only appear when there is actually somewhere to
 * scroll in that direction.
 *
 * The arrows used to be desktop-only, on the reasoning that a touch screen can
 * simply swipe. What that missed is discoverability: a row that ends flush at
 * the edge of a phone gives no sign it continues, so the chips past the fold
 * were never found. The arrow is the affordance, not just the mechanism.
 */
export const ChipScroller: React.FC<ChipScrollerProps> = ({
  items,
  onSelect,
  className = '',
  ariaLabel,
  variant = 'muted',
  colorOffset = 0,
}) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    // A pixel of slack keeps the arrow from flickering on fractional scroll positions.
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    syncArrows();
    const el = scrollerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncArrows);
    observer.observe(el);
    return () => observer.disconnect();
  }, [syncArrows, items]);

  const animationRef = useRef<number | null>(null);

  /**
   * Native `behavior: 'smooth'` picks its own duration from the distance, which
   * reads as a lurch on a long row. This animates a fixed distance over a fixed
   * time instead, so every arrow press feels the same.
   */
  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;

    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);

    const step = Math.max(140, Math.min(el.clientWidth * 0.4, 320));
    const from = el.scrollLeft;
    const target = Math.max(
      0,
      Math.min(from + direction * step, el.scrollWidth - el.clientWidth)
    );
    const distance = target - from;
    if (distance === 0) return;

    const DURATION = 520;
    const easeInOutQuad = (t: number) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const progress = Math.min((now - startTime) / DURATION, 1);
      el.scrollLeft = from + distance * easeInOutQuad(progress);

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(tick);
      } else {
        animationRef.current = null;
        syncArrows();
      }
    };

    animationRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
  }, []);

  return (
    <div className={`relative ${className}`}>
      {canScrollLeft && (
        <>
          <div className="block pointer-events-none absolute left-0 inset-y-0 w-8 sm:w-10 bg-gradient-to-r from-slate-900 to-transparent z-10" />
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label="Scroll left"
            className="flex absolute left-0 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full items-center justify-center bg-slate-800 border border-slate-700 text-slate-200 hover:border-emerald-500 hover:text-emerald-400 transition-colors shadow-md"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </>
      )}

      <div
        ref={scrollerRef}
        onScroll={syncArrows}
        role="group"
        aria-label={ariaLabel}
        className="flex flex-nowrap gap-2 overflow-x-auto no-scrollbar"
      >
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.label)}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full border text-xs transition-all duration-200 ${
              variant === 'vivid'
                ? `font-bold tracking-tight shadow-sm hover:shadow-md hover:-translate-y-0.5 ${
                    VIVID_CHIP_CLASSES[(idx + colorOffset) % VIVID_CHIP_CLASSES.length]
                  }`
                : `font-medium ${MUTED_CHIP_CLASSES}`
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {canScrollRight && (
        <>
          <div className="block pointer-events-none absolute right-0 inset-y-0 w-8 sm:w-10 bg-gradient-to-l from-slate-900 to-transparent z-10" />
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Scroll right"
            className="flex absolute right-0 top-1/2 -translate-y-1/2 z-20 w-7 h-7 rounded-full items-center justify-center bg-slate-800 border border-slate-700 text-slate-200 hover:border-emerald-500 hover:text-emerald-400 transition-colors shadow-md"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </>
      )}
    </div>
  );
};
