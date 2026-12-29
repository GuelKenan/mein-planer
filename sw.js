// Offline-Cache für die App-Dateien. Daten kommen nie in diesen Cache (die liegen verschlüsselt im Planer selbst).
const V = 'mein-planer-v7';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'js/themes.js', 'js/config.js', 'js/backend.js', 'js/tabs.js', 'js/finance.js', 'js/insights.js', 'js/fun.js', 'js/app.js', 'vendor/world.js',
  'vendor/supabase.js', 'vendor/pdf.min.js', 'vendor/pdf.worker.min.js', 'icons/icon-180.png', 'vendor/fonts/pjs-400.woff2', 'vendor/fonts/pjs-500.woff2', 'vendor/fonts/pjs-600.woff2', 'vendor/fonts/pjs-700.woff2', 'vendor/fonts/pjs-800.woff2', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase & Co. nie cachen
  // Netzwerk zuerst (immer aktuelle Version), bei fehlendem Netz aus dem Cache
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
