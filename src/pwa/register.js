// Registers the classic (non-module) service worker. iOS still does not run module workers.
// The worker file sits next to index.html, and its scope is that directory, which is
// /starloom/ on GitHub Pages and / when the site is served from the origin root.

export function serviceWorkerUrl(moduleUrl) {
  return new URL('../sw.js', moduleUrl);
}

export function serviceWorkerScope(moduleUrl) {
  return new URL('./', serviceWorkerUrl(moduleUrl)).href;
}

export function registerServiceWorker(nav, moduleUrl) {
  const sw = nav?.serviceWorker;
  if (!sw || typeof sw.register !== 'function') return Promise.resolve(false);
  const url = serviceWorkerUrl(moduleUrl);
  const scope = new URL('./', url).href;
  return Promise.resolve()
    .then(() => sw.register(url, { scope, updateViaCache: 'none' }))
    .then(() => true, () => false);
}
