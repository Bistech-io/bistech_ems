/**
 * Browser-only cache for GET requests made through `apiRequest`.
 *
 * - Identical requests that are in flight share one network call (the app shell and the page
 *   often ask for the same data at the same moment).
 * - A caller may opt in to reuse a recent response with `staleTimeMs`.
 * - `invalidateApiCache()` runs after every write, so users always read their own changes. It also
 *   stops later callers from joining a request that started before the write.
 */
interface CacheEntry {
  schema: unknown;
  promise: Promise<unknown>;
  /** Epoch ms of the response, or null while the request is in flight. */
  storedAt: number | null;
}

const entries = new Map<string, CacheEntry>();

export function invalidateApiCache(): void {
  entries.clear();
}

export function cachedGet<T>(
  path: string,
  schema: unknown,
  staleTimeMs: number,
  load: () => Promise<T>,
): Promise<T> {
  const existing = entries.get(path);
  if (existing && existing.schema === schema) {
    const isReusable =
      existing.storedAt === null || Date.now() - existing.storedAt < staleTimeMs;
    if (isReusable) return existing.promise as Promise<T>;
  }

  const entry: CacheEntry = { schema, promise: load(), storedAt: null };
  entries.set(path, entry);
  entry.promise.then(
    () => {
      entry.storedAt = Date.now();
    },
    () => {
      if (entries.get(path) === entry) entries.delete(path);
    },
  );
  return entry.promise as Promise<T>;
}
