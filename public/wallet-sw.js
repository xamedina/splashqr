/* Splash Wallet offline support. Registered with scope /wallet, so it only ever controls
   Splash Wallet pages; code pages (/p, /r) and the rest of SplashQR are never touched.
   Cards themselves are kept by the page (phone storage or the account), not here. */
const CACHE = 'splash-wallet-v2';
const SHELL = ['/wallet', '/wallet/scan', '/wallet.webmanifest', '/wallet-icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('splash-wallet-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // account sync goes straight to the network
  // Wallet pages: the newest copy when online, the last one seen when offline.
  if (req.mode === 'navigate' && (url.pathname === '/wallet' || url.pathname.startsWith('/wallet/'))) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('/wallet'))));
    return;
  }
  // Built app files never change under the same name, so a saved copy is always right.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/wallet-icons/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
