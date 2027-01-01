// Peças usadas em todas as telas
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const link = (u) => /^https?:\/\//i.test(String(u || '')) ? esc(u) : '#';
export const pl = (n, um, varios) => Number(n) === 1 ? um : varios;
export const num = (n) => Number(n).toLocaleString('pt-BR');
export const nota = (n) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const min = (t) => { t = Math.max(0, parseInt(t) || 0); const h = Math.floor(t / 60), m = t % 60; return h ? `${h}h${String(m).padStart(2, '0')}` : `${m}min`; };
export const dia = (s) => { const [a, m, d] = String(s || '').split('-'); return d ? `${d}/${m}/${a}` : ''; };
export const corPct = (p) => p >= 80 ? 'pos' : p < 60 ? 'neg' : '';
const P = {
    inicio: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z', estudar: 'M4 5h6a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v13a2 2 0 012-2h6z', revisar: 'M4 12a8 8 0 0114-5.300L21 9M21 4v5h-5M20 12a8 8 0 01-14 5.300L3 15M3 20v-5h5',
    praticar: 'M4 20l1-4L16 5l3 3L8 19z', aleatorias: 'M4 7h4l8 10h4M4 17h4l2-3M14 9l2-2h4M18 4l3 3-3 3M18 14l3 3-3 3', diagnostico: 'M4 20V10M10 20V4M16 20v-7M21 20H3', biblioteca: 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3-1 2 15-3 1z',
    tarefas: 'M4 6l2 2 3-3M12 7h8M4 15l2 2 3-3M12 16h8', config: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', menu: 'M4 6h16M4 12h16M4 18h16', fechar: 'M6 6l12 12M18 6L6 18', ant: 'M15 5l-7 7 7 7', prox: 'M9 5l7 7-7 7', lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', sair: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10', mais: 'M12 5v14M5 12h14', tachar: 'M4 12h16M8 7.500c0-2 1.800-3 4-3s3.600.8 4 2.300M8 17c.4 1.600 2 2.500 4 2.500 2.300 0 4-1 4-3', ok: 'M5 12l5 5L19 7', relogio: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z', parar: 'M7 7h10v10H7z', subir: 'M12 19V5M6 11l6-6 6 6', descer: 'M12 5v14M6 13l6 6 6-6', pausar: 'M9 5v14M15 5v14', tocar: 'M8 5l11 7-11 7z', editar: 'M4 20l1-4L16 5l3 3L8 19z', sortear: 'M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M18 5l2 2-2 2M18 15l2 2-2 2', resumo: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3', vespera: 'M13 3L5 14h6l-1 7 8-11h-6z', teoria: 'M6 4h13v16H6a2 2 0 010-4h13M6 4a2 2 0 00-2 2v12', abrir: 'M14 4h6v6M20 4l-9 9M18 13v7H4V6h7'
};
export const ic = (n) => n === 'tema' ? '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 010 18z" fill="currentColor"/></svg>' : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
export const barra = (pct) => `<div class="trilho"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
export const opcoes = (lista, atual) => lista.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(atual) ? ' selected' : ''}>${esc(t)}</option>`).join('');
export const abas = (acao, lista, atual, rotulo) => `<div class="abas" role="group" aria-label="${esc(rotulo)}">${lista.map(([v, t]) => `<button type="button" data-ac="${acao}" data-v="${v}" aria-pressed="${v === atual}">${esc(t)}</button>`).join('')}</div>`;
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
export function colunas(valores, escrever, hoje, baixa) {
    const maior = Math.max(1, ...valores), alt = baixa ? 46 : 92;
    return `<ul class="colunas${baixa ? ' baixa' : ''}">${valores.map((v, i) => `<li class="${i === hoje ? 'agora' : ''}${v ? '' : ' zero'}"><span>${v ? esc(escrever(v)) : ''}</span><i style="height:${v ? Math.max(5, Math.round(v / maior * alt)) : 2}px"></i><small>${DIAS[i]}</small></li>`).join('')}</ul>`;
}
export function recado(texto, acao) {
    const d = document.createElement('div');
    d.innerHTML = `<span>${esc(texto)}</span>`;
    if (acao) { const b = document.createElement('button'); b.textContent = acao.texto; b.onclick = () => { d.remove(); acao.fazer(); }; d.append(b); }
    document.getElementById('recados').append(d);
    setTimeout(() => d.remove(), acao ? 8000 : 3500);
}
let fecharJanela = null;
export function janela(titulo, corpo, aoAbrir) {
    const el = document.getElementById('janela'), antes = document.activeElement;
    el.innerHTML = `<div class="veu"><section class="cx" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><header><h2>${esc(titulo)}</h2><button type="button" class="bt so" data-fechar aria-label="Fechar">${ic('fechar')}</button></header><div class="corpo">${corpo}</div></section></div>`;
    const teclas = (e) => {
        if (e.key === 'Escape') return fechar();
        if (e.key !== 'Tab') return;
        const f = [...el.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled);
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    const fechar = () => { el.innerHTML = ''; document.removeEventListener('keydown', teclas); fecharJanela = null; if (antes && antes.isConnected) antes.focus(); };
    fecharJanela = fechar;
    document.addEventListener('keydown', teclas);
    el.firstChild.addEventListener('mousedown', e => { if (e.target === el.firstChild) fechar(); });
    el.querySelector('[data-fechar]').onclick = fechar;
    const corpoEl = el.querySelector('.corpo');
    if (aoAbrir) aoAbrir(corpoEl, fechar);
    (corpoEl.querySelector('input,select,button') || el.querySelector('[data-fechar]')).focus();
    return fechar;
}
export const fecharTudo = () => fecharJanela && fecharJanela();
// No celular, deixa a aba escolhida visível
export const centrar = (el) => { const a = el.querySelector('#abas'), b = a && a.querySelector('[aria-pressed=true]'); if (b && a.scrollWidth > a.clientWidth) a.scrollLeft = b.offsetLeft - (a.clientWidth - b.offsetWidth) / 2; };
