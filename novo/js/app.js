import { preferencia } from './config.js';
import * as dados from './dados.js';
import { esc, ic, recado, fecharTudo, janela } from './ui.js';
import * as inicio from './telas/inicio.js';
import * as estudar from './telas/estudar.js';
import * as revisar from './telas/revisar.js';
import * as praticar from './telas/praticar.js';
import * as crono from './crono.js';
import * as diagnostico from './telas/diagnostico.js';
import * as biblioteca from './telas/biblioteca.js';
import * as tarefas from './telas/tarefas.js';
import * as config from './telas/configuracoes.js';

const ATUAL = '../';
const TELAS = { inicio, estudar, revisar, praticar, diagnostico, biblioteca, tarefas, config };
const MENU = [['inicio', 'Início', 'inicio'], ['estudar', 'Estudar', 'estudar'], ['revisar', 'Revisar', 'revisar'], ['praticar', 'Praticar', 'praticar'], ['diagnostico', 'Diagnóstico', 'diagnostico'], ['biblioteca', 'Biblioteca', 'biblioteca'], ['tarefas', 'Tarefas e anotações', 'tarefas'], ['config', 'Configurações', 'config']];
const BAIXO = [['inicio', 'Início', 'inicio'], ['praticar', 'Aleatórias', 'aleatorias', 'aleatorias'], ['tarefas', 'Tarefas', 'tarefas'], ['diagnostico', 'Diagnóstico', 'diagnostico']];
const raiz = document.getElementById('raiz');
let atual = 'inicio', nuvem = null, pronto = false;

const tema = () => document.documentElement.dataset.tema;
function trocarTema() {
    const t = tema() === 'escuro' ? 'claro' : 'escuro';
    document.documentElement.dataset.tema = t; preferencia.gravar('tema', t);
    document.querySelector('meta[name=theme-color]').content = t === 'escuro' ? '#0c121d' : '#eaecf0';
    casca();
}
const nomeDa = (id) => MENU.find(m => m[0] === id)[1];
function aviso() {
    const n = dados.quantosLocais(), a = dados.estado.avisos;
    return `<div class="faixa"><p>Sistema em construção. Os números vêm do Gabaritei atual${n ? `. ${n === 1 ? '1 alteração feita' : `${n} alterações feitas`} aqui, só para teste` : ', e o que você mudar aqui é só teste'}${a.includes('semconexao') ? '. Sem conexão: mostrando a última cópia' : ''}${a.includes('contagem') ? '. Há questões novas ou excluídas: abra o sistema atual neste aparelho para atualizar' : ''}</p>${n ? '<button type="button" class="bt" data-ac="descartar">Descartar testes</button>' : ''}<a class="bt" href="${ATUAL}">Abrir o atual</a></div>`;
}
function casca() {
    raiz.innerHTML = `<div class="casca"><nav class="lado" aria-label="Menu"><div class="marca"><span class="logo"></span>Gabaritei</div>
        ${MENU.map(([id, t, i]) => `<button type="button" class="item" data-ir="${id}"${id === atual ? ' aria-current="page"' : ''}>${ic(i)}<span>${t}</span></button>`).join('')}
        <div class="pe"><div data-crono="lado"></div><button type="button" class="item" data-ac="tema">${ic('tema')}<span>${tema() === 'escuro' ? 'Modo claro' : 'Modo escuro'}</span></button><button type="button" class="item" data-ac="sair">${ic('sair')}<span>Sair</span></button></div></nav>
        <div style="flex:1;min-width:0"><header class="topo"><span class="logo"></span><h1>${nomeDa(atual)}</h1><button type="button" class="bt so" data-ac="crono" aria-label="Cronômetro">${ic('relogio')}</button><button type="button" class="bt so" data-ac="tema" aria-label="Trocar entre modo claro e escuro">${ic('tema')}</button></header>
        <main class="palco"><div id="aviso">${aviso()}</div><div id="tela"></div></main></div>
        <div data-crono="baixo"></div><nav class="baixo" aria-label="Menu principal">${BAIXO.map(([id, t, i, s]) => `<button type="button" data-ir="${id}"${s ? ` data-sub="${s}"` : ''}${id === atual ? ' aria-current="page"' : ''}>${ic(i)}${t}</button>`).join('')}<button type="button" data-ac="menu">${ic('menu')}Menu</button></nav></div>`;
    crono.desenhar(); tela();
}
function tela() {
    const el = document.getElementById('tela'); if (!el) return;
    const t = TELAS[atual];
    if (!t) { el.innerHTML = `<header class="cab"><h1>${nomeDa(atual)}</h1></header><p class="t2" style="margin-bottom:16px">Esta tela ainda está sendo construída. Por enquanto, use a do sistema atual</p><a class="bt pri" href="${ATUAL}">Abrir o sistema atual</a>`; return; }
    const ini = performance.now();
    const falhou = (e) => { console.error(e); el.innerHTML = `<p class="vazio">Não consegui montar esta tela. O sistema atual continua funcionando</p><p class="pq t3">${esc(e.message)}</p>`; };
    try { const r = t.desenhar(el); if (r && r.catch) r.catch(falhou); } catch (e) { falhou(e); }
    window.__tempoDaTela = Math.round(performance.now() - ini);
}
function ir(id, sub) {
    fecharTudo();
    if (sub && TELAS[id] && TELAS[id].abrir) TELAS[id].abrir(sub);
    atual = MENU.some(m => m[0] === id) ? id : 'inicio';
    if (location.hash.slice(1) !== atual) history.pushState(null, '', '#' + atual);
    casca(); window.scrollTo(0, 0);
}
window.addEventListener('popstate', () => { if (pronto) { atual = MENU.some(m => m[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'inicio'; fecharTudo(); casca(); } });

const GERAIS = {
    crono: crono.alternar, cronoParar: crono.encerrar,
    tema: trocarTema,
    async sair() { await nuvem.sair(); location.reload(); },
    menu() { janela('Menu', MENU.map(([id, t, i]) => `<button type="button" class="item" style="width:100%" data-ir="${id}"${id === atual ? ' aria-current="page"' : ''}>${ic(i)}<span>${t}</span></button>`).join('') + `<button type="button" class="item" style="width:100%;margin-top:8px" data-ac="sair">${ic('sair')}<span>Sair</span></button>`); },
    async descartar() { await dados.descartarLocais(); recado('Testes descartados'); }
};
document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ir],[data-ac]'); if (!b) return;
    if (b.dataset.ir) return ir(b.dataset.ir, b.dataset.sub);
    const a = b.dataset.ac, t = TELAS[atual];
    if (GERAIS[a]) GERAIS[a](); else if (t && t.acoes[a]) avisar(t.acoes[a](document.getElementById('tela'), b));
});
document.addEventListener('ir', (e) => ir(e.detail));
// Dentro da questão
const avisar = (p) => { if (p && p.catch) p.catch(e => { console.error(e); recado('Não consegui fazer isso. Tente de novo'); }); };
const daTela = (fn, no) => { const t = TELAS[atual]; if (t && t[fn] && document.getElementById('tela').contains(no)) avisar(t[fn](no)); };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) daTela('clique', b); });
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-q-erro]'); if (f) { e.preventDefault(); daTela('enviar', f); } });
document.addEventListener('input', (e) => { if (e.target.matches('[data-q-ras],[data-obs],[data-t],[data-dig]')) daTela('digitar', e.target); });
document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details[data-va]')) daTela('dobrar', e.target); }, true);
document.addEventListener('change', (e) => {
    const m = e.target.dataset && e.target.dataset.mu, t = TELAS[atual];
    if (m && t && t.mudancas[m]) avisar(t.mudancas[m](document.getElementById('tela'), e.target));
});
dados.aoMudarDados((nomes) => {
    if (!pronto) return;
    const a = document.getElementById('aviso'); if (a) a.innerHTML = aviso();
    if (nomes.length) { const y = window.scrollY; tela(); window.scrollTo(0, y); }
});

function entrada(erro) {
    raiz.innerHTML = `<div class="espera"><span class="logo g"></span><h1>Gabaritei</h1><p>Entre com a mesma conta do sistema atual</p><div class="entrar"><button type="button" class="bt pri" id="google">Entrar com Google</button>
        <details><summary class="bt liso" style="width:100%">Entrar com e-mail e senha</summary><form id="email" class="entrar" style="margin-top:12px"><label class="lb">E-mail<input type="email" name="email" autocomplete="username" required></label><label class="lb">Senha<input type="password" name="senha" autocomplete="current-password" required></label><button class="bt">Entrar</button></form></details>
        <p class="neg pq" role="alert">${esc(erro || '')}</p></div></div>`;
    const tentar = (fn) => fn().catch(e => { if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') entrada(e.code === 'auth/invalid-credential' ? 'E-mail ou senha incorretos' : 'Não consegui entrar. Confira a internet e tente de novo'); });
    document.getElementById('google').onclick = () => tentar(nuvem.entrarComGoogle);
    document.getElementById('email').onsubmit = (e) => { e.preventDefault(); tentar(() => nuvem.entrarComEmail(e.target.email.value.trim(), e.target.senha.value)); };
}
const espera = (t) => { raiz.innerHTML = `<div class="espera"><span class="logo g"></span><p>${esc(t)}</p></div>`; };
async function comecar() {
    try { nuvem = window.__nuvemDeTeste || await import('./nuvem.js'); }
    catch (e) { espera('Sem conexão. Abra de novo quando a internet voltar'); return; }
    let uid = null;
    nuvem.aoMudarConta(async (u) => {
        if (!u) { uid = null; pronto = false; entrada(); return; }
        if (uid === u.uid) return;
        uid = u.uid; espera('Abrindo seus dados');
        try { await dados.abrir(u.uid, nuvem, (f, t) => espera(`Baixando seus dados pela primeira vez neste aparelho: ${f} de ${t}`)); }
        catch (e) { console.error(e); espera('Não consegui abrir seus dados. Recarregue a página para tentar de novo'); return; }
        pronto = true;
        atual = MENU.some(m => m[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
        casca();
    });
}
comecar();
if ('serviceWorker' in navigator && !window.__nuvemDeTeste) navigator.serviceWorker.register('sw.js').catch(() => {});
