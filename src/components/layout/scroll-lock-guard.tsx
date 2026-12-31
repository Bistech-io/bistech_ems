'use client';

import { useEffect, useRef } from 'react';
import { acquireBodyScrollLock } from '@/lib/ui/scroll-lock';

const OVERLAY_SELECTOR = '[aria-modal="true"], [data-scroll-lock="true"]';

/**
 * Observes mounted modal dialogs and slide drawers anywhere in document.body so
 * background viewport scrolling is locked automatically even for nested or portaled overlays.
 */
export function OverlayScrollLockGuard() {
  const releaseRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return;

    const syncLock = () => {
      const hasOverlay = Boolean(document.body.querySelector(OVERLAY_SELECTOR));
      if (hasOverlay && !releaseRef.current) {
        releaseRef.current = acquireBodyScrollLock();
      } else if (!hasOverlay && releaseRef.current) {
        releaseRef.current();
        releaseRef.current = null;
      }
    };

    syncLock();

    const observer = new MutationObserver(() => {
      syncLock();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-modal', 'data-scroll-lock'],
    });

    return () => {
      observer.disconnect();
      if (releaseRef.current) {
        releaseRef.current();
        releaseRef.current = null;
      }
    };
  }, []);

  return null;
}
