// Service Worker do Gabaritei - Sistema de Estudos
// Guarda o app em cache para funcionar offline, mas SEMPRE tenta buscar a
// versão mais nova na internet primeiro (network-first). Isso evita o problema
// de "atualizei o index.html mas no celular continua aparecendo a versão antiga
// até recarregar 2 vezes" - agora uma recarga já é suficiente quando há internet.
// Só usa a versão em cache se estiver offline (sem internet).

const CACHE_NAME = 'gabaritei-antigo-1';
const APP_SHELL = ['./', './index.html'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL.map((u) => new Request(u, { cache: 'no-store' }))))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((names) =>
            Promise.all(names.filter((n) => n.startsWith('gabaritei-antigo-') && n !== CACHE_NAME).map((n) => caches.delete(n)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    // Só cuida de pedidos http/https. Pedidos de extensões do Chrome (chrome-extension://) e
    // outros esquemas não podem ser guardados em cache e geravam erro no console.
    const url = new URL(req.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

    // Biblioteca do Firebase: o endereço tem a versão e o conteúdo nunca muda, então vale a
    // cópia guardada. Evita uma ida à internet a cada abertura.
    if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) {
        event.respondWith(
            caches.match(req).then((guardado) => guardado || fetch(req).then((resp) => {
                if (resp && resp.status === 200) {
                    const clone = resp.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
                }
                return resp;
            }))
        );
        return;
    }

    // O arquivo do app (index.html) é buscado sempre com cache: 'no-store', para o navegador
    // nunca reaproveitar uma cópia antiga (o GitHub Pages manda max-age=600).
    const ehApp = req.mode === 'navigate' || (url.origin === self.location.origin && /\/(index\.html)?$/.test(url.pathname));
    const pedido = ehApp ? new Request(req, { cache: 'no-store' }) : req;

    event.respondWith(
        // Tenta a internet primeiro. Só cai pro cache se a internet falhar (modo offline).
        fetch(pedido)
            .then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    const clone = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
                }
                return networkResponse;
            })
            .catch(() => caches.match(req))
    );
});
