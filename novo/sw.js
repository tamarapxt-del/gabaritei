// Deixa o sistema novo abrir sem internet. Cuida só da pasta novo/ e das cópias com nome gabnovo-.
const NOME = 'gabnovo-11';
const ARQUIVOS = ['./', 'css/app.css', 'fontes/hanken.woff2', 'js/app.js', 'js/config.js', 'js/dados.js', 'js/nuvem.js', 'js/regras-base.js', 'js/calculos.js', 'js/ui.js', 'js/questao.js', 'js/estudo.js', 'js/resumo.js', 'js/telas/inicio.js', 'js/telas/revisar.js', 'js/telas/diagnostico.js', 'js/ciclo.js', 'js/assuntos.js', 'js/discursivas.js', 'js/telas/estudar.js', 'js/crono.js', 'js/simulado.js', 'js/telas/praticar.js', 'js/cadastro.js', 'js/prompts.js', 'js/telas/biblioteca.js', 'js/telas/bib-assuntos.js', 'js/telas/bib-questoes.js', 'js/telas/bib-editais.js', 'js/telas/tarefas.js', 'js/telas/configuracoes.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(NOME).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'no-store' }))))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ns => Promise.all(ns.filter(n => n.startsWith('gabnovo-') && n !== NOME).map(n => caches.delete(n))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
    const u = new URL(e.request.url);
    const biblioteca = u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/');
    if (e.request.method !== 'GET' || (u.origin !== location.origin && !biblioteca)) return;
    const guardar = (r) => { if (r.ok) { const c = r.clone(); caches.open(NOME).then(x => x.put(e.request, c)).catch(() => {}); } return r; };
    if (biblioteca) { e.respondWith(caches.match(e.request).then(g => g || fetch(e.request).then(guardar))); return; }
    e.respondWith(fetch(new Request(e.request.url, { cache: 'no-store' })).then(guardar).catch(() => caches.match(e.request, { ignoreSearch: true }).then(g => g || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
