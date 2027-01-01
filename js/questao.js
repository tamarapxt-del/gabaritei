// A questão, igual em todas as telas: alternativas separadas, marcações, gabarito, correção e Caderno de Erros.
import { D } from './dados.js';
import { porId } from './calculos.js';
import { getErrorTypes } from './regras-base.js';
import * as E from './estudo.js';
import { esc, ic, opcoes, recado, janela } from './ui.js';

// ----- Texto: só as marcações conhecidas passam. O resto aparece como foi escrito -----
const TAGS = 'table|thead|tbody|tfoot|tr|td|th|caption|colgroup|col|div|p|br|span|u|b|i|strong|em|sub|sup|ul|ol|li|pre|code|img|a|svg|g|path|rect|circle|ellipse|line|polyline|polygon|text|tspan|defs|marker|lineargradient|radialgradient|stop|clippath|title|hr|h1|h2|h3|h4|h5|h6|blockquote|mark|s|small|font|use|style';
const naoTag = new RegExp(`<(?!/?(?:${TAGS})\\b[^<]*>|!--)`, 'gi');
function tabelasDeTexto(t) {
    if (!t.includes('|')) return t;
    const linhas = t.split('\n'), linha = (l) => /^\s*\|.*\|\s*$/.test(l), sep = (l) => l !== undefined && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);
    const cel = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()), s = [];
    for (let i = 0; i < linhas.length; i++) {
        if (!(linha(linhas[i]) && sep(linhas[i + 1]))) { s.push(linhas[i]); continue; }
        let h = `<table><thead><tr>${cel(linhas[i]).map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>`;
        for (i += 2; i < linhas.length && linha(linhas[i]); i++) h += `<tr>${cel(linhas[i]).map(c => `<td>${c}</td>`).join('')}</tr>`;
        s.push(h + '</tbody></table>'); i--;
    }
    return s.join('\n');
}
export function limpo(texto) {
    const t = document.createElement('template');
    t.innerHTML = tabelasDeTexto(quebras(String(texto ?? ''))).replace(naoTag, '&lt;');
    t.content.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => { if (/^on/i.test(a.name) || (/^(href|src|xlink:href)$/i.test(a.name) && /^\s*(javascript|vbscript):/i.test(a.value))) e.removeAttribute(a.name); }));
    t.content.querySelectorAll('style').forEach(x => { if (!x.closest('svg')) x.remove(); });
    t.content.querySelectorAll('table').forEach(x => { if (x.parentElement && x.parentElement.classList.contains('rolar')) return; const d = document.createElement('div'); d.className = 'rolar'; x.replaceWith(d); d.append(x); });
    t.content.querySelectorAll('a[href]').forEach(a => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    return t.innerHTML;
}

// ----- Separação. Na dúvida, devolve a questão inteira -----
// Questões importadas com a quebra de linha escrita como \n no meio do texto
const quebras = (t) => /\\n(\\n|\s*\(?[A-Ea-e][).])/.test(t) ? t.replace(/\\n/g, '\n') : t;
const semTags = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
export function resposta(gabarito) {
    const g = semTags(gabarito).replace(/^(o )?gabarito( é)?( a)?\s*:?\s*/i, '');
    if (!g || /anulad|sem resposta/i.test(g)) return null;
    if (/^[“"]?(assertiva |item |quest[ãa]o |afirmativa )?(cert|corret|verdadeir)/i.test(g)) return { tipo: 'ce', certa: 'C' };
    if (/^[“"]?(assertiva |item |quest[ãa]o |afirmativa )?(errad|incorret|fals)/i.test(g)) return { tipo: 'ce', certa: 'E' };
    const m = g.match(/^[“"(]?(?:(?:letra|alternativa|op[çc][ãa]o)\s*)?[“"(]?([A-E])\b/i);
    return m ? { tipo: 'me', certa: m[1].toUpperCase() } : null;
}
function cortes(txt, re) {
    const ms = [...txt.matchAll(re)].map(m => ({ l: m[2].toUpperCase(), ini: m.index + m[1].length, fim: m.index + m[0].length }));
    for (let i = ms.length - 1; i >= 0; i--) if (ms[i].l === 'A') return ['ABCDE', 'ABCD', 'ABC'].includes(ms.slice(i).map(m => m.l).join('')) ? ms.slice(i) : null;
    return null;
}
const equilibrado = (h) => { const n = {}; for (const m of h.matchAll(/<(\/?)([a-z]+)\b[^>]*?(\/?)>/gi)) { const t = m[2].toLowerCase(); if (['br', 'img', 'hr', 'col'].includes(t) || m[3]) continue; n[t] = (n[t] || 0) + (m[1] ? -1 : 1); } return Object.values(n).every(v => v === 0); };
const guardadas = new Map();
export function separar(q) {
    const chave = q.id + '|' + String(q.enunciado || '').length + '|' + q.gabarito;
    if (guardadas.has(chave)) return guardadas.get(chave);
    const txt = quebras(String(q.enunciado || '')), r = resposta(q.gabarito), nada = { tipo: null, texto: txt.trim(), alts: [], certa: r && r.certa, motivo: r ? 'formato' : 'gabarito' };
    let s = nada;
    if (r && r.tipo === 'ce') s = { tipo: 'ce', certa: r.certa, alts: [], texto: txt.replace(/[\s\n]*(?:\(?\s*\)?\s*Certo\s*[\n\/|]*\s*\(?\s*\)?\s*Errado\s*\.?)\s*$/i, '').trim() || txt };
    else if (r) {
        const c = cortes(txt, /((?:^|\n|<br\s*\/?>|<p[^>]*>|<div[^>]*>)[ \t]*)\(?([A-Ea-e])[ \t]*[).\-–][ \t]*(?=\S)/g) || cortes(txt, /(^|\s)([a-eA-E])\)\s+(?=\S)/g);
        if (c) {
            const texto = txt.slice(0, c[0].ini).replace(/(<br\s*\/?>|<p[^>]*>|<div[^>]*>|\s)+$/i, ''), alts = c.map((x, i) => txt.slice(x.fim, i + 1 < c.length ? c[i + 1].ini : txt.length).replace(/(<br\s*\/?>|<\/?p[^>]*>|\s)+$/i, '').replace(/<p[^>]*>$/i, '').trim());
            const tam = alts.map(a => semTags(a).length), ult = tam[tam.length - 1], pergunta = semTags(texto).replace(/^(\d+\s*\.\s*)?\([^)]*\)/, '').trim();
            const ok = alts.every(a => a && equilibrado(a)) && equilibrado(texto) && ult <= 3 * Math.max(...tam.slice(0, -1)) + 60 && pergunta.length >= 15 && c.some(x => x.l === r.certa);
            if (ok) s = { tipo: 'me', certa: r.certa, texto, alts };
        }
    }
    guardadas.set(chave, s);
    return s;
}

// ----- Desenho -----
export const novoItem = (q) => ({ id: Number(q.id), op: null, ver: false, res: null, ris: [], ras: '', marcas: [], tent: null, cad: false });
const inteiro = new Set();
const MARCAS = [['gri', 'Grifar'], ['sub', 'Sublinhar'], ['tac', 'Tachar'], ['lim', 'Limpar']];
export const selo = (q) => [q.banca, q.cargo, q.ano].filter(Boolean).map(esc).join(' · ');
const rotuloStatus = (q) => q.status === 'Correta' || q.status === 'Certa' ? 'Última vez: acertou' : q.status === 'Errada' ? 'Última vez: errou' : 'Nunca feita';
/* o: { rodape: html extra depois do gabarito, erro: registro do caderno em revisão, semCaderno } */
export function desenhar(item, q, o = {}) {
    if (!q) return '<p class="vazio">Esta questão foi excluída</p>';
    const s = separar(q), orig = inteiro.has(item.id) || !s.tipo, certa = s.certa, acertou = item.res === 'Correto';
    const alt = (l, html, i) => {
        const marc = item.op === l, ok = item.ver && l === certa, er = item.ver && marc && l !== certa, r = item.ris.includes(l);
        return `<div class="alt-l"><button type="button" class="alt${marc ? ' marc' : ''}${ok ? ' ok' : ''}${er ? ' er' : ''}" data-q="op" data-v="${l}" aria-pressed="${marc}"${item.ver ? ' disabled' : ''}><span class="bol">${l}</span><span class="cont${r ? ' ris' : ''}" data-bl="${i + 1}">${html}</span></button>${s.tipo === 'me' ? `<button type="button" class="bt so liso" data-q="riscar" data-v="${l}" aria-label="${r ? 'Voltar' : 'Riscar'} a alternativa ${l}" title="${r ? 'Voltar' : 'Riscar'} a alternativa">${ic('tachar')}</button>` : ''}</div>`;
    };
    return `<article class="questao" data-questao="${item.id}">
        <p class="pq t3">${[selo(q), o.prova ? '' : rotuloStatus(q) + (!o.prova && q.vezes_feita ? `, ${q.vezes_feita} ${q.vezes_feita === 1 ? 'vez' : 'vezes'}` : '')].filter(Boolean).join(' · ')}${q.marcada_corrigir ? ' · <span class="neg">Marcada para corrigir</span>' : ''}</p>
        <div class="cont enun" data-bl="0">${limpo(orig ? q.enunciado : s.texto.replace(/^\s*\d+\s*\.\s+(?=\()/, ''))}</div>
        <div class="fila marcar" role="toolbar" aria-label="Marcar o texto selecionado">${MARCAS.map(([v, t]) => `<button type="button" class="bt mini" data-q="marcar" data-v="${v}">${t}</button>`).join('')}${s.tipo ? `<button type="button" class="bt mini liso" data-q="original">${orig ? 'Separar alternativas' : 'Mostrar texto original'}</button>` : ''}</div>
        ${s.tipo === 'me' && !orig ? `<div class="alts">${s.alts.map((a, i) => alt('ABCDE'[i], limpo(a), i)).join('')}</div>` : s.tipo === 'me' ? `<div class="alts curtas">${s.alts.map((a, i) => alt('ABCDE'[i], '', i)).join('')}</div>` : s.tipo === 'ce' ? `<div class="alts duas-op">${alt('C', 'Certo', 0)}${alt('E', 'Errado', 1)}</div>` : ''}
        ${item.ver || o.prova ? '' : `<div class="fila"><button type="button" class="bt pri" data-q="ver">Ver gabarito</button></div>`}
        <details class="ras"${item.ras ? ' open' : ''}><summary class="bt mini liso">Rascunho</summary><textarea rows="3" data-q-ras placeholder="Seu raciocínio, só para você">${esc(item.ras)}</textarea></details>
        ${item.ver ? `<div class="gab"><p><strong>Gabarito: ${esc(semTags(q.gabarito) || 'não informado').replace(/^gabarito\s*:\s*/i, '')}</strong></p>
            ${o.antes || ''}
            ${!item.res ? `<div class="fila"><span class="t2">Como foi?</span><button type="button" class="bt" data-q="julgar" data-v="Correto">Acertei</button><button type="button" class="bt" data-q="julgar" data-v="Errado">Errei</button></div>`
            : `<div class="fila"><strong class="${acertou ? 'pos' : 'neg'}">${acertou ? 'Você acertou' : 'Você errou'}</strong>${acertou && !o.erro ? `<button type="button" class="bt mini" data-q="chute"${item.cad ? ' disabled' : ''}>${item.cad ? 'No Caderno de Erros' : 'Acertei no chute'}</button>` : ''}<button type="button" class="bt mini liso" data-q="julgar" data-v="${acertou ? 'Errado' : 'Correto'}">${acertou ? 'Na verdade, errei' : 'Na verdade, acertei'}</button></div>`}
            ${item.res === 'Errado' && !o.erro ? formErro(item) : ''}${o.rodape || ''}
            <div class="cont coment">${q.comentarios ? limpo(q.comentarios) : '<p class="t3">Sem comentário cadastrado</p>'}</div></div>` : ''}
        <div class="fila">${item.res || item.ver ? '<button type="button" class="bt mini" data-q="editar">Editar questão</button>' : ''}<button type="button" class="bt mini" data-q="insight">Anotar insight</button>${q.marcada_corrigir ? '<button type="button" class="bt mini" data-q="corrigida">Já corrigi</button>' : '<button type="button" class="bt mini" data-q="avaliar">Marcar para avaliar</button>'}</div>
    </article>`;
}
function formErro(item) {
    if (item.cad && item.cad !== 'chute') return '<p class="pq t2">Salva no Caderno de Erros</p>';
    return `<form class="erro" data-q-erro><div class="campos"><label>Por que errou<select name="tipo">${opcoes(getErrorTypes().map(t => [t, t]))}</select></label><label>O que você errou<input name="oque" maxlength="500"></label><label>Regra correta<input name="regra" maxlength="500"></label><label>Observações<input name="obs" maxlength="500"></label></div><div class="fila" style="margin-top:12px"><button class="bt">Salvar no Caderno de Erros</button></div></form>`;
}
// Aplica as marcações por cima do texto já desenhado
export function marcarTudo(el, item) {
    (item.marcas || []).forEach(m => { const b = el.querySelector(`[data-bl="${m.b}"]`); if (b) pintar(b, m); });
}
function pintar(bloco, m) {
    const w = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT), nos = []; let pos = 0, n;
    while ((n = w.nextNode())) { nos.push([n, pos]); pos += n.nodeValue.length; }
    nos.forEach(([no, i]) => {
        const a = Math.max(m.ini, i), b = Math.min(m.fim, i + no.nodeValue.length);
        if (a >= b || no.parentElement.closest('svg')) return;
        let alvo = no;
        if (b - i < alvo.nodeValue.length) alvo.splitText(b - i);
        if (a > i) alvo = alvo.splitText(a - i);
        const s = document.createElement('span'); s.className = 'm-' + m.t; alvo.replaceWith(s); s.append(alvo);
    });
}
let faixa = null;
document.addEventListener('selectionchange', () => {
    const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return;
    const r = s.getRangeAt(0), pai = (x) => (x.nodeType === 1 ? x : x.parentElement).closest('[data-bl]'), b = pai(r.startContainer);
    if (!b || pai(r.endContainer) !== b) { faixa = null; return; }
    const ate = (no, off) => { const x = document.createRange(); x.selectNodeContents(b); x.setEnd(no, off); return x.toString().length; };
    faixa = { q: Number(b.closest('[data-questao]').dataset.questao), b: Number(b.dataset.bl), ini: ate(r.startContainer, r.startOffset), fim: ate(r.endContainer, r.endOffset) };
});
document.addEventListener('mousedown', (e) => { if (e.target.closest('[data-q=marcar]')) e.preventDefault(); });

/* ctx: { item, redesenhar(), guardar(), origem, extra, erro, aoJulgar(res) } */
export async function acao(nome, b, ctx) {
    const { item } = ctx, q = porId('questoes').get(item.id);
    if (nome === 'op') item.op = item.op === b.dataset.v ? null : b.dataset.v;
    else if (nome === 'riscar') { const l = b.dataset.v; item.ris = item.ris.includes(l) ? item.ris.filter(x => x !== l) : [...item.ris, l]; }
    else if (nome === 'original') { inteiro.has(item.id) ? inteiro.delete(item.id) : inteiro.add(item.id); item.marcas = []; }
    else if (nome === 'marcar') {
        if (b.dataset.v === 'lim') item.marcas = [];
        else if (faixa && faixa.q === item.id && faixa.fim > faixa.ini) { item.marcas = [...item.marcas, { b: faixa.b, ini: faixa.ini, fim: faixa.fim, t: b.dataset.v }]; faixa = null; getSelection().removeAllRanges(); }
        else return recado('Selecione um trecho da questão primeiro');
    } else if (nome === 'ver') {
        item.ver = true;
        const s = separar(q);
        if (item.op && s.certa) await ctx.julgar(item.op === s.certa ? 'Correto' : 'Errado');
    } else if (nome === 'julgar') await ctx.julgar(b.dataset.v);
    else if (nome === 'chute') { await E.chute(item.id); item.cad = 'chute'; recado('Enviada ao Caderno de Erros. Continua valendo como acerto'); }
    else if (nome === 'insight') return anotarInsight(item.id, ctx.origem || 'questoes', q.assunto_id);
    else if (nome === 'editar') return editar(q, ctx.redesenhar);
    else if (nome === 'corrigida') await E.mudar('questoes', item.id, x => { x.marcada_corrigir = false; x.nota_corrigir = ''; x.data_resolvida_corrigir = new Date().toISOString(); });
    else if (nome === 'avaliar') return avaliar(item.id, ctx);
    ctx.guardar(); ctx.redesenhar();
}
export async function enviarErro(form, ctx) {
    const f = form.elements;
    await E.caderno(ctx.item.id, { tipo: f.tipo.value, oque: f.oque.value.trim(), regra: f.regra.value.trim(), obs: f.obs.value.trim(), mesma: ctx.item.cad === 'chute' });
    ctx.item.cad = true; ctx.guardar(); ctx.redesenhar(); recado('Salva no Caderno de Erros');
}
// Questão que parece errada: sai do sorteio e dos simulados até ser corrigida. Não conta como acerto nem erro.
function avaliar(id, ctx) {
    janela('Marcar para avaliar', '<form><label class="lb">O que parece errado<input name="n" maxlength="300" placeholder="Opcional"></label><p class="pq t3" style="margin-top:8px">Ela sai do sorteio e dos simulados até você corrigir</p><div class="fila" style="justify-content:flex-end;margin-top:16px"><button class="bt pri">Marcar</button></div></form>', (c, fechar) => {
        c.querySelector('form').onsubmit = async (e) => { e.preventDefault(); const nota = e.target.n.value.trim(); fechar(); await E.mudar('questoes', id, x => { x.marcada_corrigir = true; x.nota_corrigir = nota; x.data_marcada_corrigir = new Date().toISOString(); }); if (ctx.aoMarcar) ctx.aoMarcar(); ctx.redesenhar(); recado('Questão marcada para avaliar'); };
    });
}
export function anotarInsight(questaoId, origem, assuntoId, depois) {
    janela('Anotar insight', `<form><label class="lb">O que não esquecer<textarea name="t" rows="4" required></textarea></label><p class="pq t3" style="margin-top:8px">Aparece na próxima revisão de teoria deste assunto</p><div class="fila" style="justify-content:flex-end;margin-top:16px"><button class="bt pri">Salvar</button></div></form>`, (c, fechar) => {
        c.querySelector('form').onsubmit = async (e) => {
            e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return;
            await E.insight(questaoId, origem, assuntoId, t); fechar(); recado('Insight salvo'); if (depois) depois();
        };
    });
}
export function editar(q, depois) {
    const campo = (n, r, v) => `<label>${r}<input name="${n}" value="${esc(v ?? '')}"></label>`;
    janela('Editar questão', `<form class="campos"><label class="todo">Enunciado e alternativas<textarea name="enunciado" rows="10" required>${esc(q.enunciado)}</textarea></label>${campo('gabarito', 'Gabarito', q.gabarito)}${campo('banca', 'Banca', q.banca)}${campo('cargo', 'Órgão ou cargo', q.cargo)}${campo('ano', 'Ano', q.ano)}<label class="todo">Comentários<textarea name="comentarios" rows="6">${esc(q.comentarios || '')}</textarea></label><p class="todo pq" id="lida"></p><div class="todo fila" style="justify-content:flex-end"><button class="bt pri">Salvar</button></div></form>`, (c, fechar) => {
        const f = c.querySelector('form'), ler = () => Object.fromEntries(['enunciado', 'gabarito', 'banca', 'cargo', 'ano', 'comentarios'].map(n => [n, f[n].value.trim()]));
        const conferir = () => { const s = separar(Object.assign({}, q, ler(), { id: 'previa' + Math.random() })), p = c.querySelector('#lida'); p.className = 'todo pq ' + (s.tipo ? 'pos' : 'neg'); p.textContent = s.tipo === 'me' ? `${s.alts.length} alternativas reconhecidas, resposta ${s.certa}` : s.tipo === 'ce' ? `Certo ou errado, resposta ${s.certa === 'C' ? 'Certo' : 'Errado'}` : s.motivo === 'gabarito' ? 'O gabarito não foi reconhecido. Use, por exemplo, Letra B ou Certo' : 'As alternativas não foram reconhecidas. A questão vai aparecer inteira'; };
        f.oninput = conferir; conferir();
        f.onsubmit = async (e) => { e.preventDefault(); const antes = Object.assign({}, D.questoes.find(x => x.id === q.id)); await E.mudar('questoes', q.id, x => Object.assign(x, ler())); fechar(); if (depois) depois(); recado('Questão salva', { texto: 'Desfazer', fazer: async () => { await E.repor('questoes', antes); if (depois) depois(); } }); };
    });
}
