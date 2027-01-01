// Tarefas, anotações, prompts e atalhos
import { D } from '../dados.js';
import { armazem } from '../config.js';
import * as K from '../cadastro.js';
import * as P from '../prompts.js';
import * as R from '../regras-base.js';
import { lembrar } from '../calculos.js';
import { bt, jan } from './bib-assuntos.js';
import { esc, link, pl, dia, ic, opcoes, recado, abas, centrar } from '../ui.js';

const v = { aba: 'tarefas', feitas: false, busca: '' };
let tela = null;
const REC = [['', 'Não repete'], ['diaria', 'Todo dia'], ['semanal', 'Toda semana'], ['quinzenal', 'A cada 2 semanas'], ['mensal', 'Todo mês'], ['trimestral', 'A cada 3 meses'], ['semestral', 'A cada 6 meses'], ['anual', 'Todo ano']];
const tar = (id) => D.tarefas.find(t => String(t.id) === String(id)), anot = (id) => D.anotacoes_gerais.find(t => String(t.id) === String(id)), prom = (id) => D.prompts_salvos.find(t => String(t.id) === String(id));
export const tarefasDeHoje = () => lembrar('tarHoje', () => { const h = R.getTodayStr(); return D.tarefas.filter(t => !t.concluida && t.data_entrega && t.data_entrega <= h).sort((a, b) => a.data_entrega.localeCompare(b.data_entrega)); });
const linhaT = (t, h) => `<div class="l-tar${t.concluida ? ' feita' : ''}"><label class="cx-q"><input type="checkbox" data-mu="tFeita" value="${t.id}"${t.concluida ? ' checked' : ''} aria-label="${t.concluida ? 'Reabrir' : 'Concluir'}: ${esc(t.titulo)}"></label><div><p>${esc(t.titulo)}</p>${t.observacoes ? `<p class="pq t2 obs">${esc(t.observacoes)}</p>` : ''}<p class="pq t3">${[t.data_entrega ? `<span class="${!t.concluida && t.data_entrega < h ? 'neg' : ''}">${t.data_entrega === h ? 'Hoje' : dia(t.data_entrega)}</span>` : 'Sem data', t.recorrencia ? (REC.find(r => r[0] === t.recorrencia) || ['', t.recorrencia])[1] : ''].filter(Boolean).join('. ')}</p></div><div class="fila colado">${bt('tEditar', t.id, ic('editar'), 'so liso', 'aria-label="Editar tarefa"')}${bt('tExcluir', t.id, ic('lixo'), 'so liso perigo', 'aria-label="Excluir tarefa"')}</div></div>`;
function tarefas() {
    const h = R.getTodayStr(), l = D.tarefas.slice().sort((a, b) => String(a.data_entrega || '9').localeCompare(String(b.data_entrega || '9')) || a.id - b.id), ab = l.filter(t => !t.concluida), f = l.filter(t => t.concluida).reverse();
    const g = [['Atrasadas', ab.filter(t => t.data_entrega && t.data_entrega < h)], ['Hoje', ab.filter(t => t.data_entrega === h)], ['Próximas', ab.filter(t => t.data_entrega && t.data_entrega > h)], ['Sem data', ab.filter(t => !t.data_entrega)]].filter(x => x[1].length);
    return `<form id="rapida" class="rapida"><input name="t" placeholder="Nova tarefa" aria-label="Nova tarefa" maxlength="200"><label class="com-data">Data <input type="date" name="d"></label><button class="bt pri">Adicionar</button></form>
        ${g.map(([t, x]) => `<section class="g-tar"><h3>${t} <span class="t3">${x.length}</span></h3>${x.map(y => linhaT(y, h)).join('')}</section>`).join('') || '<p class="vazio">Nenhuma tarefa aberta</p>'}
        ${f.length ? `<section class="g-tar">${bt('tFeitas', '', `${v.feitas ? 'Esconder' : 'Ver'} ${f.length} ${pl(f.length, 'concluída', 'concluídas')}`, 'liso')}${v.feitas ? f.map(y => linhaT(y, h)).join('') : ''}</section>` : ''}`;
}
function formTarefa(t) {
    jan(t ? 'Editar tarefa' : 'Nova tarefa', `<label class="lb">Tarefa<input name="t" required maxlength="200" value="${esc(t ? t.titulo : '')}"></label><div class="campos" style="margin-top:16px"><label>Data<input type="date" name="d" value="${esc((t && t.data_entrega) || '')}"></label><label>Repetição<select name="r">${opcoes(REC, (t && t.recorrencia) || '')}</select></label><label class="todo">Observações<textarea name="o" rows="3">${esc((t && t.observacoes) || '')}</textarea></label></div>`, async (f) => {
        const r = { titulo: f.t.value.trim(), data_entrega: f.d.value || null, recorrencia: f.r.value || null, observacoes: f.o.value.trim() || null }; if (!r.titulo) return false;
        await K.aplicar([['tarefas', Object.assign({ concluida: false }, t || {}, r)]], 'Tarefa salva');
    });
}
// Repetida: em vez de fechar, passa para a próxima data a partir de hoje
function proxima(t) {
    const meses = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 }[t.recorrencia], dias = { diaria: 1, semanal: 7, quinzenal: 14 }[t.recorrencia], h = R.getTodayStr(), base = t.data_entrega || h; if (!meses && !dias) return null;
    for (let k = 1; k < 4000; k++) { const d = meses ? R.addMonthsToLocalStr(base, meses * k) : R.addDaysToLocalStr(base, dias * k); if (d > h) return d; } return null;
}
const concluir = (t) => { const p = !t.concluida && t.recorrencia ? proxima(t) : null; return K.aplicar([['tarefas', Object.assign({}, t, p ? { data_entrega: p } : { concluida: !t.concluida })]], p ? `Feita. A próxima é em ${dia(p)}` : t.concluida ? 'Tarefa reaberta' : 'Tarefa concluída'); };

const anotacoes = () => { const b = K.plano(v.busca).trim(), l = D.anotacoes_gerais.filter(a => !b || K.plano(`${a.titulo} ${a.texto}`).includes(b)).sort((x, y) => String(y.data_atualizacao || y.data_criacao || '').localeCompare(String(x.data_atualizacao || x.data_criacao || '')) || y.id - x.id); return l.map(a => `<div class="linha"><button type="button" class="abre-a" data-ac="nEdit" data-v="${a.id}"><strong>${esc(a.titulo || 'Sem título')}</strong><span>${esc(String(a.texto || '').slice(0, 220))}</span><small>${dia(a.data_atualizacao || a.data_criacao)}</small></button><div class="fila">${bt('nApaga', a.id, ic('lixo'), 'so liso perigo', 'aria-label="Excluir anotação"')}</div></div>`).join('') || `<p class="vazio">${b ? 'Nada encontrado' : 'Nenhuma anotação'}</p>`; };
const formAnot = (a) => jan(a ? 'Editar anotação' : 'Nova anotação', `<label class="lb">Título<input name="t" maxlength="200" value="${esc(a ? a.titulo : '')}"></label><label class="lb" style="margin-top:16px">Texto<textarea name="x" rows="14">${esc(a ? a.texto : '')}</textarea></label>`, async (f) => { const t = f.t.value.trim(), x = f.x.value.trim(), h = R.getTodayStr(); if (!t && !x) { recado('Escreva um título ou um texto'); return false; } await K.aplicar([['anotacoes_gerais', Object.assign({ data_criacao: h }, a || {}, { titulo: t, texto: x, data_atualizacao: h })]], 'Anotação salva'); });

// O prompt de correção pode estar só na configuração das discursivas
const textoDe = (p) => String(p.texto || (p.chave === 'discursivas_correcao' ? (D.discursivas_config.find(x => x.id === 'prompt_correcao') || {}).texto : '') || '');
const doSistema = (id) => P.PROMPTS.find(p => p[0] === id);
function prompts() {
    const l = D.prompts_salvos.slice().sort((a, b) => String(a.titulo).localeCompare(String(b.titulo), 'pt-BR', { numeric: true })), on = (p) => p.ativo !== false;
    const linha = (id, t, d, vazio, mais) => `<div class="linha"><div><h3>${esc(t)}</h3>${d ? `<p class="pq t3">${esc(d)}</p>` : ''}${vazio ? '<p class="pq neg">Ainda sem texto</p>' : ''}</div><div class="fila">${bt('pCopiar', id, 'Copiar', '', `aria-label="Copiar: ${esc(t)}"${vazio ? ' disabled' : ''}`)}${bt('pEditar', id, ic('editar'), 'so liso', `aria-label="Editar: ${esc(t)}"`)}${mais}</div></div>`;
    const um = (p) => linha(p.id, p.titulo || 'Sem título', p.descricao, !textoDe(p).trim(), p.protegido ? '' : bt('pLigar', p.id, on(p) ? 'Arquivar' : 'Reativar', 'liso') + bt('pExcluir', p.id, ic('lixo'), 'so liso perigo', 'aria-label="Excluir prompt"'));
    const meus = l.filter(p => on(p) && !p.protegido), arq = l.filter(p => !on(p));
    return `<h3>Do sistema</h3><div class="lista-m">${P.PROMPTS.map(([k, t, d]) => linha(k, t, d, false, '')).join('')}${l.filter(p => on(p) && p.protegido).map(um).join('')}</div>
        <section class="sec"><h3>Seus prompts</h3><div class="lista-m">${meus.map(um).join('') || '<p class="vazio">Nenhum prompt seu</p>'}</div></section>${arq.length ? `<section class="sec"><h3>Arquivados</h3><div class="lista-m">${arq.map(um).join('')}</div></section>` : ''}`;
}
export function editarDoSistema(k) {
    const [, t, , orig] = doSistema(k);
    jan(t, `${orig.includes('[[ASSUNTOS]]') ? '<p class="pq t3" style="margin-bottom:12px">Ao copiar, [[ASSUNTOS]] vira a lista das suas matérias e assuntos</p>' : ''}<label class="lb">Texto<textarea name="x" rows="16" required>${esc(P.texto(k))}</textarea></label><div class="fila" style="margin-top:8px"><button type="button" class="bt liso" id="orig">Voltar ao original</button></div>`, async (f) => {
        const x = f.x.value.trim(); if (!x) return false; await P.guardar(k, x); recado('Prompt salvo');
    }, (c) => { c.querySelector('#orig').onclick = () => { c.querySelector('textarea').value = orig; }; });
}
function formPrompt(id) {
    if (doSistema(id)) return editarDoSistema(id);
    const p = id ? prom(id) : {};
    jan(id ? 'Editar prompt' : 'Novo prompt', `<label class="lb">Título<input name="t" required maxlength="160" value="${esc(p.titulo || '')}"></label><label class="lb" style="margin:16px 0">Para que serve<input name="d" maxlength="240" value="${esc(p.descricao || '')}"></label><label class="lb">Texto<textarea name="x" rows="14" required>${esc(textoDe(p))}</textarea></label>`, async (f) => {
        const x = f.x.value.trim(), t = f.t.value.trim(); if (!x || !t) return false; await K.aplicar([['prompts_salvos', Object.assign({ ativo: true, protegido: false }, p, { titulo: t, descricao: f.d.value.trim(), texto: x })]], 'Prompt salvo');
    });
}
const lerAtalhos = () => { try { const l = JSON.parse(armazem.getItem('gabaritei_atalhos') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
async function gravarAtalhos(l, texto) { const antes = JSON.stringify(lerAtalhos()); await armazem.setItem('gabaritei_atalhos', JSON.stringify(l)); re(); recado(texto, { texto: 'Desfazer', fazer: async () => { await armazem.setItem('gabaritei_atalhos', antes); re(); } }); }
const atalhos = () => `<div class="lista-m">${lerAtalhos().map(a => `<div class="linha"><div><h3><a href="${link(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.nome)}</a></h3>${a.descricao ? `<p class="pq t3">${esc(a.descricao)}</p>` : ''}</div><div class="fila"><a class="bt" href="${link(a.url)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}Abrir</a>${bt('lEditar', a.id, ic('editar'), 'so liso', 'aria-label="Editar atalho"')}${bt('lExcluir', a.id, ic('lixo'), 'so liso perigo', 'aria-label="Excluir atalho"')}</div></div>`).join('') || '<p class="vazio">Nenhum atalho cadastrado</p>'}</div>`;
const formAtalho = (a) => jan(a ? 'Editar atalho' : 'Novo atalho', `<label class="lb">Nome<input name="n" required maxlength="80" value="${esc(a ? a.nome : '')}"></label><label class="lb" style="margin-top:16px">Endereço<input name="u" type="url" required value="${esc(a ? a.url : '')}" placeholder="https://"></label><label class="lb" style="margin-top:16px">Descrição<input name="d" maxlength="200" value="${esc(a ? a.descricao || '' : '')}"></label>`, async (f) => { const r = { id: a ? a.id : Date.now(), nome: f.n.value.trim(), url: f.u.value.trim(), descricao: f.d.value.trim() }; if (!r.nome || !/^https?:\/\//i.test(r.url)) { recado('O endereço começa com https://'); return false; } const l = lerAtalhos(); await gravarAtalhos(a ? l.map(x => x.id === a.id ? r : x) : [...l, r], 'Atalho salvo'); });

const NOVO = { tarefas: 'Nova tarefa', anotacoes: 'Nova anotação', prompts: 'Novo prompt', atalhos: 'Novo atalho' };
export const titulo = 'Tarefas e anotações';
export function abrir(s) { if (NOVO[s]) v.aba = s; }
export function desenhar(el) {
    tela = el;
    el.innerHTML = `<header class="cab"><h1>Tarefas e anotações</h1>${bt('novo', '', `${ic('mais')}${NOVO[v.aba]}`, v.aba === 'tarefas' ? '' : 'pri')}</header><div id="abas">${abas('aba', [['tarefas', 'Tarefas'], ['anotacoes', 'Anotações'], ['prompts', 'Prompts'], ['atalhos', 'Atalhos']], v.aba, 'Partes')}</div><div id="corpo" style="max-width:900px">${v.aba === 'tarefas' ? tarefas() : v.aba === 'anotacoes' ? `<label class="lb" style="max-width:420px;margin-bottom:12px">Buscar<input type="search" data-dig="b" value="${esc(v.busca)}"></label><div id="l-anot">${anotacoes()}</div>` : v.aba === 'prompts' ? prompts() : atalhos()}</div>`;
    const f = el.querySelector('#rapida'); if (f) f.onsubmit = async (e) => { e.preventDefault(); const t = f.t.value.trim(); if (!t) return f.t.focus(); await K.aplicar([['tarefas', { titulo: t, data_entrega: f.d.value || null, observacoes: null, recorrencia: null, concluida: false }]], 'Tarefa adicionada'); const n = tela.querySelector('#rapida input'); if (n) n.focus(); };
    centrar(el);
}
const re = () => { const y = window.scrollY; desenhar(tela); window.scrollTo(0, y); };
export const acoes = {
    aba(el, b) { v.aba = b.dataset.v; re(); }, novo() { ({ tarefas: formTarefa, anotacoes: formAnot, prompts: formPrompt, atalhos: formAtalho })[v.aba](); },
    tFeitas() { v.feitas = !v.feitas; re(); }, tEditar(el, b) { formTarefa(tar(b.dataset.v)); }, tExcluir(el, b) { const t = tar(b.dataset.v); return K.apagar(`Tarefa: ${t.titulo}`, [['tarefas', t]], 'Tarefa excluída'); },
    nEdit(el, b) { formAnot(anot(b.dataset.v)); }, nApaga(el, b) { const a = anot(b.dataset.v); return K.apagar(`Anotação: ${a.titulo || 'sem título'}`, [['anotacoes_gerais', a]], 'Anotação excluída'); },
    async pCopiar(el, b) { const t = doSistema(b.dataset.v) ? P.paraCopiar(b.dataset.v) : textoDe(prom(b.dataset.v)); try { await navigator.clipboard.writeText(t); recado('Prompt copiado'); } catch (e) { recado('O navegador não deixou copiar'); } },
    pEditar(el, b) { formPrompt(b.dataset.v); }, pLigar(el, b) { const p = prom(b.dataset.v); return K.editar('prompts_salvos', p, { ativo: p.ativo === false }, p.ativo === false ? 'Prompt reativado' : 'Prompt arquivado'); }, pExcluir(el, b) { const p = prom(b.dataset.v); return K.apagar(`Prompt: ${p.titulo}`, [['prompts_salvos', p]], 'Prompt excluído'); },
    lEditar(el, b) { formAtalho(lerAtalhos().find(a => String(a.id) === b.dataset.v)); }, lExcluir(el, b) { return gravarAtalhos(lerAtalhos().filter(a => String(a.id) !== b.dataset.v), 'Atalho excluído'); }
};
export const mudancas = { tFeita(el, s) { return concluir(tar(s.value)); } };
export function digitar(i) { v.busca = i.value; tela.querySelector('#l-anot').innerHTML = anotacoes(); }
