// Biblioteca: concursos (pesos, mínimos, assuntos cobrados) e matérias (árvore e incidência)
import { D } from '../dados.js';
import * as C from '../calculos.js';
import * as K from '../cadastro.js';
import * as R from '../regras-base.js';
import { ass, bt, jan, voltar, raizes, nomeRaiz, qtdQuestoes } from './bib-assuntos.js';
import { esc, pl, num, dia, ic, opcoes, recado, abas } from '../ui.js';

const v = { aba: 'pesos', pesos: new Map(), vinc: new Map(), abertas: new Set(), busca: '', inc: new Map(), abaM: 'assuntos', dono: '', buscaM: '', no: null };
const conc = (id) => C.porId('concursos').get(Number(id)), mat = (id) => C.porId('materias').get(Number(id));
const emFoco = (c) => C.concursosEmFoco().some(x => x.id === c.id);
const natural = (a, b) => R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b));
const doDono = (k) => { if (v.dono !== k) { v.dono = k; v.pesos.clear(); v.vinc.clear(); v.inc.clear(); v.abertas.clear(); v.busca = ''; } };
const assuntosDaMateria = (m) => D.assuntos.filter(a => Number(a.materia_id) === Number(m)).sort(natural);

// ----- Concursos -----
export function listaConcursos() {
    const l = K.concursos(), total = (c) => [...K.pesosDe(c.id).values()].reduce((t, p) => t + Number(p.peso), 0);
    return `<div class="lista-m">${l.map((c, i) => { const s = total(c), n = D.assuntos.filter(a => K.pertence()(a, c.id)).length; return `<div class="linha"><div><h3>${esc(c.nome)}${emFoco(c) ? ' <span class="pq pos">em foco</span>' : ''}</h3><p class="pq t3">${c.data_prova ? `${R.concursoEncerrado(c) ? 'Prova feita em' : 'Prova em'} ${dia(c.data_prova)}` : 'Sem data da prova'}. ${num(n)} ${pl(n, 'assunto', 'assuntos')}. ${s ? `Pesos somam ${num(s)}` : 'Sem pesos'}</p></div><div class="fila">${bt('cMover', c.id + ':-1', ic('subir'), 'so liso', `aria-label="Subir ${esc(c.nome)}"${i ? '' : ' disabled'}`)}${bt('cMover', c.id + ':1', ic('descer'), 'so liso', `aria-label="Descer ${esc(c.nome)}"${i < l.length - 1 ? '' : ' disabled'}`)}${bt('cAbrir', c.id, 'Abrir')}</div></div>`; }).join('') || '<p class="vazio">Nenhum concurso cadastrado</p>'}</div>`;
}
export function paginaConcurso(id, el) {
    const c = conc(id); if (!c) { el.innerHTML = voltar('cVoltar', 'Concursos') + '<p class="vazio">Este concurso foi excluído</p>'; return; }
    doDono('c' + id);
    el.innerHTML = `${voltar('cVoltar', 'Concursos')}<h2 class="tit-g">${esc(c.nome)}</h2><p class="t2">${c.data_prova ? `Prova em ${dia(c.data_prova)}` : 'Sem data da prova. Sem ela, o edital só completa as vagas que sobram no Ciclo'}${emFoco(c) ? '. Em foco' : ''}</p>
        <div class="fila" style="margin:12px 0 24px">${bt('cDados', c.id, 'Nome e data')}${bt('cFoco', c.id, emFoco(c) ? 'Tirar do foco' : 'Colocar em foco')}${bt('cExcluir', c.id, 'Excluir', 'perigo liso')}</div>
        <div class="quebra" style="margin-bottom:24px">${abas('cAba', [['pesos', 'Pesos'], ['minimos', 'Blocos e mínimos'], ['assuntos', 'Assuntos cobrados']], v.aba, 'Partes do edital')}</div><div id="parte">${v.aba === 'pesos' ? pesos(c) : v.aba === 'minimos' ? minimos(c) : cobrados(c)}</div>`;
}
const pesoAtual = (c, m) => v.pesos.has(m) ? v.pesos.get(m) : Number((K.pesosDe(c.id).get(m) || {}).peso) || 0;
const comPeso = (c) => raizes().map(m => Number(m.id)).filter(m => K.pesosDe(c.id).has(m) || v.pesos.has(m));
function pesos(c) {
    const l = comPeso(c), fora = raizes().filter(m => !l.includes(Number(m.id)));
    return `<div style="max-width:680px"><p class="t2" style="margin-bottom:12px">Use os pontos de cada matéria no edital. Números inteiros, somando 100</p>${l.map(m => `<label class="l-num"><span>${esc(C.nomeMateria(m))}</span><input type="number" inputmode="numeric" min="0" max="999" step="1" data-dig="peso" data-k="${m}" value="${pesoAtual(c, m) || ''}" placeholder="0"></label>`).join('') || '<p class="vazio">Nenhuma matéria com peso</p>'}
        <div class="l-num tot"><span>Soma</span><b id="soma">${soma(c)}</b></div>
        ${fora.length ? `<label class="lb" style="max-width:360px;margin-top:16px">Adicionar matéria<select data-mu="pesoMais"><option value="">Escolha</option>${opcoes(fora.map(m => [m.id, nomeRaiz(m)]), '')}</select></label>` : ''}
        <div class="salvar">${bt('peso100', c.id, 'Ajustar para 100')}${bt('pesoSalvar', c.id, 'Salvar pesos', 'pri')}</div></div>`;
}
const soma = (c) => { const s = comPeso(c).reduce((t, m) => t + pesoAtual(c, m), 0); return `<span class="${s === 100 ? 'pos' : 'neg'}">${num(s)}</span>${s === 100 || !s ? '' : `<small class="t3"> ${s < 100 ? `faltam ${num(100 - s)}` : `passam ${num(s - 100)}`}</small>`}`; };
function minimos(c) {
    const m = c.minimos || {}, l = comPeso(c), n = (k, x) => `<input type="number" inputmode="numeric" min="0" max="100" step="1" ${k} value="${x || x === 0 ? esc(x) : ''}">`;
    const bloco = (b) => `<div class="l-bl" data-bloco="${esc(b.id)}"><input data-nome maxlength="60" placeholder="Nome do bloco" aria-label="Nome do bloco" value="${esc(b.nome || '')}">${n('data-min aria-label="Mínimo em %"', b.min)}<span>%</span>${bt('minTirar', b.id, ic('fechar'), 'so liso', 'aria-label="Tirar bloco"')}</div>`;
    return `<div id="min" style="max-width:680px"><h3>Blocos da prova</h3><p class="t2" style="margin:4px 0 12px">O nome e o mínimo de acerto de cada um, em %</p><div id="blocos">${(m.blocos && m.blocos.length ? m.blocos : [{ id: 'b1' }, { id: 'b2' }]).map(bloco).join('')}</div>${bt('minMais', '', `${ic('mais')}Adicionar bloco`, 'liso')}
        <div class="campos" style="margin:20px 0">${`<label>Mínimo na prova toda, em %${n('id="mTotal"', m.total)}</label>`}<label>Não pode zerar<select id="mZerar">${opcoes([['', 'Sem essa regra'], ['todas', 'Nenhuma disciplina'], ...l.map(x => [x, `Só ${C.nomeMateria(x)}`])], m.nao_zerar || '')}</select></label></div>
        <div class="escolhas"><label><input type="checkbox" id="mDesc"${m.desconta_erro ? ' checked' : ''}><span>Questão errada desconta uma certa</span></label></div>
        <h3 style="margin-top:24px">Bloco de cada matéria</h3>${l.map(x => `<label class="l-num"><span>${esc(C.nomeMateria(x))}</span><select data-mb="${x}">${opcoes([['', 'Sem bloco'], ...(m.blocos || []).map(b => [b.id, b.nome])], (m.materias || {})[x] || '')}</select></label>`).join('') || '<p class="t3">Cadastre os pesos primeiro</p>'}<p class="pq t3" style="margin-top:8px">Bloco novo aparece aqui depois de salvar</p>
        <div class="salvar">${bt('minSalvar', c.id, 'Salvar mínimos', 'pri')}</div></div>`;
}
const ligado = (a, c) => v.vinc.has(Number(a.id)) ? v.vinc.get(Number(a.id)) : K.pertence()(a, Number(c.id));
function cobrados(c) {
    const p = K.plano(v.busca).split(/\s+/).filter(Boolean), g = raizes().map(m => { const n = K.plano(m.nome); return [m, assuntosDaMateria(m.id).filter(a => !p.length || p.every(x => (n + ' ' + K.plano(R.nomeCompletoAssunto(a))).includes(x)))]; }).filter(x => x[1].length);
    const conta = (l) => l.filter(a => ligado(a, c)).length; g.sort((x, y) => (conta(y[1]) > 0) - (conta(x[1]) > 0));
    return `<label class="lb" style="max-width:420px;margin-bottom:16px">Buscar<input type="search" data-dig="vBusca" value="${esc(v.busca)}" placeholder="Matéria ou assunto"></label><div id="cobrados">${g.map(([m, l]) => { const id = Number(m.id), n = conta(l), ab = v.abertas.has(id) || (p.length && g.length < 6); return `<div class="mat"><div class="mat-b"><input type="checkbox" data-mu="vMat" value="${id}"${n === l.length ? ' checked' : ''}${n && n < l.length ? ' data-meio="1"' : ''} aria-label="Todos de ${esc(nomeRaiz(m))}"><button type="button" class="abre-m" data-ac="vAbrir" data-v="${id}" aria-expanded="${!!ab}"><i class="seta"></i><span class="nome">${esc(nomeRaiz(m))}<small>${n} de ${l.length} ${pl(l.length, 'assunto', 'assuntos')}</small></span></button></div>${ab ? `<div class="mat-c escolhas col">${l.map(a => `<label><input type="checkbox" data-mu="vAss" value="${a.id}"${ligado(a, c) ? ' checked' : ''}><span>${esc(R.nomeCompletoAssunto(a))}</span></label>`).join('')}</div>` : ''}</div>`; }).join('') || '<p class="vazio">Nada encontrado</p>'}</div>
        ${v.vinc.size ? `<div class="salvar"><p class="pq t2">${v.vinc.size} ${pl(v.vinc.size, 'mudança', 'mudanças')}</p>${bt('vDesistir', '', 'Desistir')}${bt('vSalvar', c.id, 'Salvar', 'pri')}</div>` : ''}`;
}
export const pintarMeio = (el) => el.querySelectorAll('[data-meio]').forEach(i => { i.indeterminate = true; });

// ----- Matérias -----
const valorInc = (a, l) => { const id = Number(a.id); if (v.inc.has(id)) return v.inc.get(id); const x = R.lerIncidencia(a); if (x) return x; const s = sugestao(l); return s.get(id); };
const sugestao = (l) => C.lembrar('sug' + (l[0] || {}).materia_id, () => { const alg = l.some(R.lerIncidencia), val = alg ? l.map(() => Math.max(1, Math.round(R.incidenciaDeQuemFalta(l)))) : R.ajustarPara100(l.map(() => 1)); return new Map(l.map((a, i) => [Number(a.id), val[i]])); });
export function listaMaterias() {
    const q = qtdQuestoes();
    return `<label class="lb" style="max-width:420px;margin-bottom:12px">Buscar<input type="search" data-dig="mBusca" value="${esc(v.buscaM)}"></label><div id="lista-mat">${linhasMat(q)}</div>`;
}
const linhasMat = (q) => raizes().filter(m => K.plano(m.nome).includes(K.plano(v.buscaM).trim())).map(m => { const l = assuntosDaMateria(m.id), n = l.reduce((t, a) => t + (q.get(Number(a.id)) || 0), 0); return `<button type="button" class="l-bib" data-ac="mAbrir" data-v="${m.id}"><span class="n">${esc(nomeRaiz(m))}<small>${num(l.length)} ${pl(l.length, 'assunto', 'assuntos')}${m.data_conclusao_teoria ? `. Teoria concluída em ${dia(m.data_conclusao_teoria)}` : ''}</small></span><span class="q">${num(n)} ${pl(n, 'questão', 'questões')}</span>${ic('prox')}</button>`; }).join('') || '<p class="vazio">Nenhuma matéria encontrada</p>';
export function paginaMateria(id, el) {
    const m = mat(id); if (!m) { el.innerHTML = voltar('mVoltar', 'Matérias') + '<p class="vazio">Esta matéria foi excluída</p>'; return; }
    doDono('m' + id); const l = assuntosDaMateria(id), nb = m.notebook_link || m.caderno_link;
    el.innerHTML = `${voltar('mVoltar', 'Matérias')}<h2 class="tit-g">${esc(nomeRaiz(m))}</h2><p class="t2">${[`${l.length} ${pl(l.length, 'assunto', 'assuntos')}`, m.data_conclusao_teoria ? `teoria concluída em ${dia(m.data_conclusao_teoria)}` : '', nb ? 'com NotebookLM' : 'sem NotebookLM', m.separar_no_ciclo ? 'cada Assunto Geral é uma matéria no Ciclo' : ''].filter(Boolean).join(', ')}</p>
        <div class="fila" style="margin:12px 0 24px">${bt('mDados', id, 'Editar matéria')}${bt('mNovo', id, `${ic('mais')}Cadastrar assuntos`)}${bt('nExcluir', id, 'Excluir', 'perigo liso')}</div>
        <div style="margin-bottom:20px">${abas('mAba', [['assuntos', 'Assuntos'], ['incidencia', 'Incidência']], v.abaM, 'Partes da matéria')}</div>${v.abaM === 'assuntos' ? arvore(id) : incidencia(l)}`;
}
function arvore(id) {
    const q = qtdQuestoes(), de = K.assuntoDoNo(), ver = (pai, nivel) => (K.nos().get(Number(pai)) || []).map((n, i, l) => { const a = de.get(Number(n.id)), t = a ? q.get(Number(a.id)) || 0 : 0; return `<li><div class="no n${nivel}"><div class="t">${a ? `<button type="button" data-ac="assunto" data-v="${a.id}">${esc(n.nome)}</button>` : `<span>${esc(n.nome)}</span>`}<small>${a ? `${num(t)} ${pl(t, 'questão', 'questões')}${R.assuntoAEstudar(a) ? ', a estudar' : ''}` : (K.nos().get(Number(n.id)) || []).length ? '' : 'Sem assunto cadastrado'}</small></div><div class="fila colado">${bt('nMover', n.id + ':-1', ic('subir'), 'so liso', `aria-label="Subir"${i ? '' : ' disabled'}`)}${bt('nMover', n.id + ':1', ic('descer'), 'so liso', `aria-label="Descer"${i < l.length - 1 ? '' : ' disabled'}`)}${bt('nEditar', n.id, ic('editar'), 'so liso', 'aria-label="Nome e lugar"')}${bt('nExcluir', n.id, ic('lixo'), 'so liso perigo', 'aria-label="Excluir"')}</div></div>${nivel < 4 ? `<ul>${ver(n.id, nivel + 1)}</ul>` : ''}</li>`; }).join('');
    return `<p class="pq t3" style="margin-bottom:8px">As setas mudam a posição e refazem a numeração</p><ul class="arvore">${ver(id, 2) || '<li class="vazio">Nenhum assunto cadastrado</li>'}</ul>`;
}
function incidencia(l) {
    if (!l.length) return '<p class="vazio">Nenhum assunto cadastrado</p>';
    return `<div style="max-width:760px"><p class="t2" style="margin-bottom:12px">Quanto cada assunto cai dentro da matéria. Vale para todos os editais, e a soma é 100%</p>${l.map(a => `<label class="l-num"><span>${esc(R.nomeCompletoAssunto(a))}<small>${v.inc.has(Number(a.id)) ? 'Mudou' : !R.lerIncidencia(a) ? 'Valor sugerido' : a.incidencia_origem === 'editada' ? 'Editada por você' : a.incidencia_origem === 'estimada' ? 'Estimada' : 'Passo Estratégico'}</small></span><input type="number" inputmode="numeric" min="1" max="100" step="1" data-dig="inc" data-k="${a.id}" value="${valorInc(a, l)}"></label>`).join('')}<div class="l-num tot"><span>Soma</span><b id="soma">${somaInc(l)}</b></div><div class="salvar">${bt('inc100', l[0].materia_id, 'Ajustar para 100%')}${bt('incSalvar', l[0].materia_id, 'Salvar incidência', 'pri')}</div></div>`;
}
const somaInc = (l) => { const s = l.reduce((t, a) => t + (Number(valorInc(a, l)) || 0), 0); return `<span class="${s === 100 ? 'pos' : 'neg'}">${s}%</span>`; };
export function editarNo(id) {
    const n = mat(id), raiz = K.ehRaiz(n), dentro = new Set(K.descendentes(id));
    const cam = (x) => { const c = []; let y = x; while (y) { c.unshift(y.nome); y = y.parent_id ? mat(y.parent_id) : null; } return c.join(' › '); };
    const pais = D.materias.filter(m => !dentro.has(Number(m.id)) && (Number(m.nivel) || 1) < 4).map(m => [m.id, cam(m)]).sort((a, b) => R.cicloOrdemNatural(a[1], b[1]));
    jan('Nome e lugar', `<label class="lb">Nome<input name="n" value="${esc(n.nome)}" required></label><label class="lb" style="margin-top:16px">Fica dentro de<select name="p">${opcoes([['', 'É uma matéria'], ...pais], raiz ? '' : n.parent_id)}</select></label><p class="pq t3" style="margin-top:8px">Os assuntos, as questões e os erros vão junto</p>`, async (f) => {
        const nome = f.n.value.trim(), pai = f.p.value, mudaPai = String(pai) !== String(raiz ? '' : n.parent_id); if (!nome) return false;
        if (mudaPai && !await K.moverNo(id, pai)) return false;
        if (nome !== n.nome && !await K.renomearNo(id, nome)) return false;
    });
}
export function acoes(nav) {
    const re = nav.re;
    return {
        cVoltar() { nav.ir('concursos'); }, cAbrir(el, b) { v.aba = 'pesos'; nav.ir('concurso:' + b.dataset.v); }, cMover(el, b) { const [i, d] = b.dataset.v.split(':'); return K.moverConcurso(i, Number(d)); }, cAba(el, b) { v.aba = b.dataset.v; re(); },
        cNovo() { jan('Cadastrar concurso', '<label class="lb">Nome<input name="n" required maxlength="80" placeholder="Receita Federal"></label><label class="lb" style="margin-top:16px">Data da prova<input type="date" name="d"></label><p class="pq t3" style="margin-top:8px">Entra fora de foco. Coloque em foco depois de cadastrar pesos e assuntos</p>', async (f) => { const c = await K.novoConcurso(f.n.value, f.d.value); if (!c) return false; v.aba = 'pesos'; nav.ir('concurso:' + c.id); }, null, 'Cadastrar'); },
        cDados(el, b) { const c = conc(b.dataset.v); jan('Nome e data da prova', `<label class="lb">Nome<input name="n" required maxlength="80" value="${esc(c.nome)}"></label><label class="lb" style="margin-top:16px">Data da prova<input type="date" name="d" value="${esc(c.data_prova || '')}"></label><p class="pq t3" style="margin-top:8px">No dia seguinte à prova, o concurso sai do foco sozinho</p>`, (f) => { const n = Object.assign({}, c, { nome: f.n.value.trim() }); if (!n.nome) return false; if (f.d.value) n.data_prova = f.d.value; else delete n.data_prova; return K.aplicar([['concursos', n]], 'Concurso salvo'); }); },
        cFoco(el, b) { return K.focar(conc(b.dataset.v)); },
        cExcluir(el, b) { const c = conc(b.dataset.v); K.confirmar('Excluir concurso', `${c.nome} vai para a lixeira com os pesos, os mínimos e os vínculos. Assuntos e questões continuam.`, 'Excluir', async () => { nav.trocar('concursos'); await K.excluirConcurso(c); }); },
        peso100(el, b) { const c = conc(b.dataset.v), l = comPeso(c).filter(m => pesoAtual(c, m) > 0); if (!l.length) return recado('Preencha os pesos primeiro'); const r = R.ajustarPara100(l.map(m => pesoAtual(c, m))); l.forEach((m, i) => v.pesos.set(m, r[i])); re(); },
        async pesoSalvar(el, b) { const c = conc(b.dataset.v), m = new Map(v.pesos); if ([...m.values()].some(x => !(Number.isInteger(x) && x >= 0))) return recado('Use só números inteiros'); const s = comPeso(c).reduce((t, x) => t + pesoAtual(c, x), 0); v.pesos.clear(); await K.salvarPesos(c, m); if (s && s !== 100) recado(`Os pesos somam ${s}, e não 100`); },
        minMais(el) { el.querySelector('#blocos').insertAdjacentHTML('beforeend', `<div class="l-bl" data-bloco="b${Date.now()}"><input data-nome maxlength="60" placeholder="Nome do bloco" aria-label="Nome do bloco"><input type="number" inputmode="numeric" min="0" max="100" data-min aria-label="Mínimo em %"><span>%</span>${bt('minTirar', '', ic('fechar'), 'so liso', 'aria-label="Tirar bloco"')}</div>`); el.querySelector('#blocos').lastElementChild.querySelector('input').focus(); }, minTirar(el, b) { b.closest('[data-bloco]').remove(); },
        minSalvar(el, b) {
            const c = conc(b.dataset.v), n = (i) => i.value.trim() === '' ? null : Math.round(Number(i.value)), bl = [...el.querySelectorAll('[data-bloco]')].map(x => ({ id: x.dataset.bloco, nome: x.querySelector('[data-nome]').value.trim(), min: n(x.querySelector('[data-min]')) })), total = n(el.querySelector('#mTotal'));
            if (bl.some(x => !x.nome && x.min !== null)) return recado('Dê um nome para cada bloco'); const com = bl.filter(x => x.nome); if (new Set(com.map(x => K.plano(x.nome))).size < com.length) return recado('Há dois blocos com o mesmo nome'); if ([total, ...com.map(x => x.min)].some(x => x !== null && !(x >= 0 && x <= 100))) return recado('Os mínimos vão de 0 a 100');
            const mats = {}; el.querySelectorAll('[data-mb]').forEach(s => { if (com.some(x => x.id === s.value)) mats[s.dataset.mb] = s.value; }); const z = el.querySelector('#mZerar').value, r = Object.assign({}, c);
            if (com.length || total !== null || z) r.minimos = { blocos: com, total, nao_zerar: z, desconta_erro: el.querySelector('#mDesc').checked, materias: mats }; else delete r.minimos;
            const sem = com.length ? comPeso(c).filter(x => !mats[x]).length : 0; return K.aplicar([['concursos', r]], sem ? `Mínimos salvos. ${sem} ${pl(sem, 'matéria está', 'matérias estão')} sem bloco` : 'Mínimos salvos');
        },
        vAbrir(el, b) { const i = Number(b.dataset.v); v.abertas.has(i) ? v.abertas.delete(i) : v.abertas.add(i); re(); }, vDesistir() { v.vinc.clear(); re(); }, async vSalvar(el, b) { const m = new Map(v.vinc); v.vinc.clear(); await K.salvarVinculos(b.dataset.v, m); },
        mVoltar() { nav.ir('materias'); }, mAbrir(el, b) { v.abaM = 'assuntos'; nav.ir('materia:' + b.dataset.v); }, mAba(el, b) { v.abaM = b.dataset.v; re(); }, mNovo(el, b) { nav.ir('novo:' + b.dataset.v); },
        mNova() { jan('Cadastrar matéria', '<label class="lb">Nome<input name="n" required maxlength="120"></label>', async (f) => { const m = await K.novaMateria(f.n.value); if (!m) return false; nav.ir('materia:' + m.id); }, null, 'Cadastrar'); },
        mDados(el, b) { const m = mat(b.dataset.v); jan('Editar matéria', `<label class="lb">Nome<input name="n" required maxlength="120" value="${esc(m.nome)}"></label><label class="lb" style="margin-top:16px">Link do NotebookLM<input type="url" name="l" value="${esc(m.notebook_link || m.caderno_link || '')}" placeholder="https://notebooklm.google.com/..."></label><label class="lb" style="margin-top:16px">Teoria concluída em<input type="date" name="d" value="${esc(m.data_conclusao_teoria || '')}"></label><p class="pq t3" style="margin-top:6px">O sistema preenche quando você conclui o último assunto</p><div class="escolhas" style="margin-top:8px"><label><input type="checkbox" name="s"${m.separar_no_ciclo ? ' checked' : ''}><span>No Ciclo, tratar cada Assunto Geral como uma matéria</span></label></div>`, async (f) => {
            const nome = f.n.value.trim(); if (!nome) return false; if (D.materias.some(x => x.id !== m.id && K.ehRaiz(x) && R.chaveAssunto(x.nome) === R.chaveAssunto(nome))) { recado('Já existe uma matéria com esse nome'); return false; }
            const r = Object.assign({}, m, { nome, notebook_link: f.l.value.trim(), caderno_link: f.l.value.trim(), data_conclusao_teoria: f.d.value || null }); if (f.s.checked) r.separar_no_ciclo = true; else delete r.separar_no_ciclo; await K.aplicar([['materias', r]], 'Matéria salva');
        }); },
        nMover(el, b) { const [i, d] = b.dataset.v.split(':'); return K.ordenarNo(Number(i), Number(d)); }, nEditar(el, b) { editarNo(Number(b.dataset.v)); },
        nExcluir(el, b) { const n = mat(b.dataset.v), l = K.assuntosDo(n.id), c = K.contaDo(l); K.confirmar(`Excluir ${n.nome}`, l.length ? `Vão para a lixeira ${l.length} ${pl(l.length, 'assunto', 'assuntos')}, ${num(c.questoes)} ${pl(c.questoes, 'questão', 'questões')}, ${num(c.erros)} ${pl(c.erros, 'erro', 'erros')} do Caderno e ${c.resumos} ${pl(c.resumos, 'resumo', 'resumos')}. Dá para restaurar por ${K.DIAS_LIXEIRA} dias.` : 'Está sem assuntos. Vai para a lixeira.', 'Excluir', async () => { if (K.ehRaiz(n)) nav.trocar('materias'); await K.excluirNo(n.id); }); },
        inc100(el, b) { const l = assuntosDaMateria(b.dataset.v), r = R.ajustarPara100(l.map(a => Number(valorInc(a, l)) || 0)); l.forEach((a, i) => { if (r[i] !== R.lerIncidencia(a)) v.inc.set(Number(a.id), r[i]); }); re(); },
        async incSalvar(el, b) {
            const l = assuntosDaMateria(b.dataset.v), val = l.map(a => Number(valorInc(a, l))), s = val.reduce((t, x) => t + x, 0); if (val.some(x => !(Number.isInteger(x) && x >= 1 && x <= 100))) return recado('Use números inteiros de 1 a 100'); if (s !== 100) return recado(`A soma está em ${s}%. Ajuste para 100% antes de salvar`);
            const ops = l.map((a, i) => val[i] === R.lerIncidencia(a) ? null : ['assuntos', Object.assign({}, a, { incidencia: val[i], incidencia_origem: v.inc.has(Number(a.id)) ? 'editada' : 'estimada' })]).filter(Boolean); if (!ops.length) return recado('Nada mudou'); v.inc.clear(); await K.aplicar(ops, 'Incidência salva');
        }
    };
}
export const mudancas = (nav) => ({
    pesoMais(el, s) { if (s.value) { v.pesos.set(Number(s.value), 0); nav.re(); } },
    vAss(el, s) { const a = ass(s.value), c = conc(nav.id()); if (K.pertence()(a, Number(c.id)) === s.checked) v.vinc.delete(Number(a.id)); else v.vinc.set(Number(a.id), s.checked); nav.re(); },
    vMat(el, s) { const c = conc(nav.id()), p = K.plano(v.busca).split(/\s+/).filter(Boolean), n = K.plano(mat(s.value).nome); assuntosDaMateria(s.value).filter(a => !p.length || p.every(x => (n + ' ' + K.plano(R.nomeCompletoAssunto(a))).includes(x))).forEach(a => { if (K.pertence()(a, Number(c.id)) === s.checked) v.vinc.delete(Number(a.id)); else v.vinc.set(Number(a.id), s.checked); }); nav.re(); }
});
export const digitar = {
    peso(el, i, nav) { v.pesos.set(Number(i.dataset.k), Number(i.value) || 0); el.querySelector('#soma').innerHTML = soma(conc(nav.id())); },
    inc(el, i, nav) { v.inc.set(Number(i.dataset.k), Number(i.value) || 0); el.querySelector('#soma').innerHTML = somaInc(assuntosDaMateria(nav.id())); },
    vBusca(el, i, nav) { v.busca = i.value; const d = document.createElement('div'); d.innerHTML = cobrados(conc(nav.id())); el.querySelector('#cobrados').innerHTML = d.querySelector('#cobrados').innerHTML; pintarMeio(el); },
    mBusca(el, i) { v.buscaM = i.value; el.querySelector('#lista-mat').innerHTML = linhasMat(qtdQuestoes()); }
};
