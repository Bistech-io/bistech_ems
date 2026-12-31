import { useEffect } from 'react';

interface SavedScrollStyles {
  htmlOverflow: string;
  htmlOverscroll: string;
  bodyOverflow: string;
  bodyOverscroll: string;
  bodyPaddingRight: string;
}

let activeLockCount = 0;
let savedStyles: SavedScrollStyles | null = null;

function applyViewportScrollLock() {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  const body = document.body;
  if (!html || !body) return;

  const scrollbarWidth =
    typeof window !== 'undefined' ? Math.max(0, window.innerWidth - html.clientWidth) : 0;

  savedStyles = {
    htmlOverflow: html.style.overflow,
    htmlOverscroll: html.style.overscrollBehavior,
    bodyOverflow: body.style.overflow,
    bodyOverscroll: body.style.overscrollBehavior,
    bodyPaddingRight: body.style.paddingRight,
  };

  html.dataset.scrollLocked = 'true';
  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';
  body.style.overflow = 'hidden';
  body.style.overscrollBehavior = 'none';

  if (scrollbarWidth > 0) {
    const computedPad =
      typeof window !== 'undefined'
        ? Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0
        : 0;
    body.style.paddingRight = `${computedPad + scrollbarWidth}px`;
  }
}

function restoreViewportScrollLock() {
  if (typeof document === 'undefined' || !savedStyles) return;
  const html = document.documentElement;
  const body = document.body;
  if (html) {
    delete html.dataset.scrollLocked;
    html.style.overflow = savedStyles.htmlOverflow;
    html.style.overscrollBehavior = savedStyles.htmlOverscroll;
  }
  if (body) {
    body.style.overflow = savedStyles.bodyOverflow;
    body.style.overscrollBehavior = savedStyles.bodyOverscroll;
    body.style.paddingRight = savedStyles.bodyPaddingRight;
  }
  savedStyles = null;
}

/**
 * Acquires a reference-counted viewport scroll lock across both <html> and <body>.
 * Calling the returned cleanup function is idempotent.
 */
export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }

  let released = false;
  if (activeLockCount === 0) {
    applyViewportScrollLock();
  }
  activeLockCount += 1;

  return () => {
    if (released) return;
    released = true;
    activeLockCount = Math.max(0, activeLockCount - 1);
    if (activeLockCount === 0) {
      restoreViewportScrollLock();
    }
  };
}

/**
 * Locks background page scroll cleanly while `locked` is true, supporting stacked modals/drawers.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    return acquireBodyScrollLock();
  }, [locked]);
}
