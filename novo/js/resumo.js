// Resumos: leitura, tela cheia e edição, iguais em todas as telas
import { D } from './dados.js';
import { porId, nomeMateria, nomeAssunto } from './calculos.js';
import { parseHtmlSummaries, montarDocumentoResumo, linksDoAssunto } from './regras-base.js';
import { caderno_nb, mudar, repor } from './estudo.js';
import { limpo } from './questao.js';
import { esc, link, ic, recado } from './ui.js';

function quadro(html, caber) {
    const f = document.createElement('iframe');
    f.title = 'Resumo'; f.className = 'papel';
    f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads');
    f.addEventListener('load', () => {
        let d = null; try { d = f.contentDocument; } catch (e) { return; }
        if (!d || !d.body) return;
        let n = 0, alt = 0, zoom = 1;
        const ajustar = () => {
            if (n > 80 || !f.isConnected) return;
            if (caber && f.clientWidth) {
                d.documentElement.style.zoom = '1';
                const natural = Math.max(d.documentElement.scrollWidth, d.body.scrollWidth), z = natural > f.clientWidth + 1 ? Math.max(.3, f.clientWidth / natural) : 1;
                if (Math.abs(z - zoom) > .005) zoom = z;
                d.documentElement.style.zoom = String(zoom);
            }
            const h = Math.ceil(Math.max(d.documentElement.getBoundingClientRect().height, d.body.scrollHeight));
            if (h > 0 && Math.abs(h - alt) > 2) { n++; alt = h; f.style.height = h + 'px'; }
        };
        ajustar();
        const ro = new ResizeObserver(ajustar); ro.observe(d.body);
        let larg = f.clientWidth; new ResizeObserver(() => { if (f.clientWidth !== larg) { larg = f.clientWidth; n = 0; ajustar(); } }).observe(f);
        d.addEventListener('load', ajustar, true);
        d.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href]'); if (a && /^https?:/i.test(a.getAttribute('href')) && !a.target) { a.target = '_blank'; a.rel = 'noopener'; } });
    });
    f.srcdoc = montarDocumentoResumo(html);
    return f;
}
export function mostrarResumo(el, a, caber = true) {
    el.innerHTML = '';
    if (!String(a.html_conteudo || '').trim()) { el.innerHTML = '<p class="vazio">Nenhum resumo cadastrado para este assunto</p>'; return; }
    const partes = parseHtmlSummaries(a.html_conteudo), alvo = document.createElement('div');
    if (partes.length > 1) {
        const abas = document.createElement('div'); abas.className = 'abas'; abas.style.cssText = 'flex-wrap:wrap;margin-bottom:12px';
        partes.forEach((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = p.title; b.onclick = () => { [...abas.children].forEach(x => x.setAttribute('aria-pressed', x === b)); alvo.replaceChildren(quadro(p.html, caber)); }; b.setAttribute('aria-pressed', i === 0); abas.append(b); });
        el.append(abas);
    }
    alvo.append(quadro((partes[0] || { html: a.html_conteudo }).html, caber)); el.append(alvo);
}
function folha(titulo, sub, botoes) {
    const f = document.createElement('div'); f.className = 'folha'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', titulo);
    f.innerHTML = `<header><div><p class="pq t3">${esc(sub)}</p><h2>${esc(titulo)}</h2></div><div class="fila">${botoes}<button type="button" class="bt so" data-sair aria-label="Fechar">${ic('fechar')}</button></div></header><div class="miolo"></div>`;
    const antes = document.activeElement, tecla = (e) => { if (e.key === 'Escape') fechar(); };
    const fechar = () => { f.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', tecla); if (antes && antes.isConnected) antes.focus(); };
    f.querySelector('[data-sair]').onclick = fechar; document.addEventListener('keydown', tecla);
    document.body.append(f); document.body.style.overflow = 'hidden'; f.querySelector('[data-sair]').focus();
    return [f.querySelector('.miolo'), fechar, f];
}
const ler = (id) => porId('assuntos').get(Number(id));
export function telaCheia(id) { const a = ler(id); if (!a) return; const [m] = folha(nomeAssunto(a), nomeMateria(a.materia_id), ''); mostrarResumo(m, a, false); }
async function salvarCom(id, campo, valor, texto, depois) {
    const antes = Object.assign({}, ler(id));
    await mudar('assuntos', id, a => { a[campo] = valor; });
    if (depois) depois();
    recado(texto, { texto: 'Desfazer', fazer: async () => { await repor('assuntos', antes); if (depois) depois(); } });
}
export function editarResumo(id, depois) {
    const a = ler(id); if (!a) return;
    const [m, fechar, f] = folha(nomeAssunto(a), 'Editar resumo', '<button type="button" class="bt" data-ver>Ver como fica</button><button type="button" class="bt pri" data-salvar>Salvar</button>');
    m.innerHTML = '<textarea class="codigo" spellcheck="false" aria-label="HTML do resumo"></textarea><div hidden></div>';
    const [t, p] = m.children; t.value = a.html_conteudo || '';
    f.querySelector('[data-ver]').onclick = (e) => { const ver = p.hidden; p.hidden = !ver; t.hidden = ver; e.target.textContent = ver ? 'Voltar a editar' : 'Ver como fica'; if (ver) mostrarResumo(p, { html_conteudo: t.value }); };
    f.querySelector('[data-salvar]').onclick = async () => { const v = t.value; fechar(); await salvarCom(id, 'html_conteudo', v, 'Resumo salvo', depois); };
}
const temTexto = (h) => !!String(h || '').replace(/<(?!img)[^>]*>|&nbsp;/g, '').trim();
export const temVespera = (a) => temTexto(a.resumo_vespera);
export const vespera = (a) => temVespera(a) ? `<div class="papel nota">${limpo(a.resumo_vespera)}</div>` : '<p class="t3 pq">Nenhum resumo de véspera neste assunto</p>';
const FERR = [['bold', 'Negrito'], ['italic', 'Itálico'], ['underline', 'Sublinhado'], ['hiliteColor', 'Amarelo', '#fde68a'], ['hiliteColor', 'Verde', '#bbf7d0'], ['removeFormat', 'Limpar'], ['insertUnorderedList', 'Lista'], ['tabela', 'Tabela']];
export function editarVespera(id, depois) {
    const a = ler(id); if (!a) return;
    const [m, fechar, f] = folha(nomeAssunto(a), 'Resumo de véspera', '<button type="button" class="bt pri" data-salvar>Salvar</button>');
    m.innerHTML = `<div class="fila" style="margin-bottom:12px">${FERR.map(([c, t], i) => `<button type="button" class="bt mini" data-f="${i}">${t}</button>`).join('')}</div><div class="papel nota editavel" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Resumo de véspera">${limpo(a.resumo_vespera || '')}</div><p class="pq t3" style="margin-top:8px">Você pode colar texto, tabela e imagem</p>`;
    const ed = m.querySelector('.editavel');
    m.onmousedown = (e) => { if (e.target.closest('[data-f]')) e.preventDefault(); };
    m.onclick = (e) => {
        const b = e.target.closest('[data-f]'); if (!b) return; ed.focus();
        const [c, , v] = FERR[b.dataset.f];
        if (c === 'tabela') document.execCommand('insertHTML', false, '<table><thead><tr><th>Título</th><th>Título</th></tr></thead><tbody><tr><td>Texto</td><td>Texto</td></tr><tr><td>Texto</td><td>Texto</td></tr></tbody></table><p><br></p>');
        else document.execCommand(c, false, v);
    };
    ed.addEventListener('paste', (e) => {
        const img = [...(e.clipboardData || { items: [] }).items].find(i => i.type.startsWith('image/')); if (!img) return;
        e.preventDefault(); const l = new FileReader(); l.onload = () => document.execCommand('insertHTML', false, `<img src="${l.result}" alt="" style="max-width:100%">`); l.readAsDataURL(img.getAsFile());
    });
    f.querySelector('[data-salvar]').onclick = async () => { const v = temTexto(ed.innerHTML) ? limpo(ed.innerHTML.trim()) : ''; fechar(); await salvarCom(id, 'resumo_vespera', v, 'Resumo de véspera salvo', depois); };
    ed.focus();
}
// Links das aulas e do NotebookLM
export function materiais(a) {
    const nb = caderno_nb(a), l = linksDoAssunto(a);
    return l.map(k => `<a class="bt mini" href="${link(k.url)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}${esc(k.nome)}</a>`).join('') + (nb ? `<a class="bt mini" href="${link(nb)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}NotebookLM</a>` : '');
}
export const quantosResumos = () => D.assuntos.filter(temVespera).length;
