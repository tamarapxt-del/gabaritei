// Service Worker do Gabaritei - Sistema de Estudos
// Guarda o app em cache no primeiro acesso para funcionar offline depois,
// do mesmo jeito que o arquivo local funciona sem internet.

const CACHE_NAME = 'gabaritei-cache-v1';
const APP_SHELL = ['./', './index.html'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((names) =>
            Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    event.respondWith(
        caches.match(event.request).then((cached) => {
            const fetchAndUpdate = fetch(event.request)
                .then((networkResponse) => {
                    if (networkResponse && networkResponse.status === 200) {
                        const clone = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                    }
                    return networkResponse;
                })
                .catch(() => cached);

            // Serve do cache imediatamente se existir (rápido e funciona offline);
            // atualiza o cache em segundo plano quando há internet.
            return cached || fetchAndUpdate;
        })
    );
});
