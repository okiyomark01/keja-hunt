/*
 * The smallest service worker that makes the app installable.
 *
 * Chrome will not fire beforeinstallprompt — and so will not offer to install
 * the app at all — unless the site registers a worker with a fetch handler.
 * That is the whole reason this file exists; it is not a caching layer, and it
 * deliberately does not try to be one.
 *
 * Caching assets here would mean a deploy could leave a phone running a mix of
 * old and new files, which is a bad trade for a site whose content is live
 * listings. So: navigations are served from the network and only fall back to
 * a cached shell when the network is gone, and nothing else is cached at all.
 * Vite fingerprints its assets, so a fresh index.html always names files that
 * are safe to fetch.
 */
const SHELL = 'keja-hunt-shell-v1';
const SHELL_URL = '/index.html';

self.addEventListener('install', event => {
  // Fetched rather than assumed: a shell that 404s offline is worse than none.
  event.waitUntil(
    caches.open(SHELL).then(cache => cache.add(SHELL_URL)).catch(() => undefined)
  );
  // No older worker is waiting to hand over from, so there is nothing to lose
  // by taking over immediately.
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;

  /*
   * Only navigations are handled. Everything else — assets, Firebase, images —
   * falls through untouched, which is what keeps this worker from standing
   * between the app and its own API.
   */
  if (request.mode !== 'navigate') return;

  event.respondWith(
    fetch(request)
      .then(response => {
        // Keep the shell current for the next time the network is missing.
        const copy = response.clone();
        caches.open(SHELL).then(cache => cache.put(SHELL_URL, copy)).catch(() => undefined);
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(SHELL_URL);
        return cached ?? new Response(
          '<!doctype html><meta charset=utf-8><title>Offline</title>' +
          '<body style="font-family:system-ui;padding:2rem">' +
          '<h1>You are offline</h1><p>Reconnect and reload to keep house hunting.</p>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
  );
});
