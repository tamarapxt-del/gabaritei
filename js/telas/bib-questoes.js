// Biblioteca: questões cadastradas, mudança em lote, cadastro avulso e importação com prévia
import { D } from '../dados.js';
import * as C from '../calculos.js';
import * as Q from '../questao.js';
import * as K from '../cadastro.js';
import * as P from '../prompts.js';
import * as R from '../regras-base.js';
import { escolherAssuntos, rotuloAssunto } from '../assuntos.js';
import { ass, bt, jan, voltar, raizes, nomeRaiz } from './bib-assuntos.js';
import { esc, pl, num, dia, ic, opcoes, recado, abas } from '../ui.js';

const f0 = () => ({ mat: '', ass: '', banca: '', cargo: '', ano: '', data: '', sit: '', busca: '' });
const v = { f: f0(), lim: 25, sel: new Set(), abertas: new Set(), imp: null, nova: null };
const SIT = [['', 'Todas'], ['avaliar', 'Para avaliar'], ['nunca', 'Nunca feitas'], ['erradas', 'Erradas na última vez'], ['inteiras', 'Alternativas não reconhecidas'], ['repetidas', 'Repetidas']];
const semTags = (t) => String(t || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const trecho = (q) => semTags(q.enunciado).slice(0, 190);
const cadastro = (q) => String(q.data_cadastro || q.created_at || '').slice(0, 10);
const TESTE = { avaliar: q => q.marcada_corrigir, nunca: q => !['Correta', 'Certa', 'Errada'].includes(q.status), erradas: q => q.status === 'Errada', inteiras: q => !Q.separar(q).tipo, repetidas: q => (K.chaves().get(K.chaveQ(q.enunciado)) || []).length > 1 };
function filtradas(menos) {
    const f = v.f, b = K.plano(f.busca).trim();
    return D.questoes.filter(q => (!f.ass ? !f.mat || Number((ass(q.assunto_id) || {}).materia_id) === Number(f.mat) : Number(q.assunto_id) === Number(f.ass)) && (menos === 'banca' || !f.banca || (q.banca || '') === f.banca) && (menos === 'cargo' || !f.cargo || (q.cargo || '') === f.cargo) && (menos === 'ano' || !f.ano || String(q.ano || '') === f.ano) && (menos === 'data' || !f.data || cadastro(q) === f.data) && (!f.sit || TESTE[f.sit](q)) && (!b || K.plano(q.enunciado).includes(b) || String(q.id) === b));
}
const ordenar = (l) => v.f.sit === 'repetidas' ? l.slice().sort((a, b) => K.chaveQ(a.enunciado).localeCompare(K.chaveQ(b.enunciado)) || a.id - b.id) : v.f.sit === 'avaliar' ? l.slice().sort((a, b) => String(a.data_marcada_corrigir || '').localeCompare(String(b.data_marcada_corrigir || ''))) : l.slice().sort((a, b) => b.id - a.id);
const valores = (campo, ler) => { const m = new Map(); filtradas(campo).forEach(q => { const x = ler(q); if (x) m.set(x, (m.get(x) || 0) + 1); }); return [...m]; };
export const paraAvaliar = () => C.lembrar('avaliarB', () => D.questoes.filter(q => q.marcada_corrigir).length);
export function filtros() {
    const f = v.f, sel = (k, t, l) => `<label class="lb">${t}<select data-mu="qF" data-k="${k}"><option value="">Todos</option>${opcoes(l.some(([x]) => x === f[k]) || !f[k] ? l : [[f[k], f[k]], ...l], f[k])}</select></label>`, n = (l) => l.map(([x, q]) => [x, `${x} (${num(q)})`]);
    const as = D.assuntos.filter(a => Number(a.materia_id) === Number(f.mat)).sort((a, b) => R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b)));
    return `<div class="filtros-g"><label class="lb">Buscar no enunciado<input type="search" data-dig="qBusca" value="${esc(f.busca)}"></label>${sel('mat', 'Matéria', raizes().map(m => [String(m.id), nomeRaiz(m)]))}${f.mat ? sel('ass', 'Assunto', as.map(a => [String(a.id), R.nomeCompletoAssunto(a)])) : ''}${sel('sit', 'Situação', SIT.slice(1))}${sel('banca', 'Banca', n(valores('banca', q => q.banca || '').sort((a, b) => b[1] - a[1])))}${sel('cargo', 'Órgão ou cargo', n(valores('cargo', q => q.cargo || '').sort((a, b) => b[1] - a[1]).slice(0, 400)))}${sel('ano', 'Ano', n(valores('ano', q => String(q.ano || '')).sort((a, b) => b[0].localeCompare(a[0]))))}${sel('data', 'Cadastrada em', valores('data', cadastro).sort((a, b) => b[0].localeCompare(a[0])).map(([x, q]) => [x, `${dia(x)} (${num(q)})`]))}</div>${Object.values(f).some(Boolean) ? `<div class="fila" style="margin-top:8px">${bt('qLimpar', '', 'Limpar filtros', 'mini liso')}</div>` : ''}`;
}
const linha = (q) => {
    const ab = v.abertas.has(q.id), a = ass(q.assunto_id);
    return `<div class="l-q"><label class="cx-q"><input type="checkbox" data-mu="qSel" value="${q.id}"${v.sel.has(q.id) ? ' checked' : ''} aria-label="Selecionar questão ${q.id}"></label><div><button type="button" class="abre" data-ac="qAbrir" data-v="${q.id}" aria-expanded="${ab}"><span>${esc(trecho(q))}</span><small>${[Q.selo(q), a ? esc(C.nomeAssunto(a)) : 'Assunto excluído', q.marcada_corrigir ? `<span class="neg">Para avaliar${q.data_marcada_corrigir ? ' desde ' + dia(R.diaLocal(q.data_marcada_corrigir)) : ''}</span>` : ''].filter(Boolean).join(' · ')}</small></button>
        ${q.marcada_corrigir && q.nota_corrigir ? `<p class="pq">O que parece errado: ${esc(q.nota_corrigir)}</p>` : ''}${ab ? `<div class="q-ab"><div class="cont">${Q.limpo(q.enunciado)}</div><p><strong>Gabarito: ${esc(semTags(q.gabarito))}</strong></p>${q.comentarios ? `<div class="cont coment">${Q.limpo(q.comentarios)}</div>` : ''}<div class="fila">${bt('qEditar', q.id, 'Editar')}${q.marcada_corrigir ? bt('qResolver', q.id, 'Já corrigi') : ''}${bt('qExcluir', q.id, 'Excluir', 'perigo liso')}</div></div>` : ''}</div></div>`;
};
export function lista() {
    const l = ordenar(filtradas()), vis = l.slice(0, v.lim), ids = new Set(l.map(q => q.id)); [...v.sel].forEach(i => { if (!C.porId('questoes').has(Number(i))) v.sel.delete(i); });
    const n = v.sel.size, todas = l.length > 0 && l.every(q => v.sel.has(q.id)); v.visiveis = ids;
    return `<div class="barra-q"><label class="cx-q"><input type="checkbox" data-mu="qTodas"${todas ? ' checked' : ''}${l.length ? '' : ' disabled'}><span>${n ? `${num(n)} ${pl(n, 'selecionada', 'selecionadas')}` : `${num(l.length)} ${pl(l.length, 'questão', 'questões')}`}</span></label>${n ? `<div class="fila">${bt('qLote', 'assunto', 'Mudar assunto', 'mini')}${bt('qLote', 'banca', 'Banca', 'mini')}${bt('qLote', 'cargo', 'Órgão ou cargo', 'mini')}${bt('qLote', 'ano', 'Ano', 'mini')}${bt('qExcluir', '', 'Excluir', 'mini perigo liso')}${bt('qSoltar', '', 'Soltar', 'mini liso')}</div>` : ''}</div>${vis.map(linha).join('') || '<p class="vazio">Nenhuma questão com esses filtros</p>'}${l.length > v.lim ? `<div class="fila" style="margin-top:16px">${bt('qMais', '', `Mostrar mais ${Math.min(50, l.length - v.lim)}`)}</div>` : ''}`;
}
export const filtrarPor = (id) => { const a = ass(id); v.f = f0(); v.sel.clear(); v.lim = 25; if (a) Object.assign(v.f, { mat: String(a.materia_id), ass: String(a.id) }); };
export const filtrarAvaliar = () => { v.f = Object.assign(f0(), { sit: 'avaliar' }); v.lim = 25; };

// ----- Cadastro avulso -----
export function formNova(el) {
    const n = v.nova = v.nova || { ass: [], enunciado: '', gabarito: '', banca: '', cargo: '', ano: '', comentarios: '' }, c = (k, t, x = '') => `<label>${t}<input data-dig="uCampo" data-k="${k}" value="${esc(n[k])}" ${x}></label>`;
    el.innerHTML = `${voltar('qVoltar', 'Questões')}<h2>Cadastrar uma questão</h2><div class="campos" style="max-width:820px;margin-top:20px"><div class="todo"><p class="pq t2" style="margin-bottom:6px">Assunto</p><div id="uAss"></div></div><label class="todo">Enunciado e alternativas<textarea rows="10" data-dig="uCampo" data-k="enunciado" placeholder="(FGV / SEFAZ / 2026)&#10;&#10;Texto da questão&#10;&#10;A) Primeira&#10;B) Segunda">${esc(n.enunciado)}</textarea></label>${c('gabarito', 'Gabarito', 'placeholder="Letra B ou Certo"')}${c('banca', 'Banca', 'placeholder="Em branco, é lida do cabeçalho"')}${c('cargo', 'Órgão ou cargo')}${c('ano', 'Ano', 'inputmode="numeric"')}<label class="todo">Comentários<textarea rows="5" data-dig="uCampo" data-k="comentarios">${esc(n.comentarios)}</textarea></label></div><p class="pq" id="uLida" style="margin-top:12px"></p><div class="fila" style="margin-top:12px">${bt('uSalvar', '', 'Cadastrar questão', 'pri')}</div>`;
    n.ler = escolherAssuntos(el.querySelector('#uAss'), n.ass); lida(el);
}
function lida(el) { const n = v.nova, p = el.querySelector('#uLida'); if (!n.enunciado.trim() || !n.gabarito.trim()) { p.textContent = ''; return; } const s = Q.separar({ id: 'u' + Math.random(), enunciado: n.enunciado, gabarito: n.gabarito }); p.className = 'pq ' + (s.tipo ? 'pos' : 'neg'); p.textContent = s.tipo === 'me' ? `${s.alts.length} alternativas reconhecidas, resposta ${s.certa}` : s.tipo === 'ce' ? 'Certo ou errado' : s.motivo === 'gabarito' ? 'O gabarito não foi reconhecido' : 'As alternativas não foram reconhecidas. A questão vai aparecer inteira'; }

// ----- Importação -----
const novaImp = (modo = 'assunto', a = []) => ({ modo, ass: a, texto: '', arquivos: [], banca: '', cargo: '', ano: '', trocar: false, itens: null, so: '', lim: 30, destinos: new Map() });
export function comecarImp(id) { if (id !== undefined || !v.imp || v.imp.feito) v.imp = novaImp('assunto', id ? [Number(id)] : []); }
export const pronto = () => !!v.imp;
export function formImportar(el) {
    const m = v.imp; if (m.feito) { el.innerHTML = `${voltar('qVoltar', 'Questões')}<div class="fim"><h2>${num(m.feito.n)} ${pl(m.feito.n, 'questão importada', 'questões importadas')}</h2><p class="t2">${m.feito.nota}</p><div class="fila">${m.feito.ass ? bt('assunto', m.feito.ass, 'Abrir o assunto', 'pri') : bt('qVoltar', '', 'Ver questões', 'pri')}${bt('iOutra', '', 'Importar mais')}</div></div>`; return; }
    if (m.itens) return previa(el);
    const prova = m.modo === 'prova';
    el.innerHTML = `${voltar('qVoltar', 'Questões')}<h2>Importar questões</h2><div class="sessao" style="margin-top:20px"><section><div style="margin-bottom:20px">${abas('iModo', [['assunto', 'De um assunto'], ['prova', 'De uma prova']], m.modo, 'Origem das questões')}</div>
        <div class="campos">${prova ? `<p class="todo t2">Cada questão traz a matéria e o assunto dela. Preencha os campos abaixo só se valerem para a prova inteira</p>${[['banca', 'Banca'], ['cargo', 'Órgão ou cargo'], ['ano', 'Ano']].map(([k, t]) => `<label>${t}<input data-dig="iCampo" data-k="${k}" value="${esc(m[k])}"></label>`).join('')}` : '<div class="todo"><p class="pq t2" style="margin-bottom:6px">Assunto das questões</p><div id="iAss"></div></div>'}
        <label class="todo">Arquivos JSON<input type="file" accept=".json,application/json,text/plain" multiple data-mu="iArq"></label>${m.arquivos.length ? `<p class="todo pq">${m.arquivos.map(a => esc(a.nome)).join(', ')} ${bt('iTirar', '', 'Tirar arquivos', 'mini liso')}</p>` : ''}
        <label class="todo">Ou cole o texto aqui<textarea rows="8" data-dig="iCampo" data-k="texto" spellcheck="false" placeholder='[{ "enunciado": "...", "alternativas": ["...", "..."], "gabarito": "Letra B." }]'>${esc(m.texto)}</textarea></label></div>
        ${prova ? '' : `<div class="escolhas" style="margin-top:12px"><label><input type="checkbox" data-mu="iTrocar"${m.trocar ? ' checked' : ''}><span>Trocar as questões atuais deste assunto pelas novas</span></label></div>`}
        <div class="fila" style="margin-top:20px">${bt('iVer', '', 'Ver prévia', 'pri')}</div></section>
        <aside class="lateral"><h3>Prompt para gerar o JSON</h3><p class="pq t2">Cole no Claude, no Gemini ou no ChatGPT, junto com o PDF da aula</p><div class="fila">${bt('iCopiar', prova ? 'prova' : '', 'Copiar prompt', 'pri')}${bt('iPrompt', '', 'Ver e editar')}</div><hr><p class="pq t3">O formato antigo, com as alternativas dentro do enunciado, também é aceito</p></aside></div>`;
    if (!prova) m.ler = escolherAssuntos(el.querySelector('#iAss'), m.ass);
}
const guardarAss = () => { const m = v.imp; if (m && m.ler && m.modo === 'assunto') m.ass = m.ler(); };
const origem = (i) => `${i.materia}|${i.niveis.join(' › ')}`;
const destino = (i) => i.destino !== undefined ? i.destino : v.imp.destinos.get(origem(i));
function estadoDe(i) {
    const m = v.imp, s = Q.separar({ id: i.k, enunciado: i.q.enunciado, gabarito: i.q.gabarito });
    if (!i.q.enunciado || !i.q.gabarito) return ['falta', i.q.enunciado ? 'Sem gabarito' : 'Sem enunciado'];
    if (/anulad/i.test(i.q.gabarito)) return ['falta', 'Anulada'];
    if (i.rep) return ['rep', i.rep];
    if (i.vazias) return ['dif', 'Alternativa vazia'];
    return s.tipo ? ['ok', s.tipo === 'me' ? `${s.alts.length} alternativas, resposta ${s.certa}` : `Certo ou errado, resposta ${s.certa === 'C' ? 'Certo' : 'Errado'}`] : ['dif', s.motivo === 'gabarito' ? 'Gabarito não reconhecido' : 'Alternativas não reconhecidas, vai aparecer inteira'];
}
function conferir() {
    const m = v.imp, vistos = new Set(), alvo = m.modo === 'assunto' ? m.ass[0] : null;
    m.itens.forEach(i => {
        const k = K.chaveQ(i.q.enunciado), ja = (K.chaves().get(k) || []).filter(q => !(m.trocar && Number(q.assunto_id) === Number(alvo))); i.rep = '';
        if (k && vistos.has(k)) i.rep = 'Repetida no arquivo'; else if (ja.length) i.rep = `Já cadastrada em ${C.nomeAssunto(ass(ja[0].assunto_id))}`; vistos.add(k);
        i.est = estadoDe(i); if (i.marca === undefined) i.marca = i.est[0] === 'ok' || i.est[0] === 'dif'; if (i.est[0] === 'falta') i.marca = false;
    });
}
function previa(el) {
    const m = v.imp, c = { ok: 0, dif: 0, rep: 0, falta: 0 }; m.itens.forEach(i => c[i.est[0]]++);
    const marc = m.itens.filter(i => i.marca), l = m.itens.filter(i => !m.so || i.est[0] === m.so), prova = m.modo === 'prova', sem = prova ? marc.filter(i => !destino(i)) : [], grupos = new Map();
    if (prova) m.itens.forEach(i => { const o = origem(i); grupos.set(o, (grupos.get(o) || 0) + 1); });
    const rotD = (d) => !d ? '<span class="neg">Escolha o assunto</span>' : d.novo ? `Novo assunto em A estudar: ${esc([d.novo.materia, ...d.novo.niveis].join(' › '))}` : esc(rotuloAssunto(ass(d.id)));
    const atual = m.trocar ? D.questoes.filter(q => Number(q.assunto_id) === Number(m.ass[0])).length : 0;
    el.innerHTML = `${voltar('iVoltar', 'Mudar arquivos')}<h2>Prévia da importação</h2><p class="t2" style="margin:4px 0 16px">${prova ? 'Confira o assunto de cada grupo' : esc(rotuloAssunto(ass(m.ass[0])))}. Nada foi gravado ainda</p>${m.trocar ? `<p class="faixa neg">As ${num(atual)} questões atuais deste assunto vão para a lixeira</p>` : ''}
        ${prova ? `<section style="margin-bottom:28px"><h3>Assuntos do arquivo</h3>${[...grupos].map(([o, n], k) => `<div class="tab" style="align-items:center"><span>${esc(o.replace(/^\|/, '').replace('|', ': ') || 'Sem assunto no arquivo')} (${n})<small class="bl">${rotD(m.destinos.get(o))}</small></span>${bt('iDestino', k, 'Trocar', 'mini')}</div>`).join('')}</section>` : ''}
        <div class="quebra" style="margin-bottom:8px">${abas('iSo', [['', `Todas (${m.itens.length})`], ['ok', `Certas (${c.ok})`], ['dif', `Conferir (${c.dif})`], ['rep', `Repetidas (${c.rep})`], ['falta', `Incompletas (${c.falta})`]], m.so, 'Mostrar')}</div>
        <div class="escolhas"><label><input type="checkbox" data-mu="iTodas"${l.length && l.every(i => i.marca || i.est[0] === 'falta') ? ' checked' : ''}><span>Marcar todas desta lista</span></label></div>
        ${l.slice(0, m.lim).map(i => `<div class="l-q"><label class="cx-q"><input type="checkbox" data-mu="iSel" value="${i.k}"${i.marca ? ' checked' : ''}${i.est[0] === 'falta' ? ' disabled' : ''} aria-label="Importar esta questão"></label><div><button type="button" class="abre" data-ac="iAbrir" data-v="${i.k}" aria-expanded="${!!i.aberta}"><span>${esc(trecho(i.q) || 'Sem enunciado')}</span><small>${[Q.selo(i.q), `<span class="${{ ok: 'pos', dif: 'neg', rep: '', falta: 'neg' }[i.est[0]]}">${esc(i.est[1])}</span>`, prova && i.destino ? rotD(i.destino) : ''].filter(Boolean).join(' · ')}</small></button>${i.aberta ? `<div class="q-ab">${Q.desenhar(Object.assign(Q.novoItem({ id: 0 }), { ver: true, res: 'Correto', cad: true }), Object.assign({ id: i.k }, i.q), { prova: true }).replace(/<details[\s\S]*?<\/details>/, '').replace(/<div class="fila marcar"[\s\S]*?<\/div>/, '').replace(/<div class="fila"><strong[\s\S]*?<\/div>/, '').replace(/<div class="fila">(?:(?!<\/div>)[\s\S])*data-q="insight"[\s\S]*?<\/div>/, '')}<div class="fila">${bt('iEditar', i.k, 'Editar')}${prova ? bt('iUm', i.k, 'Mudar assunto') : ''}</div></div>` : ''}</div></div>`).join('') || '<p class="vazio">Nenhuma questão aqui</p>'}${l.length > m.lim ? bt('iMais', '', `Mostrar mais ${Math.min(50, l.length - m.lim)}`) : ''}
        <div class="salvar">${sem.length ? `<p class="neg pq">${sem.length} ${pl(sem.length, 'questão está', 'questões estão')} sem assunto</p>` : ''}${bt('iGravar', '', `Importar ${num(marc.length)} ${pl(marc.length, 'questão', 'questões')}`, 'pri', marc.length && !sem.length ? '' : 'disabled')}</div>`;
}
function escolherDestino(i, aoEscolher) {
    let ler; const [n1 = '', ...r] = i.niveis;
    jan('Assunto das questões', `<div id="dAss"></div><details style="margin-top:12px"><summary class="bt liso">Cadastrar assunto novo</summary><div class="campos" style="margin-top:8px"><label>Matéria<input name="m" list="dMat" value="${esc(i.materia)}"><datalist id="dMat">${raizes().map(m => `<option value="${esc(nomeRaiz(m))}">`).join('')}</datalist></label><label>Assunto Geral<input name="a1" value="${esc(n1)}"></label><label>Assunto Específico<input name="a2" value="${esc(r[0] || '')}"></label><label>Subassunto<input name="a3" value="${esc(r[1] || '')}"></label></div></details>`, (f, c) => {
        const l = ler(); if (l.length > 1) { recado('Escolha um assunto só'); return false; } if (l.length) return void aoEscolher({ id: l[0] });
        const niveis = [f.a1.value, f.a2.value, f.a3.value].map(x => x.trim()).filter(Boolean); if (!c.querySelector('details').open || !f.m.value.trim() || !f.a1.value.trim()) { recado('Escolha um assunto ou preencha o novo'); return false; }
        aoEscolher({ novo: { materia: f.m.value.trim(), niveis } });
    }, (c) => { ler = escolherAssuntos(c.querySelector('#dAss'), []); }, 'Usar este');
}
const SOLTO = { assunto: 'Assunto', banca: 'Banca', cargo: 'Órgão ou cargo', ano: 'Ano' };
export function acoes(nav) {
    const re = nav.re, im = (k) => v.imp.itens.find(i => String(i.k) === String(k)), q1 = (b) => C.porId('questoes').get(Number(b.dataset.v));
    const copiar = async (t) => { try { await navigator.clipboard.writeText(t); recado('Prompt copiado'); } catch (e) { recado('Não consegui copiar. Abra Ver e editar e copie de lá'); } };
    return {
        qLimpar() { v.f = f0(); v.lim = 25; re(); }, qMais() { v.lim += 50; nav.lista(); }, qSoltar() { v.sel.clear(); nav.lista(); }, qVoltar() { nav.ir('questoes'); },
        qAbrir(el, b) { const i = Number(b.dataset.v); v.abertas.has(i) ? v.abertas.delete(i) : v.abertas.add(i); nav.lista(); },
        qEditar(el, b) { Q.editar(q1(b), re); }, qResolver(el, b) { return K.editar('questoes', q1(b), { marcada_corrigir: false, nota_corrigir: '', data_resolvida_corrigir: new Date().toISOString() }, 'Resolvida. Volta para o sorteio e os simulados'); },
        qExcluir(el, b) { const ids = b.dataset.v ? [Number(b.dataset.v)] : [...v.sel]; K.confirmar('Excluir questões', `${num(ids.length)} ${pl(ids.length, 'questão vai', 'questões vão')} para a lixeira, com o registro no Caderno de Erros. O histórico de acertos continua.`, 'Excluir', async () => { v.sel.clear(); await K.excluirQuestoes(ids); }); },
        qLote(el, b) {
            const c = b.dataset.v, ids = [...v.sel], n = ids.length, fim = `${SOLTO[c]} de ${num(n)} ${pl(n, 'questão', 'questões')} ${c === 'banca' ? 'alterada' : 'alterado'}`; let ler;
            if (c === 'assunto') return jan(`Mudar o assunto de ${num(n)} ${pl(n, 'questão', 'questões')}`, '<div id="lo"></div>', async () => { const l = ler(); if (l.length !== 1) { recado('Escolha um assunto'); return false; } v.sel.clear(); await K.mudarQuestoes(ids, { assunto_id: l[0] }, fim); }, (x) => { ler = escolherAssuntos(x.querySelector('#lo'), []); });
            jan(`Mudar ${SOLTO[c].toLowerCase()} de ${num(n)} ${pl(n, 'questão', 'questões')}`, `<label class="lb">${SOLTO[c]}<input name="x" list="lol" required ${c === 'ano' ? 'inputmode="numeric" maxlength="4"' : ''}><datalist id="lol">${c === 'ano' ? '' : [...new Set(D.questoes.map(q => q[c]).filter(Boolean))].sort().slice(0, 500).map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>`, async (f) => { const x = f.x.value.trim(); if (!x) return false; v.sel.clear(); await K.mudarQuestoes(ids, { [c]: x }, fim); });
        },
        async uSalvar(el) {
            const n = v.nova; n.ass = n.ler(); if (n.ass.length !== 1) return recado('Escolha um assunto'); if (!n.enunciado.trim() || !n.gabarito.trim()) return recado('Preencha o enunciado e o gabarito');
            const i = K.lerItem(n), ja = (K.chaves().get(K.chaveQ(i.q.enunciado)) || [])[0]; if (ja) return recado(`Esta questão já está em ${C.nomeAssunto(ass(ja.assunto_id))}`);
            await K.aplicar([['questoes', registro(i.q, ass(n.ass[0]))]], 'Questão cadastrada'); v.nova = { ass: n.ass, enunciado: '', gabarito: '', banca: '', cargo: '', ano: '', comentarios: '' }; re(); window.scrollTo(0, 0);
        },
        iModo(el, b) { guardarAss(); v.imp.modo = b.dataset.v; v.imp.trocar = false; re(); }, iTirar() { guardarAss(); v.imp.arquivos = []; re(); }, iOutra() { v.imp = null; comecarImp(); re(); }, iVoltar() { v.imp.itens = null; re(); },
        iCopiar(el, b) { return copiar(P.promptQuestoes() + (b.dataset.v ? P.PROMPT_PROVA : '')); },
        iPrompt() { jan('Prompt para gerar o JSON', `<textarea name="t" class="codigo" rows="16" aria-label="Texto do prompt">${esc(P.promptQuestoes())}</textarea><div class="fila" style="margin-top:12px"><button type="button" class="bt liso" id="orig">Voltar ao original</button></div>`, async (f) => { await P.guardarPrompt(f.t.value.trim()); recado('Prompt salvo'); }, (c) => { c.querySelector('#orig').onclick = () => { c.querySelector('textarea').value = P.PROMPT_QUESTOES; }; }); },
        iVer() {
            guardarAss(); const m = v.imp; if (m.modo === 'assunto' && m.ass.length !== 1) return recado(m.ass.length ? 'Escolha um assunto só' : 'Escolha o assunto das questões');
            const brutos = [], erros = []; [...m.arquivos, ...(m.texto.trim() ? [{ nome: 'texto colado', texto: m.texto }] : [])].forEach(a => { try { brutos.push(...K.textoJson(a.texto)); } catch (e) { erros.push(a.nome); } });
            if (erros.length) return recado(`O JSON está com erro em: ${erros.join(', ')}. Peça para gerar de novo`); if (!brutos.length) return recado('Escolha um arquivo ou cole o texto');
            m.itens = brutos.map(K.lerItem).filter(Boolean).map((i, k) => Object.assign(i, { k: 'i' + k + '_' + Math.random().toString(36).slice(2, 7) })); if (!m.itens.length) { m.itens = null; return recado('Nenhuma questão encontrada neste texto'); }
            if (m.modo === 'prova') { m.itens.forEach(i => { ['banca', 'cargo', 'ano'].forEach(c => { if (m[c].trim()) i.q[c] = m[c].trim(); }); }); m.destinos = new Map(); m.itens.forEach(i => { const o = origem(i); if (m.destinos.has(o)) return; const a = K.acharAssunto(i.materia, i.niveis); m.destinos.set(o, a ? { id: a.id } : i.materia && i.niveis.length ? { novo: { materia: i.materia, niveis: i.niveis } } : null); }); }
            m.so = ''; m.lim = 30; conferir(); re(); window.scrollTo(0, 0);
        },
        iSo(el, b) { v.imp.so = b.dataset.v; v.imp.lim = 30; re(); }, iMais() { v.imp.lim += 50; re(); }, iAbrir(el, b) { const i = im(b.dataset.v); i.aberta = !i.aberta; re(); },
        iDestino(el, b) { const m = v.imp, o = [...new Set(m.itens.map(origem))][Number(b.dataset.v)], i = m.itens.find(x => origem(x) === o); escolherDestino(i, (d) => { m.destinos.set(o, d); re(); }); },
        iUm(el, b) { const i = im(b.dataset.v); escolherDestino(i, (d) => { i.destino = d; re(); }); },
        iEditar(el, b) { const i = im(b.dataset.v), c = (k, t) => `<label>${t}<input name="${k}" value="${esc(i.q[k] || '')}"></label>`; jan('Editar questão', `<div class="campos"><label class="todo">Enunciado e alternativas<textarea name="enunciado" rows="10">${esc(i.q.enunciado)}</textarea></label>${c('gabarito', 'Gabarito')}${c('banca', 'Banca')}${c('cargo', 'Órgão ou cargo')}${c('ano', 'Ano')}<label class="todo">Comentários<textarea name="comentarios" rows="6">${esc(i.q.comentarios || '')}</textarea></label></div>`, (f) => { ['enunciado', 'gabarito', 'banca', 'cargo', 'ano', 'comentarios'].forEach(k => { i.q[k] = f[k].value.trim(); }); i.vazias = 0; i.k += '_'; i.marca = undefined; conferir(); re(); }); },
        async iGravar(el, b) {
            b.disabled = true; const m = v.imp, marc = m.itens.filter(i => i.marca);
            if (m.modo === 'assunto') {
                const a = ass(m.ass[0]), novas = marc.map(i => ['questoes', registro(i.q, a)]);
                if (m.trocar) { const velhas = D.questoes.filter(q => Number(q.assunto_id) === Number(a.id)), s = new Set(velhas.map(q => Number(q.id))); await K.apagar(`Questões antigas de ${C.nomeAssunto(a)}`, [...velhas.map(q => ['questoes', q]), ...D.caderno_erros.filter(e => s.has(Number(e.questao_id))).map(e => ['caderno_erros', e])], `${novas.length} ${pl(novas.length, 'questão importada', 'questões importadas')}`, novas); }
                else await K.aplicar(novas, `${novas.length} ${pl(novas.length, 'questão importada', 'questões importadas')}`);
                v.imp.feito = { n: novas.length, ass: a.id, nota: `Em ${esc(rotuloAssunto(a))}${m.trocar ? '. As antigas estão na lixeira' : ''}` };
            } else {
                const novos = new Map(); marc.forEach(i => { const d = destino(i); if (d.novo) { const k = [d.novo.materia, ...d.novo.niveis].map(R.chaveAssunto).join('|'); if (!novos.has(k)) novos.set(k, { materia_id: 0, nova_materia: d.novo.materia, niveis: d.novo.niveis, links: [], novosVinculos: [] }); d.k = k; } });
                await K.criarAssuntos([...novos.values()], false, null, () => marc.map(i => { const d = destino(i), a = d.novo ? { id: novos.get(d.k).criado, materia_id: novos.get(d.k).materia_id } : ass(d.id); return ['questoes', registro(i.q, a)]; }), `${marc.length} ${pl(marc.length, 'questão importada', 'questões importadas')}`);
                v.imp.feito = { n: marc.length, nota: novos.size ? `${novos.size} ${pl(novos.size, 'assunto novo entrou', 'assuntos novos entraram')} em A estudar. Ligue aos editais na página do assunto` : 'Todas em assuntos que já existiam' };
            }
            re(); window.scrollTo(0, 0);
        }
    };
}
const registro = (q, a) => ({ assunto_id: Number(a.id), materia_id: Number(a.materia_id), banca: q.banca || '', cargo: q.cargo || '', ano: String(q.ano || ''), enunciado: q.enunciado, gabarito: q.gabarito, comentarios: q.comentarios || '', resposta_usuario: '', status: 'Nao Feita', data_cadastro: C.getTodayStr(), created_at: new Date().toISOString() });
export function mudancas(nav) {
    return {
        qF(el, s) { v.f[s.dataset.k] = s.value; if (s.dataset.k === 'mat') v.f.ass = ''; v.lim = 25; v.sel.clear(); nav.re(); },
        qSel(el, s) { const i = Number(s.value); s.checked ? v.sel.add(i) : v.sel.delete(i); nav.lista(); }, qTodas(el, s) { if (s.checked) v.visiveis.forEach(i => v.sel.add(i)); else v.sel.clear(); nav.lista(); },
        async iArq(el, s) { guardarAss(); for (const a of s.files) v.imp.arquivos.push({ nome: a.name, texto: await a.text() }); nav.re(); }, iTrocar(el, s) { v.imp.trocar = s.checked; },
        iSel(el, s) { v.imp.itens.find(i => i.k === s.value).marca = s.checked; nav.re(); }, iTodas(el, s) { const m = v.imp; m.itens.forEach(i => { if ((!m.so || i.est[0] === m.so) && i.est[0] !== 'falta') i.marca = s.checked; }); nav.re(); }
    };
}
let espera = 0;
export const digitar = { qBusca(el, i) { v.f.busca = i.value; clearTimeout(espera); espera = setTimeout(() => { const l = el.querySelector('#lista-b'); if (l) { v.lim = 25; l.innerHTML = lista(); } }, 250); }, uCampo(el, i) { v.nova[i.dataset.k] = i.value; lida(el); }, iCampo(el, i) { v.imp[i.dataset.k] = i.value; } };
