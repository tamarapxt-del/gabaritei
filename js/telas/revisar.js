import { D, gravar } from '../dados.js';
import * as C from '../calculos.js';
import * as E from '../estudo.js';
import * as Ciclo from '../ciclo.js';
import * as Q from '../questao.js';
import * as S from '../resumo.js';
import * as R from '../regras-base.js';
import { armazem } from '../config.js';
import { esc, pl, num, dia, ic, barra, opcoes, recado, janela, centrar } from '../ui.js';

const ABAS = [['questoes', 'Questões'], ['erros', 'Erros'], ['teoria', 'Teoria'], ['materia', 'Por matéria'], ['vespera', 'Véspera']];
const v = { aba: 'questoes', teoria: null, filaT: 'hoje', filtroT: '', mostraT: 10, rm: null, vc: null, vb: null, leitura: false, vAbertos: new Map(), soSemana: false, fim: null };
let tela = null;
const ass = (id) => C.porId('assuntos').get(Number(id));
const q = (id) => C.porId('questoes').get(Number(id));
const sessao = (nome) => D.sessoes.find(s => s.id === nome) || null;
const guardar = (s) => gravar('sessoes', s, true);
// Sessão pausada por outra volta quando a segunda termina
const apagar = (nome) => { const s = sessao(nome); return gravar('sessoes', s && s.antes ? s.antes : { id: nome, vazia: true }, true); };
const viva = (nome) => { const s = sessao(nome); return s && !s.vazia ? s : null; };
const subir = () => window.scrollTo(0, 0);
const nivel = (a) => `Nível ${a.nivel_revisao || 1}`;
const corpo = () => tela.querySelector('#corpo');

// ----- Peças da sessão -----
const passos = (itens, i, pronto) => `<div class="passos" role="group" aria-label="Questões da sessão">${itens.map((it, k) => `<button type="button" data-ac="passo" data-v="${k}" class="${it.adiado ? 'ad' : it.res === 'Correto' ? 'ok' : it.res === 'Errado' ? 'er' : ''}${k === i ? ' agora' : ''}" aria-label="Questão ${k + 1}${it.res ? `, ${it.res === 'Correto' ? 'certa' : 'errada'}` : ''}"${k === i ? ' aria-current="true"' : ''}><i></i></button>`).join('')}<span class="pq t2">${i + 1} de ${itens.length}</span></div>`;
const campoTempo = (t, opc) => `<div class="campos tempo"><label>Minutos<input type="number" min="1" max="1440" inputmode="numeric" data-t="min" value="${t.min || ''}" placeholder="0"></label><label>Data<input type="date" data-t="data" value="${t.data || C.getTodayStr()}"></label>${opc ? `<label class="todo">Gravar em<select data-t="onde">${opc}</select></label>` : ''}</div>`;
const placar = (itens) => { const c = itens.filter(i => i.res === 'Correto').length, e = itens.filter(i => i.res === 'Errado').length, a = itens.filter(i => i.adiado).length, f = itens.length - c - e - a; return `<p class="pq"><span class="pos">${c} ${pl(c, 'acerto', 'acertos')}</span>, <span class="neg">${e} ${pl(e, 'erro', 'erros')}</span>${a ? `, ${a} ${pl(a, 'adiada', 'adiadas')}` : ''}${f ? `, ${f} ${pl(f, 'falta', 'faltam')}` : ''}</p>`; };
const cabecalho = (a, lado) => `<div class="entre assunto"><div><p class="t2">${esc(C.nomeMateria(a.materia_id))}</p><h2>${esc(C.nomeAssunto(a))}</h2></div><div>${lado}</div></div>`;
const seta = (s) => `<div class="fila" style="justify-content:space-between;margin-top:20px"><button type="button" class="bt" data-ac="passo" data-v="${s.i - 1}"${s.i ? '' : ' disabled'}>${ic('ant')}Anterior</button><button type="button" class="bt${s.itens[s.i].res || s.itens[s.i].adiado ? ' pri' : ''}" data-ac="passo" data-v="${s.i + 1}"${s.i < s.itens.length - 1 ? '' : ' disabled'}>Próxima${ic('prox')}</button></div>`;
function dados(a) {
    let c = 0, n = 0; D.historico_tentativas.forEach(t => { if (Number(t.assunto_id) === Number(a.id)) { n++; if (R.tentativaCerta(t)) c++; } });
    const total = D.questoes.filter(x => Number(x.assunto_id) === Number(a.id)), feitas = total.filter(x => x.status && x.status !== 'Nao Feita').length, inc = Number(a.incidencia) || 0;
    return `<dl class="mini-d"><div><dt>Seu acerto</dt><dd>${n ? Math.round(c / n * 100) + '%' : 'Sem dados'}</dd></div>${inc ? `<div><dt>Incidência na matéria</dt><dd>${inc}%</dd></div>` : ''}<div><dt>Questões feitas</dt><dd>${num(feitas)} de ${num(total.length)}</dd></div></dl>`;
}
const apoio = (a) => `<div class="fila colado"><button type="button" class="bt mini" data-ac="resumo" data-v="${a.id}">Resumo</button><button type="button" class="bt mini" data-ac="vesp" data-v="${a.id}">Véspera</button>${S.materiais(a)}</div>`;

// ----- Questões -----
async function abrirQuestoes() {
    let s = viva('questoes');
    if (s) { const r = D.revisoes.find(x => x.id === s.rev); if (!r || r.status !== 'Pendente' || !ass(s.assunto)) s = null; }
    if (s) return s;
    const f = C.filaQuestoes().lista[0]; if (!f) return null;
    return novaSessao(f.id, f.assunto_id);
}
async function novaSessao(rev, assuntoId, antes) {
    const s = { antes: antes || undefined, id: 'questoes', rev, assunto: Number(assuntoId), i: 0, tempo: {}, itens: E.escolherQuestoes(assuntoId, R.getSessaoQtdConfig()).map(Q.novoItem) };
    await guardar(s); return s;
}
export async function questoesDe(assuntoId) { const r = await E.revisaoDoAssunto(assuntoId), s = viva('questoes'); if (!s || s.rev !== r.id) await novaSessao(r.id, assuntoId, s && s.itens.some(i => i.res || i.ras || i.marcas.length) ? s : s && s.antes); v.aba = 'questoes'; v.fim = null; }
export function teoriaDe(assuntoId) { v.aba = 'teoria'; v.filaT = 'hoje'; v.teoria = Number(assuntoId); }
async function questoes() {
    const c = corpo();
    if (v.fim) { c.innerHTML = fimQuestoes(v.fim); return; }
    const s = await abrirQuestoes();
    if (!s) { c.innerHTML = '<div class="vazio"><h2>Questões em dia</h2><p>Nenhum assunto para revisar hoje</p></div>'; return; }
    const a = ass(s.assunto), r = D.revisoes.find(x => x.id === s.rev), at = R.textoAtrasoRevisao(r.data_agendada), faltam = s.itens.filter(i => !i.res).length;
    s.i = Math.min(s.i, Math.max(0, s.itens.length - 1));
    c.innerHTML = `<div class="sessao"><section>${cabecalho(a, `<p class="pq t2">${nivel(a)}</p><p class="pq t3">Prevista para ${dia(r.data_agendada)}${at.texto ? `. ${at.texto}` : ''}</p>`)}
        ${s.itens.length ? `${passos(s.itens, s.i)}<div id="q"></div>${seta(s)}` : '<p class="vazio">Este assunto não tem questões cadastradas</p>'}</section>
        <aside class="lateral">${dados(a)}${apoio(a)}<hr>${placar(s.itens)}${campoTempo(s.tempo)}
        ${faltam ? `<p class="espera-c">${faltam === 1 ? 'Falta 1 questão' : `Faltam ${faltam} questões`} para concluir</p>` : '<button type="button" class="bt pri" data-ac="concluirQ">Concluir revisão</button><button type="button" class="bt" data-ac="concluirQT">Concluir e ir para a teoria</button>'}
        <hr><div class="fila"><button type="button" class="bt mini liso" data-ac="maisQ">Mais uma questão</button><button type="button" class="bt mini liso" data-ac="adiarQ">Adiar para amanhã</button><button type="button" class="bt mini liso" data-ac="reiniciarQ">Sortear outras</button></div></aside></div>`;
    desenharQ(s);
}
function desenharQ(s, o) {
    const el = corpo().querySelector('#q'), it = s.itens[s.i]; if (!el || !it) return;
    el.innerHTML = Q.desenhar(it, q(it.id), o || {}); Q.marcarTudo(el, it);
}
const fimQuestoes = (r) => `<div class="fim"><h2>${r.primeira ? 'Primeira sessão concluída' : r.passou ? r.nivel > r.antes ? `O assunto subiu para o nível ${r.nivel}` : 'Nível máximo mantido' : `O assunto continua no nível ${r.nivel}`}</h2><p class="t2">${esc(r.nome)}. ${r.total ? `${r.certas} de ${r.total} ${pl(r.total, 'certa', 'certas')}` : 'Sem questões'}${r.pct !== undefined && r.pct !== null ? `, ${r.pct}%. O mínimo para subir é ${R.getEvolucaoPctConfig()}%` : ''}</p><p>Próxima revisão em ${r.dias} ${pl(r.dias, 'dia', 'dias')}, ${dia(r.data)}</p><div class="fila"><button type="button" class="bt pri" data-ac="seguirQ">Próximo assunto</button><button type="button" class="bt" data-ir="inicio">Voltar ao Início</button></div></div>`;
async function concluirQ(teoria) {
    const s = viva('questoes'); if (!s || s.itens.some(i => !i.res)) return;
    const a = ass(s.assunto), id = s.assunto, r = await E.concluirQuestoes(s.rev, id, s.itens, Object.assign({ materia: Number(E.raizDe(a)) }, s.tempo));
    if (r.primeira) { await Ciclo.passarSeForDaMateria(ass(id)); await Ciclo.concluirAulasDoAssunto(ass(id)); }
    await apagar('questoes');
    if (teoria) { recado(r.nivel > r.antes ? `Assunto no nível ${r.nivel}` : 'Revisão concluída'); teoriaDe(id); } else v.fim = Object.assign(r, { nome: C.nomeAssunto(a) });
    redesenhar(); subir();
}

// ----- Erros -----
const filaE = () => { const f = C.filaErros(); if (!v.soSemana) return f; const l = R.addDaysToLocalStr(C.getTodayStr(), -7), s = f.filter(x => String(x.e.data_erro || '').slice(0, 10) >= l); return s.length ? s : f; };
const daSemana = () => { const l = R.addDaysToLocalStr(C.getTodayStr(), -7); return C.filaErros().filter(x => String(x.e.data_erro || '').slice(0, 10) >= l).length; };
const itemErro = (x) => Object.assign(Q.novoItem({ id: x.e.questao_id }), { erro: x.e.id });
async function abrirErros() {
    let s = viva('erros'); const reg = (i) => D.caderno_erros.find(e => e.id === i.erro && e.status === 'Ativo');
    if (s) { s.itens = s.itens.filter(reg); if (!s.itens.length) s = null; }
    if (s) return s;
    const f = filaE().slice(0, 5); if (!f.length) return null;
    s = { id: 'erros', i: 0, tempo: {}, itens: f.map(itemErro) }; await guardar(s); return s;
}
const questaoDoErro = (e) => q(e.questao_id) || (e.enunciado ? { id: e.questao_id, assunto_id: e.assunto_id, enunciado: e.enunciado, gabarito: e.gabarito, comentarios: e.comentarios } : null);
async function erros() {
    const c = corpo(), s = await abrirErros(), hojeS = C.getTodayStr(), feitos = D.caderno_erros.filter(x => x.ultima_revisao === hojeS).length, meta = R.getMetaErrosDia(), sem = daSemana();
    const topo = `<div class="meta-e"><div><p>${feitos} de ${meta} revisados hoje${feitos >= meta ? '. Meta cumprida' : ''}</p>${barra(feitos / meta * 100)}</div>${sem || v.soSemana ? `<button type="button" class="bt" data-ac="semanaE" aria-pressed="${v.soSemana}">${v.soSemana ? 'Ver a fila completa' : `Só os da semana (${sem})`}</button>` : ''}</div>`;
    if (!s) { c.innerHTML = topo + '<div class="vazio"><h2>Erros em dia</h2><p>Nenhum erro para rever hoje</p></div>'; return; }
    s.i = Math.min(s.i, s.itens.length - 1);
    const it = s.itens[s.i], e = D.caderno_erros.find(x => x.id === it.erro), qq = questaoDoErro(e), a = ass(qq ? qq.assunto_id : e.assunto_id) || {}, julg = s.itens.filter(i => i.res || i.adiado).length;
    const info = (t, x) => x ? `<div><dt>${t}</dt><dd>${Q.limpo(x)}</dd></div>` : '';
    const antes = `<dl class="do-erro">${info('Por que errou', e.tipo_erro)}${info('O que errou', e.o_que_errei)}${info('Regra correta', e.regra_correta)}${info('Observações', e.observacoes)}</dl>`;
    const rodape = it.res === 'Errado' ? `<label class="lb" style="margin:12px 0">O que provocou o erro de novo<input data-obs value="${esc(it.obs || '')}" maxlength="500" placeholder="Opcional"></label>` : '';
    c.innerHTML = `${topo}<div class="sessao"><section>${a.id ? cabecalho(a, `<p class="pq t2">Etapa ${e.nivel_revisao || 1} de 5</p><p class="pq t3">Errou em ${dia(e.data_erro)}${e.reincidencia ? `, ${e.reincidencia} ${pl(e.reincidencia, 'repetição', 'repetições')}` : ''}</p>`) : ''}
        ${passos(s.itens, s.i)}${it.adiado ? '<p class="faixa">Adiada para amanhã <button type="button" class="bt mini" data-ac="adiarE">Voltar atrás</button></p>' : ''}<div id="q"></div>${seta(s)}</section>
        <aside class="lateral">${a.id ? dados(a) + apoio(a) : ''}<div class="fila">${a.id ? `<button type="button" class="bt mini" data-ac="irTeoria" data-v="${a.id}">Estudar assunto</button>` : ''}${it.adiado ? '' : '<button type="button" class="bt mini" data-ac="adiarE">Adiar para amanhã</button>'}<button type="button" class="bt mini" data-ac="maisE">Mais uma</button></div><hr>${placar(s.itens)}
        ${campoTempo(s.tempo, `<option value="cCaderno de Erros">Caderno de Erros</option>${opcoes(C.categorias().filter(x => x !== 'Caderno de Erros').map(x => ['c' + x, x]), s.tempo.onde)}<optgroup label="Matérias">${opcoes(C.materiasRaiz().map(m => ['m' + m.id, m.nome]), s.tempo.onde)}</optgroup>`)}
        ${julg ? '<button type="button" class="bt pri" data-ac="concluirE">Concluir sessão</button>' : '<p class="espera-c">Responda ao menos uma para concluir</p>'}<p class="pq t3">As etapas só mudam quando você conclui. ${num(C.filaErros().length)} na fila hoje</p></aside></div>`;
    const el = c.querySelector('#q'); el.innerHTML = qq ? Q.desenhar(it, qq, { erro: e, antes, rodape }) : '<p class="vazio">A questão deste erro foi excluída</p>'; Q.marcarTudo(el, it);
}

// ----- Teoria -----
const aguardando = () => C.lembrar('aguarda', () => { const esp = R.criarLeitorDeEspera(D); return D.assuntos.filter(a => R.assuntoAEstudar(a) && !esp(a) && !R.isMateriaHibernated(a.materia_id, a)).sort((a, b) => C.nomeMateria(a.materia_id).localeCompare(C.nomeMateria(b.materia_id)) || R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b))); });
const listaT = () => v.filaT === 'hoje' ? C.filaTeoria().map(x => ({ a: x.a, taxa: x.taxa })) : aguardando().filter(a => !v.filtroT || String(a.materia_id) === v.filtroT).map(a => ({ a, taxa: null }));
function venceT(a) {
    const f = C.filaTeoria().find(x => x.a.id === a.id); if (f) return f.vence;
    return a.proxima_revisao_teorica_manual || null;
}
function insights(a) {
    const l = E.insightsAtivos(a.id); if (!l.length) return '';
    return `<details class="bloco" open><summary class="entre"><h3>${l.length} ${pl(l.length, 'insight', 'insights')} desde a última leitura</h3></summary><ul class="ins">${l.map(i => `<li>${esc(i.texto)}</li>`).join('')}</ul><div class="fila"><button type="button" class="bt mini" data-ac="copiarI" data-v="${a.id}">Copiar todos</button><button type="button" class="bt mini" data-ac="incluirI" data-v="${a.id}">Marcar como incluídos</button></div></details>`;
}
function teoria() {
    const c = corpo(), l = listaT(); if (!v.teoria || !ass(v.teoria)) v.teoria = l.length ? Number(l[0].a.id) : null;
    const a = v.teoria && ass(v.teoria), i = l.findIndex(x => Number(x.a.id) === v.teoria), ver = l.slice(0, v.mostraT);
    const mats = [...new Map(aguardando().map(x => [String(x.materia_id), C.nomeMateria(x.materia_id)]))];
    c.innerHTML = `<div class="sessao inv"><aside class="lateral fila-t"><div class="abas">${[['hoje', `Hoje ${num(C.filaTeoria().length)}`], ['estudar', `A estudar ${num(aguardando().length)}`]].map(([k, t]) => `<button type="button" data-ac="filaT" data-v="${k}" aria-pressed="${v.filaT === k}">${t}</button>`).join('')}</div>
        ${v.filaT === 'estudar' ? `<select data-mu="filtroT" aria-label="Matéria">${opcoes([['', 'Todas as matérias'], ...mats], v.filtroT)}</select>` : ''}
        <ul>${ver.map(x => `<li><button type="button" class="item-t" data-ac="abrirT" data-v="${x.a.id}"${Number(x.a.id) === v.teoria ? ' aria-current="true"' : ''}><span><small>${esc(C.nomeMateria(x.a.materia_id))}</small>${esc(C.nomeAssunto(x.a))}</span>${x.taxa !== null ? `<b class="${x.taxa >= 80 ? 'pos' : x.taxa < 60 ? 'neg' : ''}">${Math.round(x.taxa)}%</b>` : ''}</button></li>`).join('') || '<li class="vazio">Nenhum assunto</li>'}</ul>${l.length > v.mostraT ? `<button type="button" class="bt" data-ac="maisT">Ver mais ${Math.min(10, l.length - v.mostraT)}</button>` : ''}</aside>
        <section>${!a ? '<div class="vazio"><h2>Teoria em dia</h2><p>Nenhum assunto para ler hoje</p></div>' : `${cabecalho(a, `<div class="fila"><button type="button" class="bt so" data-ac="passoT" data-v="-1" aria-label="Assunto anterior"${i > 0 ? '' : ' disabled'}>${ic('ant')}</button><button type="button" class="bt so" data-ac="passoT" data-v="1" aria-label="Próximo assunto"${i >= 0 && i < l.length - 1 ? '' : ' disabled'}>${ic('prox')}</button></div>`)}
        <p class="pq t3">${R.assuntoAEstudar(a) ? 'Ainda a estudar. O prazo de revisão começa depois da primeira sessão' : `${venceT(a) ? `Prevista para ${dia(venceT(a))}. ` : ''}${a.ultima_revisao_teorica ? `Última leitura em ${dia(a.ultima_revisao_teorica)}` : 'Nenhuma leitura registrada'}`}</p>
        <div class="fila" style="margin:12px 0">${S.materiais(a)}<button type="button" class="bt mini" data-ac="insightT" data-v="${a.id}">Anotar insight</button></div>${insights(a)}
        <details class="bloco"${S.temVespera(a) ? ' open' : ''}><summary class="entre"><h3>Resumo de véspera</h3></summary>${S.vespera(a)}<div class="fila" style="margin-top:12px"><button type="button" class="bt mini" data-ac="vesp" data-v="${a.id}">Editar</button></div></details>
        <div class="entre" style="align-items:center;margin:20px 0 12px"><h3>Resumo</h3><div class="fila"><button type="button" class="bt mini" data-ac="resumo" data-v="${a.id}">Tela cheia</button><button type="button" class="bt mini" data-ac="editarR" data-v="${a.id}">Editar</button></div></div><div id="resumo"></div>
        <div class="fila acoes-t">${R.assuntoAEstudar(a) ? '<button type="button" class="bt pri" data-ir="estudar">Ir para o Ciclo</button>' : `<button type="button" class="bt pri" data-ac="concluirT">Concluir leitura</button><button type="button" class="bt" data-ac="concluirTQ">Concluir e fazer questões</button><button type="button" class="bt liso" data-ac="adiarT">Adiar para amanhã</button><button type="button" class="bt liso" data-ac="dataT">Escolher outra data</button>`}</div>`}</section></div>`;
    if (a) S.mostrarResumo(c.querySelector('#resumo'), a);
}
async function saiT(msg) { const l = listaT(), i = l.findIndex(x => Number(x.a.id) === v.teoria), prox = l[i + 1] || l[i - 1]; v.teoria = prox ? Number(prox.a.id) : null; if (msg) recado(msg); redesenhar(); subir(); }

// ----- Por matéria -----
const linhasRM = () => C.lembrar('rm', () => R.rmCalcular({ materias: D.materias, cmList: D.concurso_materia, cpList: D.concurso_pesos, simulados: D.simulados, assuntos: D.assuntos }));
const rm = () => v.rm && D.simulados.find(s => s.id === v.rm && s.status === 'em_andamento');
const subRM = (s) => s.subassuntos[s.indice_atual];
function materia() {
    const s = rm(); if (s) return materiaSessao(s);
    const { rows, historico } = linhasRM(), st = (r) => r.pausada ? `Pausada, ${r.pausadaFeitos} de ${r.pausadaTotal}` : r.vencida ? '<span class="neg">Vencida</span>' : r.temConcl ? '<span class="pos">Em dia</span>' : 'Teoria em andamento';
    corpo().innerHTML = `<p class="t2" style="margin-bottom:16px">A matéria entra quando você conclui o último assunto dela</p><div class="lista-m">${rows.map(r => `<article class="linha"><div><h3>${esc(C.nomeMateria(r.materia_id))}</h3><p class="pq t2">${st(r)}<span class="t3">. ${r.n_sub} ${pl(r.n_sub, 'assunto', 'assuntos')} em foco${r.ref ? `. Última em ${dia(r.ref)}, a cada ${r.interval} dias` : ''}${r.faltam ? `. ${pl(r.faltam, 'Falta', 'Faltam')} ${r.faltam} ${pl(r.faltam, 'assunto', 'assuntos')}` : ''}</span></p></div>${r.temConcl ? `<label class="lb">Próxima<input type="date" data-mu="dataRM" data-m="${r.materia_id}" value="${r.proxima}"></label>` : ''}<button type="button" class="bt${r.vencida || r.pausada ? ' pri' : ''}" data-ac="iniciarRM" data-v="${r.materia_id}">${r.pausada ? 'Continuar' : 'Iniciar'}</button></article>`).join('') || '<p class="vazio">Nenhuma matéria com assunto nos concursos em foco</p>'}</div>
        <section class="sec"><h2>Revisões concluídas</h2>${historico.slice().sort((a, b) => String(b.data_conclusao || '').localeCompare(String(a.data_conclusao || ''))).map(h => `<div class="linha"><div><p>${esc(C.nomeMateria(h.materia_id) || h.materia_nome)}</p><p class="pq t3">${dia(R.diaLocal(h.data_conclusao))}. ${h.total_acertos || 0} de ${h.total_questoes || 0}, ${Math.round(h.pct_bruta || 0)}%. Líquida ${Math.round(h.pct_liquida || 0)}%</p></div><button type="button" class="bt so perigo" data-ac="excluirRM" data-v="${h.id}" aria-label="Excluir revisão">${ic('lixo')}</button></div>`).join('') || '<p class="vazio">Nenhuma revisão por matéria concluída</p>'}</section>`;
}
function materiaSessao(s) {
    const sub = subRM(s), a = ass(sub.assunto_id) || { id: sub.assunto_id, nome_assunto: sub.nome }, feitos = s.subassuntos.filter(x => x.estado !== 'pendente').length, itens = sub.questoes;
    itens.forEach((i, k) => { if (!('ver' in i)) itens[k] = Object.assign(Q.novoItem({ id: i.id }), { res: i.resultado_sessao && i.resultado_sessao !== 'Pendente' ? i.resultado_sessao : null, ver: !!i.gab_aberto, ras: i.resposta || '', tent: i.tentativa_id ?? null, cad: !!i.decidiu_caderno }); });
    const faltam = itens.filter(i => !i.res).length, S0 = { i: Math.min(sub.i || 0, Math.max(0, itens.length - 1)), itens }; sub.i = S0.i;
    const certas = itens.filter(i => i.res === 'Correto').length, erradas = itens.filter(i => i.res === 'Errado').length;
    corpo().innerHTML = `<div class="entre" style="align-items:center;flex-wrap:wrap"><p><strong>${esc(C.nomeMateria(s.materia_id))}</strong> <span class="t3">assunto ${s.indice_atual + 1} de ${s.subassuntos.length}</span></p><button type="button" class="bt" data-ac="pausarRM">Pausar e sair</button></div>${barra(feitos / s.subassuntos.length * 100)}
        <div class="sessao" style="margin-top:24px"><section>${cabecalho(a, `<p class="pq t2">${sub.fase === 'questoes' ? 'Questões, depois teoria' : 'Teoria'}</p>`)}
        ${sub.fase === 'questoes' ? `${passos(itens, S0.i)}<div id="q"></div>${seta(S0)}` : `${itens.length ? `<p>${certas} de ${itens.length}, ${Math.round(certas / itens.length * 100)}%. Líquida ${Math.round(Math.max(0, certas - erradas) / itens.length * 100)}%${sub.nivel_depois ? `. Nível ${sub.nivel_antes === sub.nivel_depois ? sub.nivel_depois : `${sub.nivel_antes} para ${sub.nivel_depois}`}, próxima em ${sub.dias_proxima} dias` : ''}</p>` : '<p class="t2">Este assunto não tem questões</p>'}${insights(a)}<div class="entre" style="align-items:center;margin:20px 0 12px"><h3>Resumo</h3><div class="fila"><button type="button" class="bt mini" data-ac="resumo" data-v="${a.id}">Tela cheia</button></div></div><div id="resumo"></div>`}</section>
        <aside class="lateral">${ass(a.id) ? dados(a) + apoio(a) : ''}<div class="fila"><button type="button" class="bt mini" data-ac="editarR" data-v="${a.id}">Editar resumo</button><button type="button" class="bt mini" data-ac="insightT" data-v="${a.id}">Anotar insight</button></div><hr>
        ${sub.fase === 'questoes' ? `${placar(itens)}${faltam ? `<p class="espera-c">${faltam === 1 ? 'Falta 1 questão' : `Faltam ${faltam} questões`} para concluir</p>` : '<button type="button" class="bt pri" data-ac="teoriaRM">Concluir e ir para a teoria</button>'}<button type="button" class="bt" data-ac="maisRM">Mais uma questão</button>` : '<button type="button" class="bt pri" data-ac="fecharRM" data-v="1">Teoria revisada</button><button type="button" class="bt" data-ac="fecharRM" data-v="">Seguir sem revisar a teoria</button>'}<button type="button" class="bt liso" data-ac="pularRM">Pular assunto</button></aside></div>`;
    if (sub.fase === 'questoes') desenharQ(S0); else if (ass(a.id)) S.mostrarResumo(corpo().querySelector('#resumo'), a);
}
async function fecharSub(s, estado) {
    subRM(s).estado = estado;
    const ps = s.subassuntos, prox = ps.findIndex((x, i) => i > s.indice_atual && x.estado === 'pendente'), alvo = prox >= 0 ? prox : ps.findIndex(x => x.estado === 'pendente');
    if (alvo >= 0) { s.indice_atual = alvo; await gravar('simulados', s, true); } else {
        const r = await E.finalizarMateria(s); v.rm = null;
        recado(r ? `Revisão de ${C.nomeMateria(s.materia_id)} concluída: ${Math.round(r.pct_bruta)}%` : 'Todos os assuntos foram pulados. A revisão foi descartada');
    }
    redesenhar(); subir();
}

// ----- Véspera -----
const concursoV = () => v.vc !== null ? v.vc : (armazem.getItem('gabaritei_vespera_concurso_foco') ?? '') || String((C.concursosEmFoco()[0] || {}).id || '');
const bancaV = () => v.vb !== null ? v.vb : armazem.getItem('gabaritei_vespera_banca_foco') || '';
function assuntosV(id) {
    if (!id) return D.assuntos;
    const nums = (campo) => new Set([...D.concurso_materia, ...D.concurso_pesos].filter(x => String(x.concurso_id) === String(id)).map(x => parseInt(x[campo], 10)).filter(x => !isNaN(x)));
    const as = nums('assunto_id'), ms = nums('materia_id');
    return D.assuntos.filter(a => as.size ? as.has(a.id) : [a.materia_l4_id, a.materia_l3_id, a.materia_l2_id, a.materia_id].some(m => ms.has(m)));
}
function pesoV(id) {
    const cs = new Set(id ? [String(id)] : C.concursosEmFoco().map(c => String(c.id))), m = new Map();
    [...D.concurso_pesos, ...D.concurso_materia].forEach(p => { if (!cs.has(String(p.concurso_id))) return; const val = parseFloat(p.peso || p.qtd_questoes || p.quantidade || 0); if (!(val > 0)) return; const r = R.getRootMateriaGeralId(p.materia_id, D.materias); m.set(r, Math.max(m.get(r) || 0, val)); });
    return (mat) => m.get(R.getRootMateriaGeralId(mat, D.materias)) || 1;
}
function questoesV(id, qtd) {
    const b = bancaV().trim().toUpperCase(), ativos = new Set(D.caderno_erros.filter(e => e.status === 'Ativo').map(e => Number(e.questao_id)));
    const daBanca = (x) => { const y = String(x.banca || '').trim().toUpperCase(); return !b || y === b || y.includes(b) || b.includes(y); }, acertou = (x) => x.status === 'Correta' || x.status === 'Certa', err = (x) => ativos.has(Number(x.id));
    const l = D.questoes.filter(x => Number(x.assunto_id) === Number(id) && !x.marcada_corrigir).sort((x, y) => x.id - y.id);
    return [...new Set([...l.filter(x => err(x) && daBanca(x)), ...l.filter(x => daBanca(x) && !err(x) && !acertou(x)), ...l.filter(x => daBanca(x) && acertou(x) && !err(x)), ...(b ? l.filter(x => err(x) && !daBanca(x)) : [])])].slice(0, qtd);
}
function vesperaTela() {
    const id = concursoV(), peso = pesoV(id), inc = R.criarLeitorDeIncidencia(D.assuntos), foco = new Set(C.concursosEmFoco().map(c => c.id)), todos = assuntosV(id), l = v.leitura ? todos.filter(S.temVespera) : todos, g = new Map();
    l.forEach(a => { if (!g.has(a.materia_id)) g.set(a.materia_id, []); g.get(a.materia_id).push(a); });
    const mats = [...g].sort((a, b) => peso(b[0]) - peso(a[0]) || C.nomeMateria(a[0]).localeCompare(C.nomeMateria(b[0])));
    const bancas = C.lembrar('bancas', () => [...new Set(D.questoes.map(x => String(x.banca || '').trim().toUpperCase()).filter(Boolean))].sort());
    corpo().innerHTML = `<div class="fila filtros"><label class="lb">Concurso<select data-mu="vc">${opcoes([['', 'Todos'], ...D.concursos.slice().sort((a, b) => foco.has(b.id) - foco.has(a.id)).map(c => [c.id, c.nome + (foco.has(c.id) ? ', em foco' : '')])], id)}</select></label><label class="lb">Banca<select data-mu="vb">${opcoes([['', 'Todas'], ...bancas.map(b => [b, b])], bancaV())}</select></label><div class="abas">${[['', 'Revisar'], ['1', 'Só ler os resumos']].map(([k, t]) => `<button type="button" data-ac="leitura" data-v="${k}" aria-pressed="${!!k === v.leitura}">${t}</button>`).join('')}</div></div>
        ${mats.map(([m, as]) => `<section class="sec"><div class="entre"><h2>${esc(C.nomeMateria(m))}</h2><span class="pq t3">${id ? `Peso ${num(peso(m))}` : `${as.length} ${pl(as.length, 'assunto', 'assuntos')}`}</span></div>${as.slice().sort((a, b) => inc(b).parte - inc(a).parte || R.getFullSubassuntoName(a).localeCompare(R.getFullSubassuntoName(b))).map(a => v.leitura ? `<article class="bloco"><div class="entre" style="align-items:center"><h3>${esc(C.nomeAssunto(a))}</h3><button type="button" class="bt mini" data-ac="vesp" data-v="${a.id}">Editar</button></div>${S.vespera(a)}</article>` : `<details class="dobra" data-va="${a.id}"${v.vAbertos.has(a.id) ? ' open' : ''}><summary class="tab"><span>${esc(C.nomeAssunto(a))}</span><span class="q">${S.temVespera(a) ? '' : 'Sem resumo de véspera'}</span><span class="v">${acertoDe(a.id)}</span></summary><div class="dentro"></div></details>`).join('')}</section>`).join('') || `<p class="vazio">${v.leitura ? 'Nenhum resumo de véspera neste concurso' : 'Nenhum assunto ligado a este concurso'}</p>`}`;
    corpo().querySelectorAll('.dobra[open]').forEach(abrirV);
}
const acertos = () => C.lembrar('acertoAss', () => { const m = new Map(); D.historico_tentativas.forEach(t => { const k = Number(t.assunto_id), x = m.get(k) || [0, 0]; x[1]++; if (R.tentativaCerta(t)) x[0]++; m.set(k, x); }); return m; });
const acertoDe = (id) => { const x = acertos().get(Number(id)); if (!x) return '<span class="t3">0</span>'; const p = Math.round(x[0] / x[1] * 100); return `<span class="${p >= 80 ? 'pos' : p < 60 ? 'neg' : ''}">${p}%</span>`; };
function abrirV(det) {
    const id = Number(det.dataset.va), a = ass(id);
    if (!v.vAbertos.has(id)) v.vAbertos.set(id, { itens: questoesV(id, 2).map(Q.novoItem) });
    const e = v.vAbertos.get(id), el = det.querySelector('.dentro'), x = acertos().get(id);
    el.innerHTML = `<p class="pq t3">${x ? `${x[0]} de ${x[1]} ${pl(x[1], 'questão certa', 'questões certas')}` : 'Nenhuma questão respondida'}</p><div class="fila" style="margin:12px 0">${S.materiais(a)}<button type="button" class="bt mini" data-ac="resumo" data-v="${id}">Resumo</button><button type="button" class="bt mini" data-ac="vesp" data-v="${id}">Editar véspera</button></div>${S.vespera(a)}<div class="qs">${e.itens.map(i => Q.desenhar(i, q(i.id))).join('') || '<p class="t3 pq">Nenhuma questão neste assunto</p>'}</div><button type="button" class="bt mini" data-ac="maisV" data-v="${id}">Mais uma questão</button>`;
    e.itens.forEach(i => Q.marcarTudo(el.querySelector(`[data-questao="${i.id}"]`), i));
}

// ----- Estrutura -----
const DESENHO = { questoes, erros, teoria, materia, vespera: vesperaTela };
const conta = (k) => ({ questoes: () => C.filaQuestoes().questoes, erros: () => C.filaErros().length, teoria: () => C.filaTeoria().length, materia: () => linhasRM().rows.filter(r => r.vencida).length, vespera: () => 0 })[k]();
const abasHtml = () => ABAS.map(([k, t]) => { const n = conta(k); return `<button type="button" data-ac="aba" data-v="${k}" aria-pressed="${v.aba === k}">${t}${n ? ` <span class="t3">${num(n)}</span>` : ''}</button>`; }).join('');
export const titulo = 'Revisar';
export function desenhar(el) {
    tela = el;
    el.innerHTML = `<header class="cab"><h1>Revisar</h1></header><div class="abas rola" id="abas" role="group" aria-label="O que revisar">${abasHtml()}</div><div id="corpo"></div>`;
    centrar(el); return DESENHO[v.aba]();
}
const redesenhar = () => { tela.querySelector('#abas').innerHTML = abasHtml(); centrar(tela); return DESENHO[v.aba](); };
export function abrir(aba) { if (DESENHO[aba]) { v.aba = aba; v.fim = null; } }
const atual = async () => { const s = v.aba === 'materia' ? rm() : viva(v.aba); return s && v.aba === 'materia' ? { s, x: subRM(s), itens: subRM(s).questoes } : s ? { s, x: s, itens: s.itens } : null; };
const salvarAtual = (o) => v.aba === 'materia' ? gravar('simulados', o.s, true) : guardar(o.s);
const desfazer = (ops, txt) => recado(txt, { texto: 'Desfazer', fazer: async () => { const { lote } = await import('../dados.js'); await lote(ops, true); redesenhar(); } });

export const acoes = {
    aba(el, b) { v.aba = b.dataset.v; v.fim = null; redesenhar(); },
    async passo(el, b) { const o = await atual(); if (!o) return; o.x.i = Math.max(0, Math.min(o.itens.length - 1, Number(b.dataset.v))); await salvarAtual(o); await redesenhar(); const p = corpo().querySelector('.passos'); if (p && p.getBoundingClientRect().top < 0) p.scrollIntoView(); },
    resumo(el, b) { S.telaCheia(b.dataset.v); }, vesp(el, b) { S.editarVespera(b.dataset.v, redesenhar); }, editarR(el, b) { S.editarResumo(b.dataset.v, redesenhar); },
    concluirQ() { return concluirQ(false); }, concluirQT() { return concluirQ(true); }, seguirQ() { v.fim = null; redesenhar(); subir(); },
    async maisQ() { const s = viva('questoes'), n = s && E.maisUma(s.assunto, new Set(s.itens.map(i => i.id))); if (!n) return recado('Não há mais questões neste assunto'); s.itens.push(Q.novoItem(n)); s.i = s.itens.length - 1; await guardar(s); redesenhar(); },
    async adiarQ() { const s = viva('questoes'), r = Object.assign({}, D.revisoes.find(x => x.id === s.rev)); await E.adiarQuestoes(s.rev); await apagar('questoes'); redesenhar(); desfazer([['revisoes', r], ['sessoes', s]], 'Assunto adiado para amanhã'); },
    async reiniciarQ() { const s = viva('questoes'); if (s.itens.some(i => i.res)) return recado('Você já respondeu questões desta sessão. Conclua antes de sortear outras'); await novaSessao(s.rev, s.assunto, s.antes); redesenhar(); recado('Outras questões foram sorteadas'); },
    async semanaE() { const s = viva('erros'); if (s && s.itens.some(i => i.res || i.adiado)) return recado('Conclua a sessão antes de trocar de fila'); v.soSemana = !v.soSemana; await apagar('erros'); redesenhar(); },
    async maisE() { const s = viva('erros'), tem = new Set(s.itens.map(i => i.erro)), n = filaE().find(x => !tem.has(x.e.id)); if (!n) return recado('Não há mais erros na fila de hoje'); s.itens.push(itemErro(n)); s.i = s.itens.length - 1; await guardar(s); redesenhar(); },
    async adiarE() { const s = viva('erros'), it = s.itens[s.i]; it.adiado = !it.adiado; if (it.adiado) { it.res = null; if (s.i < s.itens.length - 1) s.i++; } await guardar(s); redesenhar(); },
    irTeoria(el, b) { v.filaT = 'hoje'; teoriaDe(b.dataset.v); redesenhar(); subir(); },
    async concluirE() { const s = viva('erros'), o = s.tempo.onde || 'cCaderno de Erros', r = await E.concluirErros(s.itens, Object.assign({}, s.tempo, o[0] === 'm' ? { materia: Number(o.slice(1)) } : { categoria: o.slice(1) })); await apagar('erros'); redesenhar(); subir(); recado(`Sessão concluída: ${r.acertou} ${pl(r.acertou, 'acerto', 'acertos')} e ${r.errou} ${pl(r.errou, 'erro', 'erros')}${r.adiado ? `, ${r.adiado} para amanhã` : ''}`); },
    filaT(el, b) { v.filaT = b.dataset.v; v.teoria = null; v.mostraT = 10; redesenhar(); }, abrirT(el, b) { v.teoria = Number(b.dataset.v); redesenhar(); if (window.innerWidth <= 1100) corpo().querySelector('section').scrollIntoView(); }, maisT() { v.mostraT += 10; redesenhar(); },
    passoT(el, b) { const l = listaT(), i = l.findIndex(x => Number(x.a.id) === v.teoria), p = l[i + Number(b.dataset.v)]; if (p) { v.teoria = Number(p.a.id); redesenhar(); subir(); } },
    insightT(el, b) { Q.anotarInsight(null, v.aba === 'materia' ? 'revisao-materia' : 'manual', b.dataset.v, redesenhar); },
    async copiarI(el, b) { const t = E.insightsAtivos(b.dataset.v).map(i => '- ' + String(i.texto).trim().replace(/\s*\n\s*/g, ' ')).join('\n'); try { await navigator.clipboard.writeText(t); recado('Insights copiados'); } catch (e) { recado('O navegador não deixou copiar'); } },
    async incluirI(el, b) { const a = E.insightsAtivos(b.dataset.v).map(i => ['insights', i]); await E.incluirInsights(b.dataset.v); redesenhar(); desfazer(a, 'Insights marcados como incluídos'); },
    async concluirT() { const id = v.teoria; await saiT('Leitura concluída'); await E.concluirTeoria(id); redesenhar(); },
    async concluirTQ() { const id = v.teoria; await E.concluirTeoria(id); v.teoria = null; await questoesDe(id); redesenhar(); subir(); },
    async adiarT() { const a = Object.assign({}, ass(v.teoria)); await saiT(); await E.marcarTeoria(a.id, E.amanha()); redesenhar(); desfazer([['assuntos', a]], 'Leitura adiada para amanhã'); },
    dataT() { const id = v.teoria; janela('Próxima leitura', `<form><label class="lb">Data<input type="date" name="d" min="${C.getTodayStr()}" value="${E.amanha()}" required></label><div class="fila" style="justify-content:flex-end;margin-top:16px"><button class="bt pri">Salvar</button></div></form>`, (c, fechar) => { c.querySelector('form').onsubmit = async (e) => { e.preventDefault(); const d = e.target.d.value; fechar(); await saiT(`Próxima leitura em ${dia(d)}`); await E.marcarTeoria(id, d); redesenhar(); }; }); },
    async iniciarRM(el, b) { const r = linhasRM().rows.find(x => x.materia_id === Number(b.dataset.v)); if (!r) return; if (!r.pausada && !r.subassuntos_foco.some(a => !R.assuntoAEstudar(a))) return recado('Nenhum assunto desta matéria foi estudado ainda'); v.rm = (r.pausada || await E.iniciarMateria(r, Q.novoItem)).id; redesenhar(); subir(); },
    pausarRM() { v.rm = null; redesenhar(); subir(); recado('Revisão pausada. Você continua de onde parou'); },
    async maisRM() { const s = rm(), sub = subRM(s), n = E.maisUmaDaMateria(sub); if (!n) return recado('Não há mais questões neste assunto'); sub.questoes.push(Q.novoItem(n)); sub.i = sub.questoes.length - 1; await gravar('simulados', s, true); redesenhar(); },
    async teoriaRM() { const s = rm(); await E.concluirQuestoesDaMateria(subRM(s)); await gravar('simulados', s, true); redesenhar(); subir(); },
    async fecharRM(el, b) { const s = rm(), sub = subRM(s); if (b.dataset.v) await E.concluirTeoria(sub.assunto_id); sub.teoria_revisada = !!b.dataset.v; await fecharSub(s, 'feito'); },
    pularRM() { const s = rm(), resp = subRM(s).questoes.some(i => i.res); janela('Pular este assunto?', `<p class="t2">${resp ? 'As respostas já dadas continuam no histórico, mas não entram na nota desta revisão' : 'Ele não entra na nota, e as próximas revisões dele não mudam'}</p><div class="fila" style="justify-content:flex-end;margin-top:20px"><button type="button" class="bt pri" id="sim">Pular</button></div>`, (c, fechar) => { c.querySelector('#sim').onclick = () => { fechar(); fecharSub(s, 'pulado'); }; }); },
    async excluirRM(el, b) { const volta = await E.excluirRevisaoMateria(Number(b.dataset.v)); redesenhar(); desfazer(volta, 'Revisão excluída. As respostas dela saíram do histórico'); },
    leitura(el, b) { v.leitura = !!b.dataset.v; redesenhar(); },
    maisV(el, b) { const id = Number(b.dataset.v), e = v.vAbertos.get(id), tem = new Set(e.itens.map(i => i.id)), n = questoesV(id, 999).find(x => !tem.has(Number(x.id))); if (!n) return recado('Não há mais questões neste assunto'); e.itens.push(Q.novoItem(n)); abrirV(corpo().querySelector(`[data-va="${id}"]`)); }
};
export const mudancas = {
    filtroT(el, s) { v.filtroT = s.value; v.teoria = null; redesenhar(); }, vc(el, s) { v.vc = s.value; v.vAbertos.clear(); redesenhar(); }, vb(el, s) { v.vb = s.value; v.vAbertos.clear(); redesenhar(); },
    async dataRM(el, s) { if (!s.value) return; await E.mudar('materias', Number(s.dataset.m), m => { m.data_proxima_varredura_manual = s.value; }); redesenhar(); recado(`Próxima revisão em ${dia(s.value)}`); }
};
// Ações de dentro da questão
async function contexto(no) {
    const id = Number(no.closest('[data-questao]').dataset.questao), dob = no.closest('[data-va]');
    if (dob) { const item = v.vAbertos.get(Number(dob.dataset.va)).itens.find(i => i.id === id); return { item, origem: 'vespera', guardar() {}, redesenhar: () => abrirV(dob), julgar: (r) => E.julgar(item, r, { materia_id: q(id).materia_id || null, acertou: true, origem: 'revisao_vespera' }) }; }
    const o = await atual(), item = o.itens.find(i => i.id === id);
    const julgar = { questoes: (r) => E.julgar(item, r), erros: (r) => { item.res = r; item.adiado = false; }, materia: async (r) => { await E.julgar(item, r, { materia_id: o.s.materia_id, acertou: true, revisao_materia_id: o.s.id }); if (r === 'Correto') await E.avancarCaderno(item); } }[v.aba];
    return { item, origem: { erros: 'erros', materia: 'revisao-materia' }[v.aba] || 'questoes', guardar: () => salvarAtual(o), redesenhar, julgar };
}
export async function clique(b) { const ctx = await contexto(b); await Q.acao(b.dataset.q, b, ctx); }
export async function enviar(f) { const ctx = await contexto(f); await Q.enviarErro(f, ctx); }
export async function digitar(t) {
    if (t.dataset.qRas !== undefined) { const ctx = await contexto(t); ctx.item.ras = t.value; ctx.guardar(); }
    else if (t.dataset.obs !== undefined) { const o = await atual(); o.itens[o.x.i].obs = t.value; salvarAtual(o); }
    else if (t.dataset.t) { const o = await atual(); if (o) { o.x.tempo[t.dataset.t] = t.value; salvarAtual(o); } }
}
export function dobrar(det) { if (!det.dataset.va) return; const id = Number(det.dataset.va); if (det.open) { if (!det.querySelector('.dentro').innerHTML) abrirV(det); } else v.vAbertos.delete(id), det.querySelector('.dentro').innerHTML = ''; }
