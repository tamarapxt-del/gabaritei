// O que é gravado nos cadastros. Toda mudança pode ser desfeita, e toda exclusão passa pela lixeira.
import { D, lote, novoId, COLECOES } from './dados.js';
import { porId, nomeMateria, lembrar } from './calculos.js';
import * as R from './regras-base.js';
import { recado, janela, esc } from './ui.js';

export const DIAS_LIXEIRA = 30;
const clone = (r) => JSON.parse(JSON.stringify(r));
export const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const busca = (nome, id) => D[nome].find(r => String(r.id) === String(id));

// itens: [coleção, registro] para gravar, [coleção, id, null] para excluir
export async function aplicar(itens, texto, quieto) {
    if (!itens.length) return [];
    const ind = {}, ler = (n, id) => (ind[n] = ind[n] || new Map(D[n].map(r => [String(r.id), r]))).get(String(id));
    const antes = itens.map(i => { const id = i.length === 3 ? i[1] : i[1].id, r = id === undefined ? null : ler(i[0], id); return r ? clone(r) : null; });
    const feitos = await lote(itens, quieto);
    const volta = itens.map((i, k) => antes[k] ? [i[0], antes[k]] : feitos[k] ? [i[0], feitos[k].id, null] : null).filter(Boolean);
    if (texto) recado(texto, { texto: 'Desfazer', fazer: async () => { await lote(volta); recado('Desfeito'); } });
    return feitos;
}
// Exclui e guarda uma cópia na lixeira. outros: mudanças que acompanham a exclusão
export function apagar(titulo, pares, texto, outros = []) {
    const copia = { quando: new Date().toISOString(), titulo, itens: pares.map(([n, r]) => [n, clone(r)]), voltar: outros.filter(o => o[1].id !== undefined).map(o => [o[0], clone(busca(o[0], o[1].id))]) };
    return aplicar([...pares.map(([n, r]) => [n, r.id, null]), ...outros, ['lixeira', copia]], texto);
}
export const naLixeira = () => D.lixeira.slice().sort((a, b) => String(b.quando).localeCompare(String(a.quando)));
export async function restaurar(id) {
    const x = busca('lixeira', id); if (!x) return;
    const ind = {}, ocupado = x.itens.filter(([n, r]) => (ind[n] = ind[n] || new Set(D[n].map(y => String(y.id)))).has(String(r.id)));
    if (ocupado.length) return recado('Parte destes registros já existe. Nada foi restaurado');
    await aplicar([...x.itens, ...(x.voltar || []).filter(([n, r]) => busca(n, r.id)), ['lixeira', x.id, null]], `Restaurado: ${x.titulo}`);
}
export const esvaziar = (id) => lote([['lixeira', Number(id), null]]);
export async function limparVencidos() {
    const limite = Date.now() - DIAS_LIXEIRA * 86400000, l = D.lixeira.filter(x => Date.parse(x.quando) < limite);
    if (l.length) await lote(l.map(x => ['lixeira', x.id, null]), true);
}
export function confirmar(titulo, texto, botao, fazer) {
    janela(titulo, `<p style="overflow-wrap:anywhere">${esc(texto)}</p><div class="fila" style="justify-content:flex-end;margin-top:20px"><button type="button" class="bt" data-nao>Cancelar</button><button type="button" class="bt perigo" data-sim>${esc(botao)}</button></div>`, (c, fechar) => {
        c.querySelector('[data-nao]').onclick = fechar; c.querySelector('[data-sim]').onclick = () => { fechar(); fazer(); };
    });
}

// ----- Árvore de matérias e assuntos -----
export const ehRaiz = (m) => Number(m.nivel) === 1 || !m.parent_id;
export const nos = () => lembrar('nos', () => { const m = new Map(); D.materias.forEach(x => { if (ehRaiz(x)) return; const k = Number(x.parent_id); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); m.forEach(l => l.sort((a, b) => R.cicloOrdemNatural(a.nome, b.nome))); return m; });
const filhos = (id) => nos().get(Number(id)) || [];
export const descendentes = (id) => [Number(id), ...filhos(id).flatMap(f => descendentes(f.id))];
const altura = (id) => 1 + Math.max(0, ...filhos(id).map(f => altura(f.id)));
const folha = (a) => Number(a.materia_l4_id || a.materia_l3_id || a.materia_l2_id || a.materia_id);
const niveisDe = (a) => [a.materia_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id].map(Number).filter(Boolean);
export const assuntosDo = (id) => { const s = new Set(descendentes(id)); return D.assuntos.filter(a => niveisDe(a).some(x => s.has(x))); };
export const assuntoDoNo = () => lembrar('assNo', () => new Map(D.assuntos.map(a => [folha(a), a])));
// Refaz nome e caminho dos assuntos a partir da árvore, como no sistema em uso. Muda de matéria leva junto questões, erros, histórico e vínculos
function refazer(assuntos, mat) {
    const itens = [], trocas = new Map();
    assuntos.forEach(a => {
        const c = []; let x = mat.get(folha(a)); const vistos = new Set();
        while (x && !vistos.has(x.id)) { vistos.add(x.id); c.unshift(x); x = x.parent_id ? mat.get(Number(x.parent_id)) : null; }
        if (!c.length) return;
        const [l1, l2, l3, l4] = c, n = Object.assign({}, a, { materia_id: l1.id, materia_l2_id: l2 ? l2.id : null, materia_l3_id: l3 ? l3.id : null, materia_l4_id: l4 ? l4.id : null, nome_assunto: l2 ? l2.nome : '', subassunto_1: l2 ? l2.nome : '', subassunto_2: l3 ? l3.nome : '', subassunto_3: l4 ? l4.nome : '' });
        if (Number(n.materia_id) !== Number(a.materia_id)) trocas.set(Number(a.id), [Number(a.materia_id), Number(n.materia_id)]);
        itens.push(['assuntos', n]);
    });
    if (trocas.size) ['questoes', 'caderno_erros', 'historico_tentativas', 'concurso_materia'].forEach(n => D[n].forEach(r => { const t = trocas.get(Number(r.assunto_id)); if (t && Number(r.materia_id) === t[0]) itens.push([n, Object.assign({}, r, { materia_id: t[1] })]); }));
    return itens;
}
const repetido = (nome, pai, menos) => (pai ? filhos(pai) : D.materias.filter(ehRaiz)).some(x => Number(x.id) !== Number(menos) && R.chaveAssunto(x.nome) === R.chaveAssunto(nome));
export async function renomearNo(id, nome) {
    const no = porId('materias').get(Number(id)); nome = nome.trim(); if (!no || !nome) return false;
    if (repetido(nome, ehRaiz(no) ? null : no.parent_id, id)) { recado('Já existe um com esse nome aqui'); return false; }
    const novo = Object.assign({}, no, { nome }), mat = new Map(porId('materias')); mat.set(Number(id), novo);
    await aplicar([['materias', novo], ...refazer(assuntosDo(id), mat)], 'Nome salvo'); return true;
}
// pai null: o item vira matéria
export async function moverNo(id, pai) {
    const no = porId('materias').get(Number(id)), p = pai ? porId('materias').get(Number(pai)) : null; if (!no) return false;
    const base = p ? Number(p.nivel) || 1 : 0;
    if (base + altura(id) > 4) { recado('Não cabe aqui: a árvore vai até 4 níveis'); return false; }
    if (repetido(no.nome, pai, id)) { recado('Já existe um com esse nome no destino'); return false; }
    const mat = new Map(porId('materias')), ops = [];
    const descer = (n, nivel, mae) => { const r = Object.assign({}, n, { nivel, parent_id: mae }); mat.set(Number(n.id), r); ops.push(['materias', r]); filhos(n.id).forEach(f => descer(f, nivel + 1, n.id)); };
    descer(no, base + 1, p ? p.id : null);
    await aplicar([...ops, ...refazer(assuntosDo(id), mat)], 'Movido com os assuntos e as questões'); return true;
}
// Troca a posição entre irmãos e refaz a numeração 01, 02, 03
export async function ordenarNo(id, d) {
    const no = porId('materias').get(Number(id)); if (!no || ehRaiz(no)) return;
    const l = filhos(no.parent_id).slice(), i = l.findIndex(x => Number(x.id) === Number(id)), j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    const mat = new Map(porId('materias')), ops = [], mexeu = [];
    l.forEach((x, k) => { const nome = `${String(k + 1).padStart(2, '0')}.${String(x.nome).replace(/^\s*\d+\s*[.)\-–]\s*/, '')}`; if (nome === x.nome) return; const r = Object.assign({}, x, { nome }); mat.set(Number(x.id), r); ops.push(['materias', r]); mexeu.push(x.id); });
    const ass = new Map(mexeu.flatMap(assuntosDo).map(a => [a.id, a]));
    await aplicar([...ops, ...refazer([...ass.values()], mat)], 'Ordem salva');
}
const ligados = (ass) => {
    const s = new Set(ass.map(a => Number(a.id))), qs = D.questoes.filter(q => s.has(Number(q.assunto_id))), qi = new Set(qs.map(q => Number(q.id)));
    return { qs, pares: [...qs.map(q => ['questoes', q]), ...D.caderno_erros.filter(e => s.has(Number(e.assunto_id)) || qi.has(Number(e.questao_id))).map(e => ['caderno_erros', e]), ...D.revisoes.filter(r => s.has(Number(r.assunto_id))).map(r => ['revisoes', r]), ...D.concurso_materia.filter(j => j.assunto_id && s.has(Number(j.assunto_id))).map(j => ['concurso_materia', j])] };
};
export const contaDo = (ass) => { const l = ligados(ass); return { questoes: l.qs.length, erros: l.pares.filter(p => p[0] === 'caderno_erros').length, resumos: ass.filter(a => String(a.html_conteudo || '').trim()).length }; };
export function excluirNo(id) {
    const no = porId('materias').get(Number(id)), ids = new Set(descendentes(id)), ass = assuntosDo(id);
    const pares = [...D.materias.filter(m => ids.has(Number(m.id))).map(m => ['materias', m]), ...ass.map(a => ['assuntos', a]), ...ligados(ass).pares];
    D.concurso_materia.forEach(j => { if (!j.assunto_id && ids.has(Number(j.materia_id))) pares.push(['concurso_materia', j]); });
    D.concurso_pesos.forEach(p => { if (ids.has(Number(p.materia_id))) pares.push(['concurso_pesos', p]); });
    return apagar(no.nome, pares, `Excluído: ${no.nome}`);
}
// Exclui o assunto e o nível dele na árvore, quando nada mais o usa
export function excluirAssunto(a) {
    const pares = [['assuntos', a], ...ligados([a]).pares]; let id = folha(a); const fora = new Set();
    for (let k = 0; k < 3; k++) { const n = porId('materias').get(id); if (!n || ehRaiz(n) || filhos(id).some(f => !fora.has(Number(f.id))) || D.assuntos.some(x => x.id !== a.id && niveisDe(x).includes(id))) break; pares.push(['materias', n]); fora.add(id); id = Number(n.parent_id); }
    return apagar(`${nomeMateria(a.materia_id)}: ${R.nomeCompletoAssunto(a)}`, pares, 'Assunto excluído');
}
export async function novaMateria(nome) {
    nome = nome.trim(); if (!nome) return null;
    const ja = D.materias.find(m => ehRaiz(m) && R.chaveAssunto(m.nome) === R.chaveAssunto(nome)); if (ja) { recado('Esta matéria já existe'); return ja; }
    return (await aplicar([['materias', { nome, nivel: 1, parent_id: null }]], 'Matéria cadastrada'))[0];
}
// Cria assuntos a partir da prévia de planejarAssuntos. estudado: entra no ciclo de revisão em vez de A estudar
export async function criarAssuntos(itens, estudado, primeira, extras = [], texto) {
    const ops = [], mats = D.materias.slice(), vinc = D.concurso_materia.slice(), ids = [];
    const id = novoId;
    const por = (n, r) => { const x = Object.assign({ id: id(n) }, r); ops.push([n, x]); return x; };
    const no = (nome, nivel, pai) => { const a = mats.find(m => Number(m.nivel) === nivel && Number(m.parent_id) === Number(pai) && R.chaveAssunto(m.nome) === R.chaveAssunto(nome)); if (a) return a.id; const r = por('materias', { nome, nivel, parent_id: Number(pai) }); mats.push(r); return r.id; };
    const hoje = R.getTodayStr(); let criados = 0, vinculados = 0;
    itens.forEach(p => {
        if (p.repetido) return;
        let a = p.existente;
        if (!a) {
            if (!p.materia_id) { const ja = mats.find(m => ehRaiz(m) && R.chaveAssunto(m.nome) === R.chaveAssunto(p.nova_materia)); p.materia_id = ja ? ja.id : (() => { const r = por('materias', { nome: p.nova_materia, nivel: 1, parent_id: null }); mats.push(r); return r.id; })(); }
            const [n1, n2, n3] = p.niveis, l2 = no(n1, 2, p.materia_id), l3 = n2 ? no(n2, 3, l2) : null, l4 = n3 ? no(n3, 4, l3) : null, links = (p.links || []).join('\n');
            a = por('assuntos', Object.assign({ materia_id: Number(p.materia_id), materia_l2_id: l2, materia_l3_id: l3, materia_l4_id: l4, nome_assunto: n1, subassunto_1: n1, subassunto_2: n2 || '', subassunto_3: n3 || '', html_conteudo: '', resumo_vespera: '', pdf_name: links ? 'Link Google Drive' : null, pdf_data: links || null, nivel_revisao: 1, data_cadastro: hoje, ultima_revisao_teorica: null, proxima_revisao_teorica_manual: null }, estudado ? {} : { status_estudo_teorico: 'aguardando_estudo', origem_cadastro: 'a_estudar' }, (p.estudar_antes || []).length ? { estudar_antes: p.estudar_antes } : {}));
            if (estudado) por('revisoes', { assunto_id: a.id, data_agendada: primeira || R.addDaysToLocalStr(hoje, R.getRevisionIntervals()[1] || 1), data_realizada: null, status: 'Pendente' });
            criados++;
        }
        ids.push(a.id); p.criado = a.id;
        (p.novosVinculos || []).forEach(c => {
            const da = vinc.filter(j => Number(j.concurso_id) === c && Number(j.materia_id) === Number(a.materia_id));
            if (da.length && da.every(j => !j.assunto_id)) return;
            vinc.push(por('concurso_materia', { concurso_id: c, materia_id: Number(a.materia_id), assunto_id: Number(a.id) })); if (p.existente) vinculados++;
        });
    });
    const mais = typeof extras === 'function' ? extras(itens) : extras;
    await aplicar([...ops, ...mais], texto || `${criados} ${criados === 1 ? 'assunto cadastrado' : 'assuntos cadastrados'}${vinculados ? `, ${vinculados} com vínculo novo` : ''}`);
    return ids;
}
export async function situar(a, estudar) {
    const pend = D.revisoes.filter(r => Number(r.assunto_id) === Number(a.id) && r.status === 'Pendente'), n = Object.assign({}, a, { status_estudo_teorico: estudar ? 'aguardando_estudo' : 'em_ciclo' }), ops = [['assuntos', n]];
    if (estudar) pend.forEach(r => ops.push(['revisoes', r.id, null])); else if (!pend.length) ops.push(['revisoes', { assunto_id: Number(a.id), data_agendada: R.addDaysToLocalStr(R.getTodayStr(), R.getRevisionIntervals()[1] || 1), data_realizada: null, status: 'Pendente' }]);
    await aplicar(ops, estudar ? 'Passou para A estudar' : 'Passou para estudado. As revisões começam agora');
}

// ----- Concursos -----
export const concursos = () => D.concursos.slice().sort(R.compararConcursosPorOrdem);
export const pertence = () => lembrar('pert', () => R.criarLeitorDeConcursos(D.concurso_materia));
export const pesosDe = (c) => new Map(D.concurso_pesos.filter(p => Number(p.concurso_id) === Number(c) && parseFloat(p.peso) > 0).map(p => [Number(p.materia_id), p]));
export const editar = (nome, r, campos, texto = 'Salvo') => aplicar([[nome, Object.assign({}, r, campos)]], texto);
export async function novoConcurso(nome, data) {
    nome = nome.trim(); if (!nome) return null;
    if (D.concursos.some(c => plano(c.nome) === plano(nome))) { recado('Este concurso já existe'); return null; }
    // A lista de foco antiga vale só para concurso sem a marca própria. O novo já nasce marcado
    return (await aplicar([['concursos', Object.assign({ nome, ordem: Math.max(-1, ...D.concursos.map(c => Number(c.ordem) || 0)) + 1, eh_foco: false }, data ? { data_prova: data } : {})]], 'Concurso cadastrado'))[0];
}
export function moverConcurso(id, d) {
    const l = concursos(), i = l.findIndex(c => Number(c.id) === Number(id)), j = i + d; if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    return aplicar(l.map((c, k) => c.ordem === k ? null : ['concursos', Object.assign({}, c, { ordem: k })]).filter(Boolean), 'Ordem salva');
}
export function focar(c) {
    if (R.concursoEncerrado(c)) return recado('A prova já passou. Para voltar ao foco, mude a data da prova');
    const foco = new Set(R.getConcursosFocoIdsAtivos(D.concursos, true)), novo = !foco.has(Number(c.id));
    const ops = D.concursos.filter(x => x.eh_foco === undefined || x.id === c.id).map(x => ['concursos', Object.assign({}, x, { eh_foco: x.id === c.id ? novo : foco.has(Number(x.id)) })]);
    return aplicar(ops, novo ? `${c.nome} entrou no foco` : `${c.nome} saiu do foco`);
}
export const excluirConcurso = (c) => apagar(c.nome, [['concursos', c], ...['concurso_pesos', 'concurso_materia'].flatMap(n => D[n].filter(r => Number(r.concurso_id) === Number(c.id)).map(r => [n, r]))], `Concurso excluído: ${c.nome}`);
export function salvarPesos(c, novos) {
    const ja = pesosDe(c.id), ops = [];
    novos.forEach((v, m) => { const p = ja.get(m); if (!v && p) ops.push(['concurso_pesos', p.id, null]); else if (v && !p) ops.push(['concurso_pesos', { concurso_id: Number(c.id), materia_id: m, peso: v }]); else if (v && Number(p.peso) !== v) ops.push(['concurso_pesos', Object.assign({}, p, { peso: v })]); });
    if (!ops.length) return recado('Nenhum peso mudou');
    return aplicar(ops, 'Pesos salvos');
}
// marcados: Map assunto → ligado ou não, só com o que mudou
export const salvarVinculos = (cId, mudou) => { const ops = opsVinculos(cId, mudou); return ops.length ? aplicar(ops, 'Assuntos do edital salvos') : recado('Nada mudou'); };
export function opsVinculos(cId, mudou) {
    const c = Number(cId), ops = [], tem = pertence(), porMat = new Map();
    mudou.forEach((v, id) => { const a = porId('assuntos').get(Number(id)); if (a && tem(a, c) !== v) { const k = Number(a.materia_id); if (!porMat.has(k)) porMat.set(k, []); porMat.get(k).push([a, v]); } });
    const linhas = D.concurso_materia.filter(j => Number(j.concurso_id) === c);
    porMat.forEach((l, m) => {
        const arv = new Set(descendentes(m)), largos = linhas.filter(j => !j.assunto_id && arv.has(Number(j.materia_id)));
        const novo = new Map(l.map(([a, v]) => [Number(a.id), v])), por = (a) => ops.push(['concurso_materia', { concurso_id: c, materia_id: m, assunto_id: Number(a.id) }]);
        largos.forEach(j => ops.push(['concurso_materia', j.id, null]));
        D.assuntos.filter(a => Number(a.materia_id) === m).forEach(a => {
            const id = Number(a.id), quer = novo.has(id) ? novo.get(id) : tem(a, c), proprias = linhas.filter(j => Number(j.assunto_id) === id);
            if (!quer) proprias.forEach(j => ops.push(['concurso_materia', j.id, null])); else if (!proprias.length) por(a);
        });
    });
    return ops;
}

// ----- Questões -----
export const chaveQ = R.normalizeForComparison;
export const chaves = () => lembrar('chavesQ', () => { const m = new Map(); D.questoes.forEach(q => { const k = chaveQ(q.enunciado); if (k) { if (m.has(k)) m.get(k).push(q); else m.set(k, [q]); } }); return m; });
export function excluirQuestoes(ids) {
    const s = new Set(ids.map(Number)), qs = D.questoes.filter(q => s.has(Number(q.id)));
    return apagar(`${qs.length} ${qs.length === 1 ? 'questão' : 'questões'}`, [...qs.map(q => ['questoes', q]), ...D.caderno_erros.filter(e => s.has(Number(e.questao_id))).map(e => ['caderno_erros', e])], `${qs.length} ${qs.length === 1 ? 'questão excluída' : 'questões excluídas'}`);
}
export function mudarQuestoes(ids, campos, texto) {
    const s = new Set(ids.map(Number)), ops = D.questoes.filter(q => s.has(Number(q.id))).map(q => ['questoes', Object.assign({}, q, campos)]);
    if (campos.assunto_id) { const a = porId('assuntos').get(Number(campos.assunto_id)); ops.forEach(o => { const r = o[1]; r.materia_id = Number(a.materia_id); delete r.materia_l2_id; delete r.materia_l3_id; delete r.materia_l4_id; }); D.caderno_erros.forEach(e => { if (s.has(Number(e.questao_id)) && e.assunto_id) ops.push(['caderno_erros', Object.assign({}, e, { assunto_id: Number(a.id), materia_id: Number(a.materia_id) })]); }); }
    return aplicar(ops, texto);
}
// Junta alternativas separadas ao enunciado, no formato que os dois sistemas entendem
export function lerItem(j) {
    if (!j || typeof j !== 'object') return null;
    const t = (...n) => { for (const k of n) if (j[k] !== undefined && j[k] !== null && String(j[k]).trim()) return String(j[k]).trim(); return ''; };
    let e = t('enunciado', 'questao'); const alt = j.alternativas, lista = Array.isArray(alt) ? alt : alt && typeof alt === 'object' ? Object.keys(alt).sort().map(k => alt[k]) : [];
    const a = lista.map(x => String(x && typeof x === 'object' ? x.texto || '' : x ?? '').trim().replace(/^\(?[A-Ea-e]\s*[).\-–]\s+/, ''));
    if (a.length) e += '\n\n' + a.map((x, i) => `${'ABCDEFGH'[i]}) ${x}`).join('\n');
    const info = R.tentarExtrairInfoEnunciado(e) || {};
    const q = R.corrigirMetadadosQuestao({ banca: t('banca') || info.banca || '', cargo: t('cargo', 'orgao') || info.cargo || '', ano: String(t('ano') || info.ano || ''), enunciado: e, gabarito: t('gabarito', 'resposta_correta'), comentarios: t('comentarios', 'comentario') });
    return { q, vazias: a.filter(x => !x).length, materia: t('materia', 'materia_nome', 'materia_l1'), niveis: [t('assunto', 'nome_assunto'), t('subassunto_1'), t('subassunto_2'), t('subassunto_3')].filter((x, i, l) => x && l.indexOf(x) === i).slice(0, 3) };
}
// Acha no cadastro o assunto citado no arquivo. Só aceita quando há um único candidato
export function acharAssunto(materia, niveis) {
    if (!niveis.length) return null;
    const k = R.chaveAssunto, m = materia ? D.materias.find(x => ehRaiz(x) && k(x.nome) === k(materia)) : null, l = D.assuntos.filter(a => !m || Number(a.materia_id) === Number(m.id)); if (materia && !m) return null;
    const cam = (a) => [a.subassunto_1 || a.nome_assunto, a.subassunto_2, a.subassunto_3].filter(Boolean).map(k).join('|'), alvo = niveis.map(k).join('|'), fim = k(niveis[niveis.length - 1]);
    for (const f of [a => cam(a) === alvo, a => k(R.nomeFolhaAssunto(a)) === fim]) { const r = l.filter(f); if (r.length === 1) return r[0]; if (r.length) return null; }
    return null;
}
export function textoJson(t) {
    t = String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''); if (!t) return [];
    try { const r = JSON.parse(t); return Array.isArray(r) ? r : Array.isArray(r.questoes) ? r.questoes : [r]; } catch (e) {
        // Resposta em partes: vários arrays seguidos
        const r = JSON.parse('[' + t.replace(/\]\s*\[/g, '],[') + ']'); return r.flat();
    }
}

// ----- Backup -----
// Compara um arquivo de backup com os dados atuais. Aceita o do sistema anterior e o deste
export function lerBackup(texto) {
    const j = JSON.parse(texto), d = j && j.dados ? j.dados : j; if (!d || !Array.isArray(d.questoes) || !Array.isArray(d.assuntos) || !d.assuntos.length) return null;
    const ordem = (x) => JSON.stringify(x, (k, y) => y && typeof y === 'object' && !Array.isArray(y) ? Object.fromEntries(Object.entries(y).filter(([c]) => !['_ass', '_q', '_mNome', '_nbLink'].includes(c)).sort(([a], [b]) => a < b ? -1 : 1)) : y);
    const ops = [], conta = { muda: 0, volta: 0, sai: 0 };
    COLECOES.filter(n => n !== 'config_usuario' && Array.isArray(d[n])).forEach(n => {
        const a = new Map(D[n].map(r => [String(r.id), r])), vistos = new Set();
        d[n].forEach(r => { if (r.id === undefined) return; const k = String(r.id), x = a.get(k); vistos.add(k); if (!x) { conta.volta++; ops.push([n, r]); } else if (ordem(x) !== ordem(r)) { conta.muda++; ops.push([n, r]); } });
        a.forEach((r, k) => { if (!vistos.has(k)) { conta.sai++; ops.push([n, r.id, null]); } });
    });
    return { ops, conta, quando: j.data || '' };
}
