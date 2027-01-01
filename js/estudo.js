// O que é gravado quando ela estuda. As regras são as do sistema em uso.
import { D, lote, gravar } from './dados.js';
import { porId, nomeMateria } from './calculos.js';
import { armazem } from './config.js';
import * as R from './regras-base.js';

const hoje = () => R.getTodayStr();
const copia = (nome, id) => { const r = porId(nome).get(Number(id)); return r ? Object.assign({}, r) : null; };
export async function mudar(nome, id, fn) { const r = copia(nome, id); if (!r) return null; fn(r); await gravar(nome, r, true); return r; }
export const repor = (nome, r) => gravar(nome, r, true);
const somarDias = (n) => R.addDaysToLocalStr(hoje(), n);
const etapas = () => R.getErrorIntervals();

// Primeira resposta cria o registro no histórico. Mudar o resultado corrige esse mesmo registro.
export async function julgar(item, res, extra = {}) {
    const q = copia('questoes', item.id); if (!q || item.res === res) { item.res = res; return; }
    const ops = [], primeira = item.tent === null || item.tent === undefined;
    q.status = res === 'Correto' ? 'Correta' : 'Errada';
    if (item.ras) q.resposta_usuario = item.ras;
    if (primeira) {
        q.vezes_feita = (q.vezes_feita || 0) + 1;
        ops.push(['historico_tentativas', Object.assign({ questao_id: q.id, assunto_id: q.assunto_id, data: hoje(), resultado: res }, extra, 'acertou' in extra ? { acertou: res === 'Correto' } : {})]);
    } else {
        const t = copia('historico_tentativas', item.tent);
        if (t) { t.resultado = res; if (t.acertou !== undefined) t.acertou = res === 'Correto'; ops.push(['historico_tentativas', t]); }
    }
    item.res = res;
    const r = await lote([...ops, ['questoes', q]], true);
    if (primeira) item.tent = r[0].id;
}
const noCaderno = (questaoId) => D.caderno_erros.find(e => Number(e.questao_id) === Number(questaoId));
export async function caderno(questaoId, d) {
    const ja = noCaderno(questaoId), c = { data_erro: hoje(), tipo_erro: d.tipo || 'N/A', o_que_errei: d.oque || '', regra_correta: d.regra || '', observacoes: d.obs || '', status: 'Ativo', nivel_revisao: 1, proxima_revisao: somarDias(R.diasEtapa1Erro()) };
    await gravar('caderno_erros', ja ? Object.assign({}, ja, c, { reincidencia: (ja.reincidencia || 0) + (d.mesma ? 0 : 1) }) : Object.assign({ questao_id: Number(questaoId), reincidencia: 0 }, c), true);
}
export async function chute(questaoId) {
    const ja = noCaderno(questaoId), c = { status: 'Ativo', nivel_revisao: 1, tipo_erro: 'Chute', proxima_revisao: somarDias(R.diasEtapa1Erro()) };
    await gravar('caderno_erros', ja ? Object.assign({}, ja, c) : Object.assign({ questao_id: Number(questaoId), data_erro: hoje(), o_que_errei: '', regra_correta: '', observacoes: '', reincidencia: 0 }, c), true);
}
export const insight = (questaoId, origem, assuntoId, texto) => gravar('insights', { questao_id: questaoId || null, assunto_id: Number(assuntoId) || null, origem, texto, data_criacao: hoje(), status: 'Ativo' }, true);
export const insightsAtivos = (assuntoId) => D.insights.filter(i => Number(i.assunto_id) === Number(assuntoId) && i.status === 'Ativo');
export const incluirInsights = (assuntoId) => lote(insightsAtivos(assuntoId).map(i => ['insights', Object.assign({}, i, { status: 'Incluido' })]), true);
export const registroTempo = (t) => t && Number(t.min) > 0 ? [['horas_estudo', { data: t.data || hoje(), minutos: parseInt(t.min, 10), materia_id: t.materia || null, categoria_custom: t.categoria || null }]] : [];

// ----- Questões de um assunto -----
const bancas = () => Array.from({ length: 10 }, (_, i) => String(armazem.getItem(`config_banca_prio_${i + 1}`) || '').trim().toUpperCase()).filter(Boolean);
export function escolherQuestoes(assuntoId, qtd, fora = new Set()) {
    const feitas = new Set(), erradas = new Set(), prio = bancas();
    D.historico_tentativas.forEach(t => { if (Number(t.assunto_id) !== Number(assuntoId)) return; feitas.add(Number(t.questao_id)); if (R.tentativaErrada(t)) erradas.add(Number(t.questao_id)); });
    const nota = (q) => {
        const id = Number(q.id), b = prio.indexOf(String(q.banca || '').trim().toUpperCase());
        return (!feitas.has(id) && !q.vezes_feita ? 10000 : erradas.has(id) ? 5000 : 0) + (b >= 0 ? 1000 - b * 50 : 0) + (q.ano ? (Number(q.ano) - 2000) * 10 : 0) + Math.random() * 5;
    };
    return D.questoes.filter(q => Number(q.assunto_id) === Number(assuntoId) && !fora.has(Number(q.id))).map(q => [nota(q), q]).sort((a, b) => b[0] - a[0]).slice(0, qtd).map(x => x[1]);
}
export function maisUma(assuntoId, usadas) {
    const livres = D.questoes.filter(q => Number(q.assunto_id) === Number(assuntoId) && !usadas.has(Number(q.id)));
    const antes = livres.filter(q => q.status === 'Errada' || q.status === 'Nao Feita'), lista = antes.length ? antes : livres;
    return lista[Math.floor(Math.random() * lista.length)] || null;
}
function proximoNivel(ass, acertos, total) {
    const mapa = R.getRevisionIntervals(), n = ass.nivel_revisao || 1, peso = (d) => R.getIntervaloComPeso(ass.materia_id, d);
    const pct = total ? Math.round(acertos / total * 100) : null, passou = pct === null || pct >= R.getEvolucaoPctConfig();
    if (!passou) return { nivel: n, dias: peso(mapa[n]), pct, passou, antes: n };
    return n < 5 ? { nivel: n + 1, dias: peso(mapa[n + 1]), pct, passou, antes: n } : { nivel: 5, dias: peso(60), pct, passou, antes: n };
}
export async function concluirQuestoes(revisaoId, assuntoId, itens, tempo) {
    const ass = copia('assuntos', assuntoId), rev = copia('revisoes', revisaoId), certas = itens.filter(i => i.res === 'Correto').length, ops = registroTempo(tempo);
    const primeira = R.assuntoAEstudar(ass);
    let r;
    if (primeira) {
        r = { nivel: 1, dias: R.getIntervaloComPeso(ass.materia_id, R.getRevisionIntervals()[1]), primeira: true };
        Object.assign(ass, { status_estudo_teorico: 'em_ciclo', data_primeiro_estudo: hoje(), ultima_revisao_teorica: hoje(), proxima_revisao_teorica_manual: null });
    } else r = proximoNivel(ass, certas, itens.length);
    ass.nivel_revisao = r.nivel;
    if (rev) ops.push(['revisoes', Object.assign(rev, { status: 'Concluida', data_realizada: hoje() })]);
    ops.push(['assuntos', ass], ['revisoes', { assunto_id: ass.id, data_agendada: somarDias(r.dias), data_realizada: null, status: 'Pendente' }]);
    await lote(ops, true);
    armazem.setItem('last_completed_materia_id', ass.materia_id);
    return Object.assign(r, { certas, total: itens.length, data: somarDias(r.dias) });
}
export async function revisaoDoAssunto(assuntoId) {
    return D.revisoes.find(r => Number(r.assunto_id) === Number(assuntoId) && r.status === 'Pendente') || gravar('revisoes', { assunto_id: Number(assuntoId), data_agendada: hoje(), data_realizada: null, status: 'Pendente' }, true);
}
export const adiarQuestoes = (revisaoId) => mudar('revisoes', revisaoId, r => { r.data_agendada = somarDias(1); });

// ----- Caderno de Erros: grava tudo ao concluir a sessão -----
export async function concluirErros(itens, tempo) {
    const ops = registroTempo(tempo), dias = etapas(), conta = { acertou: 0, errou: 0, adiado: 0 };
    itens.forEach(it => {
        const s = it.adiado ? 'adiado' : it.res === 'Correto' ? 'acertou' : it.res === 'Errado' ? 'errou' : null, e = s && copia('caderno_erros', it.erro); if (!e) return;
        conta[s]++;
        const n = e.nivel_revisao || 1;
        // No sistema em uso, adiar também lançava um erro no histórico. Aqui, adiar só muda a data.
        if (s === 'adiado') { e.proxima_revisao = somarDias(1); ops.push(['caderno_erros', e]); return; }
        const q = copia('questoes', it.id);
        if (q) { q.vezes_feita = (q.vezes_feita || 0) + 1; ops.push(['questoes', q], ['historico_tentativas', { questao_id: q.id, assunto_id: q.assunto_id, data: hoje(), resultado: it.res }]); }
        e.ultima_revisao = hoje();
        if (s === 'acertou') { if (n >= 5) e.status = 'Superado'; else { e.nivel_revisao = n + 1; e.proxima_revisao = somarDias(dias[n + 1] || 1); } } else {
            e.nivel_revisao = 1; e.reincidencia = (e.reincidencia || 0) + 1; e.proxima_revisao = somarDias(dias[1] || 1);
            if (it.obs) e.observacoes = (e.observacoes || '') + ` | [${hoje().split('-').reverse().join('/')}]: ${it.obs}`;
        }
        ops.push(['caderno_erros', e]);
    });
    await lote(ops, true);
    return conta;
}

// ----- Teoria -----
export async function concluirTeoria(assuntoId) {
    await incluirInsights(assuntoId);
    return mudar('assuntos', assuntoId, a => Object.assign(a, { ultima_revisao_teorica: hoje(), status_estudo_teorico: 'em_ciclo', proxima_revisao_teorica_manual: null }));
}
export const marcarTeoria = (assuntoId, data) => mudar('assuntos', assuntoId, a => { a.proxima_revisao_teorica_manual = data; });
export const amanha = () => somarDias(1);

// ----- Revisão por matéria -----
export const TIPO_MATERIA = R.RM_TIPO;
function escolherDaMateria(lista, qtd) {
    const prio = bancas(), ultima = new Map();
    D.historico_tentativas.forEach(t => { const k = Number(t.questao_id), d = R.diaLocal(t.data); if (d && d > (ultima.get(k) || '')) ultima.set(k, d); });
    return lista.map(q => { const i = prio.indexOf(String(q.banca || '').trim().toUpperCase()); return { q, i: prio.length ? (i < 0 ? 999 : i) : 0, u: ultima.get(Number(q.id)) || '', r: Math.random() }; })
        .sort((a, b) => a.i - b.i || (a.u < b.u ? -1 : a.u > b.u ? 1 : 0) || a.r - b.r).slice(0, qtd).map(x => x.q);
}
export const maisUmaDaMateria = (sub) => escolherDaMateria(D.questoes.filter(q => Number(q.assunto_id) === sub.assunto_id && !sub.questoes.some(i => i.id === Number(q.id))), 1)[0] || null;
export async function iniciarMateria(linha, novoItem) {
    const qtd = R.getSessaoQtdConfig(), agora = new Date().toISOString();
    const subs = linha.subassuntos_foco.filter(a => !R.assuntoAEstudar(a)).map(a => ({ id: Number(a.id), nome: a.nome_assunto || R.nomeCompletoAssunto(a) })).sort(R.rmCompararSub).map((a, i) => {
        const qs = escolherDaMateria(D.questoes.filter(q => Number(q.assunto_id) === a.id && !q.marcada_corrigir), qtd);
        return { assunto_id: a.id, nome: a.nome, ordem: i + 1, estado: 'pendente', fase: qs.length ? 'questoes' : 'teoria', questoes: qs.map(novoItem), acertos: 0, erros: 0, total: 0, teoria_revisada: false, i: 0 };
    });
    return gravar('simulados', { id: Date.now(), tipo: TIPO_MATERIA, materia_id: linha.materia_id, materia_nome: linha.materia_nome, status: 'em_andamento', data_inicio: agora, data_criacao: agora, subassuntos: subs, indice_atual: 0, sem_conclusao_teoria: !linha.temConcl }, true);
}
// Acerto numa questão que está no Caderno de Erros avança a etapa dela, uma vez por sessão
export async function avancarCaderno(item) {
    const e = D.caderno_erros.find(x => Number(x.questao_id) === item.id && x.status !== 'Superado'); if (!e || item.avancou) return;
    item.avancou = true; const n = e.nivel_revisao || 1;
    await gravar('caderno_erros', Object.assign({}, e, n >= 5 ? { status: 'Superado' } : { nivel_revisao: n + 1, proxima_revisao: somarDias(etapas()[n + 1] || 1) }), true);
}
export async function concluirQuestoesDaMateria(sub) {
    const certas = sub.questoes.filter(i => i.res === 'Correto').length, total = sub.questoes.length, ass = copia('assuntos', sub.assunto_id), r = proximoNivel(ass, certas, total);
    const ops = D.revisoes.filter(x => Number(x.assunto_id) === sub.assunto_id && x.status === 'Pendente').map(x => ['revisoes', Object.assign({}, x, { status: 'Concluida', data_realizada: hoje() })]);
    ass.nivel_revisao = r.nivel;
    await lote([...ops, ['assuntos', ass], ['revisoes', { assunto_id: sub.assunto_id, data_agendada: somarDias(r.dias), data_realizada: null, status: 'Pendente' }]], true);
    Object.assign(sub, { acertos: certas, erros: total - certas, total, fase: 'teoria', nivel_antes: r.antes, nivel_depois: r.nivel, dias_proxima: r.dias });
}
export async function finalizarMateria(s) {
    const feitos = s.subassuntos.filter(x => x.estado === 'feito'), soma = (k) => feitos.reduce((t, x) => t + (x[k] || 0), 0);
    if (!feitos.length) { await lote([['simulados', s.id, null]], true); return null; }
    const t = soma('total'), a = soma('acertos'), e = soma('erros'), pct = (ac, er, to) => ({ pct_bruta: to ? ac / to * 100 : 0, pct_liquida: to ? Math.max(0, ac - er) / to * 100 : 0 });
    feitos.forEach(x => Object.assign(x, pct(x.acertos || 0, x.erros || 0, x.total || 0)));
    Object.assign(s, { status: 'concluido', data_conclusao: new Date().toISOString(), total_questoes: t, total_acertos: a, total_erros: e }, pct(a, e, t));
    const ops = [['simulados', s]], m = copia('materias', s.materia_id);
    if (m && m.data_proxima_varredura_manual) { m.data_proxima_varredura_manual = null; ops.push(['materias', m]); }
    await lote(ops, true);
    return s;
}
// Tira do histórico as respostas daquela revisão. Devolve o que é preciso para desfazer.
export async function excluirRevisaoMateria(id) {
    const s = D.simulados.find(x => x.id === id), ts = D.historico_tentativas.filter(t => t.revisao_materia_id === id), qs = new Map(), volta = [['simulados', s], ...ts.map(t => ['historico_tentativas', t])];
    ts.forEach(t => { const q = qs.get(t.questao_id) || copia('questoes', t.questao_id); if (!q) return; if (!qs.has(t.questao_id)) volta.push(['questoes', porId('questoes').get(Number(t.questao_id))]); if (q.vezes_feita > 0) q.vezes_feita--; qs.set(t.questao_id, q); });
    await lote([['simulados', id, null], ...ts.map(t => ['historico_tentativas', t.id, null]), ...[...qs.values()].map(q => ['questoes', q])], true);
    return volta;
}
export const raizDe = (assunto) => R.getRootMateriaGeralId(assunto.materia_id, D.materias);
export const caderno_nb = (assunto) => { const m = porId('materias').get(Number(raizDe(assunto))) || {}; return String(m.notebook_link || m.caderno_link || '').trim(); };
export { nomeMateria };
