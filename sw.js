// Deixa o Gabaritei abrir sem internet. Busca sempre a versão nova e usa a guardada só quando não há conexão.
const NOME = 'gabaritei-2-v1';
// Letras, ícones e estilos que os resumos buscam fora. Ficam guardados entre uma versão e outra
const FORA = 'gabaritei-2-fora';
const FORA_DE = ['www.gstatic.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const ARQUIVOS = ['./', 'css/app.css', 'fontes/hanken.woff2', 'icone.png', 'manifest.webmanifest', 'js/app.js', 'js/config.js', 'js/dados.js', 'js/nuvem.js', 'js/formato.js', 'js/regras-base.js', 'js/calculos.js', 'js/ui.js', 'js/questao.js', 'js/estudo.js', 'js/resumo.js', 'js/telas/inicio.js', 'js/telas/revisar.js', 'js/telas/diagnostico.js', 'js/ciclo.js', 'js/assuntos.js', 'js/discursivas.js', 'js/telas/estudar.js', 'js/crono.js', 'js/simulado.js', 'js/telas/praticar.js', 'js/cadastro.js', 'js/prompts.js', 'js/telas/biblioteca.js', 'js/telas/bib-assuntos.js', 'js/telas/bib-questoes.js', 'js/telas/bib-editais.js', 'js/telas/tarefas.js', 'js/telas/configuracoes.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(NOME).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'no-store' }))))); self.skipWaiting(); });
// Apaga só o que é deste sistema e do anterior neste endereço. O da pasta antigo/ tem nome próprio
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ns => Promise.all(ns.filter(n => (/^(gabaritei-2-|gabaritei-cache-|gabnovo-)/.test(n)) && n !== NOME && n !== FORA).map(n => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
    const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
    if (u.origin !== location.origin) {
        if (!FORA_DE.includes(u.hostname)) return;
        e.respondWith(caches.open(FORA).then(c => c.match(r).then(g => g || fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(r, x.clone()).catch(() => {}); return x; }))));
        return;
    }
    if (u.pathname.includes('/antigo/')) return;
    e.respondWith(fetch(new Request(r.url, { cache: 'no-store' })).then(x => { if (x.ok) { const c = x.clone(); caches.open(NOME).then(k => k.put(r, c)).catch(() => {}); } return x; }).catch(() => caches.match(r, { ignoreSearch: true }).then(g => g || (r.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
