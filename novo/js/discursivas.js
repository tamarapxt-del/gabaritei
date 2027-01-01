// Discursivas: temas, tentativas e resultados
import { D, lote, gravar } from './dados.js';
import * as C from './calculos.js';
import * as R from './regras-base.js';
import { escolherAssuntos, rotuloAssunto } from './assuntos.js';
import { esc, pl, num, min, dia, ic, opcoes, recado, janela } from './ui.js';

const v = { aba: 'temas', tema: null, tent: null, banca: '', concurso: '', ano: '', status: '', ordem: '', materia: '', periodo: 'tudo', de: '', ate: '' };
const PER = [['hoje', 'Hoje'], ['7', 'Últimos 7 dias'], ['30', 'Último mês'], ['90', 'Últimos 90 dias'], ['365', 'Último ano'], ['escolher', 'Escolher datas'], ['tudo', 'Todo o período']];
const tema = (id) => D.discursivas_temas.find(t => Number(t.id) === Number(id));
const tents = (id) => D.discursivas_tentativas.filter(t => Number(t.tema_id) === Number(id)).sort((a, b) => String(b.data).localeCompare(String(a.data)));
// Títulos sugeridos para os temas que já existiam sem título. Ela pode mudar em Editar tema.
const SUGERIDOS = [['Redija um texto dissertativo acerca do tema A Import', 'A importância da lei no Estado Democrático de Direito'], ['O Conflito entre a proteção universal', 'Universalidade dos direitos humanos e diversidade cultural'], ['Na trajetória da administração pública', 'Modelos burocrático e gerencial'], ['Discorra, à luz da Convenção sobre a eliminação', 'Discriminação contra a mulher no trabalho'], ['Após recebimento de denúncia anônima', 'Busca em quarto de hotel e prova ilícita'], ['VIOLÊNCIA E SEGURANÇA PÚBLICA', 'Violência e segurança pública'], ['Redija, de forma fundamentada, um texto dissertativo acerca da inviolabilidade', 'Inviolabilidade do domicílio']];
const tituloDo = (t) => { const e = String(t.enunciado || '').trim(), s = SUGERIDOS.find(x => e.startsWith(x[0])); return t.titulo || (s && s[1]) || rotuloAssunto(C.porId('assuntos').get(Number((t.assunto_ids || [])[0]))).replace(/^[^:]*: /, ''); };
const origem = (t) => [t.banca, t.concurso, t.ano].filter(Boolean).join(', ');
const distintos = (k) => [...new Set(D.discursivas_temas.map(t => String(t[k] ?? '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(x => [x, x]);
const materiasDosTemas = () => [...new Map(D.discursivas_temas.flatMap(t => (t.assunto_ids || []).map(i => C.porId('assuntos').get(Number(i))).filter(Boolean)).map(a => [String(a.materia_id), C.nomeMateria(a.materia_id)]))].sort((a, b) => a[1].localeCompare(b[1]));
const daMateria = (t) => !v.materia || (t.assunto_ids || []).some(i => String((C.porId('assuntos').get(Number(i)) || {}).materia_id) === v.materia);
const materiaDisc = () => D.materias.find(m => !m.parent_id && R.MATERIA_DISCURSIVA.test(String(m.nome || '').trim()));
const rasc = (id) => D.sessoes.find(s => s.id === 'disc-' + id && !s.vazia);
const sel = (mu, rot, l) => `<label class="lb">${rot}<select data-mu="${mu}">${opcoes(l, v[mu.slice(1)])}</select></label>`;
function lista() {
    let l = D.discursivas_temas.filter(t => (!v.banca || t.banca === v.banca) && (!v.concurso || t.concurso === v.concurso) && (!v.ano || String(t.ano || '').trim() === v.ano) && daMateria(t));
    if (v.status) l = l.filter(t => !!tents(t.id).length === (v.status === 'sim'));
    if (v.ordem) l = l.slice().sort((a, b) => (v.ordem === 'desc' ? -1 : 1) * ((Number(a.ano) || 0) - (Number(b.ano) || 0)));
    return l;
}
export function desenhar(c) {
    if (v.tema && tema(v.tema)) return praticar(c);
    v.tema = null;
    c.innerHTML = `<div class="entre" style="align-items:center;flex-wrap:wrap;margin-bottom:20px"><div class="abas">${[['temas', 'Temas'], ['geral', 'Resultados']].map(([k, t]) => `<button type="button" data-ac="dAba" data-v="${k}" aria-pressed="${v.aba === k}">${t}</button>`).join('')}</div><div class="fila"><button type="button" class="bt pri" data-ac="dSortear">${ic('sortear')}Sortear tema</button><button type="button" class="bt" data-ac="dNovo">${ic('mais')}Novo tema</button></div></div>${v.aba === 'temas' ? temas() : geral()}`;
}
function temas() {
    const l = lista();
    return `<div class="filtros-g">${sel('dbanca', 'Banca', [['', 'Todas'], ...distintos('banca')])}${sel('dconcurso', 'Concurso', [['', 'Todos'], ...distintos('concurso')])}${sel('dano', 'Ano', [['', 'Todos'], ...distintos('ano')])}${sel('dmateria', 'Matéria', [['', 'Todas'], ...materiasDosTemas()])}${sel('dstatus', 'Situação', [['', 'Todos'], ['nao', 'Não praticados'], ['sim', 'Praticados']])}${sel('dordem', 'Ordem', [['', 'Padrão'], ['desc', 'Mais recentes'], ['asc', 'Mais antigos']])}</div>
        <p class="pq t3" style="margin:20px 0 4px">${num(l.length)} ${pl(l.length, 'tema', 'temas')}</p>${l.map(t => { const h = tents(t.id), n = h.length, u = h.find(x => x.nota !== null && x.nota !== undefined), sit = rasc(t.id) ? 'Resposta começada' : n ? `${n} ${pl(n, 'tentativa', 'tentativas')}${u ? `, nota ${num(u.nota)}` : ''}` : 'Não praticado', a = C.porId('assuntos').get(Number((t.assunto_ids || [])[0])); return `<article class="tema"><div><h3>${esc(tituloDo(t))}</h3><p class="pq t3">${[a && C.nomeMateria(a.materia_id), origem(t)].filter(Boolean).map(esc).join('. ')}</p></div><p class="pq ${n || rasc(t.id) ? '' : 't3'}">${sit}</p><div class="fila colado" style="flex-wrap:nowrap"><button type="button" class="bt" data-ac="dAbrir" data-v="${t.id}">${rasc(t.id) ? 'Continuar' : 'Praticar'}</button><button type="button" class="bt so liso" data-ac="dEditar" data-v="${t.id}" aria-label="Editar tema">${ic('editar')}</button><button type="button" class="bt so liso perigo" data-ac="dExcluir" data-v="${t.id}" aria-label="Excluir tema">${ic('lixo')}</button></div></article>`; }).join('') || `<p class="vazio">${D.discursivas_temas.length ? 'Nenhum tema com esses filtros' : 'Nenhum tema cadastrado'}</p>`}`;
}
function geral() {
    const [de, ate] = C.intervalo({ tipo: v.periodo, de: v.de, ate: v.ate }), ts = D.discursivas_temas.filter(t => (!v.banca || t.banca === v.banca) && (!v.concurso || t.concurso === v.concurso) && daMateria(t)), ids = new Map(ts.map(t => [Number(t.id), t]));
    const l = D.discursivas_tentativas.filter(t => { const d = R.diaLocal(t.data); return ids.has(Number(t.tema_id)) && (!t.data || (!de || d >= de) && (!ate || d <= ate)); }).sort((a, b) => String(b.data).localeCompare(String(a.data)));
    const notas = l.filter(t => t.nota !== null && t.nota !== undefined).map(t => Number(t.nota)), tempo = l.reduce((s, t) => s + R.parseTempoGastoMinutos(t.tempo_gasto), 0), g = new Map();
    ts.forEach(t => { const k = t.concurso || 'Sem concurso', x = g.get(k) || { n: 0, p: new Set(), t: 0 }; x.n++; l.filter(y => Number(y.tema_id) === Number(t.id)).forEach(() => { x.p.add(t.id); x.t++; }); g.set(k, x); });
    const n = (r, x) => `<div><dt>${r}</dt><dd>${x}</dd></div>`;
    return `<div class="filtros-g">${sel('dbanca', 'Banca', [['', 'Todas'], ...distintos('banca')])}${sel('dconcurso', 'Concurso', [['', 'Todos'], ...distintos('concurso')])}${sel('dmateria', 'Matéria', [['', 'Todas'], ...materiasDosTemas()])}${sel('dperiodo', 'Período', PER)}${v.periodo === 'escolher' ? `<label class="lb">De<input type="date" data-mu="dde" value="${v.de}"></label><label class="lb">Até<input type="date" data-mu="date" value="${v.ate}"></label>` : ''}</div>
        <dl class="nums" style="margin:28px 0">${n('Temas', num(ts.length))}${n('Praticados', num(new Set(l.map(t => t.tema_id)).size))}${n('Tentativas', num(l.length))}${n('Nota média', notas.length ? num(Math.round(notas.reduce((a, b) => a + b, 0) / notas.length * 10) / 10) : 'Sem nota')}${n('Tempo', tempo ? min(tempo) : '0min')}</dl>
        <section class="sec"><h2>Por concurso</h2>${[...g].map(([k, x]) => `<div class="linha"><div><p>${esc(k)}</p></div><p class="pq t2">${x.p.size} de ${x.n} ${pl(x.n, 'tema', 'temas')}, ${x.t} ${pl(x.t, 'tentativa', 'tentativas')}</p></div>`).join('') || '<p class="vazio">Nenhum tema com esses filtros</p>'}</section>
        <section class="sec"><h2>Tentativas recentes</h2>${l.slice(0, 10).map(t => `<div class="linha"><div><p>${esc(tituloDo(ids.get(Number(t.tema_id))))}</p><p class="pq t3">${dia(R.diaLocal(t.data))}${t.tempo_gasto ? `. ${esc(t.tempo_gasto)}` : ''}</p></div><b class="med">${t.nota === null || t.nota === undefined ? '' : `Nota ${num(t.nota)}`}</b></div>`).join('') || '<p class="vazio">Nenhuma tentativa no período</p>'}</section>`;
}
function praticar(c) {
    const t = tema(v.tema), ed = v.tent && D.discursivas_tentativas.find(x => x.id === v.tent), r = ed ? { resposta: ed.resposta, tempo: ed.tempo_gasto, nota: ed.nota, analise: ed.analise_ia } : rasc(t.id) || {}, hist = tents(t.id);
    const padrao = (n, x) => `<details class="bloco"><summary class="entre"><h3>${n}</h3></summary><div class="cont" style="padding-top:12px">${x ? esc(x) : '<span class="t3">Não cadastrado neste tema</span>'}</div></details>`;
    c.innerHTML = `<button type="button" class="bt liso" data-ac="dVoltar" style="margin-left:-16px">${ic('ant')}Temas</button><div class="sessao"><section><p class="pq t2">${esc(origem(t))}</p><h2 class="tit-g">${esc(tituloDo(t))}</h2><div class="cont enun" style="margin:8px 0 20px">${esc(t.enunciado)}</div>
        ${ed ? `<p class="faixa">Você está editando a tentativa de ${dia(R.diaLocal(ed.data))} <button type="button" class="bt mini" data-ac="dNova">Começar outra</button></p>` : ''}
        <label class="lb">Sua resposta<textarea data-dig="resposta" rows="14" placeholder="Escreva aqui ou cole o texto que você fez à mão">${esc(r.resposta || '')}</textarea></label><p class="pq t3" id="d-conta">${conta(r.resposta)}</p>
        <label class="lb" style="margin-top:16px">Análise da IA<textarea data-dig="analise" rows="6" placeholder="Cole aqui a correção">${esc(r.analise || '')}</textarea></label>
        ${ed ? padrao('Padrão de resposta da banca', t.gabarito_banca) + padrao('Padrão de resposta da IA', t.padrao_ia) : ''}</section>
        <aside class="lateral"><div class="campos" style="grid-template-columns:1fr 1fr"><label>Tempo gasto<input data-dig="tempo" value="${esc(r.tempo || '')}" placeholder="1h20"></label><label>Nota, de 0 a 100<input type="number" min="0" max="100" data-dig="nota" value="${r.nota ?? ''}"></label></div>
        <button type="button" class="bt" data-ac="dPrompt">Copiar prompt de correção</button><button type="button" class="bt pri" data-ac="dSalvar">Salvar tentativa</button>${ed ? '' : '<p class="pq t3">O padrão de resposta aparece depois de salvar</p>'}<hr>
        <h3>Tentativas</h3>${hist.map(x => `<div class="fila" style="justify-content:space-between;flex-wrap:nowrap"><p class="pq">${dia(R.diaLocal(x.data))}<br><span class="t3">${[x.tempo_gasto, x.nota === null || x.nota === undefined ? '' : `Nota ${num(x.nota)}`].filter(Boolean).map(esc).join(', ') || 'Sem nota'}</span></p><div class="fila colado" style="flex-wrap:nowrap"><button type="button" class="bt so liso" data-ac="dEdTent" data-v="${x.id}" aria-label="Abrir tentativa">${ic('editar')}</button><button type="button" class="bt so liso perigo" data-ac="dExTent" data-v="${x.id}" aria-label="Excluir tentativa">${ic('lixo')}</button></div></div>`).join('') || '<p class="pq t3">Nenhuma ainda</p>'}</aside></div>`;
}
const conta = (t) => { const p = String(t || '').trim().split(/\s+/).filter(Boolean).length; return p ? `${num(p)} ${pl(p, 'palavra', 'palavras')}` : 'Salvo automaticamente enquanto você escreve'; };
const campo = (c, n) => (c.querySelector(`[data-dig=${n}]`) || {}).value || '';
let espera = null;
export function digitar(t, c) {
    if (t.dataset.dig === 'resposta') c.querySelector('#d-conta').textContent = conta(t.value);
    if (v.tent) return;
    clearTimeout(espera); const id = v.tema, d = { resposta: campo(c, 'resposta'), analise: campo(c, 'analise'), tempo: campo(c, 'tempo'), nota: campo(c, 'nota') };
    espera = setTimeout(() => gravar('sessoes', Object.assign({ id: 'disc-' + id }, d), true), 500);
}
function perguntarTempo(minutos, d) {
    return new Promise(ok => {
        let r = null;
        janela(`Você já gravou ${min(minutos)} de Discursiva ${d === C.getTodayStr() ? 'hoje' : `em ${dia(d)}`}`, '<p class="t2">O tempo desta redação é o mesmo ou é outro?</p><div class="fila" style="justify-content:flex-end;margin-top:20px"><button type="button" class="bt" data-r="mesmo">É o mesmo</button><button type="button" class="bt pri" data-r="outro">É outro, somar</button></div>', (c, fechar) => { c.onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) { r = b.dataset.r; fechar(); } }; });
        const alvo = document.getElementById('janela'), o = new MutationObserver(() => { if (!alvo.firstChild) { o.disconnect(); ok(r); } }); o.observe(alvo, { childList: true });
    });
}
async function salvar(c, re) {
    clearTimeout(espera);
    const t = tema(v.tema), antes = v.tent && D.discursivas_tentativas.find(x => x.id === v.tent), tempo = campo(c, 'tempo').trim(), nota = campo(c, 'nota'), resposta = campo(c, 'resposta').trim(), analise = campo(c, 'analise').trim();
    if (!resposta && !tempo && !nota && !analise) return recado('Escreva a resposta ou preencha o tempo e a nota');
    const m = R.parseTempoGastoMinutos(tempo); if (tempo && !(m > 0)) return recado('Não entendi o tempo. Escreva como 32 min ou 1h20');
    const reg = Object.assign({}, antes || {}, { tema_id: Number(t.id), data: antes ? antes.data : new Date().toISOString(), tempo_gasto: tempo || null, resposta: resposta || null, nota: nota === '' ? null : Math.max(0, Math.min(100, Number(nota))), analise_ia: analise || null, tempo_ja_gravado: !!(antes && antes.tempo_ja_gravado) });
    const mat = materiaDisc(), d = R.diaLocal(reg.data), ligada = antes && D.horas_estudo.find(h => Number(h.tentativa_id) === Number(antes.id));
    if (m > 0 && mat && !ligada && !reg.tempo_ja_gravado) {
        const ja = D.horas_estudo.filter(h => Number(h.materia_id) === Number(mat.id) && !h.tentativa_id && R.diaLocal(h.data) === d).reduce((s, h) => s + (Number(h.minutos) || 0), 0), r = ja > 0 ? await perguntarTempo(ja, d) : 'outro';
        if (!r) return; reg.tempo_ja_gravado = r === 'mesmo';
    }
    if (!(m > 0)) reg.tempo_ja_gravado = false;
    const s = await gravar('discursivas_tentativas', reg, true), ops = [['sessoes', { id: 'disc-' + t.id, vazia: true }]];
    if (mat && m > 0 && !reg.tempo_ja_gravado) ops.push(['horas_estudo', Object.assign({ categoria_custom: null, tentativa_id: s.id }, ligada || {}, { minutos: m, data: d, materia_id: Number(mat.id) })]); else if (ligada) ops.push(['horas_estudo', ligada.id, null]);
    await lote(ops, true); v.tent = s.id; re(); recado(mat && m > 0 && !reg.tempo_ja_gravado ? `Tentativa salva. ${min(m)} em Discursivas` : 'Tentativa salva');
}
async function copiarPrompt(c) {
    const t = tema(v.tema), resp = campo(c, 'resposta').trim(); if (!resp) return recado('Escreva a resposta antes de copiar o prompt');
    const base = String((D.prompts_salvos.find(p => p.chave === 'discursivas_correcao') || {}).texto || (D.discursivas_config.find(p => p.id === 'prompt_correcao') || {}).texto || '').trim();
    if (!base) return recado('O prompt de correção está vazio. Escreva em Tarefas e anotações');
    try { await navigator.clipboard.writeText(`${base}\n\nEnunciado:\n${t.enunciado || ''}\n\nMinha resposta:\n${resp}${t.gabarito_banca ? `\n\nPadrão de resposta da banca:\n${t.gabarito_banca}` : ''}`); recado('Prompt copiado'); } catch (e) { recado('O navegador não deixou copiar'); }
}
function emFoco(t) {
    const ids = R.getConcursosFocoIdsAtivos(D.concursos).map(Number);
    return (t.assunto_ids || []).some(i => { const a = C.porId('assuntos').get(Number(i)); return a && ids.some(c => { const l = D.concurso_materia.filter(x => Number(x.concurso_id) === c); if (l.some(x => Number(x.assunto_id) === Number(a.id))) return true; const m = l.filter(x => Number(x.materia_id) === Number(a.materia_id)); return m.length > 0 && !m.some(x => x.assunto_id); }); });
}
function editarTema(id, re) {
    const t = id ? tema(id) : {}, ed = (n, r, x) => `<label class="todo">${r}<textarea name="${n}" rows="4">${esc(x || '')}</textarea></label>`, dl = (k) => `<datalist id="dl-${k}">${distintos(k).map(([x]) => `<option value="${esc(x)}">`).join('')}</datalist>`;
    janela(id ? 'Editar tema' : 'Novo tema', `<form><div class="campos"><label class="todo">Título curto<input name="titulo" maxlength="90" value="${esc(id ? tituloDo(t) : '')}" placeholder="Inviolabilidade do domicílio"></label>${ed('enunciado', 'Enunciado', t.enunciado)}<label>Banca<input name="banca" list="dl-banca" value="${esc(t.banca || '')}"></label><label>Concurso<input name="concurso" list="dl-concurso" value="${esc(t.concurso || '')}"></label><label>Ano<input name="ano" inputmode="numeric" value="${esc(t.ano || '')}"></label><div class="todo lb"><span>Assuntos ligados</span><div id="d-ass"></div></div>${ed('gabarito_banca', 'Padrão de resposta da banca (opcional)', t.gabarito_banca)}${ed('padrao_ia', 'Padrão de resposta da IA (opcional)', t.padrao_ia)}</div>${dl('banca')}${dl('concurso')}<div class="fila" style="justify-content:flex-end;margin-top:16px"><button class="bt pri">Salvar tema</button></div></form>`, (c, fechar) => {
        const ler = escolherAssuntos(c.querySelector('#d-ass'), t.assunto_ids || []);
        c.querySelector('form').onsubmit = async (e) => {
            e.preventDefault(); const f = e.target, d = {}; ['titulo', 'enunciado', 'banca', 'concurso', 'ano', 'gabarito_banca', 'padrao_ia'].forEach(k => { d[k] = f[k].value.trim() || null; }); d.assunto_ids = ler();
            if (!d.enunciado) return recado('Escreva o enunciado'); if (!d.assunto_ids.length) return recado('Escolha ao menos um assunto');
            await gravar('discursivas_temas', Object.assign({}, t, d), true); fechar(); re(); recado(id ? 'Tema salvo' : 'Tema cadastrado');
        };
    });
}
const horasDe = (ids) => D.horas_estudo.filter(h => h.tentativa_id && ids.includes(Number(h.tentativa_id)));
async function excluirCom(itens, texto, re) { const volta = itens.map(([n, r]) => [n, r]); await lote(itens.map(([n, r]) => [n, r.id, null]), true); re(); recado(texto, { texto: 'Desfazer', fazer: async () => { await lote(volta, true); re(); } }); }
export const acoes = (c, re) => ({
    dAba(b) { v.aba = b.dataset.v; re(); }, dAbrir(b) { v.tema = Number(b.dataset.v); v.tent = null; re(); window.scrollTo(0, 0); }, dVoltar() { v.tema = null; v.tent = null; re(); }, dNova() { v.tent = null; re(); },
    dSortear() { const t = D.discursivas_temas, f = t.filter(emFoco), l = f.length ? f : t; if (!l.length) return recado('Nenhum tema cadastrado'); v.tema = Number(l[Math.floor(Math.random() * l.length)].id); v.tent = null; re(); window.scrollTo(0, 0); },
    dNovo() { editarTema(null, re); }, dEditar(b) { editarTema(Number(b.dataset.v), re); },
    dExcluir(b) { const t = tema(b.dataset.v), ts = tents(t.id); return excluirCom([['discursivas_temas', t], ...ts.map(x => ['discursivas_tentativas', x]), ...horasDe(ts.map(x => Number(x.id))).map(x => ['horas_estudo', x])], ts.length ? `Tema e ${ts.length} ${pl(ts.length, 'tentativa excluídos', 'tentativas excluídos')}` : 'Tema excluído', re); },
    dEdTent(b) { v.tent = Number(b.dataset.v); re(); window.scrollTo(0, 0); }, dExTent(b) { const x = D.discursivas_tentativas.find(y => y.id === Number(b.dataset.v)); if (v.tent === x.id) v.tent = null; return excluirCom([['discursivas_tentativas', x], ...horasDe([Number(x.id)]).map(h => ['horas_estudo', h])], 'Tentativa excluída, com o tempo dela', re); },
    dSalvar() { return salvar(c, re); }, dPrompt() { return copiarPrompt(c); }
});
export const mudancas = (re) => Object.fromEntries([...['banca', 'concurso', 'ano', 'status', 'ordem', 'materia', 'periodo'].map(k => ['d' + k, k]), ['dde', 'de'], ['date', 'ate']].map(([m, k]) => [m, (s) => { v[k] = s.value; re(); }]));
export { rotuloAssunto };
