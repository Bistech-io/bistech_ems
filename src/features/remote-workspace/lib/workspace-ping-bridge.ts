import type { BoardSnapshot } from '../types';

interface PingSubscriber {
  getVersion: () => number | null;
  onSnapshot: (snapshot: BoardSnapshot) => void;
}

let activeSubscriber: PingSubscriber | null = null;

/**
 * Registers the mounted Remote Workspace view with the existing 30s notification ping.
 * When unmounted, `getActiveWorkspacePingVersion()` returns null so the ping carries no param.
 */
export function registerWorkspacePingSubscriber(subscriber: PingSubscriber): () => void {
  activeSubscriber = subscriber;
  return () => {
    if (activeSubscriber === subscriber) {
      activeSubscriber = null;
    }
  };
}

export function getActiveWorkspacePingVersion(): number | null {
  return activeSubscriber ? activeSubscriber.getVersion() : null;
}

export function notifyWorkspacePingSnapshot(snapshot: BoardSnapshot): void {
  activeSubscriber?.onSnapshot(snapshot);
}
