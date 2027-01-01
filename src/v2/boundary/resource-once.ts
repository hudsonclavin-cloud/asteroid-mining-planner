/**
 * One fetch per resource per page load.
 *
 * Several parts of one page ask for the same large file (the catalog list and the 3D scene both read the NEA
 * catalog; the list panel and the scene both read the tier table). Each loader used to call fetch on its own, so
 * the browser downloaded and parsed the file once per caller. loadOnce gives every caller the same promise.
 *
 * The cache belongs to the fetch implementation in force: a page has one, so it has one cache for its lifetime;
 * code that swaps globalThis.fetch (tests) starts clean without a reset hook. A load that fails is forgotten, so
 * a later call can try again instead of receiving the old failure.
 */
const scopes = new WeakMap<object, Map<string, Promise<unknown>>>();

export function loadOnce<T>(key: string, load: () => Promise<T>): Promise<T> {
  const scope = (globalThis as { fetch?: unknown }).fetch;
  if (typeof scope !== 'function') {
    return load();
  }
  let byKey = scopes.get(scope);
  if (!byKey) {
    byKey = new Map();
    scopes.set(scope, byKey);
  }
  const existing = byKey.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }
  const started = load();
  const cache = byKey;
  cache.set(key, started);
  started.catch(() => {
    if (cache.get(key) === started) {
      cache.delete(key);
    }
  });
  return started;
}
