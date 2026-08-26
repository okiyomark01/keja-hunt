import { Variants } from 'motion/react';

/**
 * Slide variants for image carousels.
 *
 * `direction` is +1 when advancing and -1 when going back, so the incoming
 * image always enters from the side the finger came from and the outgoing one
 * leaves the opposite way. That directional pairing is what makes a swipe read
 * as scrolling rather than as an abrupt swap.
 */
export const slideVariants: Variants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? '100%' : '-100%',
    opacity: 0,
  }),
  center: {
    x: '0%',
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? '-100%' : '100%',
    opacity: 0,
  }),
};

/**
 * Long enough to read as travel rather than a cut. The easing is a decelerating
 * curve — fast to start, settling at the end — which is how native mobile
 * carousels behave. Opacity trails slightly behind so the two frames never
 * both look fully solid mid-slide.
 */
export const slideTransition = {
  x: { type: 'tween' as const, duration: 0.38, ease: [0.32, 0.72, 0, 1] as const },
  opacity: { duration: 0.25 },
};
