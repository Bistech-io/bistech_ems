'use client';

import { useEffect, useState } from 'react';
import { fetchWithSession } from '@/features/auth/api';

const CACHE_TTL_MS = 2 * 60_000;
const AVATARS_UPDATED_EVENT = 'ems:avatars-updated';

let cachedAvatars: Record<string, string> | null = null;
let cachedAt = 0;
let inFlightRequest: Promise<Record<string, string>> | null = null;

export function sanitizeAvatarUserId(id: string): string {
  return id.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
}

function readLocalAvatarOverrides(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const overrides: Record<string, string> = {};
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('bistech_avatar_') || key.startsWith('bistech_avatar_pid_')) {
        continue;
      }
      const rawId = key.slice('bistech_avatar_'.length);
      const val = window.localStorage.getItem(key);
      if (rawId && rawId !== 'default' && val) {
        overrides[sanitizeAvatarUserId(rawId)] = val;
      }
    }
  } catch {
    // Ignore storage access issues
  }
  return overrides;
}

async function fetchAllAvatars(force = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!force && cachedAvatars && now - cachedAt < CACHE_TTL_MS) {
    return { ...cachedAvatars, ...readLocalAvatarOverrides() };
  }

  if (!force && inFlightRequest) {
    return inFlightRequest;
  }

  inFlightRequest = (async () => {
    try {
      const res = await fetchWithSession('/api/upload/avatar?scope=all', {
        cache: 'no-store',
      });
      if (!res.ok) {
        return { ...(cachedAvatars ?? {}), ...readLocalAvatarOverrides() };
      }
      const data = (await res.json()) as {
        success?: boolean;
        avatars?: Record<string, string>;
      };
      if (data?.success && data.avatars && typeof data.avatars === 'object') {
        cachedAvatars = data.avatars;
        cachedAt = Date.now();
      }
    } catch {
      // Fail gracefully and keep fallback initials
    } finally {
      inFlightRequest = null;
    }

    return { ...(cachedAvatars ?? {}), ...readLocalAvatarOverrides() };
  })();

  return inFlightRequest;
}

/**
 * Invalidates the cached Cloudinary avatars map and notifies mounted employee views
 * so profile photo uploads or removals appear dynamically across the app.
 */
export function invalidateEmployeeAvatarsCache(update?: {
  userId?: string | null;
  url?: string | null;
}): void {
  if (update?.userId) {
    const cleanId = sanitizeAvatarUserId(update.userId);
    const next = { ...(cachedAvatars ?? {}) };
    if (update.url) {
      next[cleanId] = update.url;
    } else {
      delete next[cleanId];
    }
    cachedAvatars = next;
    cachedAt = Date.now();
  } else {
    cachedAvatars = null;
    cachedAt = 0;
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AVATARS_UPDATED_EVENT));
  }
}

export function resolveEmployeeAvatarUrl(
  avatars: Record<string, string>,
  ...candidateIds: Array<string | null | undefined>
): string | null {
  for (const candidate of candidateIds) {
    if (!candidate) continue;
    const direct = avatars[candidate];
    if (direct) return direct;
    const sanitized = avatars[sanitizeAvatarUserId(candidate)];
    if (sanitized) return sanitized;
  }
  return null;
}

/**
 * Dynamically fetches and caches all employee profile photos from Cloudinary
 * (via `/api/upload/avatar?scope=all`) so tables, drawers, and detail pages
 * display live profile photos matching `/account/profile`.
 */
export function useEmployeeAvatars(): Record<string, string> {
  const [avatars, setAvatars] = useState<Record<string, string>>(() => ({
    ...(cachedAvatars ?? {}),
    ...readLocalAvatarOverrides(),
  }));

  useEffect(() => {
    let cancelled = false;

    const load = (force = false) => {
      void fetchAllAvatars(force).then((map) => {
        if (!cancelled) {
          setAvatars(map);
        }
      });
    };

    load(false);

    const handleUpdated = () => {
      if (!cancelled) {
        setAvatars({ ...(cachedAvatars ?? {}), ...readLocalAvatarOverrides() });
      }
      load(true);
    };

    window.addEventListener(AVATARS_UPDATED_EVENT, handleUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(AVATARS_UPDATED_EVENT, handleUpdated);
    };
  }, []);

  return avatars;
}
