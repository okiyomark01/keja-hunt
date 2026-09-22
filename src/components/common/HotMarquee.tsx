import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Flame } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isHotActive } from '../../utils/hotListing';

/** How long each promoted unit holds the slot before the next pops in. */
const ROTATE_MS = 4200;

/** Ease-out-expo: fast off the mark, long settle. Reads as deliberate. */
const SWAP_EASE = [0.16, 1, 0.3, 1] as const;

/**
 * The flash a line makes as it lands: full, dip, full.
 *
 * Every keyframe list here starts and ends at the element's resting value and
 * no `initial` prop is used, so a line that never animates — reduced motion, a
 * throttled background tab, a stalled frame loop — still renders fully legible
 * instead of being pinned invisible at a from-state.
 */
const BLINK_OPACITY = [1, 0.2, 0.85, 1];
const BLINK_TIMES = [0, 0.18, 0.34, 1];

/** Enter transition for one text line, offset so the lines cascade. */
const lineTransition = (delay: number) => ({
  opacity: { duration: 0.7, times: BLINK_TIMES, delay, ease: 'easeOut' as const },
  y: { duration: 0.55, ease: SWAP_EASE, delay },
  textShadow: { duration: 0.9, delay },
});

/**
 * The paid promotion slot on the hero: every unit with a live hot run
 * takes the slot in turn.
 *
 * The border is amber at partial opacity rather than solid `yellow-400`: at
 * full strength it read brighter than the hero behind it and pulled the eye
 * off the page. Dim enough to sit behind the content, warm enough to still
 * mark the slot as paid. The glow is toned to match.
 *
 * Only the changing text blinks — the card, its border and the badge hold
 * still. A whole panel flashing on a landing page is hard to look at, and the
 * eye is drawn by the one thing that actually changed.
 *
 * Nothing renders when no unit has a live slot: an empty promo rail is worse
 * than none, and slots lapse on their own.
 */
export const HotMarquee: React.FC = () => {
  const { properties, navigateToProperty } = useApp();
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const promoted = properties.filter(p => isHotActive(p));

  // Rotation restarts whenever the promoted set changes, so an approval that
  // lands while someone is on the page cannot leave the index out of range.
  useEffect(() => {
    setIndex(0);
  }, [promoted.length]);

  useEffect(() => {
    if (promoted.length < 2 || isPaused) return;
    const timer = window.setInterval(() => {
      setIndex(prev => (prev + 1) % promoted.length);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [promoted.length, isPaused]);

  if (promoted.length === 0) return null;

  const current = promoted[Math.min(index, promoted.length - 1)];

  return (
    <div className="mt-2 sm:mt-6 flex justify-center relative z-10">
      <div className="relative w-full max-w-xl">
        <button
          type="button"
          onClick={() => navigateToProperty(current.id)}
          // Hovering holds the current unit so it can actually be read and
          // clicked; moving away resumes the rotation.
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onFocus={() => setIsPaused(true)}
          onBlur={() => setIsPaused(false)}
          // overflow-hidden so the timer bar is clipped by the rounded corners
          // instead of running straight past them.
          className="relative w-full p-2 pr-3 rounded-2xl overflow-hidden border-2 border-amber-500/55 flex items-center gap-3.5 bg-slate-900/95 text-white cursor-pointer hover:border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.16)] hover:shadow-[0_0_20px_rgba(245,158,11,0.34)] transition-all duration-300 text-left"
        >
          {/* Landscape rather than square: listing photos are shot wide, so a
              square crop threw away the frame and left the card's right half
              empty. The thumbnail settles from a slight over-scale so the swap
              reads as one movement with the text rather than a separate fade. */}
          <div className="w-24 sm:w-28 h-12 sm:h-[52px] rounded-lg overflow-hidden shrink-0 bg-slate-800">
            <motion.img
              key={`${current.id}-img`}
              animate={{ opacity: [0.35, 1], scale: [1.12, 1] }}
              transition={{ duration: 0.55, ease: SWAP_EASE }}
              src={current.images[0]}
              alt={current.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-slate-950 font-black text-[10px] uppercase flex items-center gap-1 shrink-0">
                <Flame className="w-3 h-3" />
                <span>Hot Deal</span>
              </span>

              {/* Each line blinks and rises on its own short delay, so the
                  three read top-to-bottom instead of all snapping at once. */}
              <motion.span
                key={`${current.id}-area`}
                animate={{ opacity: BLINK_OPACITY, y: [7, 0] }}
                transition={lineTransition(0)}
                className="text-xs text-slate-300 font-semibold truncate leading-tight"
              >
                {current.location.area}
              </motion.span>
            </div>

            <motion.h4
              key={`${current.id}-title`}
              animate={{
                opacity: BLINK_OPACITY,
                y: [9, 0],
                // Glow decays as the line settles, so the flash carries colour
                // rather than being a bare opacity flicker.
                textShadow: ['0 0 14px rgba(52,211,153,0.9)', '0 0 0 rgba(52,211,153,0)'],
              }}
              transition={lineTransition(0.06)}
              className="text-sm font-extrabold text-white truncate leading-tight mt-0.5"
            >
              {current.title}
            </motion.h4>

            <motion.div
              key={`${current.id}-price`}
              animate={{
                opacity: BLINK_OPACITY,
                y: [9, 0],
                textShadow: ['0 0 12px rgba(52,211,153,0.95)', '0 0 0 rgba(52,211,153,0)'],
              }}
              transition={lineTransition(0.12)}
              className="text-xs sm:text-sm text-emerald-400 font-black leading-tight mt-0.5"
            >
              KSh {current.priceKsh.toLocaleString()} / mo
            </motion.div>
          </div>

          <motion.div
            key={`${current.id}-arrow`}
            animate={{ opacity: [0.4, 1], x: [-5, 0] }}
            transition={{ duration: 0.4, ease: SWAP_EASE, delay: 0.14 }}
            // A ringed chip rather than a bare glyph: at this card width a lone
            // arrow left the right edge reading as unused space.
            className="shrink-0 grid place-items-center w-8 h-8 rounded-full bg-emerald-400/10 ring-1 ring-emerald-400/30"
          >
            <ArrowRight className="w-4 h-4 text-emerald-400" />
          </motion.div>

          {/* Countdown to the next unit. Freezes with the rotation on hover,
              so the pause is visible rather than just felt. */}
          {promoted.length > 1 && (
            <span
              key={`${current.id}-progress`}
              aria-hidden
              data-paused={isPaused}
              className="marquee-progress absolute bottom-0 left-0 right-0 h-0.5 origin-left bg-emerald-400/70"
            />
          )}
        </button>

        {/* Position dots, so it reads as a rotating queue rather than a glitch */}
        {promoted.length > 1 && (
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
            {promoted.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setIndex(i)}
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
                aria-label={`Show promoted listing ${i + 1} of ${promoted.length}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-4 bg-emerald-400' : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
