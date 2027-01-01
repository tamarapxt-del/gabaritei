// Montagem e gravação dos simulados, com as regras do sistema em uso
import { D, lote, gravar } from './dados.js';
import * as C from './calculos.js';
import * as R from './regras-base.js';
import { armazem } from './config.js';
import { novoItem } from './questao.js';

const ass = (id) => C.porId('assuntos').get(Number(id));
export const ligados = (conc) => conc ? R.getConcursoLinkedSubjects(Number(conc), D.concurso_pesos, D.concurso_materia, D.assuntos, D.materias) : null;
const pesosDe = (conc) => D.concurso_pesos.filter(p => String(p.concurso_id) === String(conc) && Number(p.peso) > 0);
export const totalOficial = (conc) => { const p = pesosDe(conc); return p.length ? p.reduce((s, x) => s + Number(x.peso), 0) : D.concurso_materia.filter(x => String(x.concurso_id) === String(conc)).length; };
const feitas = () => C.lembrar('simFeitas', () => { const f = new Set(), e = new Set(); D.historico_tentativas.forEach(h => { f.add(Number(h.questao_id)); if (R.tentativaErrada(h)) e.add(Number(h.questao_id)); }); return { f, e }; });
const raiz = (q) => { const a = ass(q.assunto_id) || {}, m = Number(q.materia_id || a.materia_id || a.materia_l1_id); return [C.lembrar('raiz', () => new Map()).get(m) ?? guardarRaiz(m), m]; };
const guardarRaiz = (m) => { const r = Number(R.getRootMateriaGeralId(m, D.materias)); C.lembrar('raiz', () => new Map()).set(m, r); return r; };
export const raizDaQuestao = (q) => raiz(q)[0];
const maiusc = (x) => String(x || '').trim().toUpperCase();
const noStatus = (q, st) => { if (!st.size) return true; const { f, e } = feitas(), id = Number(q.id); return st.has('ineditas') && !f.has(id) || st.has('erradas') && e.has(id) || st.has('feitas') && f.has(id); };
// Questões que servem aos filtros, sem olhar se já foram feitas
function elegiveis(x) {
    const l = ligados(x.conc); if (l && l.isEmpty) return [];
    return D.questoes.filter(q => {
        if (q.marcada_corrigir) return false;
        if (l) { const [r, m] = raiz(q); if (!l.fullMateriaIds.has(r) && !l.fullMateriaIds.has(m) && !l.specificAssuntoIds.has(Number(q.assunto_id))) return false; }
        return (!x.assuntos || x.assuntos.has(Number(q.assunto_id))) && (!x.bancas.size || x.bancas.has(maiusc(q.banca))) && (!x.cargos.size || x.cargos.has(maiusc(q.cargo))) && (!x.anos.size || x.anos.has(String(q.ano)));
    });
}
export const disponiveis = (x) => elegiveis(x).filter(q => noStatus(q, x.status)).length;
export function escolher(x, total) {
    const { f, e } = feitas(), prio = Array.from({ length: 10 }, (_, i) => maiusc(armazem.getItem(`config_banca_prio_${i + 1}`))).filter(Boolean), todas = elegiveis(x);
    const nota = (q) => { const id = Number(q.id), b = prio.indexOf(maiusc(q.banca)); return (!f.has(id) && !q.vezes_feita ? 10000 : e.has(id) ? 5000 : 0) + (!x.bancas.size && b >= 0 ? 1000 - b * 50 : 0) + (q.ano ? (Number(q.ano) - 2000) * 10 : 0) + Math.random() * 5; };
    let pesos = null;
    if (x.conc) { const p = pesosDe(x.conc); pesos = new Map(); if (p.length) p.forEach(y => pesos.set(Number(y.materia_id), Number(y.peso))); else D.concurso_materia.filter(y => String(y.concurso_id) === String(x.conc)).forEach(y => pesos.set(Number(y.materia_id), 1)); }
    if (!pesos || !pesos.size) return todas.filter(q => noStatus(q, x.status)).map(q => [nota(q), q]).sort((a, b) => b[0] - a[0]).slice(0, total).map(y => y[1]);
    // Matéria sem questão disponível não ocupa vaga: as vagas vão para as outras, na mesma proporção
    const tem = new Set(todas.flatMap(raiz)); [...pesos.keys()].forEach(m => { if (!tem.has(m)) pesos.delete(m); }); if (!pesos.size) return [];
    const ids = [...pesos.keys()], soma = [...pesos.values()].reduce((a, b) => a + b, 0); let dado = 0, out = [];
    ids.forEach((m, i) => {
        const cota = i === ids.length - 1 ? Math.max(1, total - dado) : Math.max(1, Math.round(pesos.get(m) / soma * total)); dado += cota;
        const daMat = todas.filter(q => { const [r, n] = raiz(q); return r === m || n === m; });
        // dentro da matéria, o assunto que mais cai tem mais chance, sem repetir demais o mesmo
        const tirar = (l, n) => {
            const b = new Map(), vezes = new Map(), res = []; l.forEach(q => { const k = Number(q.assunto_id) || 0; if (!b.has(k)) b.set(k, []); b.get(k).push([nota(q), q]); }); b.forEach(y => y.sort((p, q) => q[0] - p[0]));
            const partes = R.partesPorIncidencia([...b.keys()].map(k => ass(k) || { id: k }));
            while (res.length < n) { const ch = [...b].filter(([, y]) => y.length).map(([k]) => [k, partes.get(k) / (2 * (vezes.get(k) || 0) + 1)]); if (!ch.length) break; let s = Math.random() * ch.reduce((t, c) => t + c[1], 0); const [k] = ch.find(c => (s -= c[1]) < 0) || ch[ch.length - 1]; res.push(b.get(k).shift()[1]); vezes.set(k, (vezes.get(k) || 0) + 1); }
            return res;
        };
        let p = tirar(daMat.filter(q => noStatus(q, x.status)), cota);
        if (p.length < cota) { const t = new Set(p); p = p.concat(tirar(daMat.filter(q => !t.has(q)), cota - p.length)); }
        out = out.concat(p);
    });
    if (out.length < total) { const t = new Set(out); out = out.concat(todas.filter(q => !t.has(q)).map(q => [nota(q) + (noStatus(q, x.status) ? 1e6 : 0), q]).sort((a, b) => b[0] - a[0]).slice(0, total - out.length).map(y => y[1])); }
    return out.length > total ? out.sort(() => Math.random() - .5).slice(0, total) : out;
}
export async function criar(x, qs) {
    const g = new Map(); qs.forEach(q => { const r = raizDaQuestao(q); if (!g.has(r)) g.set(r, []); g.get(r).push(q); });
    const ordem = [...g.values()].flat(), sim = { id: Date.now(), data_criacao: new Date().toISOString(), concurso_id: x.conc || null, total_questoes: qs.length, status: 'em_elaboracao', modo_correcao: x.modo, i: 0, ordem: ordem.map(q => Number(q.id)), respostas: {} };
    ordem.forEach(q => { sim.respostas[q.id] = Object.assign(novoItem(q), { assunto_id: q.assunto_id, materia_id: q.materia_id || null, acertou: null, respondida: false }); });
    return gravar('simulados', sim, true);
}
// Itens na ordem da prova, também para simulados feitos no sistema em uso
export function itens(sim) {
    const r = sim.respostas || {}, chaves = sim.ordem || Object.keys(r);
    return chaves.map(k => {
        const i = r[k] || {}, q = i.questaoObj || i;
        if (i.ris) return i;
        return Object.assign(i, { id: Number(q.id ?? k), op: null, ver: sim.status === 'concluido', res: i.acertou === true ? 'Correto' : i.acertou === false || i.acertou === 0 ? 'Errado' : null, ris: [], ras: i.rascunho || '', marcas: [], tent: null, cad: D.caderno_erros.some(e => Number(e.questao_id) === Number(q.id ?? k)), assunto_id: q.assunto_id, materia_id: q.materia_id });
    });
}
export const questaoDo = (i) => C.porId('questoes').get(Number(i.id)) || i.questaoObj || null;
export const respondida = (i) => !!(i.op || i.res || String(i.ras || '').trim());
function contas(sim) { const l = itens(sim), a = l.filter(i => i.res === 'Correto').length, n = l.length; l.forEach(i => { i.acertou = i.res ? i.res === 'Correto' : null; i.respondida = respondida(i); }); Object.assign(sim, { total_acertos: a, total_questoes: n, pct_acertos: n ? Number((a / n * 100).toFixed(1)) : 0 }); }
const tentativa = (sim, i) => { const a = ass(i.assunto_id) || {}; return { simulado_id: sim.id, questao_id: Number(i.id), materia_id: i.materia_id || a.materia_id || null, assunto_id: i.assunto_id, acertou: i.res === 'Correto', resultado: i.res, data: R.diaLocal(sim.data_conclusao) }; };
const opStatus = (i) => { const q = C.porId('questoes').get(Number(i.id)), s = i.res === 'Correto' ? 'Correta' : 'Errada'; return q && q.status !== s ? [['questoes', Object.assign({}, q, { status: s })]] : []; };
export async function entregar(sim, corrigir) {
    itens(sim).forEach(i => { i.ver = true; if (!i.res) { const c = corrigir(i); if (c) i.res = i.op === c ? 'Correto' : 'Errado'; } });
    sim.status = 'concluido'; sim.data_conclusao = new Date().toISOString(); contas(sim);
    await lote([['simulados', sim], ...D.historico_tentativas.filter(h => h.simulado_id === sim.id).map(h => ['historico_tentativas', h.id, null]), ...itens(sim).filter(i => i.res).flatMap(i => [['historico_tentativas', tentativa(sim, i)], ...opStatus(i)])], true);
}
// Mudar um resultado depois de entregar corrige a resposta que já está no histórico
export async function rejulgar(sim, i, res) {
    i.res = res; contas(sim);
    const h = D.historico_tentativas.find(x => x.simulado_id === sim.id && Number(x.questao_id) === Number(i.id));
    await lote([['simulados', sim], ['historico_tentativas', Object.assign({}, h || {}, tentativa(sim, i))], ...opStatus(i)], true);
}
export const guardar = (sim) => { contas(sim); return gravar('simulados', sim, true); };
export async function excluir(sim) { const h = D.historico_tentativas.filter(x => x.simulado_id === sim.id), volta = [['simulados', sim], ...h.map(x => ['historico_tentativas', x])]; await lote(volta.map(([n, r]) => [n, r.id, null]), true); return volta; }
export const lista = () => D.simulados.filter(s => s.tipo !== R.RM_TIPO).sort((a, b) => String(b.data_criacao || b.data_conclusao || '').localeCompare(String(a.data_criacao || a.data_conclusao || '')));
