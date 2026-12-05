// Service Worker do Gabaritei - Sistema de Estudos
// Guarda o app em cache para funcionar offline, mas SEMPRE tenta buscar a
// versão mais nova na internet primeiro (network-first). Isso evita o problema
// de "atualizei o index.html mas no celular continua aparecendo a versão antiga
// até recarregar 2 vezes" - agora uma recarga já é suficiente quando há internet.
// Só usa a versão em cache se estiver offline (sem internet).

const CACHE_NAME = 'gabaritei-cache-v2';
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
        // Tenta a internet primeiro. Só cai pro cache se a internet falhar (modo offline).
        fetch(event.request)
            .then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                }
                return networkResponse;
            })
            .catch(() => caches.match(event.request))
    );
});
