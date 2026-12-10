// Precache identity for the service worker. Bump CACHE_NAME when a release should
// drop every previously cached file at once. While the player is online the worker
// still refreshes files it can fetch, so a bump is only required to discard stale URLs.
export const CACHE_PREFIX = 'starloom-';
export const CACHE_NAME = `${CACHE_PREFIX}v1`;

/** Cache names from older Starloom builds. `current` is kept.
 * The prefix is a literal so the function can be copied into the classic service worker. */
export function retiredCaches(keys, current) {
  return keys.filter((key) => typeof key === 'string' && key.startsWith('starloom-') && key !== current);
}

/**
 * Whether the worker should answer this request.
 * Scope is the directory that contains the worker, so the same script works at the
 * origin root (local play, the Android WebView) and under /starloom/ on GitHub Pages.
 * Only same-origin GETs are handled; everything else goes straight to the network.
 */
export function shouldHandle(method, requestUrl, workerUrl) {
  if (method !== 'GET') return false;
  let req;
  let worker;
  try {
    req = new URL(requestUrl);
    worker = new URL(workerUrl);
  } catch {
    return false;
  }
  if (req.origin !== worker.origin) return false;
  const scope = new URL('./', worker).pathname;
  if (scope === '/') return true;
  const dir = scope.endsWith('/') ? scope : `${scope}/`;
  const bare = dir.slice(0, -1);
  return req.pathname === bare || req.pathname.startsWith(dir);
}
