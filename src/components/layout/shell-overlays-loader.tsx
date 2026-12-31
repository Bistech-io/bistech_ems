'use client';

import dynamic from 'next/dynamic';

const LazyShellOverlays = dynamic(
  () => import('./shell-overlays').then((mod) => mod.ShellOverlays),
  { ssr: false },
);

/** Keeps both overlays out of the first page load; they only render in the browser anyway. */
export function ShellOverlaysLoader() {
  return <LazyShellOverlays />;
}
