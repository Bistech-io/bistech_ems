import { notFound } from 'next/navigation';
import { RemoteWorkspacePreview } from '@/components/remote-workspace-visuals/preview/RemoteWorkspacePreview';

export default function RemoteWorkspacePreviewPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <RemoteWorkspacePreview />;
}
