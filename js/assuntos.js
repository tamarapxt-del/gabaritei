// Escolher assuntos por busca. Usado em Estudar antes, nos temas de discursiva e nos cadastros.
import { D } from './dados.js';
import { nomeMateria, nomeAssunto, porId } from './calculos.js';
import { cicloOrdemNatural } from './regras-base.js';
import { esc, ic } from './ui.js';

const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const rotuloAssunto = (a) => a ? `${nomeMateria(a.materia_id)}: ${nomeAssunto(a)}` : 'Assunto excluído';
// serve(a): filtra os que podem ser escolhidos. Devolve uma função que lê os ids escolhidos.
export function escolherAssuntos(el, ids, serve) {
    let escolhidos = ids.map(Number).filter(x => porId('assuntos').has(x));
    const lista = D.assuntos.filter(a => !serve || serve(a)).map(a => ({ a, r: rotuloAssunto(a) })).map(x => Object.assign(x, { p: plano(x.r) })).sort((x, y) => cicloOrdemNatural(x.r, y.r));
    el.innerHTML = '<ul class="escolhidos"></ul><input type="search" placeholder="Busque pela matéria ou pelo assunto" aria-label="Buscar assunto" autocomplete="off"><ul class="achados" role="listbox"></ul>';
    const [sel, campo, ach] = el.children;
    const mostrar = () => { sel.innerHTML = escolhidos.map(id => `<li><span>${esc(rotuloAssunto(porId('assuntos').get(id)))}</span><button type="button" class="bt so liso" data-tirar="${id}" aria-label="Tirar">${ic('fechar')}</button></li>`).join(''); };
    const buscar = () => {
        const t = plano(campo.value).split(/\s+/).filter(Boolean), l = t.length ? lista.filter(x => !escolhidos.includes(Number(x.a.id)) && t.every(p => x.p.includes(p))) : [];
        ach.innerHTML = l.slice(0, 8).map(x => `<li><button type="button" data-por="${x.a.id}">${esc(x.r)}</button></li>`).join('') + (l.length > 8 ? `<li class="pq t3">Mais ${l.length - 8}. Escreva mais para filtrar</li>` : t.length && !l.length ? '<li class="pq t3">Nenhum assunto encontrado</li>' : '');
    };
    campo.oninput = buscar; campo.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = ach.querySelector('[data-por]'); if (b) b.click(); } };
    el.onclick = (e) => {
        const t = e.target.closest('[data-tirar]'), p = e.target.closest('[data-por]');
        if (t) escolhidos = escolhidos.filter(x => x !== Number(t.dataset.tirar)); else if (p) { escolhidos.push(Number(p.dataset.por)); campo.value = ''; campo.focus(); } else return;
        mostrar(); buscar();
    };
    mostrar();
    return () => escolhidos.slice();
}
