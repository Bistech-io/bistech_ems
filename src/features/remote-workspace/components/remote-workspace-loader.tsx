'use client';

import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';

const LazyRemoteWorkspaceView = dynamic(
  () =>
    import('./remote-workspace-view').then((mod) => ({
      default: mod.RemoteWorkspaceView,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[300px] items-center justify-center rounded-3xl border border-[#23302B] bg-[#131A17]">
        <div className="flex items-center gap-2.5 text-sm text-[#A3B3AC]">
          <Loader2 className="h-4 w-4 animate-spin text-[#4CAF7D]" />
          <span>Loading Remote Workspace…</span>
        </div>
      </div>
    ),
  },
);

export function RemoteWorkspaceLoader() {
  return <LazyRemoteWorkspaceView />;
}
