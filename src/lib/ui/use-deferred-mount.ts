import { useEffect, useState } from 'react';

const IDLE_FALLBACK_MS = 1_000;

/**
 * Decides when to mount a lazily loaded overlay (modal, drawer).
 *
 * Returns true as soon as it is `needed`, or once the browser is idle after the first render. The
 * page therefore loads without the overlay's code, and the overlay is usually ready before the
 * first click. It stays mounted afterwards so closing animations still play.
 */
export function useDeferredMount(needed: boolean): boolean {
  const [isMounted, setIsMounted] = useState(needed);
  if (needed && !isMounted) setIsMounted(true);

  useEffect(() => {
    if (isMounted) return;
    const mount = () => setIsMounted(true);
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(mount);
      return () => window.cancelIdleCallback(id);
    }
    // Safari has no requestIdleCallback
    const id = window.setTimeout(mount, IDLE_FALLBACK_MS);
    return () => window.clearTimeout(id);
  }, [isMounted]);

  return isMounted;
}
