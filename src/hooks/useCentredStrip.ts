import { useEffect, useRef } from 'react';

/** Distance under which a correction is not worth animating. */
const SNAP_PX = 1;
/** Long enough to read as movement, short enough not to be waited on. */
const DURATION_MS = 380;

/** Fast out of the gate, settling at the end. `1 - (1 - t)^3`. */
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);

/**
 * Keeps the selected item of a horizontally scrolling strip in the middle.
 *
 * A row of chips wider than the screen has the same problem whichever screen
 * it is on: picking the last one you can see leaves it hard against the edge,
 * with the rest of the list off screen in both directions and nothing to say
 * which way to swipe. Centring the selection answers that — and on arrival it
 * shows what sits either side of where you are.
 *
 * The scroll is animated here rather than handed to `scrollTo({behavior:
 * 'smooth'})`. The native easing is fixed, its duration grows with the
 * distance — a long strip crawls — and it cannot be interrupted, so a second
 * tap during the first tap's glide queues up behind it and the strip lurches
 * twice. This runs one cancellable tween: a new selection retargets mid-flight
 * from wherever the strip has got to, and a finger on the strip stops it dead.
 *
 * Usage:
 *
 *     const { stripRef, itemRef } = useCentredStrip(filter);
 *     <div ref={stripRef} className="overflow-x-auto">
 *       {items.map(f => <button key={f.id} ref={itemRef(f.id)} …/>)}
 *     </div>
 */
export function useCentredStrip(activeId: string) {
  const stripRef = useRef<HTMLDivElement | null>(null);
  const items = useRef<Record<string, HTMLElement | null>>({});
  const hasCentredOnce = useRef(false);
  const frame = useRef<number | null>(null);

  // Stopping the tween is needed in three places — on retarget, on a manual
  // scroll, on unmount — so it is declared once rather than inlined thrice.
  const cancel = useRef(() => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  });

  /*
   * A finger on the strip wins.
   *
   * Without this, flicking the row while it is still gliding leaves two things
   * writing `scrollLeft` on alternate frames, and the strip judders between
   * them until the tween runs out. Passive listeners: none of these are
   * cancelled, and marking them so keeps them off the scroll-blocking path.
   */
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;

    const stop = () => cancel.current();
    strip.addEventListener('pointerdown', stop, { passive: true });
    strip.addEventListener('wheel', stop, { passive: true });
    strip.addEventListener('touchstart', stop, { passive: true });

    return () => {
      strip.removeEventListener('pointerdown', stop);
      strip.removeEventListener('wheel', stop);
      strip.removeEventListener('touchstart', stop);
      cancel.current();
    };
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    const item = items.current[activeId];
    if (!strip || !item) return;

    // Measured off bounding boxes rather than `offsetLeft`, which would depend
    // on whichever ancestor happens to be the offset parent.
    const stripBox = strip.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();

    // Clamped: without this the first and last chips ask to be centred in a
    // place the strip cannot reach, the tween spends its whole duration
    // easing towards it, and the pill lands against the edge anyway — after a
    // pause. Clamping means it arrives as far as it can go, immediately.
    const target = Math.max(
      0,
      Math.min(
        strip.scrollLeft + (itemBox.left + itemBox.width / 2) - (stripBox.left + stripBox.width / 2),
        strip.scrollWidth - strip.clientWidth
      )
    );

    const from = strip.scrollLeft;
    const distance = target - from;
    if (Math.abs(distance) < SNAP_PX) return;

    cancel.current();

    // The first pass is the strip's initial position, not a move anybody made,
    // and an animation nobody asked for is one they have to wait through.
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!hasCentredOnce.current || reduceMotion) {
      strip.scrollLeft = target;
      hasCentredOnce.current = true;
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      strip.scrollLeft = from + distance * easeOutCubic(t);
      frame.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    frame.current = requestAnimationFrame(step);
  }, [activeId]);

  /** Ref callback for one item. `itemRef(id)` goes on that item's `ref`. */
  const itemRef = (id: string) => (el: HTMLElement | null) => {
    items.current[id] = el;
  };

  return { stripRef, itemRef };
}
