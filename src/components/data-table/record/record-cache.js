/*
 * Short-lived cache of full records for the detail modal (Universal Table, subtask 8). A record opened again,
 * or prefetched while its quick view was open, shows at once. Entries last 60 s, failed loads are not kept, and
 * the whole cache is cleared after any action or data refresh, so a change is never hidden behind old data.
 */
const TTL_MS = 60_000;
const cache = new Map(); // key -> { at, promise }

export function cachedRecord(key, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
  const promise = Promise.resolve()
    .then(load)
    .then((res) => {
      if (!res?.ok) cache.delete(key);
      return res;
    })
    .catch((err) => {
      cache.delete(key);
      throw err;
    });
  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export function clearRecordCache() {
  cache.clear();
}

/** Downloads the quick view's code ahead of the first click (once). */
let preloaded = false;
export function preloadQuickView() {
  if (preloaded) return;
  preloaded = true;
  import("./quick-view").catch(() => {
    preloaded = false;
  });
}
