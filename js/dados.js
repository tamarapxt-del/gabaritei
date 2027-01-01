// Dados na memória, cópia neste aparelho e nuvem. O sistema abre pela cópia e busca só o que mudou.
import { armazem } from './config.js';
import { usarDados } from './regras-base.js';

export const COLECOES = ['concursos', 'materias', 'concurso_materia', 'assuntos', 'revisoes', 'questoes', 'caderno_erros', 'horas_estudo',
    'historico_tentativas', 'tarefas', 'insights', 'concurso_pesos', 'simulados', 'planejamento_materias', 'planejamento_aulas',
    'planejamento_colunas_config', 'discursivas_temas', 'discursivas_tentativas', 'discursivas_config', 'config_usuario', 'anotacoes_gerais', 'prompts_salvos'];
// sessoes: atividades em andamento. exclusoes: avisa os outros aparelhos do que foi apagado, sem baixar tudo de novo.
const AREA = ['sessoes', 'lixeira', 'exclusoes'];
const NUVEM = [...COLECOES, ...AREA];
export const D = {};
[...NUVEM, 'ajustes'].forEach(n => { D[n] = []; });
export const conexao = { nuvem: null };
export const estado = { uid: null, versao: 0, origem: '', pronto: false, erro: '', envio: 0 };
const ouvintes = new Set();
export const aoMudarDados = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };
const avisar = (nomes) => ouvintes.forEach(fn => fn(nomes));

const pedir = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const fim = (tx) => new Promise((ok, erro) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => erro(tx.error); });
const dormir = (ms) => new Promise(ok => setTimeout(ok, ms));
const igual = (a, b) => {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a !== a && b !== b;
    const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
    return ka.length === kb.length && ka.every(k => igual(a[k], b[k]));
};
// Número novo que não se repete entre aparelhos, mesmo sem internet
let ultimo = 0;
export const novoId = () => { ultimo = Math.max(ultimo + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)); return ultimo; };

// ----- Cópia deixada pelo sistema anterior neste aparelho. Só leitura -----
function abrirSeExistir(nome) {
    return new Promise((ok) => {
        const r = indexedDB.open(nome); let novo = false;
        r.onupgradeneeded = () => { novo = true; r.transaction.abort(); };
        r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
        r.onerror = (e) => { if (novo) e.preventDefault(); ok(null); }; r.onblocked = () => ok(null);
    });
}
async function copiaAnterior(uid) {
    const b = await abrirSeExistir('gabaritei-copia-' + uid); if (!b) return null;
    try {
        if (!['base', 'meta', 'mudancas'].every(n => b.objectStoreNames.contains(n))) return null;
        const tx = b.transaction(['base', 'meta', 'mudancas'], 'readonly'), base = tx.objectStore('base'), meta = tx.objectStore('meta'), mudP = pedir(tx.objectStore('mudancas').getAll());
        const pares = await Promise.all(COLECOES.map(n => Promise.all([pedir(base.get(n)), pedir(meta.get(n))])));
        if (!pares.every(([r, m]) => Array.isArray(r) && m)) return null;
        const m = {}, t = {}, pend = [];
        COLECOES.forEach((n, i) => { m[n] = new Map(pares[i][0].map(r => [r.id, r])); t[n] = { ate: pares[i][1].lidoAte || 0, semId: pares[i][1].semId || 0 }; });
        (await mudP).forEach(x => {
            if (!m[x.store]) return;
            if (x.enviado) { if (x.valor === null) m[x.store].delete(x.id); else m[x.store].set(x.id, x.valor); }
            else if (x.store === 'config_usuario') Object.entries(x.campos || {}).forEach(([k, v]) => { if (k !== 'id') pend.push({ c: 'ajustes', id: k, valor: { id: k, valor: typeof v === 'string' ? v : JSON.stringify(v) }, em: x.em }); });
            else pend.push({ c: x.store, id: x.id, valor: x.valor, em: x.em });
        });
        return { mapas: m, meta: t, pend };
    } finally { b.close(); }
}

// ----- Cópia própria -----
const NOME = (uid) => 'gabaritei-2-' + uid;
let banco = null;
async function abrirProprio(uid) {
    const r = indexedDB.open(NOME(uid), 1);
    r.onupgradeneeded = () => { ['base', 'meta', 'local', 'troca'].forEach(n => r.result.createObjectStore(n)); };
    banco = await pedir(r); banco.onversionchange = () => banco.close();
}
async function lerPropria() {
    const tx = banco.transaction(['base', 'meta', 'local'], 'readonly'), locP = pedir(tx.objectStore('local').getAll());
    const pares = await Promise.all(NUVEM.map(n => Promise.all([pedir(tx.objectStore('base').get(n)), pedir(tx.objectStore('meta').get(n))])));
    const loc = await locP; if (!COLECOES.every((n, i) => Array.isArray(pares[i][0]))) return { loc, valida: false };
    const m = {}, t = {}; NUVEM.forEach((n, i) => { m[n] = new Map((pares[i][0] || []).map(r => [r.id, r])); t[n] = pares[i][1] || { ate: 0, semId: 0 }; });
    return { loc, valida: true, mapas: m, meta: t };
}
async function guardarBase(n) {
    const tx = banco.transaction(['base', 'meta', 'local'], 'readwrite');
    tx.objectStore('base').put([...mapas[n].values()], n); tx.objectStore('meta').put(meta[n], n);
    const l = tx.objectStore('local'); l.openCursor(IDBKeyRange.bound(n + '|', n + '|\uffff')).onsuccess = (e) => { const c = e.target.result; if (!c) return; if (c.value.enviado) c.delete(); c.continue(); };
    await fim(tx);
}
const guardarLocal = async (regs) => { const tx = banco.transaction('local', 'readwrite'), l = tx.objectStore('local'); regs.forEach(r => l.put(r, r.chave)); await fim(tx); };
// Junta à base o que já está na nuvem. Lê e grava na mesma transação, para duas abas não se atropelarem
async function compactar() {
    const tx = banco.transaction(['base', 'local'], 'readwrite'), b = tx.objectStore('base'), l = tx.objectStore('local');
    l.getAll().onsuccess = (e) => {
        const por = {}; e.target.result.filter(r => r.enviado).forEach(r => { (por[r.c] = por[r.c] || []).push(r); });
        Object.keys(por).forEach(n => { b.get(n).onsuccess = (x) => { const m = new Map((x.target.result || []).map(r => [r.id, r])); por[n].forEach(r => { if (r.valor === null) m.delete(r.id); else m.set(r.id, r.valor); l.delete(r.chave); }); b.put([...m.values()], n); }; });
    };
    await fim(tx);
}

let mapas = {}, meta = {};
const locais = new Map(); // o que a nuvem ainda não confirmou
const abertas = new Map();
// A lixeira é guardada em pedaços de texto, porque um registro da nuvem vai até 1 MB
function montarLixeira(m) {
    const g = new Map(); m.forEach(p => { if (!g.has(p.grupo)) g.set(p.grupo, []); g.get(p.grupo).push(p); });
    return [...g].map(([k, l]) => { if (l.length < l[0].n) return null; if (!abertas.has(k)) { try { abertas.set(k, JSON.parse(l.sort((a, b) => a.k - b.k).map(p => p.txt).join(''))); } catch (e) { return null; } } return abertas.get(k); }).filter(Boolean);
}
function montar(n) {
    const m = new Map(mapas[n] || []);
    locais.forEach(r => { if (r.c !== n) return; if (r.valor === null) m.delete(r.id); else m.set(r.id, r.valor); });
    D[n] = n === 'lixeira' ? montarLixeira(m) : [...m.values()];
}
function publicar(nomes, quieto) {
    nomes.forEach(montar);
    armazem.usar(D.config_usuario.find(r => r.id === 1), D.ajustes, (id, valor) => lote([['ajustes', { id, valor }]], true));
    usarDados(D); estado.versao++;
    if (!quieto) avisar(nomes);
}

export async function abrir(uid, nuvem, aviso) {
    estado.uid = uid; conexao.nuvem = nuvem;
    await abrirProprio(uid);
    const p = await lerPropria();
    p.loc.forEach(r => { if (!r.enviado) locais.set(r.chave, r); });
    if (p.valida) {
        mapas = p.mapas; meta = p.meta; estado.origem = 'propria';
        p.loc.forEach(r => { if (r.enviado && mapas[r.c]) { if (r.valor === null) mapas[r.c].delete(r.id); else mapas[r.c].set(r.id, r.valor); } });
        if (p.loc.length > 400) setTimeout(() => compactar().catch(console.warn), 20000);
    } else {
        const a = await copiaAnterior(uid).catch(() => null);
        if (a) {
            mapas = a.mapas; meta = a.meta; estado.origem = 'aparelho';
            const novos = a.pend.map(x => preparar(x.c, x.id, x.valor, x.em)); if (novos.length) await guardarLocal(novos);
        } else {
            estado.origem = 'nuvem'; let feitas = 0;
            await Promise.all(COLECOES.map(async n => { const r = await nuvem.lerTudo(uid, n); mapas[n] = new Map(r.regs.map(x => [x.id, x])); meta[n] = { ate: r.ate, semId: r.semId || 0 }; aviso(++feitas, COLECOES.length); }));
        }
        AREA.forEach(n => { mapas[n] = new Map(); meta[n] = { ate: 0, semId: 0 }; });
        for (const n of NUVEM) await guardarBase(n).catch(e => console.warn('[cópia]', e));
        // Retrato do dia da troca, só no computador, onde sobra espaço
        if (innerWidth > 760) { const tx = banco.transaction('troca', 'readwrite'); COLECOES.forEach(n => tx.objectStore('troca').put([...mapas[n].values()], n)); tx.objectStore('troca').put(new Date().toISOString(), 'quando'); fim(tx).catch(e => console.warn('[retrato]', e)); }
    }
    publicar([...NUVEM, 'ajustes']);
    sincronizar().catch(e => { console.warn('[sincronizar]', e); });
    return true;
}

// ----- Receber -----
let podeEnviar = false, conferida = 0, conferindo = null;
const mudou = new Set(); let agendado = 0;
const anunciar = (n) => { mudou.add(n); clearTimeout(agendado); agendado = setTimeout(() => { const l = [...mudou]; mudou.clear(); publicar(l); }, 250); };
function receber(n, regs, ate) {
    const chegou = [];
    regs.forEach(({ reg, ms, meu }) => {
        const chave = n + '|' + reg.id, l = locais.get(chave);
        // O que mudei aqui e ainda não subiu vale mais, menos quando o outro aparelho mudou depois
        if (l) { if (meu || ms <= l.em + 2000) return; locais.delete(chave); }
        if (n === 'exclusoes') { const c = reg.c, k = c + '|' + reg.r; if (!reg.vivo && mapas[c] && mapas[c].has(reg.r) && !locais.has(k) && !meu) { mapas[c].delete(reg.r); chegou.push({ chave: k, c, id: reg.r, valor: null, enviado: true, em: ms }); anunciar(c); } }
        if (!l && igual(mapas[n].get(reg.id), reg)) return;
        mapas[n].set(reg.id, reg); chegou.push({ chave, c: n, id: reg.id, valor: reg, enviado: true, em: ms }); anunciar(n);
    });
    if (chegou.length) guardarLocal(chegou).catch(e => console.warn('[cópia]', e));
    if (ate > meta[n].ate) { meta[n].ate = ate; const tx = banco.transaction('meta', 'readwrite'); tx.objectStore('meta').put(meta[n], n); }
}
async function saiu(n, id) {
    const reg = [...mapas[n].keys()].find(k => String(k) === String(id)); if (reg === undefined || locais.has(n + '|' + reg)) return;
    const r = await conexao.nuvem.lerUm(estado.uid, n, id); if (r || locais.has(n + '|' + reg)) return;
    mapas[n].delete(reg); await guardarLocal([{ chave: n + '|' + reg, c: n, id: reg, valor: null, enviado: true, em: Date.now() }]); anunciar(n);
}
async function sincronizar() {
    const nv = conexao.nuvem, uid = estado.uid;
    await Promise.all(NUVEM.map(n => new Promise(ok => {
        nv.ouvir(uid, n, meta[n].ate, (regs, ate, fora, daNuvem) => { receber(n, regs, ate); fora.forEach(id => saiu(n, id).catch(() => {})); if (daNuvem) ok(); }, (e) => { console.error('[ouvir]', n, e); if (AREA.includes(n)) estado.erro = 'area'; ok(); });
    })));
    podeEnviar = true; estado.pronto = true; avisar([]); await enviar(); await conferir();
}
// Exclusão feita pelo sistema anterior não deixa aviso: a contagem mostra a diferença
export function conferir() {
    return conferindo = conferindo || (async () => {
        const nv = conexao.nuvem, uid = estado.uid, hoje = new Date().toDateString();
        for (const n of COLECOES) {
            const bate = async () => locais.size > 0 || await nv.contar(uid, n) === mapas[n].size + (meta[n].semId || 0);
            try {
                if (await bate()) continue; await dormir(2500); if (await bate()) continue;
                if (meta[n].baixada === hoje && mapas[n].size > 3000) continue; // no máximo uma vez por dia nas coleções grandes
                const r = await nv.lerTudo(uid, n); if (locais.size) continue;
                mapas[n] = new Map(r.regs.map(x => { const v = mapas[n].get(x.id); return [x.id, v && igual(v, x) ? v : x]; })); meta[n] = { ate: Math.max(meta[n].ate, r.ate), semId: r.semId || 0, baixada: hoje };
                await guardarBase(n); anunciar(n);
            } catch (e) { console.warn('[conferir]', n, e); }
        }
        conferida = Date.now();
    })().finally(() => { conferindo = null; });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && conferida && Date.now() - conferida > 10 * 60000) conferir(); if (document.visibilityState === 'visible') enviar(); });
['online', 'offline'].forEach(t => addEventListener(t, () => { avisar([]); enviar(); }));

// ----- Enviar -----
let enviando = false, falhas = 0;
async function enviar() {
    if (!podeEnviar || enviando || !locais.size) return;
    enviando = true;
    try {
        while (locais.size) {
            const l = []; let tam = 0;
            for (const r of locais.values()) { const t = JSON.stringify(r.valor || '').length; if (l.length && (l.length >= 400 || tam + t > 4e6)) break; l.push(r); tam += t; }
            await conexao.nuvem.gravarLote(estado.uid, l);
            const ok = [], cfg = {};
            l.forEach(r => {
                const ainda = locais.get(r.chave) === r; if (ainda) locais.delete(r.chave);
                if (r.c === 'ajustes') { cfg[r.id] = conexao.nuvem.valorCfg(r.id, r.valor.valor); if (ainda) ok.push({ chave: r.chave, apagar: true }); return; }
                if (!ainda) return;
                if (r.valor === null) mapas[r.c].delete(r.id); else mapas[r.c].set(r.id, r.valor);
                ok.push(Object.assign({}, r, { enviado: true }));
            });
            if (Object.keys(cfg).length) { const reg = Object.assign({ id: 1 }, mapas.config_usuario.get(1), cfg); mapas.config_usuario.set(1, reg); ok.push({ chave: 'config_usuario|1', c: 'config_usuario', id: 1, valor: reg, enviado: true, em: Date.now() }); publicar(['config_usuario', 'ajustes'], true); }
            const tx = banco.transaction('local', 'readwrite'), s = tx.objectStore('local'); ok.forEach(r => { if (r.apagar) s.delete(r.chave); else s.put(r, r.chave); }); await fim(tx);
            estado.envio = Date.now(); falhas = 0; if (estado.erro === 'envio') estado.erro = '';
        }
    } catch (e) {
        console.error('[enviar]', e); falhas++; estado.erro = 'envio'; setTimeout(enviar, Math.min(300000, 5000 * 2 ** falhas));
    } finally { enviando = false; avisar([]); }
    if (locais.size && !falhas) enviar();
}
export const esperando = () => { let n = 0, velho = Infinity; locais.forEach(r => { if (r.c === 'exclusoes') return; n++; velho = Math.min(velho, r.em); }); return { n, ha: n ? Date.now() - velho : 0 }; };

// ----- Gravar -----
function preparar(c, id, valor, em) { const r = { chave: c + '|' + id, c, id, valor, em: em || Date.now(), enviado: false }; locais.set(r.chave, r); return r; }
// Grava várias mudanças de uma vez. Cada item: [coleção, registro] ou [coleção, id, null] para excluir.
// quieto: não redesenha a tela, para não atrapalhar quem está respondendo.
let atraso = 0;
export async function lote(itens, quieto) {
    const feitos = [], nomes = new Set(), voltas = [];
    itens.forEach(it => {
        const nome = it[0]; nomes.add(nome);
        if (it.length === 3 && it[2] === null) {
            const id = it[1]; voltas.push(null);
            if (nome === 'lixeira') { abertas.delete(String(id)); [...(mapas.lixeira || new Map()).values(), ...[...locais.values()].filter(r => r.c === 'lixeira' && r.valor).map(r => r.valor)].filter(p => p.grupo === String(id)).forEach(p => feitos.push(preparar('lixeira', p.id, null))); return; }
            const real = typeof id === 'number' || mapas[nome].has(id) ? id : [...mapas[nome].keys()].find(k => String(k) === String(id)) ?? id;
            feitos.push(preparar(nome, real, null)); if (COLECOES.includes(nome)) { nomes.add('exclusoes'); feitos.push(preparar('exclusoes', `${nome}|${real}`, { id: `${nome}|${real}`, c: nome, r: real, vivo: false })); }
            return;
        }
        const valor = Object.assign({}, it[1]); if (valor.id === undefined) valor.id = novoId(); voltas.push(valor);
        if (nome === 'lixeira') { const t = JSON.stringify(valor), n = Math.ceil(t.length / 300000), g = String(valor.id); for (let k = 0; k < n; k++) feitos.push(preparar('lixeira', `${g}_${k}`, { id: `${g}_${k}`, grupo: g, k, n, txt: t.slice(k * 300000, (k + 1) * 300000) })); return; }
        feitos.push(preparar(nome, valor.id, valor));
        const ex = `${nome}|${valor.id}`, e = (locais.get('exclusoes|' + ex) || {}).valor || (mapas.exclusoes && mapas.exclusoes.get(ex)); if (e && !e.vivo) { nomes.add('exclusoes'); feitos.push(preparar('exclusoes', ex, Object.assign({}, e, { vivo: true }))); }
    });
    publicar([...nomes], quieto);
    await guardarLocal([...new Map(feitos.map(r => [r.chave, r])).values()]);
    // A atividade em andamento muda a cada toque: espera um pouco e envia junto
    clearTimeout(atraso); atraso = setTimeout(enviar, [...nomes].every(n => n === 'sessoes') ? 2500 : 150);
    return voltas;
}
export const gravar = async (nome, registro, quieto) => (await lote([[nome, registro]], quieto))[0];
export const excluir = (nome, id, quieto) => lote([[nome, id, null]], quieto);
addEventListener('pagehide', () => { enviar(); });
export async function retrato() { const tx = banco.transaction('troca'), s = tx.objectStore('troca'), quando = await pedir(s.get('quando')); if (!quando) return null; const d = {}; for (const n of COLECOES) d[n] = await pedir(s.get(n)); return { quando, dados: d }; }
export const temRetrato = async () => !!(await pedir(banco.transaction('troca').objectStore('troca').get('quando')));
export async function apagarDoAparelho() { banco.close(); for (const n of [NOME(estado.uid), 'gabaritei-copia-' + estado.uid, 'gabnovo-' + estado.uid]) await new Promise(ok => { const r = indexedDB.deleteDatabase(n); r.onsuccess = r.onerror = r.onblocked = ok; }); }
