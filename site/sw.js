// Keeps the app working without internet.
const NAME = 'pointerlens-d7e0558293', FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'pointerlens.html', 'pointerlens-vscode.vsix'];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => n.startsWith('pointerlens-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
