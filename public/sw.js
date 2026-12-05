// Minimal offline shell so ScriptBreaker can be added to the home screen.
const CACHE = 'scriptbreaker-v5';
const SHELL = ['/', '/how', '/setup', '/proof', '/styles.css', '/js/app.js', '/js/site.js', '/js/how.js', '/js/guardian.js', '/js/stages.js', '/js/pii.js', '/js/i18n.js', '/icon.svg', '/data/replays.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
  // Network first, cache as fallback, so deploys show up immediately.
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request)));
});
