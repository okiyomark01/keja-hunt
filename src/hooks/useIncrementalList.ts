import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Reveals a long list a screenful at a time instead of all at once.
 *
 * The listings query returns up to 60 buildings, and a property card is not a
 * cheap node: ~46 elements, two dozen icon SVGs and a gallery each. Mounting
 * sixty of them in one pass is a long, uninterruptible block of main-thread
 * work, and on a phone — where the grid is one column and only two cards are
 * even on screen — almost all of it is for rows nobody has scrolled to yet.
 * iPhones show this worst: Safari's main thread is doing layout for a column
 * of sixty cards before it can paint the two the visitor is looking at.
 *
 * So the list starts at `initial` and grows by `step` whenever the sentinel
 * scrolls into view. `rootMargin` runs the observer well ahead of the
 * viewport, so the next batch is mounted before it is needed and the visitor
 * never sees the list end.
 *
 * Returns the slice to render and a ref to attach to a sentinel element placed
 * after the last card.
 */
export function useIncrementalList<T>(
  items: T[],
  { initial = 8, step = 8 }: { initial?: number; step?: number } = {}
) {
  const [count, setCount] = useState(initial);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // A new filter or search means a different list, and the visitor is back at
  // the top of it — showing the previous batch size would mount rows they have
  // not scrolled to. Keyed on length rather than identity because the array is
  // rebuilt on every render upstream.
  useEffect(() => {
    setCount(initial);
  }, [items.length, initial]);

  const hasMore = count < items.length;

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore) return;

    // Guard for older Safari and for test environments with no observer.
    if (typeof IntersectionObserver === 'undefined') {
      setCount(items.length);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setCount((prev) => Math.min(prev + step, items.length));
        }
      },
      { rootMargin: '600px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, step, items.length]);

  const visible = items.slice(0, count);

  /** Lets a caller cut straight to the full list — "show all" style controls. */
  const showAll = useCallback(() => setCount(items.length), [items.length]);

  return { visible, sentinelRef, hasMore, showAll };
}
