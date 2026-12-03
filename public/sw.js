const APP_VERSION = 'v1.0.1';
const CACHE_NAME = `ai-learning-pwa-${APP_VERSION}`;

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/app-icon.jpg',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  // Chờ người dùng bấm "Cập nhật lại app" mới kích hoạt bản mới
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('ai-learning-pwa-') && key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Luôn ưu tiên mạng cho API và file PDF sách
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/books/')) {
    return;
  }

  // Với HTML/navigation: ưu tiên lấy bản mới từ mạng, lỗi mạng mới lấy cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Các file tĩnh (JS, CSS, ảnh): stale-while-revalidate để luôn có bản mới
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});