import { D } from '../dados.js';
import * as C from '../calculos.js';
import * as S from '../resumo.js';
import * as R from '../regras-base.js';
import * as revisar from './revisar.js';
import { esc, pl, num, nota, dia, ic, opcoes, abas } from '../ui.js';

// Sempre abre na visão padrão, como no sistema em uso
const v = { onde: null, modo: 'padrao', grafico: false, abertas: new Set(), inteiras: new Set(), ponto: null };
let tela = null;
const onde = () => { const f = C.concursosEmFoco(); if (v.onde === 'foco' && f.length) return 'foco'; const c = D.concursos.find(x => String(x.id) === String(v.onde)) || f[0] || D.concursos[0]; return c ? String(c.id) : null; };
const painel = () => { const o = onde(); return o === 'foco' ? C.consolidado(v.modo) : C.painelDoEdital(D.concursos.find(c => String(c.id) === o), v.modo); };
const cor = (x) => x >= .8 ? 'pos' : x < .6 ? 'neg' : '';
const pts = (n) => num(Math.round(n * 10) / 10);
const pct1 = (x) => x > 0 && x < .01 ? 'menos de 1%' : `${Math.round(x * 100)}%`;

// As quatro ações de cada assunto
const acoesDe = (a) => { const e = R.assuntoAEstudar(a), b = (t, i, at, vazio) => `<button type="button" class="bt ico${vazio ? ' vz' : ''}" ${at} aria-label="${t}: ${esc(C.nomeAssunto(a))}" data-dica="${t}${vazio ? ' (vazio)' : ''}">${ic(i)}<span>${t}</span></button>`; return `<div class="quatro">${b('Resumo', 'resumo', `data-ac="resumo" data-v="${a.id}"`, !String(a.html_conteudo || '').trim())}${b('Questões', 'praticar', `data-ac="questoes" data-v="${a.id}"`)}${b('Véspera', 'vespera', `data-ac="vesp" data-v="${a.id}"`, !S.temVespera(a))}${e ? b('Estudar', 'estudar', `data-ir="estudar" data-sub="${a.id}"`) : b('Teoria', 'teoria', `data-ac="teoria" data-v="${a.id}"`)}</div>`; };
export const linhaAssunto = (a, det, lado) => `<div class="l-ass"><div class="l-nome"><p>${esc(C.nomeAssunto(a))}</p><p class="pq t3">${det}</p></div><div class="l-lado">${lado}</div>${acoesDe(a)}</div>`;
const situacao = (x) => x.acerto !== null ? `<span class="${cor(x.acerto)}">${Math.round(x.acerto * 100)}%</span><small>${num(x.feitas)} ${pl(x.feitas, 'questão', 'questões')}</small>` : `<span class="pq t3">${x.aEstudar ? (R.criarLeitorDeEspera && esperando(x.a) ? 'Não estudado' : 'A estudar') : 'Sem questões respondidas'}</span>`;
const esperando = (a) => C.lembrar('espera', () => R.criarLeitorDeEspera(D))(a);

function numeros(p) {
    const cons = onde() === 'foco';
    const min = cons || !p.minimos || (!p.minimos.linhas.length && !p.minimos.vigiadas) ? '' : `<div class="minimos"><p class="pq t2">Mínimos do edital</p>${p.minimos.linhas.map(l => {
        const h = R.hojeDoMinimo(l), f = l.min === null ? null : Math.max(0, l.min - h);
        return `<div><div class="entre"><span>${esc(l.nome)}</span><span class="${f === null ? '' : f ? 'neg' : 'pos'}">${h}%${l.min === null ? '' : ` de ${l.min}%, ${f ? `${pl(f, 'falta', 'faltam')} ${f}` : 'atingido'}`}</span></div>${l.min === null ? '' : `<div class="regua"><i style="width:${Math.min(100, h)}%"></i><b style="left:${l.min}%"></b></div>`}<p class="pq t3">${l.feitas ? `${Math.round(l.acerto)}% de acerto${p.c.minimos.desconta_erro ? ' líquido' : ''} em ${num(l.feitas)} ${pl(l.feitas, 'questão', 'questões')}${l.feitas < R.getDiagMinQuestoes() ? '. São poucas para confiar no percentual' : ''}` : 'Nenhuma questão feita'}</p></div>`;
    }).join('')}${p.minimos.vigiadas ? `<p class="pq ${p.minimos.zeradas.length ? 'neg' : 't3'}">${p.minimos.zeradas.length ? `Risco de zerar, sem nenhum assunto estudado: ${p.minimos.zeradas.map(esc).join(', ')}` : p.c.minimos.nao_zerar === 'todas' ? 'Todas as disciplinas têm assunto estudado, sem risco de zerar' : 'A disciplina que não pode zerar tem assunto estudado'}</p>` : ''}${p.minimos.semBloco.length ? `<p class="pq t3">Sem bloco: ${p.minimos.semBloco.map(esc).join(', ')}. O bloco é escolhido na Biblioteca, no cadastro do concurso</p>` : ''}</div>`;
    const e = p.estudado, feitas = p.mats.reduce((t, m) => t + m.feitas, 0), geral = p.max > 0 ? Math.round(p.nota / p.max * 100) : 0;
    return `<section class="resumo-d"><div class="grande"><p class="pq t2">${cons ? 'Aproveitamento nos editais em foco' : 'Nota estimada'}</p><p class="n">${p.max ? cons ? `${geral}%` : nota(p.nota) : 'Sem pesos'}</p><p class="pq t3">${cons ? 'Média pelo peso de cada matéria. ' : p.max ? `De ${pts(p.max)} pontos. ` : ''}Assunto não estudado vale zero</p></div>
        ${cons ? `<div><p class="pq t2">Questões</p><p class="n2">${num(p.certas)}</p><p class="pq t3">${pl(p.certas, 'acerto', 'acertos')} em ${num(p.feitas)} ${pl(p.feitas, 'questão', 'questões')}</p></div><div class="minimos"><p class="pq t2">Editais na conta</p><p>${p.foco.map(c => esc(c.nome)).join(', ')}</p></div>` : `<div><p class="pq t2">Edital estudado</p><p class="n2">${e.pct}%</p><p class="pq t3">${num(e.feitos)} de ${num(e.total)} ${pl(e.total, 'assunto', 'assuntos')}${e.acerto === null ? '' : `, com ${e.acerto}% de acerto${v.modo === 'liquida' ? ' líquido' : ''}`}${feitas && feitas < R.getDiagMinQuestoes() ? '. Poucos dados' : ''}</p></div>`}${min}</section>`;
}
const rende = (p) => `<section class="cartao"><p class="tarja"><span class="logo p"></span>Onde melhorar rende mais</p>${p.rende.map(x => linhaAssunto(x.a, `${esc(x.m.nome)}. Até ${nota(x.ganho)} ${onde() === 'foco' ? 'pontos percentuais' : 'pontos'} a ganhar`, situacao(x))).join('') || '<p class="t2">Responda questões para o sistema apontar os assuntos</p>'}</section>`;
function materias(p) {
    const cons = onde() === 'foco';
    const mat = (m) => {
        const aberta = v.abertas.has(m.id), l = v.inteiras.has(m.id) ? m.assuntos : m.assuntos.slice(0, 8);
        return `<div class="mat"><button type="button" class="mat-b" data-ac="materia" data-v="${m.id}" aria-expanded="${aberta}"><i class="seta"></i><span class="nome">${esc(m.nome)}<small>${num(m.estudados)} de ${num(m.total)} ${pl(m.total, 'assunto', 'assuntos')}${m.feitas && m.feitas < R.getDiagMinQuestoes() ? '. Poucos dados' : ''}</small></span><span class="pontos">${m.max ? `${nota(m.nota)}${cons ? '%' : ''}<span class="t3"> de ${cons ? nota(m.max) + '%' : pts(m.max)}</span>` : '<span class="t3">Sem peso</span>'}</span><span class="ac ${m.feitas ? cor(m.acerto) : 't3'}">${m.feitas ? Math.round(m.acerto * 100) + '%' : '0%'}</span></button>
        ${aberta ? `<div class="mat-c">${m.assuntos.length ? `<p class="pq t3">O que mais tira pontos vem primeiro${m.assuntos.length > l.length ? `. ${l.length} de ${m.assuntos.length}` : ''}</p>${l.map(x => linhaAssunto(x.a, `${pct1(x.parte)} da matéria`, situacao(x))).join('')}${m.assuntos.length > l.length ? `<button type="button" class="bt" data-ac="inteira" data-v="${m.id}">Ver os ${m.assuntos.length} assuntos</button>` : ''}` : '<p class="t3">Nenhum assunto desta matéria está ligado ao concurso</p>'}</div>` : ''}</div>`;
    };
    const aviso = !cons && p.grupos[0] && p.grupos[0].nome && p.modoMinimo !== v.modo ? `<p class="pq t2 faixa">${p.modoMinimo === 'liquida' ? 'Neste edital, cada erro desconta um acerto. A nota de cada bloco já tem o desconto. A das matérias não tem, por isso a soma não é igual' : 'Neste edital, o erro não desconta. A nota de cada bloco está sem desconto. A das matérias está na visão líquida, por isso a soma não é igual'}</p>` : '';
    const bloco = (g) => !g.nome ? '' : `<div class="bloco-t"><h3>${esc(g.nome)}</h3>${g.linha ? `<span>${nota(g.linha.pontos)} de ${pts(g.linha.max)} pontos${p.modoMinimo === 'liquida' ? ' líquidos' : ''}</span><span>${R.hojeDoMinimo(g.linha)}%${g.linha.min === null ? '' : ` de ${g.linha.min}% exigidos`}</span>` : g.nome === 'Sem bloco' ? '<span>O bloco é escolhido na Biblioteca, no cadastro do concurso</span>' : ''}</div>`;
    return `<section><div class="entre" style="align-items:center;flex-wrap:wrap"><h2>Matérias</h2>${abas('grafico', [['', 'Lista'], ['1', 'Gráfico']], v.grafico ? '1' : '', 'Ver as matérias')}</div>${v.grafico ? grafico(p) : p.mats.length ? aviso + p.grupos.map(g => bloco(g) + g.mats.map(mat).join('')).join('') : '<p class="vazio">Nenhuma matéria ligada a este concurso</p>'}</section>`;
}
function grafico(p) {
    const L = 600, A = 300, e = 40, b = 262, maxP = Math.max(5, ...p.mats.map(m => p.max ? m.max / p.max * 100 : 0)) * 1.12, X = (x) => e + x / maxP * (L - e - 14), Y = (y) => b - y * (b - 16);
    const l = p.mats.map(m => ({ m, peso: p.max ? m.max / p.max * 100 : 0 })), sel = l.find(x => x.m.id === v.ponto) || l[0];
    return `<div class="graf"><svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Acerto e peso de cada matéria">${[0, .25, .5, .75, 1].map(y => `<line x1="${e}" x2="${L - 14}" y1="${Y(y)}" y2="${Y(y)}" class="g"/><text x="${e - 8}" y="${Y(y) + 4}" text-anchor="end">${y * 100}%</text>`).join('')}<text x="${L - 14}" y="${A - 8}" text-anchor="end">Peso no edital</text><text x="${e}" y="${A - 8}">Acerto na vertical</text>
        ${l.slice().sort((x, y) => y.peso - x.peso).map(x => `<g data-ac="ponto" data-v="${x.m.id}" class="pt ${x.m.feitas ? cor(x.m.acerto) || 'med' : 'nada'}${sel && sel.m.id === x.m.id ? ' sel' : ''}"><title>${esc(x.m.nome)}</title><circle cx="${X(x.peso)}" cy="${Y(x.m.feitas ? x.m.acerto : 0)}" r="18" fill="transparent" stroke="none"/><circle class="c" cx="${X(x.peso)}" cy="${Y(x.m.feitas ? x.m.acerto : 0)}" r="${5 + x.peso / maxP * 7}"/></g>`).join('')}</svg>
        <p class="legenda"><span class="pos">80% ou mais</span><span class="med">60% a 79%</span><span class="neg">Abaixo de 60%</span><span class="nada">Sem questões</span></p>
        ${sel ? `<label class="lb">Matéria<select data-mu="ponto">${opcoes(l.map(x => [x.m.id, x.m.nome]), sel.m.id)}</select></label><p>${sel.m.feitas ? `${Math.round(sel.m.acerto * 100)}% de acerto` : 'Sem questões respondidas'}, ${nota(sel.peso)}% do peso</p>` : ''}</div>`;
}
const todos = () => `<section class="sec"><h2>Todos os editais</h2><div class="tb-ed"><div class="l-ed topo"><span>Concurso</span><span>Prova</span><span>Estudado</span><span>Nota</span><span>Situação</span></div>${C.todosOsEditais(v.modo).map(x => `<button type="button" class="l-ed" data-ac="onde" data-v="${x.c.id}"><span>${esc(x.c.nome)}${C.concursosEmFoco().some(f => f.id === x.c.id) ? ' <small>em foco</small>' : ''}</span><span data-r="Prova">${x.c.data_prova ? dia(x.c.data_prova) : 'Sem data'}</span><span data-r="Estudado">${x.estudado}%</span><span data-r="Nota">${nota(x.nota)}</span><span class="${x.cor}">${esc(x.situacao)}</span></button>`).join('')}</div></section>`;
function parados() {
    const o = onde(), cons = o === 'foco', p = C.parados(cons ? null : o), c = D.concursos.find(x => String(x.id) === o);
    return `<section class="sec"><h2>Assuntos que não evoluem</h2><p class="pq t3" style="margin:4px 0 8px">${cons ? 'Em todos os concursos em foco' : `Assuntos do edital ${esc(c.nome)}`}, com ${p.min} respostas ou mais, acerto abaixo de ${p.limiar}% e menos de ${p.delta} pontos de melhora</p>${p.lista.map(x => { const t = R.textoAtrasoRevisao(x.vence); return linhaAssunto(x.a, `${esc(C.nomeMateria(x.a.materia_id))}. Teoria prevista para ${dia(x.vence)}${t.texto ? `. ${t.texto}` : ''}`, `<span>${x.inicio}% para ${x.atual}%</span><small>${num(x.n)} respostas</small>`); }).join('') || '<p class="vazio">Nenhum assunto parado</p>'}</section>`;
}
export const titulo = 'Diagnóstico';
export function desenhar(el) {
    tela = el;
    if (!D.concursos.length) { el.innerHTML = '<header class="cab"><h1>Diagnóstico</h1></header><div class="vazio"><h2>Nenhum concurso cadastrado</h2><p>Cadastre um concurso na Biblioteca</p></div>'; return; }
    const o = onde(), p = painel(), f = C.concursosEmFoco(), ids = new Set(f.map(c => c.id)), outros = D.concursos.filter(c => !ids.has(c.id));
    el.innerHTML = `<header class="cab"><h1>Diagnóstico</h1><select data-mu="modo" aria-label="Visão">${opcoes([['padrao', 'Visão padrão'], ['liquida', 'Visão líquida']], v.modo)}</select></header>
        <div class="fila escopo"><div class="abas" role="group" aria-label="Concurso">${f.map(c => [String(c.id), c.nome]).concat(f.length > 1 ? [['foco', 'Todos em foco']] : []).map(([k, t]) => `<button type="button" data-ac="onde" data-v="${k}" aria-pressed="${k === o}">${esc(t)}</button>`).join('')}</div>${outros.length ? `<select data-mu="onde" aria-label="Outros concursos">${opcoes([['', `Outros concursos (${outros.length})`], ...outros.map(c => [c.id, c.nome])], o)}</select>` : ''}</div>
        <div class="diag">${numeros(p)}${rende(p)}${materias(p)}${parados()}${todos()}</div>`;
}
const re = () => { const y = window.scrollY; desenhar(tela); window.scrollTo(0, y); };
// As quatro ações, para usar em outras telas
export const acoesAssunto = (re) => ({ resumo(b) { S.telaCheia(b.dataset.v); }, vesp(b) { S.editarVespera(b.dataset.v, re); }, async questoes(b) { await revisar.questoesDe(b.dataset.v); ir('revisar'); }, teoria(b) { revisar.teoriaDe(b.dataset.v); ir('revisar'); } });
const ir = (id) => document.dispatchEvent(new CustomEvent('ir', { detail: id }));
export const acoes = {
    onde(el, b) { v.onde = b.dataset.v; v.abertas.clear(); v.inteiras.clear(); v.ponto = null; desenhar(tela); window.scrollTo(0, 0); },
    materia(el, b) { const id = Number(b.dataset.v); if (v.abertas.has(id)) v.abertas.delete(id); else v.abertas.add(id); re(); const n = tela.querySelector(`[data-ac=materia][data-v="${id}"]`); if (n) n.focus({ preventScroll: true }); },
    inteira(el, b) { v.inteiras.add(Number(b.dataset.v)); re(); }, grafico(el, b) { v.grafico = !!b.dataset.v; re(); }, ponto(el, b) { v.ponto = Number(b.dataset.v); re(); },
    resumo(el, b) { S.telaCheia(b.dataset.v); }, vesp(el, b) { S.editarVespera(b.dataset.v, re); },
    async questoes(el, b) { await revisar.questoesDe(b.dataset.v); ir('revisar'); }, teoria(el, b) { revisar.teoriaDe(b.dataset.v); ir('revisar'); }
};
export const mudancas = { modo(el, s) { v.modo = s.value; re(); }, onde(el, s) { if (s.value) acoes.onde(el, { dataset: { v: s.value } }); }, ponto(el, s) { v.ponto = Number(s.value); re(); } };
