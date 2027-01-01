// Dados na memória. Ordem de leitura: cópia que o sistema em uso já guarda neste aparelho, cópia própria, nuvem.
import { armazem } from './config.js';
import { usarDados } from './regras-base.js';

export const COLECOES = ['concursos', 'materias', 'concurso_materia', 'assuntos', 'revisoes', 'questoes', 'caderno_erros', 'horas_estudo',
    'historico_tentativas', 'tarefas', 'insights', 'concurso_pesos', 'simulados', 'planejamento_materias', 'planejamento_aulas',
    'planejamento_colunas_config', 'discursivas_temas', 'discursivas_tentativas', 'discursivas_config', 'config_usuario', 'anotacoes_gerais', 'prompts_salvos'];

// Coleções que só existem no sistema novo. Ficam na área própria, nunca junto dos dados do sistema em uso.
export const PROPRIAS = ['sessoes', 'ajustes', 'lixeira'];
export const D = {};
[...COLECOES, ...PROPRIAS].forEach(n => { D[n] = []; });
export const conexao = { nuvem: null };
export const estado = { uid: null, versao: 0, avisos: [], origem: '' };
const ouvintes = new Set();
export const aoMudarDados = (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); };

const pedir = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const fim = (tx) => new Promise((ok, erro) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => erro(tx.error); });

// Abre um banco só se ele já existir. Nunca cria nem muda o banco do sistema em uso.
function abrirSeExistir(nome) {
    return new Promise((ok) => {
        const r = indexedDB.open(nome);
        let novo = false;
        r.onupgradeneeded = () => { novo = true; r.transaction.abort(); };
        r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
        r.onerror = (e) => { if (novo) e.preventDefault(); ok(null); };
        r.onblocked = () => ok(null);
    });
}
async function copiaDoSistemaEmUso(uid) {
    const b = await abrirSeExistir('gabaritei-copia-' + uid);
    if (!b) return null;
    try {
        if (!['base', 'meta', 'mudancas'].every(n => b.objectStoreNames.contains(n))) return null;
        const tx = b.transaction(['base', 'meta', 'mudancas'], 'readonly');
        const base = tx.objectStore('base'), meta = tx.objectStore('meta');
        const mudP = pedir(tx.objectStore('mudancas').getAll());
        const pares = await Promise.all(COLECOES.map(n => Promise.all([pedir(base.get(n)), pedir(meta.get(n))])));
        if (!pares.every(([r, m]) => Array.isArray(r) && m)) return null;
        const mapas = {}, ate = {};
        COLECOES.forEach((n, i) => { mapas[n] = new Map(pares[i][0].map(r => [r.id, r])); ate[n] = pares[i][1].lidoAte || 0; });
        (await mudP).forEach(m => { if (mapas[m.store]) { if (m.valor === null) mapas[m.store].delete(m.id); else mapas[m.store].set(m.id, m.valor); } });
        return { mapas, ate };
    } finally { b.close(); }
}

let proprio = null;
async function abrirProprio(uid) {
    const r = indexedDB.open('gabnovo-' + uid, 1);
    r.onupgradeneeded = () => { ['base', 'meta', 'local'].forEach(n => r.result.createObjectStore(n)); };
    proprio = await pedir(r);
}
async function copiaPropria() {
    const tx = proprio.transaction(['base', 'meta'], 'readonly');
    const pares = await Promise.all(COLECOES.map(n => Promise.all([pedir(tx.objectStore('base').get(n)), pedir(tx.objectStore('meta').get(n))])));
    if (!pares.every(([r]) => Array.isArray(r))) return null;
    const mapas = {}, ate = {};
    COLECOES.forEach((n, i) => { mapas[n] = new Map(pares[i][0].map(r => [r.id, r])); ate[n] = pares[i][1] || 0; });
    return { mapas, ate };
}
async function guardarPropria(nome, mapa, ate) {
    const tx = proprio.transaction(['base', 'meta'], 'readwrite');
    tx.objectStore('base').put([...mapa.values()], nome);
    tx.objectStore('meta').put(ate, nome);
    await fim(tx);
}

let mapas = {}, ate = {};
// O que ela fizer aqui durante a construção fica guardado só neste aparelho, por cima dos dados lidos.
const locais = new Map();
function montar(nome) {
    const m = new Map(mapas[nome] || []);
    locais.forEach((v, k) => { const i = k.indexOf('|'); if (k.slice(0, i) !== nome) return; const id = v.id; if (v.valor === null) m.delete(id); else m.set(id, v.valor); });
    D[nome] = [...m.values()];
}
function publicar(nomes, quieto) {
    nomes.forEach(montar);
    armazem.usar(D.config_usuario.find(r => r.id === 1), D.ajustes, (id, valor) => lote([['ajustes', { id, valor }]], true));
    usarDados(D);
    estado.versao++;
    if (!quieto) ouvintes.forEach(fn => fn(nomes));
}

export async function abrir(uid, nuvem, aviso) {
    estado.uid = uid; conexao.nuvem = nuvem;
    await abrirProprio(uid);
    (await pedir(proprio.transaction('local').objectStore('local').getAll())).forEach(r => locais.set(r.chave, r));
    let c = await copiaDoSistemaEmUso(uid).catch(() => null);
    let minha = false;
    if (!c) { c = await copiaPropria(); minha = !!c; }
    if (c) {
        estado.origem = minha ? 'propria' : 'aparelho';
        mapas = c.mapas; ate = c.ate;
        publicar([...COLECOES, ...PROPRIAS]);
        atualizar(uid, nuvem, minha).catch(e => { console.warn('[atualizar]', e); estado.avisos = ['semconexao']; ouvintes.forEach(fn => fn([])); });
        return true;
    }
    estado.origem = 'nuvem';
    let feitas = 0;
    await Promise.all(COLECOES.map(async n => {
        const r = await nuvem.lerTudo(uid, n);
        mapas[n] = new Map(r.regs.map(x => [x.id, x])); ate[n] = r.ate;
        aviso(++feitas, COLECOES.length);
    }));
    publicar([...COLECOES, ...PROPRIAS]);
    (async () => { for (const n of COLECOES) await guardarPropria(n, mapas[n], ate[n]); })().catch(e => console.warn('[guardar]', e));
    return true;
}

const igual = (a, b) => {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a !== a && b !== b;
    const ka = Object.keys(a).filter(k => a[k] !== undefined), kb = Object.keys(b).filter(k => b[k] !== undefined);
    return ka.length === kb.length && ka.every(k => igual(a[k], b[k]));
};
// Busca na nuvem só o que mudou depois da cópia. Exclusões aparecem pela contagem.
async function atualizar(uid, nuvem, guardar) {
    const mudaram = [];
    await Promise.all(COLECOES.map(async n => {
        const r = await nuvem.lerDesde(uid, n, ate[n]);
        let mudou = false;
        r.regs.forEach(x => { if (!igual(mapas[n].get(x.id), x)) { mapas[n].set(x.id, x); mudou = true; } });
        if (r.ate > ate[n]) ate[n] = r.ate;
        const total = await nuvem.contar(uid, n);
        if (total !== mapas[n].size) {
            if (total <= 3000) {
                const t = await nuvem.lerTudo(uid, n);
                mapas[n] = new Map(t.regs.map(x => [x.id, x])); ate[n] = Math.max(ate[n], t.ate); mudou = true;
            } else if (!estado.avisos.includes('contagem')) estado.avisos.push('contagem');
        }
        if (mudou) { mudaram.push(n); if (guardar) await guardarPropria(n, mapas[n], ate[n]); }
    }));
    if (mudaram.length) publicar(mudaram); else ouvintes.forEach(fn => fn([]));
}

// Grava várias mudanças de uma vez. Cada item: [coleção, registro] ou [coleção, id, null] para excluir.
// quieto: não redesenha a tela, para não atrapalhar quem está respondendo.
export async function lote(itens, quieto) {
    const maior = {}, feitos = [], nomes = new Set();
    itens.forEach(it => {
        const nome = it[0]; nomes.add(nome);
        let id, valor = null;
        if (it.length === 3 && it[2] === null) id = it[1];
        else {
            valor = Object.assign({}, it[1]);
            if (valor.id === undefined) { if (maior[nome] === undefined) maior[nome] = D[nome].reduce((m, x) => Math.max(m, Number(x.id) || 0), 0); valor.id = ++maior[nome]; }
            id = valor.id;
        }
        const r = { chave: nome + '|' + id, id, valor };
        locais.set(r.chave, r); feitos.push(r);
    });
    publicar([...nomes], quieto);
    const tx = proprio.transaction('local', 'readwrite'), loja = tx.objectStore('local');
    feitos.forEach(r => loja.put(r, r.chave));
    await fim(tx);
    return feitos.map(r => r.valor);
}
export const gravar = async (nome, registro, quieto) => (await lote([[nome, registro]], quieto))[0];
export const excluir = (nome, id, quieto) => lote([[nome, id, null]], quieto);
export const quantosLocais = () => [...locais.keys()].filter(k => !/^(sessoes|lixeira)\|/.test(k)).length;
export async function descartarLocais() {
    const nomes = [...new Set([...locais.keys()].map(k => k.split('|')[0]))];
    locais.clear();
    const tx = proprio.transaction('local', 'readwrite'); tx.objectStore('local').clear(); await fim(tx);
    publicar(nomes);
}
