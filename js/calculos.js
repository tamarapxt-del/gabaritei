// Números das telas. Cada conta roda uma vez por versão dos dados e por dia, e fica guardada.
import { D, estado } from './dados.js';
import { armazem } from './config.js';
import * as R from './regras-base.js';

const memoria = new Map();
let selo = '';
export function lembrar(chave, fn) {
    const s = estado.versao + '|' + R.getTodayStr();
    if (s !== selo) { memoria.clear(); selo = s; }
    if (!memoria.has(chave)) memoria.set(chave, fn());
    return memoria.get(chave);
}
export const porId = (nome) => lembrar('id:' + nome, () => new Map(D[nome].map(r => [Number(r.id), r])));
const ehRaiz = (m) => m.nivel === 1 || m.nivel === '1' || !m.parent_id || ['null', 'undefined'].includes(m.parent_id) || [undefined, null, 'undefined', 'null'].includes(m.nivel);
const teste = () => lembrar('teste', () => R.criarFiltroMateriaTeste(D.materias));
export const nomeMateria = (id) => String((porId('materias').get(Number(id)) || {}).nome || '').trim().replace(/\.$/, '');
// Sem o número de ordem na frente ("06.Obrigação" vira "Obrigação"), só para leitura
export const semNumero = (t) => String(t || '').replace(/(^|› |➔ )\d{1,2}\.\s*/g, '$1');

export const concursosEmFoco = () => lembrar('foco', () => {
    const ids = new Set(R.getConcursosFocoIdsAtivos(D.concursos));
    return D.concursos.filter(c => ids.has(Number(c.id))).sort(R.compararConcursosPorOrdem);
});
const questoesPorAssunto = () => lembrar('qa', () => {
    const m = new Map();
    D.questoes.forEach(q => { const k = Number(q.assunto_id); let l = m.get(k); if (!l) m.set(k, l = []); l.push(q); });
    return m;
});
const hiberna = (a) => lembrar('hib:' + (a && a.id), () => R.isMateriaHibernated((a || {}).materia_id, a || {}));
const incidencia = () => lembrar('inc', () => R.criarLeitorDeIncidencia(D.assuntos));
const pesoDaMateria = () => lembrar('peso', () => R.criarPesoDaMateria(D.concursos, D.concurso_pesos, D.materias));

export const totais = () => lembrar('totais', () => ({
    materias: D.materias.filter(m => ehRaiz(m) && String(m.nome || '').trim().toLowerCase() !== 'teste').length,
    assuntos: D.assuntos.filter(a => !teste().assunto(a) && !R.assuntoAEstudar(a)).length
}));

// ----- Filas de hoje -----
export const filaQuestoes = () => lembrar('filaQ', () => {
    const hoje = R.getTodayStr(), ass = porId('assuntos'), qa = questoesPorAssunto(), sessao = R.getSessaoQtdConfig() || 5;
    const lista = D.revisoes.filter(r => {
        if (r.status !== 'Pendente' || !(r.data_agendada <= hoje)) return false;
        const a = ass.get(Number(r.assunto_id));
        return !hiberna(a) && (qa.get(Number(r.assunto_id)) || []).length > 0;
    });
    const ultima = armazem.getItem('last_completed_materia_id');
    const valor = new Map(lista.map(r => { const a = ass.get(Number(r.assunto_id)) || {}; return [r.id, pesoDaMateria()(a.materia_id) * incidencia()(a).parte]; }));
    const daUltima = (r) => String((ass.get(Number(r.assunto_id)) || {}).materia_id) === String(ultima);
    lista.sort((a, b) => (ultima ? daUltima(a) - daUltima(b) : 0)
        || R.revisaoMuitoVencida(b.data_agendada, hoje) - R.revisaoMuitoVencida(a.data_agendada, hoje)
        || valor.get(b.id) - valor.get(a.id) || a.data_agendada.localeCompare(b.data_agendada));
    return { lista, questoes: lista.reduce((s, r) => s + Math.min((qa.get(Number(r.assunto_id)) || []).length, sessao), 0), sessao };
});
export const filaErros = () => lembrar('filaE', () => {
    const hoje = R.getTodayStr(), ass = porId('assuntos'), q = porId('questoes');
    const permitidos = R.assuntosPermitidosPeloFoco(D.concursos, D.concurso_pesos, D.concurso_materia, D.assuntos, D.materias);
    const assuntoDe = (e) => { const x = q.get(Number(e.questao_id)); return ass.get(Number(x ? x.assunto_id : e.assunto_id)); };
    const lista = D.caderno_erros.filter(e => e.status === 'Ativo' && typeof e.proxima_revisao === 'string' && e.proxima_revisao && e.proxima_revisao <= hoje)
        .map(e => ({ e, a: assuntoDe(e), aid: q.has(Number(e.questao_id)) ? q.get(Number(e.questao_id)).assunto_id : e.assunto_id }))
        .filter(x => !permitidos || permitidos.has(Number(x.aid)));
    const peso = new Map(lista.map(x => [x.e.id, pesoDaMateria()((x.a || {}).materia_id)]));
    lista.sort((a, b) => ((b.e.nivel_revisao || 1) >= 2) - ((a.e.nivel_revisao || 1) >= 2) || peso.get(b.e.id) - peso.get(a.e.id)
        || incidencia()(b.a).parte - incidencia()(a.a).parte || String(a.e.proxima_revisao).localeCompare(String(b.e.proxima_revisao)) || a.e.id - b.e.id);
    return lista;
});
export const filaTeoria = () => lembrar('filaT', () => {
    const hoje = R.getTodayStr(), qa = questoesPorAssunto(), certas = new Map(), total = new Map(), cfg = R.getTeoricaIntervals();
    D.historico_tentativas.forEach(t => { const k = Number(t.assunto_id); total.set(k, (total.get(k) || 0) + 1); if (R.tentativaCerta(t)) certas.set(k, (certas.get(k) || 0) + 1); });
    const fila = [];
    D.assuntos.forEach(a => {
        if (R.assuntoAEstudar(a)) return;
        const k = Number(a.id), n = total.get(k) || 0;
        const taxa = (qa.get(k) || []).length && n ? ((certas.get(k) || 0) / n) * 100 : null;
        let dias = cfg.inicial || 15;
        if (taxa !== null) dias = taxa >= 80 ? cfg.excelencia || 60 : taxa >= 60 ? cfg.alerta || 30 : cfg.perigo || 15;
        dias = R.getIntervaloComPeso(a.materia_id, dias);
        const vence = a.proxima_revisao_teorica_manual || (a.ultima_revisao_teorica ? R.addDaysToLocalStr(a.ultima_revisao_teorica, dias) : R.addDaysToLocalStr(a.data_cadastro || '2026-08-21', 15));
        if (!(vence <= hoje) || hiberna(a)) return;
        const ref = a.proxima_revisao_teorica_manual || a.ultima_revisao_teorica || a.data_cadastro || '2026-08-21';
        const passados = Math.max(1, (new Date(hoje) - new Date(ref)) / 86400000);
        fila.push({ a, vence, taxa, prioridade: (30 / Math.max(1, dias)) * 50 + (taxa !== null ? 100 - taxa : 50) + Math.min(60, passados * 2) + Math.min(50, incidencia()(a).relativa * 25) });
    });
    return fila.sort((x, y) => R.revisaoMuitoVencida(y.vence, hoje) - R.revisaoMuitoVencida(x.vence, hoje) || y.prioridade - x.prioridade);
});
export const ciclo = () => lembrar('ciclo', () => {
    let vez = R.lerVezDoCiclo();
    const dados = R.montarCiclo(D, vez);
    R.usarCiclo(dados);
    vez = R.cicloAcertarVez(vez, dados);
    const daVez = R.cicloItemDaVez(vez, dados), proximos = [];
    for (let v = vez, k = 0; k < 3; k++) {
        v = R.cicloProximaVez(v, dados, R.getCicloIntervaloAtividade());
        const i = R.cicloItemDaVez(v, dados);
        if (!i) break;
        proximos.push(i);
    }
    return { dados, vez, daVez, proximos };
});

// ----- Nota estimada -----
const baseNota = () => lembrar('baseNota', () => {
    const ligA = new Set(), ligM = new Set(), temA = new Set(), porConc = {}, pesos = {}, mat = {}, nomes = {}, ultima = {}, qa = {};
    D.concurso_materia.forEach(j => {
        const c = parseInt(j.concurso_id, 10), m = parseInt(j.materia_id, 10), a = j.assunto_id ? parseInt(j.assunto_id, 10) : null;
        if (isNaN(c)) return;
        porConc[c] = porConc[c] || new Set();
        if (a) ligA.add(`${c}_${a}`);
        if (!isNaN(m)) { porConc[c].add(m); ligM.add(`${c}_${m}`); if (a) temA.add(`${c}_${m}`); }
    });
    D.concurso_pesos.forEach(p => {
        const v = parseFloat(p.peso || p.qtd_questoes || p.quantidade || 0), c = parseInt(p.concurso_id, 10), m = parseInt(p.materia_id, 10);
        if (v > 0 && !isNaN(c) && !isNaN(m)) pesos[`${c}_${m}`] = (pesos[`${c}_${m}`] || 0) + v;
    });
    D.materias.forEach(m => { mat[m.id] = m; nomes[m.id] = String(m.nome || '').trim().replace(/\.$/, ''); });
    D.historico_tentativas.slice().sort((a, b) => a.id - b.id).forEach(t => {
        if (!t.questao_id) return;
        if (R.tentativaCerta(t)) ultima[t.questao_id] = 'Correto';
        else if (R.tentativaErrada(t)) ultima[t.questao_id] = 'Errado';
        else if (t.resultado) ultima[t.questao_id] = t.resultado;
    });
    questoesPorAssunto().forEach((l, k) => { qa[k] = l; });
    return { ligA, ligM, temA, porConc, pesos, mat, nomes, ultima, qa, noEdital: R.criarLeitorDeMateriaNoEdital(D.concurso_materia) };
});
export const diagnostico = (cId, modo = 'padrao') => lembrar(`diag:${cId}:${modo}`, () => {
    const b = baseNota();
    const d = R.getConcursoDiagnostics(cId, b.porConc, b.pesos, b.mat, D.assuntos, b.qa, b.ultima, b.nomes, b.ligA, b.ligM, b.temA, b.noEdital, modo);
    return Object.assign({}, d, { estudado: R.calcularEditalEstudado(d) });
});

// ----- Período -----
export function intervalo(p) {
    const hoje = R.getTodayStr();
    if (p.tipo === 'escolher') return [p.de || '', p.ate || ''];
    if (p.tipo === 'hoje') return [hoje, ''];
    if (p.tipo === 'semana') return [R.addDaysToLocalStr(hoje, -((new Date().getDay() + 6) % 7)), ''];
    if (p.tipo === 'tudo') return ['', ''];
    return [R.addDaysToLocalStr(hoje, -Number(p.tipo)), ''];
}
const chaveP = (p) => [p.tipo, p.de, p.ate].join(',');

export const tempo = (p) => lembrar('tempo:' + chaveP(p), () => {
    const hoje = R.getTodayStr(), [de, ate] = intervalo(p);
    let hojeMin = 0, total = 0;
    const sessoes = [], porMat = new Map();
    D.horas_estudo.forEach(h => {
        const min = parseInt(h.minutos) || 0;
        const nome = h.categoria_custom || nomeMateria(h.materia_id) || 'Geral';
        if (h.data === hoje) { hojeMin += min; sessoes.push({ nome, min }); }
        const dentro = p.tipo === 'hoje' ? h.data === hoje : p.tipo === 'semana' ? R.isDateInWeekWithOffset(h.data, 0) : (!de || h.data >= de) && (!ate || h.data <= ate);
        if (dentro) { total += min; porMat.set(nome, (porMat.get(nome) || 0) + min); }
    });
    return { hojeMin, total, sessoes, porMateria: [...porMat].map(([nome, min]) => ({ nome, min, pct: total ? Math.round(min / total * 100) : 0 })).sort((a, b) => b.min - a.min) };
});
const indiceDia = (s) => { const [a, m, d] = String(s).split('-').map(Number); return (new Date(a, m - 1, d).getDay() + 6) % 7; };
export const tempoPorDia = (semana) => lembrar('dia:' + semana, () => {
    const v = [0, 0, 0, 0, 0, 0, 0];
    D.horas_estudo.forEach(h => { if (R.isDateInWeekWithOffset(h.data, semana)) v[indiceDia(h.data)] += parseInt(h.minutos) || 0; });
    return v;
});
export const metas = () => lembrar('metas', () => {
    const c = armazem.campo.bind(armazem), dia = ((new Date().getDay() + 6) % 7) + 1, saida = {};
    if (c('meta_questoes_ativa')) {
        const porDia = [0, 0, 0, 0, 0, 0, 0];
        D.historico_tentativas.forEach(t => { const d = R.diaLocal(t.data); if (R.isDateInWeekWithOffset(d, 0)) porDia[indiceDia(d)]++; });
        const total = porDia.reduce((a, b) => a + b, 0), meta = Number(c('meta_questoes_valor')) || 0;
        saida.questoes = { porDia, total, meta, noRitmo: total >= (dia / 7) * meta };
    }
    if (c('meta_tempo_ativa')) {
        const total = tempoPorDia(0).reduce((a, b) => a + b, 0), meta = (Number(c('meta_tempo_valor_horas')) || 0) * 60;
        saida.tempo = { porDia: tempoPorDia(0), total, meta, noRitmo: total >= (dia / 7) * meta };
    }
    return saida;
});
export const constancia = () => lembrar('const', () => {
    const dias = new Set(), hoje = R.getTodayStr(), soma = (d, n) => R.addDaysToLocalStr(d, n);
    D.historico_tentativas.forEach(t => { if (t.data) dias.add(R.diaLocal(t.data)); });
    D.horas_estudo.forEach(h => { if (h.data) dias.add(R.diaLocal(h.data)); });
    let seguidos = 0;
    for (let d = dias.has(hoje) ? hoje : soma(hoje, -1); dias.has(d); d = soma(d, -1)) seguidos++;
    let recorde = 0, atual = 0, antes = null;
    [...dias].sort().forEach(d => { atual = antes && soma(antes, 1) === d ? atual + 1 : 1; recorde = Math.max(recorde, atual); antes = d; });
    const trinta = Array.from({ length: 30 }, (_, k) => { const d = soma(hoje, k - 29); return { dia: d, estudou: dias.has(d) }; });
    return { seguidos, recorde: Math.max(recorde, seguidos), total: dias.size, trinta, pct: Math.round(trinta.filter(x => x.estudou).length / 30 * 100) };
});
export const desempenho = (p, visao) => lembrar(`des:${chaveP(p)}:${visao}`, () => {
    const [de, ate] = intervalo(p), ass = porId('assuntos'), ultima = new Map(), mats = new Map();
    const liquida = visao === 'liquida';
    const conta = (o, c, e) => { o.total++; if (c) o.certas++; if (e) o.erradas++; };
    const pts = (o) => liquida ? Math.max(0, o.certas - o.erradas) : o.certas;
    let tentativas = 0;
    D.historico_tentativas.slice().sort((a, b) => a.id - b.id).forEach(t => {
        const a = ass.get(Number(t.assunto_id));
        if (teste().assunto(a)) return;
        if (t.data) { const d = R.diaLocal(t.data); if ((de && d < de) || (ate && d > ate)) return; }
        tentativas++;
        const c = R.tentativaCerta(t), e = R.tentativaErrada(t);
        if (c || e) ultima.set(t.questao_id, c);
        if (!a) return;
        let m = mats.get(a.materia_id); if (!m) mats.set(a.materia_id, m = { id: a.materia_id, nome: nomeMateria(a.materia_id) || 'Matéria desconhecida', certas: 0, erradas: 0, total: 0, ass: new Map() });
        let s = m.ass.get(a.id); if (!s) m.ass.set(a.id, s = { id: a.id, nome: R.getFullSubassuntoName(a).replace(/ ➔ /g, ' › '), certas: 0, erradas: 0, total: 0 });
        conta(m, c, e); conta(s, c, e);
    });
    const fecha = (o) => Object.assign(o, { pontos: pts(o), pct: o.total ? Math.round(pts(o) / o.total * 100) : 0, taxa: o.total ? pts(o) / o.total : 0 });
    const pior = (a, b) => a.taxa - b.taxa || a.id - b.id;
    const materias = [...mats.values()].map(m => Object.assign(fecha(m), { assuntos: [...m.ass.values()].map(fecha).sort(pior) })).sort(pior);
    const distintas = ultima.size, certas = [...ultima.values()].filter(Boolean).length, erradas = distintas - certas;
    const g = liquida ? Math.max(0, certas - erradas) : certas;
    return { tentativas, distintas, certas, erradas, pontos: g, pct: distintas ? Math.round(g / distintas * 100) : 0, materias };
});
export const materiasRaiz = () => lembrar('raizes', () => D.materias.filter(m => (!m.parent_id || m.nivel === 1 || m.nivel === '1') && !teste().materia(m.id)).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' })));
export const evolucao = (modo, materia) => lembrar(`evo:${modo}:${materia}`, () => {
    const ass = porId('assuntos'), b = new Map();
    D.historico_tentativas.forEach(t => {
        if (!t.data) return;
        const a = ass.get(Number(t.assunto_id));
        if (teste().assunto(a)) return;
        if (materia !== 'todas' && (!a || String(R.getRootMateriaGeralId(a.materia_id, D.materias)) !== String(materia))) return;
        const d = R.diaLocal(t.data), k = modo === 'mes' ? d.slice(0, 7) : R._evolucaoChaveSemana(d);
        const x = b.get(k) || { c: 0, n: 0 }; x.n++; if (R.tentativaCerta(t)) x.c++; b.set(k, x);
    });
    return [...b].sort((x, y) => x[0].localeCompare(y[0])).map(([k, x]) => ({ rotulo: R._evolucaoFormatarChave(k, modo), pct: Math.round(x.c / x.n * 100), certas: x.c, total: x.n }));
});
export const cobertura = () => lembrar('cob', () => {
    const raiz = new Map(D.materias.filter(m => ehRaiz(m) && !teste().materia(m.id)).map(m => [Number(m.id), { nome: nomeMateria(m.id), feitas: 0, total: 0 }]));
    D.questoes.forEach(q => { const r = raiz.get(Number(q.materia_id)); if (!r) return; r.total++; if (q.status && q.status !== 'Nao Feita') r.feitas++; });
    return [...raiz.values()].filter(r => r.total).map(r => Object.assign(r, { pct: Math.round(r.feitas / r.total * 100) })).sort((a, b) => a.feitas / a.total - b.feitas / b.total);
});
export const categorias = () => R.getCustomStudyCategories().slice().sort((a, b) => a.localeCompare(b));
export const tituloDoCiclo = (i) => semNumero(R.cicloTituloItem(i));
export const aulasDoItem = (i) => i.tipo === 'assunto' ? R.linksDoAssunto(i.a) : i.url ? [{ nome: 'Abrir aula', url: i.url }] : [];
export const nomeAssunto = (a) => a ? semNumero(R.nomeCompletoAssunto(a)) : 'Assunto excluído';
export { getTodayStr, getWeekRangeWithOffset } from './regras-base.js';

// ----- Diagnóstico -----
function materiaDoPainel(b, m, max, modo) {
    const nomes = new Map();
    m.mAssuntos.forEach(a => {
        let n = 0, feitas = 0, certas = 0, erradas = 0;
        (b.qa[a.id] || []).forEach(q => { n++; const r = b.ultima[q.id]; if (!r) return; feitas++; if (r === 'Correto' || r === 'Correta') certas++; else if (r === 'Errado' || r === 'Incorreto') erradas++; });
        const parte = m.partes.get(Number(a.id)) || 0, acerto = feitas ? (modo === 'liquida' ? Math.max(0, certas - erradas) : certas) / feitas : null, aEstudar = R.assuntoAEstudar(a);
        nomes.set(a.id, { a, n, feitas, certas, parte, acerto, aEstudar, perde: max * parte * (1 - (aEstudar ? 0 : acerto === null ? m.yieldRate : acerto)), ganho: acerto === null ? 0 : max * parte * Math.round((1 - acerto) * 100) / 100 });
    });
    return { id: m.mId, nome: m.mName, max, nota: m.nota, feitas: m.totalExecuted, acerto: m.yieldRate, estudados: m.assuntosEstudados, total: m.mAssuntos.length, assuntos: [...nomes.values()].sort((x, y) => y.perde - x.perde || nomeAssunto(x.a).localeCompare(nomeAssunto(y.a))) };
}
const ondeRende = (mats) => {
    const l = mats.flatMap(m => m.assuntos.filter(x => x.ganho > 0).map(x => Object.assign({ m }, x))).sort((x, y) => Math.abs(y.ganho - x.ganho) > .0001 ? y.ganho - x.ganho : x.acerto - y.acerto || y.m.max - x.m.max);
    const firmes = l.filter(x => x.feitas >= 5 && x.acerto < .8);
    return (firmes.length ? firmes : l).slice(0, 3);
};
const modoDoMinimo = (c) => c.minimos && c.minimos.desconta_erro ? 'liquida' : 'padrao';
export const painelDoEdital = (c, modo) => lembrar(`painel:${c.id}:${modo}`, () => {
    const d = diagnostico(c.id, modo), b = baseNota(), dm = c.minimos ? diagnostico(c.id, modoDoMinimo(c)).matDiagnostics : [], por = new Map();
    const mats = d.matDiagnostics.map(m => { const x = materiaDoPainel(b, Object.assign({ nota: m.estimatedScoreMat }, m), m.maxScoreMat, modo); por.set(m.mId, x); return x; }).sort((x, y) => y.max - x.max);
    const g = R.agruparPorBloco(c.minimos, d.matDiagnostics, dm);
    return { c, max: d.grandTotalMaxScore, nota: d.grandTotalScoreEstimated, estudado: d.estudado, minimos: c.minimos ? R.calcularMinimosDoEdital(c.minimos, dm) : null, modoMinimo: modoDoMinimo(c), mats, grupos: g ? g.map(x => ({ nome: x.nome, linha: x.linha, dica: x.dica, mats: x.itens.map(i => por.get(i.mId)) })) : [{ nome: '', linha: null, mats }], rende: ondeRende(mats) };
});
export const consolidado = (modo) => lembrar(`cons:${modo}`, () => {
    const foco = concursosEmFoco(), b = baseNota(), m = new Map();
    foco.forEach(c => {
        const d = diagnostico(c.id, modo), total = d.grandTotalMaxScore;
        d.matDiagnostics.forEach(x => {
            const peso = total > 0 ? x.qtdConfig / total * 100 : 0, y = m.get(x.mId) || { mId: x.mId, mName: x.mName, peso: 0, nota: 0, ass: new Map() };
            y.peso += peso; y.nota += peso * (x.maxScoreMat > 0 ? x.estimatedScoreMat / x.maxScoreMat : 0);
            x.mAssuntos.forEach(a => y.ass.set(a.id, a)); m.set(x.mId, y);
        });
    });
    let feitas = 0, certas = 0;
    const n = foco.length || 1, mats = [...m.values()].map(y => {
        const l = [...y.ass.values()]; let f = 0, c = 0, e = 0;
        l.forEach(a => (b.qa[a.id] || []).forEach(q => { const r = b.ultima[q.id]; if (!r) return; f++; if (r === 'Correto' || r === 'Correta') c++; else if (r === 'Errado' || r === 'Incorreto') e++; }));
        feitas += f; certas += c;
        return materiaDoPainel(b, { mId: y.mId, mName: y.mName, mAssuntos: l, partes: R.partesPorIncidencia(l), totalExecuted: f, yieldRate: f ? (modo === 'liquida' ? Math.max(0, c - e) : c) / f : 0, assuntosEstudados: l.filter(a => !R.assuntoAEstudar(a)).length, nota: y.nota / n }, y.peso / n, modo);
    }).sort((x, y) => y.max - x.max);
    const soma = (k) => mats.reduce((t, x) => t + x[k], 0);
    return { foco, max: soma('max'), nota: soma('nota'), feitas, certas, mats, grupos: [{ nome: '', linha: null, mats }], rende: ondeRende(mats) };
});
export const todosOsEditais = (modo) => lembrar(`todos:${modo}`, () => {
    const vez = (c) => !c.data_prova ? 1 : R.concursoEncerrado(c) ? 2 : 0;
    return D.concursos.slice().sort((a, b) => vez(a) - vez(b) || String(a.data_prova || '').localeCompare(String(b.data_prova || '')) || (Number(a.ordem) || 0) - (Number(b.ordem) || 0)).map(c => {
        const d = diagnostico(c.id, modo), r = c.minimos ? R.calcularMinimosDoEdital(c.minimos, diagnostico(c.id, modoDoMinimo(c)).matDiagnostics) : null;
        const falta = (l) => l.min === null ? 0 : Math.max(0, l.min - R.hojeDoMinimo(l)), pior = r && r.linhas.reduce((p, l) => falta(l) > (p ? falta(p) : 0) ? l : p, null);
        const sit = d.grandTotalMaxScore === 0 ? ['Sem pesos cadastrados', ''] : !r || (!r.linhas.length && !r.vigiadas) ? ['Sem mínimos cadastrados', ''] : pior ? [`${pior.nome}: ${falta(pior) === 1 ? 'falta' : 'faltam'} ${falta(pior)} ${falta(pior) === 1 ? 'ponto percentual' : 'pontos percentuais'}`, 'neg'] : r.zeradas.length ? [`Risco de zerar: ${r.zeradas.join(', ')}`, 'neg'] : ['No mínimo ou acima', 'pos'];
        return { c, estudado: d.estudado.pct, nota: d.grandTotalScoreEstimated, situacao: sit[0], cor: sit[1] };
    });
});
export const parados = (soDo) => lembrar(`parados:${soDo || ''}`, () => {
    const min = R.getEstagMinTentativas(), delta = R.getEstagDeltaPP(), limiar = R.getEvolucaoPctConfig(), ids = new Set(), por = new Map(), hoje = R.getTodayStr(), cfg = R.getTeoricaIntervals();
    (soDo ? D.concursos.filter(c => String(c.id) === String(soDo)) : concursosEmFoco()).forEach(c => {
        const f = R.getConcursoLinkedSubjects(Number(c.id), D.concurso_pesos, D.concurso_materia, D.assuntos, D.materias); if (!f || f.isEmpty) return;
        const ms = new Set([...f.fullMateriaIds].map(Number)), as = new Set([...f.specificAssuntoIds].map(Number));
        D.assuntos.forEach(a => { if (as.has(Number(a.id)) || [a.materia_id, a.materia_l1_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id].some(x => x !== null && x !== undefined && x !== '' && ms.has(Number(x)))) ids.add(Number(a.id)); });
    });
    D.historico_tentativas.forEach(t => { const k = Number(t.assunto_id); if (ids.has(k)) { if (!por.has(k)) por.set(k, []); por.get(k).push(t); } });
    const certas = (l) => l.filter(R.tentativaCerta).length, out = [];
    por.forEach((l, k) => {
        const n = l.length, a = porId('assuntos').get(k); if (n < min || !a) return;
        l.sort((x, y) => String(x.data || '').localeCompare(String(y.data || '')) || (x.id || 0) - (y.id || 0));
        const total = certas(l) / n * 100; if (total >= limiar) return;
        const m = Math.min(10, Math.floor(n / 2)), ini = certas(l.slice(0, m)) / m * 100, fim = certas(l.slice(n - m)) / m * 100; if (fim - ini >= delta) return;
        const dias = total >= 80 ? cfg.excelencia || 60 : total >= 60 ? cfg.alerta || 30 : cfg.perigo || 15;
        out.push({ a, n, inicio: Math.round(ini), atual: Math.round(fim), vence: a.proxima_revisao_teorica_manual || (a.ultima_revisao_teorica ? R.addDaysToLocalStr(a.ultima_revisao_teorica, dias) : R.addDaysToLocalStr(a.data_cadastro || hoje, 15)) });
    });
    return { min, delta, limiar, lista: out.sort((x, y) => String(x.vence || '9999').localeCompare(String(y.vence || '9999')) || y.n - x.n) };
});
