import { D, lote, gravar } from '../dados.js';
import * as C from '../calculos.js';
import * as E from '../estudo.js';
import * as Q from '../questao.js';
import * as S from '../resumo.js';
import * as M from '../simulado.js';
import * as Crono from '../crono.js';
import * as R from '../regras-base.js';
import { linhaAssunto, acoesAssunto } from './diagnostico.js';
import { armazem, preferencia } from '../config.js';
import { esc, pl, num, nota, min, dia, ic, barra, opcoes, recado, janela, centrar } from '../ui.js';

const f0 = () => ({ conc: '', qtd: '', status: new Set(['ineditas', 'erradas']), assuntos: null, bancas: new Set(), cargos: new Set(), anos: new Set(), modo: 'final', crono: false, limite: '' });
const v = { aba: 'aleatorias', tela: 'lista', sim: null, f: f0(), visao: null, folha: preferencia.ler('folha', false), so: 'erradas', abertas: new Set(), dobras: new Set(), busca: {} };
let tela = null;
const corpo = () => tela.querySelector('#corpo'), q = (id) => C.porId('questoes').get(Number(id)), ass = (id) => C.porId('assuntos').get(Number(id));
const sessao = (id) => { const s = D.sessoes.find(x => x.id === id); return s && !s.vazia ? s : null; };
const bt = (ac, val, t, cls = '', extra = '') => `<button type="button" class="bt ${cls}" data-ac="${ac}" data-v="${val}" ${extra}>${t}</button>`;

// ----- Aleatórias -----
const sorteio = () => C.lembrar('sorteio', () => {
    const ids = new Set();
    C.concursosEmFoco().forEach(c => { const l = R.getConcursoLinkedSubjects(Number(c.id), D.concurso_pesos, D.concurso_materia, D.assuntos, D.materias); if (!l || l.isEmpty) return; D.assuntos.forEach(a => { if (l.specificAssuntoIds.has(Number(a.id)) || [a.materia_id, a.materia_l1_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id].some(x => x !== null && x !== undefined && x !== '' && l.fullMateriaIds.has(Number(x)))) ids.add(Number(a.id)); }); });
    [...ids].forEach(i => { if (R.assuntoAEstudar(ass(i))) ids.delete(i); });
    const erros = new Map(), prio = Array.from({ length: 10 }, (_, i) => String(armazem.getItem(`config_banca_prio_${i + 1}`) || '').trim().toUpperCase()).filter(Boolean);
    D.caderno_erros.forEach(e => { if (e.status === 'Superado') return; const a = (q(e.questao_id) || e).assunto_id; if (a) erros.set(Number(a), (erros.get(Number(a)) || 0) + 1); });
    return D.questoes.filter(x => ids.has(Number(x.assunto_id)) && !x.marcada_corrigir).map(x => { const b = x.banca ? prio.indexOf(String(x.banca).trim().toUpperCase()) : -1; return [x, 1 + (erros.get(Number(x.assunto_id)) || 0) * 3 + (b >= 0 ? (prio.length - b) * 2 : 0)]; });
});
async function sortear(evitar) {
    let l = sorteio(); if (l.length > 1) l = l.filter(([x]) => Number(x.id) !== evitar); if (!l.length) return null;
    let t = Math.random() * l.reduce((s, x) => s + x[1], 0); const e = l.find(x => (t -= x[1]) <= 0) || l[l.length - 1], a = sessao('aleatoria') || {}, hoje = C.getTodayStr();
    return gravar('sessoes', { id: 'aleatoria', item: Q.novoItem(e[0]), dia: hoje, n: a.dia === hoje ? a.n || 0 : 0, c: a.dia === hoje ? a.c || 0 : 0 }, true);
}
async function aleatorias() {
    let s = sessao('aleatoria'); if (!s || !q(s.item.id) || (s.dia !== C.getTodayStr() && !s.item.res)) s = await sortear();
    if (!s) { corpo().innerHTML = '<div class="vazio"><h2>Nenhuma questão para sortear</h2><p>O sorteio usa assuntos já estudados dos concursos em foco</p></div>'; return; }
    const x = q(s.item.id), a = ass(x.assunto_id) || {}, nb = E.caderno_nb(a);
    corpo().innerHTML = `<div class="sessao"><section><p class="t2">${esc(C.nomeMateria(a.materia_id))}</p><h2 style="font-size:22px;line-height:30px">${esc(C.nomeAssunto(a))}</h2><div id="q" style="margin-top:16px"></div><div class="fila" style="justify-content:flex-end;margin-top:20px">${bt('proxima', '', s.item.res ? `Próxima questão${ic('prox')}` : `Pular${ic('prox')}`, s.item.res ? 'pri' : '')}</div></section>
        <aside class="lateral"><dl class="mini-d"><div><dt>Respondidas hoje</dt><dd>${num(s.n || 0)}</dd></div><div><dt>Acerto aqui</dt><dd>${s.n ? Math.round(s.c / s.n * 100) + '%' : 'Sem dados'}</dd></div></dl><div class="fila">${bt('resumo', a.id, 'Resumo', 'mini')}${bt('vesp', a.id, 'Véspera', 'mini')}${S.materiais(a)}</div><hr><p class="pq t3">O sorteio usa os assuntos já estudados dos concursos em foco. Os que você mais erra aparecem mais vezes</p></aside></div>`;
    const el = corpo().querySelector('#q'); el.innerHTML = Q.desenhar(s.item, x); Q.marcarTudo(el, s.item);
}

// ----- Simulados: lista e montagem -----
const nomeSim = (s) => s.titulo || (s.concurso_id ? (C.porId('concursos').get(Number(s.concurso_id)) || {}).nome || 'Concurso excluído' : 'Sem concurso');
const contas = (l) => { const c = l.filter(i => i.res === 'Correto').length, e = l.filter(i => i.res === 'Errado').length, n = l.length; return { n, c, e, p: n ? Math.round(c / n * 100) : 0, liq: n ? Math.round(Math.max(0, c - e) / n * 100) : 0, falta: n - c - e }; };
function lista() {
    const l = M.lista();
    corpo().innerHTML = `<div class="entre" style="align-items:center;flex-wrap:wrap;margin-bottom:12px"><h2>${l.length ? `${l.length} ${pl(l.length, 'simulado', 'simulados')}` : 'Simulados'}</h2>${bt('novo', '', ic('mais') + 'Novo simulado', 'pri')}</div>${l.map(s => { const ok = s.status === 'concluido', i = M.itens(s), c = contas(i); return `<article class="linha"><div><p>${esc(nomeSim(s))}</p><p class="pq t3">${dia(R.diaLocal(s.data_criacao || s.data_conclusao))}. ${c.n} ${pl(c.n, 'questão', 'questões')}${ok ? '' : `. ${i.filter(M.respondida).length} respondidas`}${s.tempo_segundos ? `. ${min(Math.round(s.tempo_segundos / 60))}` : ''}</p></div>${ok ? `<div class="l-lado"><b style="font-weight:500" class="${c.p >= 80 ? 'pos' : c.p < 60 ? 'neg' : ''}">${c.p}%</b><small>Líquida ${c.liq}%</small></div>` : '<span class="pq t2">Em andamento</span>'}<div class="fila colado">${bt(ok ? 'ver' : 'continuar', s.id, ok ? 'Ver resultado' : 'Continuar', ok ? '' : 'pri')}<button type="button" class="bt so liso perigo" data-ac="excluir" data-v="${s.id}" aria-label="Excluir simulado">${ic('lixo')}</button></div></article>`; }).join('') || '<p class="vazio">Nenhum simulado ainda</p>'}`;
}
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const distintos = (k) => C.lembrar('dist' + k, () => { const m = new Map(); D.questoes.forEach(x => { const t = String(x[k] ?? '').trim(); const u = k === 'ano' ? t : t.toUpperCase(); if (u) m.set(u, (m.get(u) || 0) + 1); }); return [...m].sort((a, b) => k === 'ano' ? Number(b[0]) - Number(a[0]) : b[1] - a[1]); });
function arvore() {
    const l = M.ligados(v.f.conc), g = new Map();
    D.assuntos.forEach(a => { const m = Number(a.materia_id); if (l && !l.fullMateriaIds.has(m) && !l.specificAssuntoIds.has(Number(a.id))) return; if (!g.has(m)) g.set(m, []); g.get(m).push(a); });
    return [...g].map(([m, as]) => ({ m, nome: C.nomeMateria(m), as: as.sort((a, b) => R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b))) })).filter(x => x.nome).sort((a, b) => a.nome.localeCompare(b.nome));
}
const marcado = (id) => !v.f.assuntos || v.f.assuntos.has(Number(id));
function multi(k, t, l, s) {
    const b = plano(v.busca[k]), x = l.filter(([n]) => !b || plano(n).includes(b)), ordem = x.filter(([n]) => s.has(n)).concat(x.filter(([n]) => !s.has(n)));
    return `<div class="multi"><p class="lb">${t}${s.size ? ` (${s.size})` : ''}</p>${l.length > 12 ? `<input type="search" data-dig="b-${k}" value="${esc(v.busca[k] || '')}" placeholder="Buscar" aria-label="Buscar ${t.toLowerCase()}">` : ''}<div class="caixa-m">${ordem.slice(0, 60).map(([n, c]) => `<label><input type="checkbox" data-mu="multi" data-k="${k}" value="${esc(n)}"${s.has(n) ? ' checked' : ''}><span>${esc(n)}</span><small>${num(c)}</small></label>`).join('') || '<p class="pq t3">Nada encontrado</p>'}${ordem.length > 60 ? `<p class="pq t3">Mais ${ordem.length - 60}. Use a busca</p>` : ''}</div></div>`;
}
const matHtml = () => { const b = plano(v.busca.mat).split(/\s+/).filter(Boolean); return arvore().map(x => ({ ...x, vis: b.length ? x.as.filter(a => b.every(p => plano(x.nome + ' ' + C.nomeAssunto(a)).includes(p))) : x.as })).filter(x => x.vis.length).map(x => { const n = x.as.filter(a => marcado(a.id)).length, ab = v.dobras.has('m' + x.m) || b.length > 0; return `<div class="mat-s"><div class="fila" style="flex-wrap:nowrap"><label><input type="checkbox" data-mu="matS" value="${x.m}"${n === x.as.length ? ' checked' : ''}${n && n < x.as.length ? ' data-meio' : ''}><span>${esc(x.nome)}</span></label><button type="button" class="bt liso" data-ac="abreM" data-v="${x.m}" aria-expanded="${ab}">${n === x.as.length ? `${n} ${pl(n, 'assunto', 'assuntos')}` : `${n} de ${x.as.length}`}</button></div>${ab ? `<div class="sub-s">${x.vis.map(a => `<label><input type="checkbox" data-mu="assS" value="${a.id}"${marcado(a.id) ? ' checked' : ''}><span>${esc(C.nomeAssunto(a))}</span></label>`).join('')}</div>` : ''}</div>`; }).join('') || '<p class="pq t3">Nada encontrado</p>'; };
function novo() {
    const f = v.f, of = f.conc ? M.totalOficial(f.conc) : 0, l = M.ligados(f.conc), foco = new Set(C.concursosEmFoco().map(c => c.id));
    corpo().innerHTML = `${bt('voltar', '', ic('ant') + 'Simulados', 'liso', 'style="margin-left:-16px"')}<div class="sessao"><section style="display:flex;flex-direction:column;gap:28px">
        <div class="campos"><label>Concurso<select data-mu="conc">${opcoes([['', 'Nenhum, escolher pelas matérias'], ...D.concursos.slice().sort((a, b) => foco.has(b.id) - foco.has(a.id) || a.nome.localeCompare(b.nome)).map(c => [c.id, c.nome])], f.conc)}</select></label><label>Quantidade de questões<input type="number" min="1" max="500" data-dig="qtd" value="${f.qtd}" placeholder="${of || 30}"></label>${f.conc ? `<p class="todo pq ${l && l.isEmpty ? 'neg' : 't3'}">${l && l.isEmpty ? 'Este concurso ainda não tem matérias nem pesos cadastrados' : `As questões são divididas pelos pesos do edital, que somam ${num(of)}`}</p>` : ''}</div>
        <div><p class="lb" style="margin-bottom:8px">Quais questões</p><div class="escolhas">${[['ineditas', 'Nunca feitas'], ['erradas', 'Que você já errou'], ['feitas', 'Já feitas']].map(([k, t]) => `<label><input type="checkbox" data-mu="statusS" value="${k}"${f.status.has(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
        <div><div class="entre" style="align-items:center;flex-wrap:wrap"><p class="lb">Matérias e assuntos</p><div class="fila colado">${bt('todosM', '1', 'Marcar todas', 'mini liso')}${bt('todosM', '', 'Desmarcar todas', 'mini liso')}</div></div><input type="search" data-dig="b-mat" value="${esc(v.busca.mat || '')}" placeholder="Buscar matéria ou assunto" aria-label="Buscar matéria ou assunto" style="width:100%;margin:8px 0"><div class="caixa-m alta" id="mats">${matHtml()}</div></div>
        <div class="tres-m" id="multis">${multis()}</div></section>
        <aside class="lateral"><p><strong class="g-num" id="disp"></strong><br><span class="pq t2">questões com esses filtros</span></p><hr><div class="escolhas col"><p class="lb">Gabarito</p>${[['final', 'No fim da prova'], ['imediata', 'A cada questão']].map(([k, t]) => `<label><input type="radio" name="modo" data-mu="modo" value="${k}"${f.modo === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div><div class="escolhas col"><label><input type="checkbox" data-mu="cronoS"${f.crono ? ' checked' : ''}><span>Cronometrar</span></label></div>${f.crono ? `<label class="lb">Tempo limite em minutos<input type="number" min="1" max="600" data-dig="limite" value="${f.limite}" placeholder="Opcional"></label>` : ''}${bt('gerar', '', 'Começar simulado', 'pri')}</aside></div>`;
    meio(); contar();
}
const multis = () => multi('bancas', 'Bancas', distintos('banca'), v.f.bancas) + multi('cargos', 'Órgãos ou cargos', distintos('cargo'), v.f.cargos) + multi('anos', 'Anos', distintos('ano'), v.f.anos);
const meio = () => corpo().querySelectorAll('[data-meio]').forEach(i => { i.indeterminate = true; });
const contar = () => { const n = M.disponiveis(v.f), d = corpo().querySelector('#disp'); if (d) d.textContent = num(n); };
const reMats = () => { corpo().querySelector('#mats').innerHTML = matHtml(); meio(); };
const fechaAssuntos = (ids, sim) => { if (!v.f.assuntos) v.f.assuntos = new Set(arvore().flatMap(x => x.as.map(a => Number(a.id)))); ids.forEach(i => sim ? v.f.assuntos.add(Number(i)) : v.f.assuntos.delete(Number(i))); reMats(); contar(); };

// ----- Prova -----
const sim = () => D.simulados.find(s => String(s.id) === String(v.sim));
function prova() {
    const s = sim(), l = M.itens(s), feitas = l.filter(M.respondida).length, im = s.modo_correcao === 'imediata'; s.i = Math.min(s.i || 0, l.length - 1);
    let ult = null; const grade = l.map((i, k) => { const x = M.questaoDo(i), r = x ? M.raizDaQuestao(x) : 0, t = r !== ult ? `<p class="pq t3">${esc(C.nomeMateria(r) || 'Sem matéria')}</p>` : ''; ult = r; return `${t}<button type="button" data-ac="irQ" data-v="${k}" class="${im && i.res ? i.res === 'Correto' ? 'ok' : 'er' : M.respondida(i) ? 'feita' : ''}"${!v.folha && k === s.i ? ' aria-current="true"' : ''} aria-label="Questão ${k + 1}${M.respondida(i) ? ', respondida' : ''}">${k + 1}</button>`; }).join('');
    const um = (i, k) => { const x = M.questaoDo(i), r = x ? M.raizDaQuestao(x) : 0; return `<div class="q-prova" id="q${k}"><p class="t2"><strong style="color:var(--tx)">Questão ${k + 1}</strong> ${esc(C.nomeMateria(r))}</p>${Q.desenhar(i, x, { prova: !im })}</div>`; };
    corpo().innerHTML = `<div class="entre" style="align-items:center;flex-wrap:wrap"><div style="flex:1 1 260px"><p>${feitas} de ${l.length} respondidas</p>${barra(feitas / l.length * 100)}</div><div class="fila">${bt('pausarS', '', 'Salvar e sair')}${bt('entregar', '', 'Entregar', 'pri')}</div></div>
        <div class="sessao" style="margin-top:24px"><section>${v.folha ? `<div class="qs">${l.map(um).join('')}</div>` : `<div id="q">${um(l[s.i], s.i)}</div><div class="fila" style="justify-content:space-between;margin-top:20px">${bt('irQ', s.i - 1, ic('ant') + 'Anterior', '', s.i ? '' : 'disabled')}${s.i < l.length - 1 ? bt('irQ', s.i + 1, 'Próxima' + ic('prox'), 'pri') : bt('entregar', '', 'Entregar', 'pri')}</div>`}</section>
        <aside class="lateral"><div class="grade">${grade}</div><hr>${bt('folha', '', v.folha ? 'Ver uma por vez' : 'Ver todas juntas')}${bt('cancelar', '', 'Cancelar simulado', 'liso perigo')}</aside></div>`;
    l.forEach((i, k) => { const el = corpo().querySelector(`#q${k}`); if (el) Q.marcarTudo(el, i); });
}
async function entregar(mesmo) {
    const s = sim(), l = M.itens(s), vazias = l.map((i, k) => [i, k]).filter(([i]) => !M.respondida(i));
    if (vazias.length && !mesmo) return janela(`${vazias.length === 1 ? 'Falta 1 questão' : `Faltam ${vazias.length} questões`}`, `<p class="t2">Sem resposta: ${vazias.slice(0, 30).map(([, k]) => k + 1).join(', ')}${vazias.length > 30 ? ` e mais ${vazias.length - 30}` : ''}. Se você entregar agora, elas contam como erro</p><div class="fila" style="justify-content:flex-end;margin-top:20px"><button type="button" class="bt" id="ja">Entregar assim mesmo</button><button type="button" class="bt pri" id="ir">Responder</button></div>`, (c, fechar) => { c.querySelector('#ja').onclick = () => { fechar(); entregar(true); }; c.querySelector('#ir').onclick = async () => { fechar(); s.i = vazias[0][1]; await M.guardar(s); redesenhar(); }; });
    const c = Crono.ler(), meu = c && c.simulado === s.id;
    if (meu) { s.tempo_segundos = Math.round(Crono.passado(c) / 1000); if (c.avisou && c.noLimite !== null) s.depois_do_limite = Math.max(0, l.length - c.noLimite); }
    await M.entregar(s, (i) => { const x = M.questaoDo(i), r = x && Q.separar(x); if (!r || !r.certa) return M.respondida(i) ? null : '-'; return i.op ? r.certa : i.ras ? null : r.certa; });
    v.tela = 'resultado'; v.so = 'erradas'; redesenhar(); subir(); if (meu) Crono.encerrar(); else recado('Simulado entregue');
}

// ----- Resultado -----
const visao = () => v.visao || (armazem.getItem('gabaritei_visao_simulado_mode') === 'liquida' ? 'liquida' : 'padrao');
function resultado() {
    const s = sim(), l = M.itens(s), c = contas(l), liq = visao() === 'liquida', p = (x) => liq ? x.liq : x.p, cor = (x) => x >= 80 ? 'pos' : x < 60 ? 'neg' : '', g = new Map(), ga = new Map();
    l.forEach(i => { const x = M.questaoDo(i), r = x ? M.raizDaQuestao(x) : 0, a = Number(i.assunto_id); if (!g.has(r)) g.set(r, new Map()); if (!g.get(r).has(a)) g.get(r).set(a, []); g.get(r).get(a).push(i); if (!ga.has(a)) ga.set(a, []); ga.get(a).push(i); });
    const pf = R.criarPesoDaMateria(D.concursos, D.concurso_pesos, D.materias), peso = (m) => s.concurso_id ? D.concurso_pesos.filter(x => Number(x.concurso_id) === Number(s.concurso_id) && Number(x.materia_id) === Number(m)).reduce((t, x) => t + (parseFloat(x.peso) || 0), 0) : pf(m);
    const top = [...g].flatMap(([m, as]) => { const n = [...as.values()].flat().length; return [...as].filter(([a]) => ass(a)).map(([a, is]) => { const e = is.filter(i => i.res !== 'Correto').length; return { a: ass(a), m, e, n: is.length, perda: e * ((peso(m) || 1) / n) }; }); }).filter(x => x.e).sort((x, y) => y.perda - x.perda || y.e - x.e).slice(0, 3);
    const mat = ([m, as]) => { const x = contas([...as.values()].flat()), ab = v.abertas.has(m); return `<div class="mat"><button type="button" class="mat-b" data-ac="matR" data-v="${m}" aria-expanded="${ab}"><i class="seta"></i><span class="nome">${esc(C.nomeMateria(m) || 'Sem matéria')}<small>${x.c} ${pl(x.c, 'acerto', 'acertos')} e ${x.e} ${pl(x.e, 'erro', 'erros')}</small></span><span class="ac ${cor(p(x))}">${p(x)}%</span></button>${ab ? `<div class="mat-c">${[...as].map(([a, is]) => { const y = contas(is); return `<div class="linha"><div><p>${esc(ass(a) ? C.nomeAssunto(ass(a)) : 'Assunto excluído')}</p></div><p class="pq t3">${y.c} de ${y.n}</p><b class="med ${cor(p(y))}">${p(y)}%</b></div>`; }).join('')}</div>` : ''}</div>`; };
    const vis = l.map((i, k) => [i, k]).filter(([i]) => v.so === 'todas' || i.res !== 'Correto'), aj = l.filter(i => !i.res).length, resumos = [...ga].filter(([a]) => ass(a) && String(ass(a).html_conteudo || '').trim()).map(([a, is]) => ({ a: ass(a), e: is.some(i => i.res === 'Errado') })).sort((x, y) => y.e - x.e || C.nomeMateria(x.a.materia_id).localeCompare(C.nomeMateria(y.a.materia_id)));
    corpo().innerHTML = `${bt('voltar', '', ic('ant') + 'Simulados', 'liso', 'style="margin-left:-16px"')}<div class="diag"><section class="resumo-d"><div class="grande"><p class="pq t2">${esc(nomeSim(s))}, ${dia(R.diaLocal(s.data_conclusao))}</p><p class="n">${p(c)}%</p><p class="pq t3">${liq ? `${Math.max(0, c.c - c.e)} pontos líquidos` : `${c.c} ${pl(c.c, 'acerto', 'acertos')}`} em ${c.n}</p></div><div><p class="pq t2">Tempo</p><p class="n2">${s.tempo_segundos ? min(Math.round(s.tempo_segundos / 60)) : 'Sem registro'}</p>${s.tempo_segundos ? `<p class="pq t3">${Math.round(s.tempo_segundos / c.n)} ${pl(Math.round(s.tempo_segundos / c.n), 'segundo', 'segundos')} por questão${s.depois_do_limite ? `. ${s.depois_do_limite} ${pl(s.depois_do_limite, 'respondida', 'respondidas')} depois do limite` : ''}</p>` : ''}</div><div class="dir"><select data-mu="visaoS" aria-label="Visão">${opcoes([['padrao', 'Visão padrão'], ['liquida', 'Visão líquida']], visao())}</select></div></section>
        ${aj ? `<p class="faixa">${aj} ${pl(aj, 'questão precisa', 'questões precisam')} que você diga se acertou, porque as alternativas não foram reconhecidas</p>` : ''}
        ${top.length ? `<section class="cartao"><p class="tarja"><span class="logo p"></span>O que estudar agora</p>${top.map(x => linhaAssunto(x.a, esc(C.nomeMateria(x.m)), `<span class="neg">Errou ${x.e} de ${x.n}</span>`)).join('')}</section>` : ''}
        <section><h2 style="margin-bottom:8px">Desempenho por matéria</h2>${[...g].sort((x, y) => p(contas([...x[1].values()].flat())) - p(contas([...y[1].values()].flat()))).map(mat).join('')}</section>
        <section><div class="entre" style="align-items:center;flex-wrap:wrap"><h2>Questões</h2><div class="abas">${[['erradas', `Erradas (${l.filter(i => i.res !== 'Correto').length})`], ['todas', `Todas (${l.length})`]].map(([k, t]) => `<button type="button" data-ac="soR" data-v="${k}" aria-pressed="${v.so === k}">${t}</button>`).join('')}</div></div>${vis.map(([i, k]) => { const x = M.questaoDo(i); return `<details class="dobra" data-va="q${k}"${v.dobras.has('q' + k) ? ' open' : ''}><summary class="tab"><span>${k + 1}. ${esc(x ? C.nomeAssunto(ass(i.assunto_id)) : 'Questão excluída')}</span><span class="v2 ${i.res === 'Correto' ? 'pos' : i.res ? 'neg' : ''}">${i.res === 'Correto' ? 'Acertou' : i.res ? 'Errou' : 'A julgar'}</span></summary><div class="dentro">${v.dobras.has('q' + k) ? umaR(k) : ''}</div></details>`; }).join('') || '<p class="vazio">Nenhuma questão errada</p>'}</section>
        ${resumos.length ? `<section><h2 style="margin-bottom:8px">Resumos dos assuntos da prova</h2>${resumos.map(x => `<div class="linha"><div><p>${esc(C.nomeAssunto(x.a))}</p><p class="pq t3">${esc(C.nomeMateria(x.a.materia_id))}${x.e ? '. <span class="neg">Você errou aqui</span>' : ''}</p></div>${bt('resumo', x.a.id, 'Ler resumo')}</div>`).join('')}</section>` : ''}</div>`;
    v.dobras.forEach(d => { if (d[0] === 'q') marcas(d.slice(1)); });
}
const umaR = (k) => { const i = M.itens(sim())[k]; i.ver = true; return Q.desenhar(i, M.questaoDo(i)); };
const marcas = (k) => { const el = corpo().querySelector(`[data-va="q${k}"] .dentro`); if (el) Q.marcarTudo(el, M.itens(sim())[k]); };

// ----- Estrutura -----
const TELA_S = { lista, novo, prova, resultado };
const DES = { aleatorias, simulados: () => { if ((v.tela === 'prova' || v.tela === 'resultado') && !sim()) v.tela = 'lista'; return TELA_S[v.tela](); } };
const abasHtml = () => [['aleatorias', 'Aleatórias'], ['simulados', 'Simulados']].map(([k, t]) => `<button type="button" data-ac="aba" data-v="${k}" aria-pressed="${v.aba === k}">${t}</button>`).join('');
export const titulo = 'Praticar';
export function desenhar(el) { tela = el; el.innerHTML = `<header class="cab"><h1>Praticar</h1></header><div class="abas rola" id="abas" role="group" aria-label="O que praticar">${abasHtml()}</div><div id="corpo"></div>`; centrar(el); return DES[v.aba](); }
const redesenhar = async () => { const y = window.scrollY; tela.querySelector('#abas').innerHTML = abasHtml(); await DES[v.aba](); window.scrollTo(0, y); };
const subir = () => window.scrollTo(0, 0);
export const abrir = (s) => { if (DES[s]) v.aba = s; };
Crono.contarRespondidas(id => { const s = D.simulados.find(x => x.id === id); return s ? M.itens(s).filter(M.respondida).length : null; });
const meus = {
    aba(b) { v.aba = b.dataset.v; redesenhar(); subir(); },
    async proxima() { const s = sessao('aleatoria'); await sortear(s && s.item.id); await redesenhar(); subir(); },
    resumo(b) { S.telaCheia(b.dataset.v); }, vesp(b) { S.editarVespera(b.dataset.v, redesenhar); },
    novo() { v.f = f0(); v.busca = {}; v.tela = 'novo'; redesenhar(); subir(); }, voltar() { v.tela = 'lista'; v.dobras.clear(); redesenhar(); subir(); },
    ver(b) { v.sim = b.dataset.v; v.tela = 'resultado'; v.so = 'erradas'; v.abertas.clear(); v.dobras.clear(); redesenhar(); subir(); },
    async continuar(b) { v.sim = b.dataset.v; v.tela = 'prova'; await redesenhar(); subir(); const c = Crono.ler(); if (c && String(c.simulado) === v.sim && !c.inicio) Crono.iniciar(); },
    async excluir(b) { const s = D.simulados.find(x => String(x.id) === b.dataset.v), volta = await M.excluir(s); redesenhar(); recado('Simulado excluído. As respostas dele saíram do histórico', { texto: 'Desfazer', fazer: async () => { await lote(volta, true); redesenhar(); } }); },
    abreM(b) { const k = 'm' + b.dataset.v; v.dobras.has(k) ? v.dobras.delete(k) : v.dobras.add(k); reMats(); }, todosM(b) { v.f.assuntos = b.dataset.v ? null : new Set(); reMats(); contar(); },
    async gerar() {
        const t = parseInt(v.f.qtd, 10) || (v.f.conc && M.totalOficial(v.f.conc)) || 30, l = M.escolher(v.f, t); if (!l.length) return recado('Nenhuma questão com esses filtros');
        const s = await M.criar(v.f, l); v.sim = String(s.id); v.tela = 'prova';
        if (v.f.crono) { if (Crono.ler()) recado('Já existe um cronômetro ligado. Encerre-o para cronometrar o simulado'); else await Crono.iniciar({ destino: 'cSimulado', simulado: s.id, limite: parseInt(v.f.limite, 10) || null }); }
        await redesenhar(); subir(); if (l.length < t) recado(`Só há ${l.length} ${pl(l.length, 'questão', 'questões')} com esses filtros`);
    },
    async irQ(b) { const s = sim(), k = Number(b.dataset.v); if (v.folha) { const e = corpo().querySelector('#q' + k); if (e) e.scrollIntoView(); return; } s.i = k; await M.guardar(s); await redesenhar(); const e = corpo().querySelector('#q'); if (e.getBoundingClientRect().top < 0) e.scrollIntoView(); },
    folha() { v.folha = !v.folha; preferencia.gravar('folha', v.folha); redesenhar(); },
    async pausarS() { const c = Crono.ler(); if (c && String(c.simulado) === v.sim) await Crono.pausar(); await M.guardar(sim()); v.tela = 'lista'; redesenhar(); subir(); recado('Simulado salvo para continuar depois'); },
    async cancelar() { const s = sim(), c = Crono.ler(), volta = await M.excluir(s); if (c && c.simulado === s.id) await Crono.descartar(); v.tela = 'lista'; redesenhar(); subir(); recado('Simulado cancelado', { texto: 'Desfazer', fazer: async () => { await lote(volta, true); redesenhar(); } }); },
    entregar() { return entregar(); },
    matR(b) { const k = Number(b.dataset.v); v.abertas.has(k) ? v.abertas.delete(k) : v.abertas.add(k); redesenhar(); }, soR(b) { v.so = b.dataset.v; redesenhar(); }
};
const quatro = acoesAssunto(() => redesenhar());
export const acoes = Object.fromEntries(Object.entries(Object.assign({}, quatro, meus)).map(([k, fn]) => [k, (el, b) => fn(b)]));
export const mudancas = {
    conc(el, s) { v.f.conc = s.value; v.f.assuntos = null; novo(); }, statusS(el, s) { s.checked ? v.f.status.add(s.value) : v.f.status.delete(s.value); contar(); }, modo(el, s) { v.f.modo = s.value; }, cronoS(el, s) { v.f.crono = s.checked; redesenhar(); },
    multi(el, s) { const c = v.f[s.dataset.k]; s.checked ? c.add(s.value) : c.delete(s.value); corpo().querySelector('#multis').innerHTML = multis(); contar(); },
    matS(el, s) { fechaAssuntos(arvore().find(x => x.m === Number(s.value)).as.map(a => a.id), s.checked); }, assS(el, s) { fechaAssuntos([s.value], s.checked); }, visaoS(el, s) { v.visao = s.value; redesenhar(); }
};
async function contexto(no) {
    const id = Number(no.closest('[data-questao]').dataset.questao);
    if (v.aba === 'aleatorias') {
        const s = sessao('aleatoria'), item = s.item;
        return { item, origem: 'aleatorias', guardar: () => gravar('sessoes', s, true), redesenhar, aoMarcar: () => sortear(id), julgar: async (r) => { const antes = item.res; await E.julgar(item, r, { materia_id: q(id).materia_id || null, acertou: true, origem: 'questoes_aleatorias' }); if (!antes) s.n = (s.n || 0) + 1; s.c = (s.c || 0) + (r === 'Correto' ? 1 : 0) - (antes === 'Correto' ? 1 : 0); } };
    }
    const s = sim(), item = M.itens(s).find(i => i.id === id), fim = v.tela === 'resultado';
    return { item, origem: 'simulado', guardar: () => M.guardar(s), redesenhar, julgar: async (r) => { if (fim) await M.rejulgar(s, item, r); else item.res = r; } };
}
export async function clique(b) { await Q.acao(b.dataset.q, b, await contexto(b)); }
export async function enviar(f) { await Q.enviarErro(f, await contexto(f)); }
let espera = null;
export async function digitar(t) {
    if (t.dataset.qRas !== undefined) { const c = await contexto(t); c.item.ras = t.value; clearTimeout(espera); espera = setTimeout(c.guardar, 400); return; }
    const k = t.dataset.dig; if (k === 'qtd') v.f.qtd = t.value; else if (k === 'limite') v.f.limite = t.value; else if (k === 'b-mat') { v.busca.mat = t.value; reMats(); }
    else if (k && k.startsWith('b-')) { const n = k.slice(2), p = t.selectionStart; v.busca[n] = t.value; corpo().querySelector('#multis').innerHTML = multis(); const i = corpo().querySelector(`[data-dig="${k}"]`); i.focus(); i.setSelectionRange(p, p); }
}
export function dobrar(det) { const id = det.dataset.va, d = det.querySelector('.dentro'); if (id[0] !== 'q') return; if (det.open) { v.dobras.add(id); if (!d.innerHTML) { d.innerHTML = umaR(Number(id.slice(1))); marcas(id.slice(1)); } } else { v.dobras.delete(id); d.innerHTML = ''; } }
