import { D, lote, gravar, excluir } from '../dados.js';
import * as C from '../calculos.js';
import * as K from '../ciclo.js';
import * as S from '../resumo.js';
import * as R from '../regras-base.js';
import * as Disc from '../discursivas.js';
import * as revisar from './revisar.js';
import { escolherAssuntos } from '../assuntos.js';
import { armazem, preferencia } from '../config.js';
import { esc, link, pl, num, dia, ic, barra, opcoes, recado, janela, centrar } from '../ui.js';

const ABAS = [['agora', 'Agora'], ['falta', 'A estudar'], ['aulas', 'Aulas dos cursos'], ['organizar', 'Organizar'], ['discursivas', 'Discursivas']];
const v = { aba: 'agora', fase: null, busca: '', dobras: new Set(), pend: null };
let tela = null;
const ass = (id) => C.porId('assuntos').get(Number(id));
const dados = () => C.ciclo().dados;
const corpo = () => tela.querySelector('#corpo');
const http = (u) => /^https?:\/\//i.test(String(u || '').trim());
const aLink = (u, t) => `<a class="bt mini" href="${link(u)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}${esc(t)}</a>`;
const linksDe = (a) => R.linksDoAssunto(a).map(k => aLink(k.url, k.nome)).join('');
const sn = (t) => C.semNumero(String(t || ''));
const origem = (i, g) => sn(R.cicloOrigemItem(i, g)).replace(/ · (.)/g, (m, x) => '. ' + x.toUpperCase());
const nb = (id) => { const m = dados().raizes.get(Number(id)); const u = m && String(m.notebook_link || m.caderno_link || '').trim(); return http(u) ? aLink(u, 'NotebookLM') : ''; };
const linksLinha = (l) => [http(l.link_drive) ? aLink(l.link_drive, 'Google Drive') : '', l.materia_oficial_id ? nb(l.materia_oficial_id) : '', ...D.planejamento_colunas_config.map(c => { const u = (l.colunas_custom || {})[c.key]; return http(u) ? aLink(u, c.nome) : ''; })].join('');
const dobra = (id, tit, lado, html, sub) => `<details class="dobra" data-va="${id}"${v.dobras.has(id) ? ' open' : ''}><summary class="tab"><span>${tit}${sub ? `<small>${sub}</small>` : ''}</span><span class="v2">${lado}</span></summary><div class="dentro">${v.dobras.has(id) ? html() : ''}</div></details>`;
const CONTEUDO = new Map();
const preguicosa = (id, tit, lado, html, sub) => { CONTEUDO.set(id, html); return dobra(id, tit, lado, html, sub); };
const bt = (ac, val, t, cls = '', extra = '') => `<button type="button" class="bt ${cls}" data-ac="${ac}" data-v="${val}" ${extra}>${t}</button>`;
const bi = (ac, val, i, t, extra = '') => `<button type="button" class="bt so liso" data-ac="${ac}" data-v="${val}" aria-label="${esc(t)}" title="${esc(t)}" ${extra}>${ic(i)}</button>`;
const mesmo = (x, y) => x.tipo === y.tipo && (x.tipo === 'assunto' ? x.a === y.a : x.c === y.c && x.n === y.n);
const chaveItem = (i) => !i ? '' : i.tipo === 'aula' ? `a${i.c.id}-${i.n}` : i.tipo === 'atividade' ? `t${i.l.id}` : i.tipo === 'pratica' ? 'p' : `s${i.a.id}`;

// ----- Agora -----
function fimDeMateria(d) {
    const antes = preferencia.ler('ciclo_fim', {}), festas = antes.festas || [], pool = d.pool.map(g => g.chave);
    const falta = (g) => g.restam.map(a => Number(a.id)).concat((g.doFim || []).map(x => `${x.c.id}|${x.n}`));
    const feito = (g, id) => typeof id === 'string' ? g.aulas.some(x => `${x.c.id}|${x.n}` === id && x.status !== 'Pendente') : d.porId.has(id) && !R.assuntoAEstudar(d.porId.get(id));
    const fim = d.grupos.filter(g => ((antes.restam || {})[g.chave] || []).length && !falta(g).length && !g.pausada && antes.restam[g.chave].every(id => feito(g, id))), novas = d.pool.filter(g => !(antes.pool || pool).includes(g.chave));
    fim.forEach((g, i) => festas.push({ nome: g.nome, entrou: novas[i] ? novas[i].nome : '' }));
    const restam = {}; d.grupos.forEach(g => { if (falta(g).length) restam[g.chave] = falta(g); });
    preferencia.gravar('ciclo_fim', { restam, pool, festas });
    return festas.map((f, i) => `<div class="faixa festa"><p><strong>Parabéns, você terminou ${esc(f.nome)}</strong>${f.entrou ? `<br>${esc(f.entrou)} entrou no lugar` : ''}</p>${bi('fecharFim', i, 'fechar', 'Fechar aviso')}</div>`).join('');
}
function ultimo(i) {
    const g = i.g; if (!g || g.discursiva) return '';
    const a = i.tipo === 'assunto' ? i.a : i.tipo === 'aula' ? i.porVir.find(x => g.restam.includes(x)) : null, doFim = i.tipo === 'aula' && g.doFim && g.doFim.length === 1 && g.doFim[0].c === i.c && g.doFim[0].n === i.n && !g.restam.length;
    if (!doFim && (!a || i.base || g.doFim.length || g.restam.length !== 1 || g.restam[0] !== a)) return '';
    const l = g.aulas.filter(x => x.ligados.includes(a)), u = doFim || !i.fecha && l.length > 1 && l.filter(x => x.status === 'Pendente').length === 1;
    return `<p class="pq pos">${u ? 'Última aula desta matéria' : 'Último assunto desta matéria'}</p>`;
}
const incompletos = (d) => d.incompletos.map(x => `<p class="faixa">${esc(x.c.nome)} ${x.semAssunto ? 'não tem assunto ligado' : 'não tem os pesos das matérias'}. Sem isso, o Ciclo não calcula a prioridade dele</p>`).join('');
const notasDe = (i) => { const l = i.tipo === 'atividade' ? i.l : i.tipo === 'aula' ? i.c : i.g.ficha || i.g.fichaAntiga; return i.tipo === 'aula' && i.reg && (i.reg.anotacoes || i.reg.observacoes) ? i.reg : l || {}; };
const tempoDe = (i) => { const s = D.sessoes.find(x => x.id === 'ciclo'); return s && s.item === chaveItem(i) ? s : {}; };
const ondeDe = (i) => i.tipo === 'atividade' ? (i.l.categoria_oficial ? 'c' + i.l.categoria_oficial : i.l.materia_oficial_id ? 'm' + i.l.materia_oficial_id : '') : i.g.raizId ? 'm' + i.g.raizId : '';
function fechamento(a) {
    const r = !!String(a.html_conteudo || '').trim(), q = D.questoes.filter(x => Number(x.assunto_id) === Number(a.id)).length;
    const p = (ok, t, det, b) => `<li class="passo${ok ? ' ok' : ''}"><i>${ok ? ic('ok') : ''}</i><div><p>${t}</p><p class="pq t3">${det}</p></div>${b}</li>`;
    return `<ol class="fecho">${p(r, 'Resumo', r ? 'Cadastrado' : 'Falta cadastrar', bt('editarR', a.id, r ? 'Editar resumo' : 'Cadastrar resumo'))}${p(q > 0, 'Questões', q ? `${num(q)} ${pl(q, 'cadastrada', 'cadastradas')}` : 'Falta cadastrar', `<button type="button" class="bt" data-ir="biblioteca" data-sub="questoes:${a.id}">${q ? 'Cadastrar mais' : 'Cadastrar questões'}</button>`)}${p(false, 'Primeira sessão', 'O prazo de revisão começa quando ela terminar', q ? bt('fazerQ', a.id, 'Fazer questões', 'pri') : bt('semQ', a.id, 'Concluir sem questões'))}</ol>`;
}
function agora() {
    const { dados: d, vez, daVez: i } = C.ciclo(), festa = fimDeMateria(d);
    if (!i) { const n = d.grupos.reduce((s, x) => s + x.esperando.length, 0); corpo().innerHTML = `${festa}${incompletos(d)}<div class="vazio"><h2>Nada na fila do Ciclo</h2><p>${n ? `${n} ${pl(n, 'assunto espera', 'assuntos esperam')} um edital entrar em foco` : 'Cadastre assuntos a estudar ou adicione um curso em Aulas dos cursos'}</p></div>`; return; }
    const ativ = i.tipo === 'atividade', prat = i.tipo === 'pratica', aula = i.tipo === 'aula', n = notasDe(i), t = tempoDe(i), visto = aula ? sn(R.cicloAvisoVisto(i)) : '';
    const links = prat ? '<button type="button" class="bt" data-ac="aba" data-v="discursivas">Abrir Discursivas</button>' : aula ? (http(i.url) ? aLink(i.url, 'Abrir aula') : linksLinha(i.c)) : ativ ? linksLinha(i.l) : linksDe(i.a) || '<span class="t3">Sem aula cadastrada</span>';
    corpo().innerHTML = `${festa}${incompletos(d)}<div class="sessao"><section class="cartao vez"><div><p class="tarja"><span class="logo p"></span>${ativ ? 'Atividade da vez' : esc(i.g.nome)}</p><h2 class="tit-g">${esc(C.tituloDoCiclo(i))}</h2>${ativ ? '' : `<p class="t2">${esc(origem(i, i.g))}</p>`}${ativ || prat ? '' : ultimo(i)}</div>
        <div class="fila">${links}${!ativ && !aula && !prat ? nb(i.g.raizId) : ''}${i.tipo === 'assunto' && !i.fecha && String(i.a.html_conteudo || '').trim() ? bt('resumo', i.a.id, 'Resumo', 'mini') : ''}</div>
        ${visto ? `<div class="faixa"><p>${esc(visto)}</p>${bt('dispensar', `${i.c.id}|${i.n}`, 'Dispensar aula', 'mini')}</div>` : ''}${i.fecha ? fechamento(i.a) : ''}
        <div class="campos"><label>Onde parei<textarea data-dig="onde" rows="3" placeholder="Página, vídeo ou tópico">${esc(n.observacoes || '')}</textarea></label><label>Anotações<textarea data-dig="notas" rows="3" placeholder="O que não esquecer">${esc(n.anotacoes || '')}</textarea></label></div>
        <div class="campos tres"><label>Minutos de estudo<input type="number" min="1" max="1440" inputmode="numeric" data-dig="min" value="${t.min || ''}" placeholder="Opcional"></label><label>Data<input type="date" data-dig="data" value="${t.data || C.getTodayStr()}"></label><label>Gravar o tempo em<select data-dig="em"><option value="">Sem matéria</option><optgroup label="Matérias">${opcoes(C.materiasRaiz().map(m => ['m' + m.id, C.nomeMateria(m.id)]), t.em ?? ondeDe(i))}</optgroup><optgroup label="Categorias">${opcoes(C.categorias().map(c => ['c' + c, c]), t.em ?? ondeDe(i))}</optgroup></select></label></div>
        <div class="fila acoes-v"><p class="pq t3" id="salvo" aria-live="polite"></p>${i.fecha ? bt('voltarAE', i.a.id, 'Ainda não terminei a aula') : ''}${ativ || prat ? '' : bt('depois', '', 'Continuar depois')}${i.fecha ? '' : ativ || prat ? bt('depois', '', 'Feito, próxima', 'pri') : aula ? bt('concluir', '', 'Concluir aula', 'pri') : bt('terminar', i.a.id, 'Terminei a aula', 'pri')}</div></section>
        <aside class="coluna">${ativ ? '' : i.g.discursiva ? temas(i.g, i) : filaDa(i.g, i)}${proximos(d, vez)}</aside></div>`;
}
function filaDa(g, atual) {
    const l = g.fila.filter(x => !mesmo(x, atual)), li = (x) => `<li><p>${esc(C.tituloDoCiclo(x))}</p><p class="pq t3">${esc(origem(x))}</p></li>`;
    return `<section class="lateral"><div><h3>Depois, nesta matéria</h3>${g.totalAssuntos ? `<p class="pq t3">${g.estudados.length} de ${g.totalAssuntos} assuntos estudados</p>${barra(g.estudados.length / g.totalAssuntos * 100)}` : ''}</div>${l.length ? `<ol class="seq">${l.slice(0, 3).map(li).join('')}</ol>${l.length > 3 ? preguicosa('fila', `Ver mais ${l.length - 3}`, '', () => `<ol class="seq">${l.slice(3).map(li).join('')}</ol>`) : ''}` : '<p class="t3 pq">Este é o último item da fila</p>'}
        ${g.cursos.length ? preguicosa('cursos', `Cursos desta matéria`, g.cursos.length, () => g.cursos.map(c => { const x = g.aulas.filter(y => y.c === c); return `<div style="padding:10px 0"><p>${esc(c.nome)}</p><p class="pq t3">${x.filter(y => y.status === 'Concluida').length} de ${x.length} aulas concluídas</p><div class="fila" style="margin-top:8px">${linksLinha(c)}</div></div>`; }).join('')) : ''}</section>`;
}
function temas(g, atual) {
    const resto = g.fila.filter(x => !mesmo(x, atual)), do_ = atual.tema ? resto.filter(x => x.tipo === 'aula' && x.tema === atual.tema && (x.ordem || 0) - (atual.ordem || 0) < 20) : [], ts = [];
    resto.filter(x => !do_.includes(x)).forEach(x => { const t = x.tema || C.tituloDoCiclo(x), u = ts[ts.length - 1]; if (u && u.t === t) u.n++; else ts.push({ t, n: 1 }); });
    const li = (x) => `<li><p>${esc(x.t)}</p><p class="pq t3">${x.n} ${pl(x.n, 'aula', 'aulas')}</p></li>`;
    return `<section class="lateral">${do_.length ? `<h3>Mais aulas deste tema</h3><ul class="seq">${do_.map(x => `<li><p>${esc(R.cicloNomeAula(x.c, x.n))}</p>${x.titulo ? `<p class="pq t3">${esc(x.titulo)}</p>` : ''}<div class="fila" style="margin-top:6px">${http(x.url) ? aLink(x.url, 'Abrir aula') : ''}${bt('ja', `${x.c.id}|${x.n}`, 'Já estudei', 'mini')}</div></li>`).join('')}</ul>` : ''}<h3>Próximos temas</h3>${ts.length ? `<ol class="seq">${ts.slice(0, 3).map(li).join('')}</ol>${ts.length > 3 ? preguicosa('temas', `Ver mais ${ts.length - 3}`, '', () => `<ol class="seq">${ts.slice(3).map(li).join('')}</ol>`) : ''}` : '<p class="pq t3">Depois destas aulas, o turno passa a ser de prática</p>'}</section>`;
}
function proximos(d, vez) {
    const l = [], volta = d.pool.reduce((s, g) => s + g.peso, 0), cada = R.getCicloIntervaloAtividade(); let x = vez, turnos = 0, disc = 0;
    while (volta ? turnos < volta : l.length < d.rodizio.length) { x = R.cicloProximaVez(x, d, cada); const i = R.cicloItemDaVez(x, d); if (!i) break; l.push(i); if (x.modo === 'd') disc++; if (i.tipo !== 'atividade' && x.modo === 'm') turnos++; }
    while (volta && vez.modo !== 'm' && x.modo !== vez.modo && l.length < 60) { const n = R.cicloProximaVez(x, d, cada), i = n.modo === 'm' ? null : R.cicloItemDaVez(n, d); if (!i) break; x = n; l.push(i); if (n.modo === 'd') disc++; }
    if (!l.length) return '';
    const at = l.length - turnos - disc, ex = [disc ? `${disc} de Discursiva` : '', at ? `${at} de atividade` : ''].filter(Boolean);
    return `<section class="lateral"><div><h3>Próximos turnos</h3>${turnos ? `<p class="pq t3">Uma volta completa: ${[`${turnos} de matéria`, ...ex].join(', ').replace(/, ([^,]*)$/, ' e $1')}</p>` : ''}</div><ol class="seq">${l.map(i => `<li class="vai"><div><p>${esc(i.tipo === 'atividade' ? i.l.nome : i.g.nome)}</p><p class="pq t3">${i.tipo === 'atividade' ? 'Atividade' : esc(C.tituloDoCiclo(i))}</p></div>${i.tipo === 'atividade' ? '' : bi('irPara', i.g.chave, 'tocar', `Estudar ${i.g.nome} agora`)}</li>`).join('')}</ol></section>`;
}

// ----- A estudar -----
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function falta() {
    const d = dados(), fs = d.fases.filter(f => f.assuntos > 0), t = plano(v.busca).split(/\s+/).filter(Boolean);
    const itens = d.grupos.filter(g => !g.pausada).map(g => ({ g, l: g.fila.filter(i => i.tipo === 'assunto' && !i.base && (v.fase === null || i.faseReal === v.fase) && t.every(p => plano(`${g.nome} ${C.tituloDoCiclo(i)}`).includes(p))) })).filter(x => x.l.length), total = itens.reduce((s, x) => s + x.l.length, 0), poucos = total <= 12 || t.length;
    const linha = (g, i) => { const e = d.esperaDireta(i.a).map(x => d.porId.get(x)).filter(Boolean); return `<div class="linha"><div><p>${esc(C.tituloDoCiclo(i))}</p><p class="pq t3">${i.fecha ? 'Em fechamento. ' : i.fase === 0 ? 'Começado. ' : ''}${i.a.adiantado ? 'Adiantado. ' : ''}${e.length ? `Espera ${esc(e.map(C.nomeAssunto).join(' e '))}` : ''}</p><div class="fila" style="margin-top:6px">${linksDe(i.a) || '<span class="pq t3">Sem aula cadastrada</span>'}</div></div><div class="fila colado">${i.fase === 0 ? '' : bt('adiantar', i.a.id, i.a.adiantado ? 'Não adiantar' : 'Adiantar', 'liso')}${bt('irPara', `${g.chave}|${i.a.id}`, 'Estudar agora')}</div></div>`; };
    const lista = itens.map(({ g, l }) => { const id = 'f' + g.chave, h = () => l.map(i => linha(g, i)).join(''); CONTEUDO.set(id, h); if (poucos) v.dobras.add(id); return dobra(id, esc(g.nome), l.length, h, d.pool.includes(g) ? 'No rodízio agora' : ''); }).join('');
    const el = corpo().querySelector('#lista-f'), txt = `<p class="pq t3" style="margin-bottom:8px">${num(total)} ${pl(total, 'assunto', 'assuntos')}. Estudar agora abre na hora. Adiantar põe na próxima vaga do rodízio</p>${lista || '<p class="vazio">Nenhum assunto a estudar com esse filtro</p>'}`;
    if (el) { el.innerHTML = txt; return; }
    corpo().innerHTML = `<div class="filtros-g" style="margin-bottom:20px"><label class="lb">Edital<select data-mu="fase">${opcoes([['', 'Todos'], ...fs.map(f => [f.id, `${f.nome} (${f.assuntos})`])], v.fase ?? '')}</select></label><label class="lb">Buscar<input type="search" data-dig="busca" value="${esc(v.busca)}" placeholder="Matéria ou assunto"></label></div><div id="lista-f">${txt}</div>`;
}

// ----- Aulas dos cursos -----
function aulas() {
    const d = dados(), gs = d.grupos.filter(g => g.cursos.length).map(g => ({ g, falta: g.aulas.filter(x => x.status === 'Pendente') })), todas = gs.flatMap(x => x.falta.map(i => ({ i, fora: x.g.pausada, disc: x.g.discursiva })));
    const doTurno = todas.filter(x => x.disc && !x.fora).length, av = todas.filter(x => !x.fora && !x.disc && R.cicloAulaAvulsa(x.i)), vis = av.filter(x => x.i.visto).length, com = todas.filter(x => !x.disc && x.i.porVir.length && !x.i.espera).length, esp = todas.filter(x => !x.disc && x.i.espera).length, fora = todas.length - av.length - com - esp - doTurno;
    const alem = [com ? `${com} ${pl(com, 'entra', 'entram')} com um assunto a estudar` : '', esp ? `${esp} ${pl(esp, 'espera', 'esperam')} um edital entrar em foco` : '', doTurno ? `${doTurno} ${pl(doTurno, 'é', 'são')} da Discursiva` : '', fora ? `${fora} ${pl(fora, 'é', 'são')} de matéria fora do rodízio` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1');
    corpo().innerHTML = `<div class="entre" style="align-items:center;flex-wrap:wrap"><h2>${av.length} ${pl(av.length, 'aula falta', 'aulas faltam')}</h2>${bt('novaLinha', 'curso', ic('mais') + 'Adicionar curso')}</div><p class="t2" style="margin:4px 0 16px">${av.length - vis} de tema novo e ${vis} de tema já estudado em outro curso${alem ? `. Além dessas, ${alem}` : ''}</p>
        ${gs.map(({ g, falta: f }) => preguicosa('c' + g.chave, esc(g.nome), f.length ? `${pl(f.length, 'falta', 'faltam')} ${f.length}` : 'completa', () => g.cursos.map(c => doCurso(dados().grupos.find(x => x.chave === g.chave) || g, c)).join(''), g.pausada ? `Fora do rodízio${g.motivo ? `: ${esc(g.motivo)}` : ''}` : '')).join('') || '<p class="vazio">Nenhum curso cadastrado</p>'}`;
}
function doCurso(g, c0) {
    const c = D.planejamento_materias.find(x => x.id === c0.id); if (!c) return '';
    const l = g.aulas.filter(x => x.c.id === c.id), f = l.filter(x => x.status === 'Pendente'), novas = f.filter(x => !x.visto || x.andamento || x.porVir.length), vistas = f.filter(x => !novas.includes(x)), b = (id, t, x) => x.length ? preguicosa(id + c.id, t, x.length, () => x.map(i => linhaAula(g, i)).join('')) : '';
    return `<section class="curso"><div class="entre" style="align-items:center;flex-wrap:wrap"><div><h3>${esc(c.nome)}</h3><p class="pq t3">${l.length ? `Aulas ${R.cicloDois(l[0].n)} a ${R.cicloDois(l[l.length - 1].n)}. ` : ''}${f.length ? `${pl(f.length, 'Falta', 'Faltam')} ${f.length} de ${l.length}` : 'Todas concluídas'}</p></div><div class="fila">${linksLinha(c)}${!g.discursiva && (c.estudar_no_fim || f.some(R.cicloAulaAvulsa)) ? bt('noFim', c.id, 'Estudar no fim da matéria', 'mini', `aria-pressed="${!!c.estudar_no_fim}"`) : ''}${bi('editarLinha', c.id, 'editar', 'Editar curso')}${bi('excluirLinha', c.id, 'lixo', 'Excluir curso')}</div></div>${novas.map(i => linhaAula(g, i)).join('')}${b('v', 'Tema já estudado em outro curso', vistas)}${b('d', 'Dispensadas', l.filter(x => x.status === 'Dispensada'))}${b('k', 'Concluídas', l.filter(x => x.status === 'Concluida'))}</section>`;
}
function linhaAula(g, i) {
    const k = `${i.c.id}|${i.n}`, nomes = i.porVir.map(C.nomeAssunto).join(' e '), det = i.status !== 'Pendente' ? '' : i.andamento ? 'Começada' : i.espera ? `Espera um edital com ${nomes} entrar em foco` : i.porVir.length ? `Entra com o assunto ${nomes}` : i.noFim ? 'Entra depois do último assunto da matéria' : sn(R.cicloAvisoVisto(i));
    const ac = i.status === 'Pendente' ? `${i.andamento ? '' : i.porVir.length && !i.espera && !i.visto ? bt('irPara', `${g.chave}|${i.porVir[0].id}`, 'Estudar', 'mini') : bt('estudarAula', `${k}|${g.chave}`, 'Estudar', 'mini')}${bt('ja', k, 'Já estudei', 'mini')}${i.porVir.length ? '' : bt('dispensar', k, 'Dispensar', 'mini liso')}` : bt('voltarAula', k, i.status === 'Dispensada' ? 'Voltar para a fila' : 'Desmarcar', 'mini');
    return `<div class="linha l-aula"><b class="t3">${R.cicloDois(i.n)}</b><div><p>${esc(i.titulo || `Aula ${R.cicloDois(i.n)}`)}</p>${det ? `<p class="pq t3">${esc(det)}</p>` : ''}</div><div class="fila colado">${ac}</div></div>`;
}

// ----- Organizar -----
function explicar(a, n, k) {
    const d = dados(), temD = k > 0 && !!d.discursiva, temA = n > 0 && d.rodizio.length > 0, p = [], mm = (m) => `${m} ${pl(m, 'matéria', 'matérias')}`;
    if (temD || temA) for (let t = 1, m = 0, fim = Math.max(temD ? k : 0, temA ? n : 0); t <= fim; t++) { m++; const x = temD && t % k === 0, y = temA && t % n === 0; if (x || y) { p.push(mm(m)); m = 0; if (x) p.push('Discursiva'); if (y) p.push('atividade'); } else if (t === fim) p.push(mm(m)); }
    return [a > 0 ? `${a === 1 ? 'Fica 1 matéria' : `Ficam ${a} matérias`} no rodízio, um turno para cada. A matéria só sai quando acabam os assuntos dela` : '', temD && temA && k % n && n % k ? `Discursiva a cada ${k} turnos de matéria e atividade a cada ${n}` : p.length ? `Ordem dos turnos: ${p.join(', ')}` : ''].filter(Boolean).map(t => `<p>${t}</p>`).join('');
}
function organizar() {
    const d = dados(), eds = d.editais, soma = [...d.pesosDaVez.values()].reduce((t, w) => t + w, 0), todas = d.grupos.filter(g => g.ficha || g.cursos.length || g.fila.length || g.esperando.length), vazia = (g) => !g.pausada && !g.fila.length, lugar = (g) => { const i = d.pool.indexOf(g), e = d.espera.indexOf(g); return i >= 0 ? i : e >= 0 ? 100 + e : 999; };
    const a = R.getTamanhoCicloAtivo(), n = R.getCicloIntervaloAtividade(), k = R.getCicloIntervaloDiscursiva(), parte = (c) => { const w = d.pesosDaVez.get(c); return w ? d.pesosDaVez.size === 1 ? 'Todas as vagas do rodízio' : `${w} de cada ${soma} matérias que entram` : 'Nenhum assunto a estudar'; };
    const mat = (g) => { const as = g.fila.filter(x => x.tipo === 'assunto' && !x.base).length, au = g.fila.filter(x => x.tipo === 'aula').length, no = d.pool.includes(g), onde = g.pausada ? `Fora do rodízio${g.motivo ? `: ${esc(g.motivo)}` : ''}` : g.discursiva ? 'Turno próprio' : no ? 'No rodízio agora' : `${d.espera.includes(g) ? `${d.espera.indexOf(g) + 1}ª da fila` : 'Fica para depois'}${g.adiantada ? '. Adiantada' : g.temAdiantado ? '. Tem assunto adiantado' : g.comecada ? '. Já começada' : ''}`;
        return `<div class="linha"><div><p>${esc(g.nome)}</p><p class="pq ${no ? 'pos' : 't3'}">${onde}<span class="t3">. ${as} ${pl(as, 'assunto', 'assuntos')}${au ? ` e ${au} ${pl(au, 'aula', 'aulas')}` : ''}</span></p></div><div class="fila colado">${!g.pausada && !g.discursiva && !no && g.valemDepois && g.valemDepois.length ? bt('adiantarM', g.chave, g.adiantada ? 'Não adiantar' : 'Adiantar', 'mini') : ''}${g.pausada ? bt('voltarM', g.chave, 'Voltar ao rodízio', 'mini') : bi('pausarM', g.chave, 'pausar', `Tirar ${g.nome} do rodízio`)}</div></div>`; };
    const prontas = todas.filter(vazia), simples = (l, f) => l.map(g => `<div class="linha"><div><p>${esc(g.nome)}</p></div><p class="pq t3">${f(g)}</p></div>`).join(''), gr = (id, t, l, f) => l.length ? preguicosa(id, t, l.length, () => simples(l, f)) : '';
    corpo().innerHTML = `<div class="org"><section><h2>Rodízio</h2><form id="rodizio"><div class="campos tres"><label>Matérias que se revezam<input type="number" name="a" min="1" value="${a}" data-dig="rod"></label><label>Turnos de matéria antes de cada atividade<input type="number" name="n" min="0" value="${n}" data-dig="rod"></label><label>Turnos de matéria antes de cada Discursiva<input type="number" name="k" min="0" value="${k}" data-dig="rod"></label></div></form><div id="rod-ajuda" class="pq t2" style="margin:12px 0">${explicar(a, n, k)}</div>${bt('salvarRod', '', 'Salvar rodízio')}</section>
        <section class="sec"><h2>Editais em foco</h2>${eds.length ? `<p class="t2" style="margin:4px 0 8px">A ordem define quantas matérias de cada edital entram no rodízio. No dia seguinte à prova, o edital sai do foco sozinho</p>${incompletos(d)}${eds.map((c, i) => `<div class="linha"><b class="t3">${i + 1}</b><div><p>${esc(c.nome)}</p><p class="pq t3">${parte(c)}</p></div><label class="lb">Prova<input type="date" data-mu="prova" data-c="${c.id}" value="${esc(c.data_prova || '')}"></label>${eds.length > 1 ? `<div class="fila colado" style="flex-wrap:nowrap">${bi('edital', `${c.id}|-1`, 'subir', `Subir ${c.nome}`, i ? '' : 'disabled')}${bi('edital', `${c.id}|1`, 'descer', `Descer ${c.nome}`, i < eds.length - 1 ? '' : 'disabled')}</div>` : ''}</div>`).join('')}` : '<p class="vazio">Nenhum edital em foco. O foco é marcado na Biblioteca</p>'}</section>
        <section class="sec"><h2>Matérias</h2><p class="t2" style="margin:4px 0 8px">Primeiro as do rodízio, depois a fila na ordem em que as outras vão entrar</p>${todas.filter(g => !vazia(g)).sort((x, y) => lugar(x) - lugar(y) || d.notaGeral(y) - d.notaGeral(x) || x.ordem - y.ordem).map(mat).join('')}${gr('pronta', 'Tudo estudado', prontas.filter(g => !g.esperando.length), g => `${g.estudados.length} ${pl(g.estudados.length, 'assunto estudado', 'assuntos estudados')}`)}${gr('espera', 'Esperando um edital entrar em foco', prontas.filter(g => g.esperando.length), g => `${g.esperando.length} ${pl(g.esperando.length, 'assunto', 'assuntos')}`)}</section>
        <section class="sec"><div class="entre" style="align-items:center"><h2>Atividades</h2>${bt('novaLinha', 'atividade', ic('mais') + 'Adicionar')}</div>${d.atividades.map((l, i, t) => `<div class="linha"><div><p>${esc(l.nome)}</p>${l.pausada ? '<p class="pq t3">Fora do rodízio</p>' : ''}</div><div class="fila colado" style="flex-wrap:nowrap">${bi('ativ', `${l.id}|-1`, 'subir', 'Subir', i ? '' : 'disabled')}${bi('ativ', `${l.id}|1`, 'descer', 'Descer', i < t.length - 1 ? '' : 'disabled')}${l.pausada ? bi('pausarA', l.id, 'tocar', 'Voltar ao rodízio') : bi('pausarA', l.id, 'pausar', 'Tirar do rodízio')}${bi('editarLinha', l.id, 'editar', 'Editar')}${bi('excluirLinha', l.id, 'lixo', 'Excluir')}</div></div>`).join('') || '<p class="vazio">Nenhuma atividade cadastrada</p>'}</section>
        <section class="sec"><h2>O que estudar antes</h2><p class="t2" style="margin:4px 0 8px">O assunto só aparece depois que você estudar os que vêm antes dele</p>${d.grupos.filter(g => g.materiaId && !g.discursiva && g.assuntos.length).sort((x, y) => R.cicloOrdemNatural(x.nome, y.nome)).map(g => preguicosa('e' + g.chave, esc(g.nome), `${g.assuntos.filter(x => R.idsEstudarAntes(x).length).length} de ${g.assuntos.length}`, () => antes(g.chave))).join('')}</section>
        <section class="sec"><h2>Campos personalizados</h2><p class="t2" style="margin:4px 0 12px">Aparecem no cadastro de cursos e atividades. Se o conteúdo for um link, vira botão</p>${D.planejamento_colunas_config.map(c => `<div class="linha"><div><p>${esc(c.nome)}</p></div>${bi('tirarCampo', c.id, 'lixo', `Excluir campo ${c.nome}`)}</div>`).join('')}${bt('novoCampo', '', ic('mais') + 'Adicionar campo')}</section>
        ${d.antigas.length ? `<section class="sec">${preguicosa('antigas', 'Anotações das linhas antigas', d.antigas.length, () => dados().antigas.map(l => `<div class="linha"><div><p>${esc(l.nome)}</p>${[l.observacoes, l.anotacoes].filter(t => String(t || '').trim()).map(t => `<p class="pq t2" style="white-space:pre-line">${esc(t)}</p>`).join('') || '<p class="pq t3">Sem anotações</p>'}</div>${bi('excluirLinha', l.id, 'lixo', 'Excluir')}</div>`).join(''))}</section>` : ''}</div>`;
}
function antes(chave) {
    const d = dados(), g = d.grupos.find(x => x.chave === chave), nome = (a) => sn(R.nomeNaMateria(a));
    return g.assuntos.slice().sort((a, b) => R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b))).map(a => `<div class="linha"><div><p>${esc(nome(a))}</p>${R.idsEstudarAntes(a).map(x => d.porId.get(x)).filter(Boolean).map(x => `<p class="pq t3">Depois de ${esc(`${d.chaveDe(x) === chave ? '' : `${(d.grupos.find(y => y.chave === d.chaveDe(x)) || {}).nome || ''}: `}${nome(x)}`)}${R.assuntoAEstudar(x) ? '' : ' (já estudado)'}</p>`).join('')}</div>${bi('antes', a.id, 'editar', 'Mudar o que vem antes')}</div>`).join('');
}
function formLinha(id, tipo) {
    const l = id ? D.planejamento_materias.find(x => Number(x.id) === Number(id)) : {}, curso = id ? R.cicloTipo(l) === 'curso' : tipo === 'curso', f = id ? R.cicloFaixa(l) : {}, of = l.categoria_oficial ? 'c' + l.categoria_oficial : l.materia_oficial_id ? 'm' + l.materia_oficial_id : '';
    janela(id ? `Editar ${curso ? 'curso' : 'atividade'}` : `Adicionar ${curso ? 'curso' : 'atividade'}`, `<form><div class="campos"><label class="todo">Nome<input name="nome" required value="${esc(l.nome || '')}"></label><label class="todo">Matéria<select name="of"><option value="">Nenhuma</option><optgroup label="Matérias">${opcoes(C.materiasRaiz().map(m => ['m' + m.id, C.nomeMateria(m.id)]), of)}</optgroup><optgroup label="Categorias">${opcoes(C.categorias().map(c => ['c' + c, c]), of)}</optgroup></select></label>${curso ? `<label>Primeira aula<input type="number" name="ini" min="0" max="199" value="${f.ini ?? ''}" placeholder="0" required></label><label>Última aula<input type="number" name="fim" min="0" max="199" value="${f.fim ?? ''}" placeholder="22" required></label><label class="todo">Como o curso aparece nos links<input name="apelidos" value="${esc((l.nomes_link || []).join(', '))}" placeholder="RFB Dir. Constitucional"></label>` : ''}<label class="todo">Link do Google Drive<input type="url" name="drive" value="${esc(l.link_drive || '')}"></label>${D.planejamento_colunas_config.map(c => `<label class="todo">${esc(c.nome)}<input data-col="${esc(c.key)}" value="${esc((l.colunas_custom || {})[c.key] || '')}"></label>`).join('')}</div><div class="fila" style="justify-content:flex-end;margin-top:16px"><button class="bt pri">Salvar</button></div></form>`, (c, fechar) => {
        c.querySelector('form').onsubmit = async (e) => {
            e.preventDefault(); const x = e.target, o = x.of.value, ini = curso ? parseInt(x.ini.value, 10) : null, fim = curso ? parseInt(x.fim.value, 10) : null, nome = x.nome.value.trim();
            if (!nome) return recado('Digite o nome'); if (curso && !(ini >= 0 && fim >= ini && fim < 200)) return recado('Confira a primeira e a última aula');
            await K.salvarLinha(id, { tipo: curso ? 'curso' : 'atividade', nome, materia_oficial_id: o[0] === 'm' ? Number(o.slice(1)) : null, categoria_oficial: o[0] === 'c' ? o.slice(1) : null, aulas_total: curso ? fim : 0, aula_inicial: ini, aula_final: fim, nomes_link: curso ? x.apelidos.value.split(',').map(y => y.trim()).filter(Boolean) : [], link_drive: x.drive.value.trim(), colunas_custom: Object.assign({}, l.colunas_custom, Object.fromEntries([...x.querySelectorAll('[data-col]')].map(y => [y.dataset.col, y.value.trim()]))) });
            fechar(); redesenhar(); recado(id ? 'Alterações salvas' : `${curso ? 'Curso adicionado' : 'Atividade adicionada'} ao Ciclo`);
        };
    });
}

// ----- Estrutura -----
const DES = { agora, falta, aulas, organizar, discursivas: () => Disc.desenhar(corpo()) };
const abasHtml = () => ABAS.map(([k, t]) => `<button type="button" data-ac="aba" data-v="${k}" aria-pressed="${v.aba === k}">${t}</button>`).join('');
export const titulo = 'Estudar';
export function desenhar(el) {
    tela = el; CONTEUDO.clear();
    el.innerHTML = `<header class="cab"><h1>Estudar</h1></header><div class="abas rola" id="abas" role="group" aria-label="O que ver em Estudar">${abasHtml()}</div><div id="corpo"></div>`;
    DES[v.aba](); centrar(el);
}
const redesenhar = () => { const y = window.scrollY; CONTEUDO.clear(); tela.querySelector('#abas').innerHTML = abasHtml(); corpo().innerHTML = ''; DES[v.aba](); window.scrollTo(0, y); centrar(tela); };
const subir = () => window.scrollTo(0, 0);
// Chamado de outras telas com o id do assunto
export function abrir(sub) {
    if (DES[sub]) { v.aba = sub; return; }
    const id = Number(sub), a = ass(id); if (!a) return;
    if (!K.naFila(id)) { v.aba = 'falta'; v.busca = C.nomeAssunto(a); v.fase = null; recado(`${C.nomeAssunto(a)} ainda não está na fila do Ciclo`); return; }
    v.aba = 'agora'; K.abrirAssunto(id);
}
let relogio = null;
async function salvarNotas() {
    clearTimeout(relogio); relogio = null; const p = v.pend; v.pend = null; if (!p) return;
    await K.guardarNotas(p.item, { observacoes: p.onde.trim(), anotacoes: p.notas.trim() });
    const s = tela.querySelector('#salvo'); if (s) s.textContent = `Salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}
// Antes de mudar de turno: guarda as anotações e o tempo digitado
async function fecharTurno(i) {
    await salvarNotas(); const t = tempoDe(i); if (!(parseInt(t.min, 10) > 0)) return 0;
    await K.gravarTempo({ min: t.min, data: t.data, onde: t.em ?? ondeDe(i) }); await gravar('sessoes', { id: 'ciclo', item: '' }, true); return parseInt(t.min, 10);
}
const com = (m) => m ? `. ${m} min registrados` : '';
export async function digitar(t) {
    const k = t.dataset.dig;
    if (v.aba === 'discursivas') return Disc.digitar(t, corpo());
    if (k === 'busca') { v.busca = t.value; return falta(); }
    if (k === 'rod') { const f = t.form; corpo().querySelector('#rod-ajuda').innerHTML = explicar(Number(f.a.value), Number(f.n.value), Number(f.k.value)); return; }
    const i = C.ciclo().daVez; if (!i) return;
    const val = (n) => tela.querySelector(`[data-dig=${n}]`).value;
    if (k === 'onde' || k === 'notas') { v.pend = { item: i, onde: val('onde'), notas: val('notas') }; tela.querySelector('#salvo').textContent = 'Salvando'; clearTimeout(relogio); relogio = setTimeout(salvarNotas, 800); return; }
    await gravar('sessoes', { id: 'ciclo', item: chaveItem(i), min: val('min'), data: val('data'), em: val('em') }, true);
}
export function dobrar(det) {
    const id = det.dataset.va, d = det.querySelector('.dentro');
    if (det.open) { v.dobras.add(id); if (!d.innerHTML && CONTEUDO.has(id)) d.innerHTML = CONTEUDO.get(id)(); } else { v.dobras.delete(id); d.innerHTML = ''; }
}
const par = (b) => b.dataset.v.split('|');
const NOMEAULA = (k) => { const c = D.planejamento_materias.find(x => Number(x.id) === Number(k[0])); return c ? R.cicloNomeAula(c, Number(k[1])) : 'Aula'; };
async function marcar(b, status, texto) {
    const k = par(b), antesR = D.planejamento_aulas.filter(r => Number(r.materia_id) === Number(k[0]) && parseInt(r.numero_aula) === Number(k[1])), vez = armazem.getItem('gabaritei_ciclo_vez');
    await salvarNotas(); await K.marcarAula(k[0], k[1], status); redesenhar();
    recado(`${NOMEAULA(k)} ${texto}`, { texto: 'Desfazer', fazer: async () => { if (antesR.length) await lote(antesR.map(r => ['planejamento_aulas', r]), true); else for (const r of D.planejamento_aulas.filter(x => Number(x.materia_id) === Number(k[0]) && parseInt(x.numero_aula) === Number(k[1]))) await excluir('planejamento_aulas', r.id, true); if (vez) await armazem.setItem('gabaritei_ciclo_vez', vez); redesenhar(); } });
}
const meus = {
    async aba(b) { await salvarNotas(); v.aba = b.dataset.v; redesenhar(); subir(); },
    fecharFim(b) { const f = preferencia.ler('ciclo_fim', {}); (f.festas || []).splice(Number(b.dataset.v), 1); preferencia.gravar('ciclo_fim', f); redesenhar(); },
    resumo(b) { S.telaCheia(b.dataset.v); }, editarR(b) { S.editarResumo(b.dataset.v, redesenhar); },
    async fazerQ(b) { await fecharTurno(C.ciclo().daVez); await revisar.questoesDe(b.dataset.v); document.dispatchEvent(new CustomEvent('ir', { detail: 'revisar' })); },
    async semQ(b) { const m = await fecharTurno(C.ciclo().daVez); await K.concluirSemQuestoes(b.dataset.v); redesenhar(); subir(); recado(`Assunto concluído sem questões. O prazo de revisão começa hoje${com(m)}`); },
    async voltarAE(b) { await salvarNotas(); await K.voltarAEstudar(b.dataset.v); redesenhar(); recado('O assunto voltou para a estudar'); },
    async depois() { const i = C.ciclo().daVez, o = (tela.querySelector('[data-dig=onde]') || {}).value, m = await fecharTurno(i); await K.continuarDepois(i, o); redesenhar(); subir(); recado(`${i.tipo === 'atividade' || i.tipo === 'pratica' ? 'Feito' : 'Guardado para continuar depois'}${com(m)}`); },
    async concluir() { const i = C.ciclo().daVez, m = await fecharTurno(i); await K.concluirAula(C.ciclo().daVez); redesenhar(); subir(); recado(`${R.cicloNomeAula(i.c, i.n)} concluída${com(m)}`); },
    async terminar(b) { const i = C.ciclo().daVez, m = await fecharTurno(i), l = await K.terminarAula(b.dataset.v); redesenhar(); subir(); recado(`Aula terminada${l.length ? `. ${l.join(' e ')} ${pl(l.length, 'marcada como concluída', 'marcadas como concluídas')}` : ''}${com(m)}`); },
    ja(b) { return marcar(b, 'Concluida', 'concluída'); }, dispensar(b) { return marcar(b, 'Dispensada', 'dispensada'); }, voltarAula(b) { return marcar(b, 'Pendente', 'de volta à fila'); },
    async estudarAula(b) { const k = par(b); await salvarNotas(); await K.estudarAula(k[0], k[1], k[2]); v.aba = 'agora'; redesenhar(); subir(); },
    async irPara(b) { const k = par(b); await salvarNotas(); await K.irPara(k[0], k[1]); v.aba = 'agora'; redesenhar(); subir(); },
    async adiantar(b) { const a = ass(b.dataset.v), sim = !a.adiantado; await K.adiantarAssunto(a.id, sim); const d = dados(), e = d.esperaDireta(ass(a.id)).map(x => d.porId.get(x)).filter(Boolean), g = d.grupos.find(x => x.chave === d.chaveDe(a)); redesenhar(); recado(!sim ? 'O assunto voltou à ordem normal' : e.length ? `Adiantado. Antes dele ${e.length === 1 ? `vem ${C.nomeAssunto(e[0])}` : `vêm ${e.length} assuntos`}` : g && d.pool.includes(g) ? `Adiantado. É o próximo de ${g.nome}` : 'Adiantado. Entra na próxima vaga do rodízio'); },
    async noFim(b) { const c = D.planejamento_materias.find(x => String(x.id) === b.dataset.v), sim = !c.estudar_no_fim; await K.gravarLinha(c.id, { estudar_no_fim: sim }); redesenhar(); recado(sim ? 'As aulas entram depois do último assunto da matéria' : 'As aulas voltaram para a fila das que faltam'); },
    async adiantarM(b) { const g = dados().grupos.find(x => x.chave === b.dataset.v), sim = !g.adiantada; await K.ajustarMateria(g.chave, { adiantada: sim }); redesenhar(); recado(sim ? `${g.nome} entra na próxima vaga do rodízio` : `${g.nome} voltou à ordem normal`); },
    async pausarM(b) { const g = dados().grupos.find(x => x.chave === b.dataset.v); await K.ajustarMateria(g.chave, { pausada: true }); redesenhar(); recado(`${g.nome} saiu do rodízio`, { texto: 'Desfazer', fazer: async () => { await K.ajustarMateria(g.chave, { pausada: false }); redesenhar(); } }); },
    async voltarM(b) { const g = dados().grupos.find(x => x.chave === b.dataset.v); await K.ajustarMateria(g.chave, { pausada: false, motivo_pausa: '' }); redesenhar(); recado(`${g.nome} voltou ao rodízio`); },
    async edital(b) { const k = par(b); await K.moverEdital(k[0], Number(k[1])); redesenhar(); }, async ativ(b) { const k = par(b); await K.moverAtividade(k[0], Number(k[1])); redesenhar(); },
    async pausarA(b) { const l = D.planejamento_materias.find(x => String(x.id) === b.dataset.v); await K.gravarLinha(l.id, { pausada: !l.pausada }); redesenhar(); },
    novaLinha(b) { formLinha(null, b.dataset.v); }, editarLinha(b) { formLinha(b.dataset.v); },
    async excluirLinha(b) { const l = D.planejamento_materias.find(x => String(x.id) === b.dataset.v), volta = await K.excluirLinha(l.id), n = volta.filter(x => x[0] === 'planejamento_aulas').length; redesenhar(); recado(`${l.nome} excluído do Ciclo${n ? `, com ${n} ${pl(n, 'aula marcada', 'aulas marcadas')}` : ''}`, { texto: 'Desfazer', fazer: async () => { await lote(volta, true); redesenhar(); } }); },
    async salvarRod() { const f = corpo().querySelector('#rodizio'), a = parseInt(f.a.value, 10), n = parseInt(f.n.value, 10), k = parseInt(f.k.value, 10); if (!(a > 0) || !(n >= 0) || !(k >= 0)) return recado('Preencha os três campos com números'); await armazem.setItem('gabaritei_ciclo_tamanho_ativo', a); await armazem.setItem('gabaritei_ciclo_atividade_cada', n); await armazem.setItem('gabaritei_ciclo_discursiva_cada', k); redesenhar(); recado('Rodízio ajustado'); },
    antes(b) { const a = ass(b.dataset.v), pId = C.porId('assuntos'); janela('O que estudar antes', `<p class="t2" style="margin-bottom:12px">${esc(C.nomeMateria(a.materia_id))}: ${esc(C.nomeAssunto(a))}</p><div id="e-ass"></div><div class="fila" style="justify-content:flex-end;margin-top:16px"><button type="button" class="bt pri" id="ok">Salvar</button></div>`, (c, fechar) => { const ler = escolherAssuntos(c.querySelector('#e-ass'), R.idsEstudarAntes(a), x => Number(x.id) !== Number(a.id) && !R.cadeiaEstudarAntes(pId, x.id).has(Number(a.id))); c.querySelector('#ok').onclick = async () => { await K.estudarAntes(a.id, ler()); fechar(); redesenhar(); recado('Ordem de estudo salva'); }; }); },
    novoCampo() { janela('Novo campo', '<form><label class="lb">Nome<input name="n" required placeholder="Caderno de exercícios"></label><div class="fila" style="justify-content:flex-end;margin-top:16px"><button class="bt pri">Salvar</button></div></form>', (c, fechar) => { c.querySelector('form').onsubmit = async (e) => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return; await gravar('planejamento_colunas_config', { key: 'col_' + Date.now(), nome: n }, true); fechar(); redesenhar(); recado('Campo adicionado'); }; }); },
    async tirarCampo(b) { const c = D.planejamento_colunas_config.find(x => String(x.id) === b.dataset.v); await excluir('planejamento_colunas_config', c.id, true); redesenhar(); recado('Campo excluído', { texto: 'Desfazer', fazer: async () => { await gravar('planejamento_colunas_config', c, true); redesenhar(); } }); }
};
const daDisc = ['dAba', 'dAbrir', 'dVoltar', 'dNova', 'dSortear', 'dNovo', 'dEditar', 'dExcluir', 'dEdTent', 'dExTent', 'dSalvar', 'dPrompt'];
export const acoes = Object.assign(Object.fromEntries(Object.entries(meus).map(([k, f]) => [k, (el, b) => f(b)])), Object.fromEntries(daDisc.map(k => [k, (el, b) => Disc.acoes(corpo(), redesenhar)[k](b)])));
export const mudancas = Object.assign({
    fase(el, s) { v.fase = s.value === '' ? null : Number(s.value); falta(); },
    async prova(el, s) { if (s.value && s.value < '2020') return; await K.dataDaProva(s.dataset.c, s.value); const c = C.porId('concursos').get(Number(s.dataset.c)); redesenhar(); recado(!s.value ? `${c.nome} ficou sem data da prova` : R.concursoEncerrado(c) ? `A prova de ${c.nome} já passou, então ele saiu do foco` : `Prova de ${c.nome} em ${dia(s.value)}`); }
}, Object.fromEntries(Object.entries(Disc.mudancas(() => redesenhar())).map(([k, f]) => [k, (el, s) => f(s)])));
