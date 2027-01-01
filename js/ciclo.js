// O que o Ciclo grava. Mesmas regras do sistema em uso.
import { D, lote, gravar } from './dados.js';
import * as C from './calculos.js';
import { mudar } from './estudo.js';
import { armazem } from './config.js';
import * as R from './regras-base.js';

const hoje = () => R.getTodayStr(), ass = (id) => C.porId('assuntos').get(Number(id));
export const gravarVez = (v) => armazem.setItem('gabaritei_ciclo_vez', JSON.stringify(v));
const regDaAula = (curso, n) => { const l = D.planejamento_aulas.filter(r => Number(r.materia_id) === Number(curso) && parseInt(r.numero_aula) === Number(n)); return l.find(r => r.status === 'Concluida') || l[0]; };
const opAula = (curso, n, campos) => { const r = regDaAula(curso, n); return ['planejamento_aulas', Object.assign({}, r || { materia_id: Number(curso), numero_aula: Number(n), status: 'Pendente', anotacoes: '', observacoes: '', data_conclusao: null }, campos)]; };
export const gravarAula = (curso, n, campos) => lote([opAula(curso, n, campos)], true);
export const gravarLinha = (id, campos) => mudar('planejamento_materias', id, l => Object.assign(l, campos));
const gravarAssunto = (id, campos) => mudar('assuntos', id, a => Object.assign(a, campos));

// Cada matéria ganha uma ficha quando precisa guardar algo dela: pausa, adiantamento ou anotação
export async function garantirFichas() {
    const ops = [];
    C.ciclo().dados.grupos.filter(x => x.cursos.length || x.fila.length || x.ficha).forEach((g, i) => {
        if (g.ficha) { if (parseInt(g.ficha.prioridade) !== i + 1) ops.push(['planejamento_materias', Object.assign({}, g.ficha, { prioridade: i + 1 })]); return; }
        ops.push(['planejamento_materias', { tipo: 'materia', nome: g.nome, materia_oficial_id: g.materiaId, curso_solto: g.materiaId ? null : Number(g.chave.slice(1)), prioridade: i + 1, peso: g.peso, aulas_total: 0, anotacoes: (g.fichaAntiga || {}).anotacoes || '', observacoes: (g.fichaAntiga || {}).observacoes || '', zerada: true, pausada: g.pausada, motivo_pausa: g.motivo, status: 'Concluida', created_at: new Date().toISOString() }]);
    });
    if (ops.length) await lote(ops, true);
    return C.ciclo().dados;
}
// ----- Turno da vez -----
export async function guardarNotas(item, campos) {
    if (item.tipo === 'aula') { await gravarAula(item.c.id, item.n, campos); return gravarLinha(item.c.id, campos); }
    if (item.tipo === 'atividade') return gravarLinha(item.l.id, campos);
    const g = (await garantirFichas()).grupos.find(x => x.chave === item.g.chave);
    return g && g.ficha && gravarLinha(g.ficha.id, campos);
}
export const gravarTempo = (t) => {
    const min = parseInt(t.min, 10); if (!(min > 0)) return null;
    const o = String(t.onde || '');
    return gravar('horas_estudo', { data: t.data || hoje(), minutos: min, materia_id: o[0] === 'm' ? Number(o.slice(1)) : null, categoria_custom: o[0] === 'c' ? o.slice(1) : null }, true);
};
const vaga = (id) => { const i = C.ciclo().daVez; return i && i.base && i.a && Number(i.a.id) === Number(id) ? { base_de: i.g.chave } : {}; };
const marcarComecado = async (a) => { if (a && !a.comecado_em && a.status_estudo_teorico === 'aguardando_estudo') await gravarAssunto(a.id, Object.assign({ comecado_em: hoje() }, vaga(a.id))); };
export async function continuarDepois(item, ondeParou) {
    const c = C.ciclo(), prox = R.cicloProximaVez(c.vez, c.dados, R.getCicloIntervaloAtividade());
    if (item.tipo === 'aula' && String(ondeParou || '').trim()) await gravarAula(item.c.id, item.n, { em_andamento: true });
    if (item.tipo === 'assunto' && !item.fecha) await marcarComecado(item.a);
    for (const g of C.ciclo().dados.pool) if (g.ficha && g.ficha.adiantada) await gravarLinha(g.ficha.id, { adiantada: false });
    await gravarVez(prox);
}
export async function concluirAula(item) {
    const c = C.ciclo(), prox = R.cicloProximaVez(c.vez, c.dados, R.getCicloIntervaloAtividade());
    await gravarAula(item.c.id, item.n, { status: 'Concluida', em_andamento: false, data_conclusao: hoje() });
    for (const a of item.porVir) await marcarComecado(a);
    const resta = item.g.discursiva && item.tema ? item.g.fila.find(i => i.tema === item.tema && !(i.c === item.c && i.n === item.n)) : null;
    if (!resta) await gravarVez(prox);
}
export const marcarAula = (curso, n, status) => gravarAula(curso, n, { status, em_andamento: false, data_conclusao: status === 'Concluida' ? hoje() : null, origem_conclusao: null });
export async function irPara(chave, assuntoId) { await gravarVez(Object.assign({}, C.ciclo().vez, { modo: 'm', atual: chave, fixo: chave, assunto: assuntoId ? Number(assuntoId) : null })); }
export async function estudarAula(curso, n, chave) { await gravarAula(curso, n, { status: 'Pendente', em_andamento: true, data_conclusao: null }); await irPara(chave); }

// Aulas ligadas ao assunto ficam concluídas quando ele é estudado, menos as que servem a outro assunto ainda a estudar
export async function concluirAulasDoAssunto(a) {
    const mapa = R.cicloMapaDeLinks(D.assuntos), ops = [], feitas = [];
    R.linksDoAssunto(a).forEach(k => {
        let r = R.cicloLerNomeLink(k.nome), c = null;
        if (r && r.inteira) c = D.planejamento_materias.find(l => (l.nomes_link || []).some(x => String(x).toLowerCase() === r.curso) && r.n >= R.cicloFaixa(l).ini && r.n <= R.cicloFaixa(l).fim);
        else for (const l of D.planejamento_materias) { const x = (l.nomes_link || []).length && (l.aulas_lista || []).find(y => y.rot && R.chaveAssunto(y.rot) === R.chaveAssunto(k.nome)); if (x) { c = l; r = { n: Number(x.n) }; break; } }
        if (!c || R.cicloAssuntosDaAula(mapa, c, r.n).some(x => Number(x.id) !== Number(a.id) && x.status_estudo_teorico === 'aguardando_estudo')) return;
        const reg = regDaAula(c.id, r.n); if (reg && reg.status === 'Concluida') return;
        ops.push(opAula(c.id, r.n, { status: 'Concluida', em_andamento: false, data_conclusao: hoje(), origem_conclusao: `assunto:${a.id}` })); feitas.push(R.cicloNomeAula(c, r.n));
    });
    if (ops.length) await lote(ops, true);
    return feitas;
}
export async function abrirAssunto(id) {
    const a = ass(id), chave = a.base_de || C.ciclo().dados.chaveDe(a);
    await gravarVez(Object.assign({}, C.ciclo().vez, a.turno_discursiva ? { modo: 'd', assunto: Number(id) } : { modo: 'm', atual: chave, fixo: chave, assunto: Number(id) }));
}
// Está em alguma fila do Ciclo agora?
export const naFila = (id) => C.ciclo().dados.grupos.some(g => g.fila.some(i => i.a && Number(i.a.id) === Number(id)));
export async function terminarAula(id) {
    await gravarAssunto(id, Object.assign({ status_estudo_teorico: 'em_fechamento', data_fim_aula: hoje(), adiantado: false }, vaga(id)));
    const feitas = await concluirAulasDoAssunto(ass(id));
    await abrirAssunto(id);
    return feitas;
}
export async function voltarAEstudar(id) {
    await lote([...D.planejamento_aulas.filter(x => x.origem_conclusao === `assunto:${id}`).map(r => ['planejamento_aulas', Object.assign({}, r, { status: 'Pendente', em_andamento: false, data_conclusao: null, origem_conclusao: null })]),
        ['assuntos', Object.assign({}, ass(id), { status_estudo_teorico: 'aguardando_estudo', data_fim_aula: null, comecado_em: hoje() })]], true);
}
export async function concluirSemQuestoes(id) {
    const a = ass(id); let v = null;
    const nova = passando(a); if (nova) v = nova;
    await gravarAssunto(id, { status_estudo_teorico: 'em_ciclo', data_primeiro_estudo: hoje(), ultima_revisao_teorica: hoje(), proxima_revisao_teorica_manual: null, nivel_revisao: 1 });
    if (!D.revisoes.some(r => Number(r.assunto_id) === Number(id) && r.status === 'Pendente')) await gravar('revisoes', { assunto_id: Number(id), data_agendada: R.addDaysToLocalStr(hoje(), R.getRevisionIntervals()[1] || 1), data_realizada: null, status: 'Pendente' }, true);
    if (v) await gravarVez(v);
}
// Terminou o assunto da matéria da vez: o próximo turno é de outra
function passando(a) {
    const c = C.ciclo(), i = c.daVez, chave = c.dados.chaveDe(a), naVez = i && i.a && c.dados.chaveDe(i.a) === chave;
    if (c.vez.modo === 'a' || !(naVez && i.fecha) && (c.vez.modo !== 'm' || c.vez.atual !== chave)) return null;
    return R.cicloProximaVez(c.vez, c.dados, R.getCicloIntervaloAtividade());
}
export async function passarSeForDaMateria(a) { const v = passando(a); if (v) await gravarVez(v); }

// ----- Organizar -----
export const adiantarAssunto = (id, sim) => gravarAssunto(id, { adiantado: sim });
export async function ajustarMateria(chave, campos) { const g = (await garantirFichas()).grupos.find(x => x.chave === chave); if (g && g.ficha) await gravarLinha(g.ficha.id, campos); }
export async function moverEdital(id, passo) {
    const todos = D.concursos.slice().sort(R.compararConcursosPorOrdem).map(c => Object.assign({}, c)), foco = new Set(R.getConcursosFocoIdsAtivos(D.concursos).map(Number)), l = todos.filter(c => foco.has(Number(c.id)));
    const i = l.findIndex(c => Number(c.id) === Number(id)), j = i + passo; if (i < 0 || j < 0 || j >= l.length) return;
    if (todos.some(c => typeof c.ordem !== 'number' || isNaN(c.ordem)) || new Set(todos.map(c => c.ordem)).size < todos.length) todos.forEach((c, k) => { c.ordem = k; });
    [l[i].ordem, l[j].ordem] = [l[j].ordem, l[i].ordem];
    await lote(todos.filter(c => c.ordem !== C.porId('concursos').get(Number(c.id)).ordem).map(c => ['concursos', c]), true);
}
export const dataDaProva = (id, data) => mudar('concursos', id, c => { if (data) c.data_prova = data; else delete c.data_prova; });
export async function moverAtividade(id, passo) {
    const l = C.ciclo().dados.atividades, i = l.findIndex(x => Number(x.id) === Number(id)), a = l[i], b = l[i + passo]; if (!a || !b) return;
    await lote([['planejamento_materias', Object.assign({}, a, { prioridade: b.prioridade })], ['planejamento_materias', Object.assign({}, b, { prioridade: a.prioridade })]], true);
}
export async function excluirLinha(id) {
    const linhas = D.planejamento_materias.filter(x => Number(x.id) === Number(id) || Number(x.curso_solto) === Number(id)), aulas = D.planejamento_aulas.filter(x => Number(x.materia_id) === Number(id));
    await lote([...linhas.map(x => ['planejamento_materias', x.id, null]), ...aulas.map(x => ['planejamento_aulas', x.id, null])], true);
    return [...linhas.map(x => ['planejamento_materias', x]), ...aulas.map(x => ['planejamento_aulas', x])];
}
export const salvarLinha = (id, campos) => id ? gravarLinha(id, campos) : gravar('planejamento_materias', Object.assign({ prioridade: D.planejamento_materias.reduce((m, l) => Math.max(m, parseInt(l.prioridade) || 0), 0) + 1, peso: 1, anotacoes: '', observacoes: '', created_at: new Date().toISOString() }, campos), true);
export const estudarAntes = (id, ids) => gravarAssunto(id, { estudar_antes: ids });
