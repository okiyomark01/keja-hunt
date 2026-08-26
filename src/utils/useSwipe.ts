// Aliased so the React synthetic event is never confused with the DOM's global
// TouchEvent, which has a different shape.
import { useRef, type TouchEvent as ReactTouchEvent } from 'react';

/** Horizontal travel required before a touch counts as a swipe. */
const SWIPE_THRESHOLD_PX = 40;

/**
 * If the finger moved this far vertically, treat it as the user scrolling the
 * page rather than swiping the carousel. Without this, any slightly-diagonal
 * scroll over an image would flick it to the next slide.
 */
const VERTICAL_TOLERANCE_PX = 60;

/**
 * Touch swipe handlers for image carousels.
 *
 * Deliberately does not call preventDefault, so vertical page scrolling
 * continues to work normally when the finger starts on an image.
 *
 * `swiped` is exposed so the surrounding element can suppress the click that
 * browsers still synthesise after a touch gesture — otherwise swiping a card's
 * image would also navigate to that card's page.
 */
export const useSwipe = (onSwipeLeft: () => void, onSwipeRight: () => void) => {
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const onTouchStart = (e: ReactTouchEvent) => {
    const t = e.touches[0];
    start.current = { x: t.clientX, y: t.clientY };
    swiped.current = false;
  };

  const onTouchEnd = (e: ReactTouchEvent) => {
    if (!start.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.current.x;
    const dy = t.clientY - start.current.y;
    start.current = null;

    if (Math.abs(dy) > VERTICAL_TOLERANCE_PX) return;
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;

    swiped.current = true;
    if (dx < 0) {
      onSwipeLeft();
    } else {
      onSwipeRight();
    }
  };

  return { handlers: { onTouchStart, onTouchEnd }, swiped };
};
