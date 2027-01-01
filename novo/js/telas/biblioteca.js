// Biblioteca: reúne assuntos, questões, concursos, matérias e lixeira
import * as A from './bib-assuntos.js';
import * as Q from './bib-questoes.js';
import * as G from './bib-editais.js';
import * as K from '../cadastro.js';
import { acoesAssunto } from './diagnostico.js';
import { esc, num, pl, ic, abas, janela, centrar } from '../ui.js';

let onde = 'assuntos', tela = null, rola = 0;
const partes = () => onde.split(':');
const RAIZ = { assuntos: 'assuntos', assunto: 'assuntos', novo: 'assuntos', questoes: 'questoes', importar: 'questoes', nova: 'questoes', concursos: 'concursos', concurso: 'concursos', materias: 'materias', materia: 'materias', lixeira: 'lixeira' };
const nav = {
    re() { const y = window.scrollY; desenhar(tela); window.scrollTo(0, y); }, id: () => Number(partes()[1]), trocar(p) { onde = p; },
    lista() { const l = tela.querySelector('#lista-b'); if (l) l.innerHTML = Q.lista(); },
    ir(p) { const [t, i] = p.split(':'), volta = ['assuntos', 'concursos', 'materias', 'questoes'].includes(p); if (t === 'questoes' && i) { Q.filtrarPor(i); p = 'questoes'; } if (t === 'importar') Q.comecarImp(i); if (t === 'novo') A.comecarNovo(); if (!volta && ['assuntos', 'concursos', 'materias'].includes(onde)) rola = window.scrollY; onde = p; desenhar(tela); window.scrollTo(0, volta ? rola : 0); if (volta) rola = 0; },
    editarNo: (id) => G.editarNo(id)
};
export const titulo = 'Biblioteca';
export function abrir(sub) { if (sub === 'avaliar') { Q.filtrarAvaliar(); onde = 'questoes'; return; } const [t, i] = String(sub).split(':'); if (!RAIZ[t]) return; if (t === 'questoes' && i) { Q.filtrarPor(i); onde = 'questoes'; } else { if (t === 'importar') Q.comecarImp(i); onde = sub; } }
const dataHora = (s) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function lixeira() {
    const l = K.naLixeira();
    return `<p class="t2" style="margin-bottom:12px">O que você excluir aqui na Biblioteca fica por ${K.DIAS_LIXEIRA} dias</p><div class="lista-m">${l.map(x => { const q = x.itens.filter(i => i[0] === 'questoes').length, a = x.itens.filter(i => i[0] === 'assuntos').length; return `<div class="linha"><div><h3>${esc(x.titulo)}</h3><p class="pq t3">${[`Excluído em ${dataHora(x.quando)}`, a ? `${num(a)} ${pl(a, 'assunto', 'assuntos')}` : '', q ? `${num(q)} ${pl(q, 'questão', 'questões')}` : ''].filter(Boolean).join('. ')}</p></div><div class="fila">${A.bt('lVoltar', x.id, 'Restaurar')}${A.bt('lApagar', x.id, ic('lixo'), 'so liso perigo', 'aria-label="Excluir de vez"')}</div></div>`; }).join('') || '<p class="vazio">A lixeira está vazia</p>'}</div>`;
}
export function desenhar(el) {
    tela = el; const [t, i] = partes(), aba = RAIZ[t], n = Q.paraAvaliar();
    el.innerHTML = `<header class="cab"><h1>Biblioteca</h1>${A.bt('cadastrar', '', `${ic('mais')}Cadastrar`, 'pri')}</header><div id="abas">${abas('bAba', [['assuntos', 'Assuntos'], ['questoes', `Questões${n ? ` (${n} para avaliar)` : ''}`], ['concursos', 'Concursos'], ['materias', 'Matérias'], ['lixeira', 'Lixeira']], aba, 'Partes da Biblioteca')}</div><div id="corpo"></div>`;
    const c = el.querySelector('#corpo');
    if (t === 'assunto') A.pagina(i, c); else if (t === 'novo') A.formNovo(c, i); else if (t === 'importar') { if (!Q.pronto()) Q.comecarImp(); Q.formImportar(c); } else if (t === 'nova') Q.formNova(c); else if (t === 'concurso') G.paginaConcurso(i, c); else if (t === 'materia') G.paginaMateria(i, c);
    else if (t === 'questoes') c.innerHTML = `${Q.filtros()}<div id="lista-b">${Q.lista()}</div>`; else if (t === 'concursos') c.innerHTML = G.listaConcursos(); else if (t === 'materias') c.innerHTML = G.listaMaterias(); else if (t === 'lixeira') c.innerHTML = lixeira(); else c.innerHTML = `${A.filtrosAssunto()}<div id="lista-b">${A.lista()}</div>`;
    G.pintarMeio(el); centrar(el);
}
const CADASTROS = [['novo', 'Assuntos', 'Um só ou a lista de um edital'], ['importar', 'Importar questões', 'De um assunto ou de uma prova, com prévia'], ['nova', 'Uma questão', 'Digitando ou colando'], ['concurso', 'Concurso', 'Nome e data da prova'], ['materia', 'Matéria', 'Uma matéria nova']];
const daqui = acoesAssunto(() => nav.re());
export const acoes = Object.assign({}, A.acoes(nav), Q.acoes(nav), G.acoes(nav), {
    questoes(el, b) { return daqui.questoes(b); }, teoria(el, b) { return daqui.teoria(b); },
    bAba(el, b) { nav.ir(b.dataset.v); },
    cadastrar() { janela('Cadastrar', `<div class="menu-c">${CADASTROS.map(([k, t, d]) => `<button type="button" data-k="${k}"><strong>${t}</strong><small>${d}</small></button>`).join('')}</div>`, (c, fechar) => { c.onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; fechar(); const k = b.dataset.k; if (k === 'concurso') acoes.cNovo(); else if (k === 'materia') acoes.mNova(); else nav.ir(k); }; }); },
    lVoltar(el, b) { return K.restaurar(b.dataset.v); }, lApagar(el, b) { K.confirmar('Excluir de vez', 'Depois disso não dá para restaurar.', 'Excluir de vez', () => K.esvaziar(b.dataset.v)); }
});
export const mudancas = Object.assign({}, A.mudancas(nav), Q.mudancas(nav), G.mudancas(nav));
const DIG = Object.assign({}, A.digitar, Q.digitar, G.digitar);
export function digitar(i) { const f = DIG[i.dataset.dig]; if (f) f(tela, i, nav); }
K.limparVencidos && setTimeout(() => K.limparVencidos().catch(() => {}), 8000);
