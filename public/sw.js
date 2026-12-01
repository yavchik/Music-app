// Service worker PWA: кешує ЛИШЕ оболонку застосунку (HTML/JS/CSS/іконки).
// НЕ кешує: аудіо, обкладинки та будь-які сторонні запити, /api/* та /bot/*.
const VERSION = 'v1';
const SHELL = `shell-${VERSION}`;
const PRECACHE = ['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Сторонні домени (аудіо Audius/Deezer, обкладинки, Telegram SDK) — напряму в мережу, без кешу.
  if (url.origin !== self.location.origin) return;
  // API і webhook — завжди мережа.
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/bot/')) return;
  // Діапазонні запити (медіа) не чіпаємо.
  if (req.headers.has('range')) return;

  // Навігація: мережа → кеш (щоб завжди отримувати свіжу версію, а офлайн — оболонку).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put('/', copy));
          }
          return res;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // Хешовані збірки Vite (/assets/*) і іконки — кеш → мережа.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put(req, copy));
        }
        return res;
      })),
    );
  }
});
