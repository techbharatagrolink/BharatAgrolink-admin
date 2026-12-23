import "server-only";

/*
 * Small in-memory cache for data that every page of the panel shows but that changes slowly (sidebar badge
 * counts, the menu, dropdown options). Stale-while-revalidate: a fresh value is returned as is; an older one is
 * returned at once and reloaded in the background, so a page never waits for it again after the first load.
 * Values older than `maxStaleMs` are never served: the caller then waits for a fresh load.
 *
 * Keys must include whoever the value belongs to (admin id), because permissions differ between admins.
 * Failed loads are not cached.
 */

const store = globalThis.__baServerCache ?? (globalThis.__baServerCache = new Map());
const MAX_ENTRIES = 2000;

export async function swr(key, { ttlMs, maxStaleMs = ttlMs * 10 }, load) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit?.value !== undefined) {
    const age = now - hit.at;
    if (age < ttlMs) return hit.value;
    if (age < maxStaleMs) {
      if (!hit.pending) refresh(key, load, hit);
      return hit.value;
    }
  }
  if (hit?.pending) return hit.pending;
  return refresh(key, load, hit);
}

function refresh(key, load, hit) {
  const entry = hit ?? { value: undefined, at: 0, pending: null };
  entry.pending = Promise.resolve()
    .then(load)
    .then(
      (value) => {
        entry.value = value;
        entry.at = Date.now();
        entry.pending = null;
        return value;
      },
      (error) => {
        entry.pending = null;
        if (entry.value === undefined) store.delete(key);
        throw error;
      },
    );
  if (!store.has(key)) {
    if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value);
    store.set(key, entry);
  }
  // a background refresh that fails keeps the old value; only a first load passes the error on
  if (hit?.value !== undefined) entry.pending.catch(() => {});
  return entry.pending;
}

/**
 * Cache key part for one admin: their id plus a fingerprint of their role and page grants, so a role or
 * permission change starts a new entry at once instead of showing the old menu / counts.
 */
export function adminKey(user) {
  const grants = JSON.stringify([user?.role?.id, user?.role?.superAdmin, user?.role?.opsPerson, user?.role?.pages ?? {}]);
  let h = 0;
  for (let i = 0; i < grants.length; i++) h = (Math.imul(31, h) + grants.charCodeAt(i)) | 0;
  return `${user?.id ?? "anon"}:${(h >>> 0).toString(36)}`;
}

/** Drops cached values whose key starts with `prefix` (e.g. after a change the admin just made). */
export function forgetCached(prefix) {
  for (const key of store.keys()) if (key.startsWith(prefix)) store.delete(key);
}
