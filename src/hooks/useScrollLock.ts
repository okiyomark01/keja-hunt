import { useEffect } from 'react';

/**
 * Freezes the page behind an overlay while `locked` is true.
 *
 * `overflow: hidden` on <body> is not enough on its own — iOS Safari ignores it
 * and keeps dragging the page under the modal — so the body is pinned with
 * `position: fixed` at its current offset and released on unlock. The scrollbar
 * width is padded back in so desktop layouts do not jump sideways when the bar
 * disappears.
 */
export const useScrollLock = (locked: boolean) => {
  useEffect(() => {
    if (!locked) return;

    const { body } = document;
    const scrollY = window.scrollY;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };

    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;

    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
      // Un-pinning the body drops the page back to the top, so put it back.
      window.scrollTo(0, scrollY);
    };
  }, [locked]);
};
