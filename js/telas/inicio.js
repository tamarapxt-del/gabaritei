import { tarefasDeHoje } from './tarefas.js';
import { D, gravar, excluir } from '../dados.js';
import * as C from '../calculos.js';
import { preferencia, armazem } from '../config.js';
import { esc, link, pl, num, nota, min, dia, corPct, ic, barra, opcoes, abas, colunas, recado, janela } from '../ui.js';

const PERIODOS = [['hoje', 'Hoje'], ['7', 'Últimos 7 dias'], ['semana', 'Esta semana'], ['30', 'Último mês'], ['90', 'Últimos 90 dias'], ['365', 'Último ano'], ['escolher', 'Escolher datas'], ['tudo', 'Todo o período']];
const ONDE = { hoje: 'hoje', 7: 'em 7 dias', semana: 'na semana', 30: 'no mês', 90: 'em 90 dias', 365: 'no ano', escolher: 'no período', tudo: 'no total' };
const v = { p: { tipo: 'semana', de: '', ate: '' }, semana: 0, tempo: preferencia.ler('tempo', 'dia'), visao: null, grupo: 'semana', materia: 'todas', todas: false };
const hojeIdx = () => (new Date().getDay() + 6) % 7;
const visao = () => v.visao || (armazem.getItem('gabaritei_visao_dashboard_mode') === 'liquida' ? 'liquida' : 'padrao');
const faltam = (data) => { const [a, m, d] = data.split('-').map(Number), h = new Date(); return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())) / 86400000); };

// Concurso do cartão da nota: o que ela escolheu ou, sem escolha, o primeiro em foco com data de prova
const daNota = () => { const f = C.concursosEmFoco(); return f.find(x => String(x.id) === String(armazem.getItem('gabnovo_concurso_nota'))) || f.find(x => x.data_prova) || f[0]; };
function numeros() {
    const t = C.tempo(v.p), d = C.desempenho(v.p, visao()), k = C.constancia(), c = daNota();
    const diag = c && C.diagnostico(c.id), falta = c && c.data_prova ? faltam(c.data_prova) : null;
    const pts = visao() === 'liquida' ? `${num(d.pontos)} ${pl(d.pontos, 'ponto líquido', 'pontos líquidos')} em ${num(d.distintas)}` : `${num(d.certas)} de ${num(d.distintas)} ${pl(d.distintas, 'questão', 'questões')}`;
    return `<dl class="nums">
        <div><dt>Tempo ${ONDE[v.p.tipo]}</dt><dd>${min(t.total)}</dd><p>${v.p.tipo === 'hoje' ? '' : `${min(t.hojeMin)} hoje`}</p></div>
        <div><dt>Acerto ${ONDE[v.p.tipo]}</dt><dd>${d.tentativas ? d.pct + '%' : 'Sem questões'}</dd><p>${d.tentativas ? pts : 'Nenhuma respondida'}</p></div>
        <div><dt>Dias seguidos</dt><dd>${num(k.seguidos)}</dd><p>${k.seguidos && k.seguidos >= k.recorde ? 'É o seu recorde' : `Recorde: ${num(k.recorde)}`}</p></div>
        ${c ? `<div><dt class="da-nota">Nota estimada${C.concursosEmFoco().length > 1 ? `<select data-mu="concNota" aria-label="Concurso da nota estimada">${opcoes(C.concursosEmFoco().map(x => [x.id, x.nome]), c.id)}</select>` : `, ${esc(c.nome)}`}</dt><dd>${nota(diag.grandTotalScoreEstimated)}</dd><p>${falta === null ? 'Sem data de prova' : falta === 0 ? 'A prova é hoje' : `Prova em ${num(falta)} ${pl(falta, 'dia', 'dias')}`}</p></div>` : '<div><dt>Nota estimada</dt><dd>Sem foco</dd><p>Marque um concurso em foco</p></div>'}
    </dl>`;
}
function hoje() {
    const c = C.ciclo(), i = c.daVez, q = C.filaQuestoes(), e = C.filaErros(), t = C.filaTeoria(), th = tarefasDeHoje();
    const nomeDe = (x) => x.tipo === 'atividade' ? x.l.nome : x.g ? x.g.nome : '';
    const aulas = i ? C.aulasDoItem(i) : [];
    const ass = (id) => C.porId('assuntos').get(Number(id));
    const linha = (tipo, n, un, titulo, det, acao, sub) => `<article class="linha"><div><p class="pq t2">${tipo} <span class="t3">· ${n ? `${num(n)} ${un}` : 'em dia'}</span></p><h3>${esc(titulo)}</h3><p class="pq t3">${esc(det)}</p></div>${n ? `<button type="button" class="bt" data-ir="revisar" data-sub="${sub}">${acao}</button>` : ''}</article>`;
    const q0 = q.lista[0], e0 = e[0], t0 = t[0], a0 = q0 && ass(q0.assunto_id);
    return `<section class="sec"><h2 style="font-size:22px;line-height:30px;margin-bottom:16px">Hoje</h2><div class="hoje">
        <article class="cartao"><p class="tarja"><span class="logo p"></span>${!i ? 'Ciclo' : i.tipo === 'atividade' ? 'Atividade da vez no Ciclo' : 'Aula da vez no Ciclo'}</p>
        ${i ? `<div>${i.tipo === 'atividade' ? '' : `<p class="t2">${esc(nomeDe(i))}</p>`}<h3 class="gr">${esc(C.tituloDoCiclo(i))}</h3></div>
            ${aulas.length ? `<div class="fila">${aulas.map(l => `<a class="bt" style="white-space:normal;padding:8px 14px" href="${link(l.url)}" target="_blank" rel="noopener noreferrer">${ic('abrir')}${esc(l.nome)}</a>`).join('')}</div>` : ''}
            <div class="fila" style="margin-top:auto"><button type="button" class="bt pri" data-ir="estudar">Estudar</button></div>
            ${c.proximos.length ? `<p class="pq t3" style="padding-top:16px;border-top:1px solid var(--lin)">Depois: ${esc(c.proximos.map(nomeDe).join(', '))}</p>` : ''}` : '<p class="t2">Nada na fila do Ciclo</p>'}</article>
        <div class="cartao linhas">
            ${linha('Questões', q.questoes, 'na fila', a0 ? `${C.nomeMateria(a0.materia_id)}: ${C.nomeAssunto(a0)}` : 'Nenhuma revisão para hoje', a0 ? `Nível ${a0.nivel_revisao || 1}, sessão de ${q.sessao} questões` : '', 'Responder', 'questoes')}
            ${linha('Erros', e.length, 'na fila', e0 ? `${C.nomeMateria((e0.a || {}).materia_id)}: ${C.nomeAssunto(e0.a)}` : 'Nenhum erro para rever', e0 ? [`Etapa ${e0.e.nivel_revisao || 1}`, e0.e.tipo_erro].filter(Boolean).join(', ') : '', 'Rever', 'erros')}
            ${linha('Revisão teórica', t.length, 'na fila', t0 ? `${C.nomeMateria(t0.a.materia_id)}: ${C.nomeAssunto(t0.a)}` : 'Nenhuma teoria para hoje', t0 ? (t0.taxa === null ? 'Sem questões respondidas' : `${Math.round(t0.taxa)}% de acerto`) : '', 'Ler resumo', 'teoria')}
            ${th.length ? `<article class="linha"><div><p class="pq t2">Tarefas <span class="t3">· ${num(th.length)} ${pl(th.length, 'para hoje ou atrasada', 'para hoje ou atrasadas')}</span></p><h3>${esc(th[0].titulo)}</h3><p class="pq t3">${th[0].data_entrega === C.getTodayStr() ? 'Hoje' : `Era para ${dia(th[0].data_entrega)}`}</p></div><button type="button" class="bt" data-ir="tarefas" data-sub="tarefas">Ver tarefas</button></article>` : ''}
        </div></div></section>`;
}
// Os dois gráficos da semana têm a mesma altura: título, barras e andamento da meta
const semanal = (titulo, x, escrever, metaTxt, barras, lado) => `<article class="cartao semanal"><div class="entre"><h2>${titulo}</h2><div style="text-align:right"><p>${escrever(x ? x.total : 0)}${x && x.meta ? ` <span class="t3">de ${metaTxt}</span>` : ''}</p>${x && x.meta ? `<p class="pq ${x.noRitmo ? 'pos' : 'neg'}">${x.noRitmo ? 'No ritmo' : 'Abaixo do ritmo'}</p>` : '<p class="pq t3">Sem meta ativa</p>'}</div></div>${lado || ''}${barras}${x && x.meta ? barra(x.total / x.meta * 100) : ''}</article>`;
const f2 = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
function metas() { const q = C.metas().questoes; return semanal('Questões na semana', q, num, q ? num(q.meta) : '', colunas(q && q.porDia ? q.porDia : [0, 0, 0, 0, 0, 0, 0], String, hojeIdx())); }
function tempo() {
    const t = C.metas().tempo, r = C.getWeekRangeWithOffset(v.semana), dias = C.tempoPorDia(v.semana), passada = v.semana < 0;
    const x = passada || !t ? { total: dias.reduce((a, b) => a + b, 0) } : t;
    return semanal(`<span class="nav-s">Tempo na semana<button type="button" class="bt so liso" data-ac="semana" data-v="-1" aria-label="Semana anterior">${ic('ant')}</button><button type="button" class="bt so liso" data-ac="semana" data-v="1" aria-label="Próxima semana"${passada ? '' : ' disabled'}>${ic('prox')}</button></span>`, x, min, t ? `${t.meta / 60}h` : '', colunas(dias, min, passada ? -1 : hojeIdx())).replace('Sem meta ativa', passada ? `${f2(r.monday)} a ${f2(r.sunday)}` : 'Sem meta ativa');
}
function sessoes() {
    const t = C.tempo(v.p);
    return `<div class="entre" style="align-items:center;flex-wrap:wrap"><h2>Sessões de estudo</h2><div class="fila"><button type="button" class="bt" data-ac="historico">Histórico</button><button type="button" class="bt" data-ac="registrar">Registrar sessão</button></div></div>
        ${t.sessoes.length ? `<p class="pq t3" style="margin:14px 0 8px">Hoje</p><ul class="fichas">${t.sessoes.map(s => `<li>${esc(s.nome)} <span class="t3">${min(s.min)}</span></li>`).join('')}</ul>` : '<p class="pq t3" style="margin-top:14px">Nenhuma sessão hoje</p>'}
        ${t.porMateria.length ? `<details style="margin-top:12px"><summary class="tab"><span>Tempo por matéria</span><span class="v2 pq t3">${ONDE[v.p.tipo]}</span></summary>${t.porMateria.map(m => `<div style="padding:8px 0"><div class="entre"><span>${esc(m.nome)}</span><span style="white-space:nowrap">${min(m.min)} <span class="t3">${m.pct}%</span></span></div>${barra(m.min / t.porMateria[0].min * 100)}</div>`).join('')}</details>` : ''}`;
}
function constancia() {
    const k = C.constancia();
    return `<div class="entre" style="align-items:center;min-height:44px"><h2>Constância</h2><span>${k.pct}% <span class="t3">dos últimos 30 dias</span></span></div>
        <div class="bolhas" style="margin-top:14px" role="img" aria-label="${k.trinta.filter(x => x.estudou).length} dias estudados nos últimos 30">${k.trinta.map((x, i) => `<i class="${x.estudou ? 'on' : ''}${i === 29 ? ' h' : ''}" title="${dia(x.dia)}${x.estudou ? ', estudou' : ''}"></i>`).join('')}</div>
        <p class="pq t3" style="margin-top:12px">${num(k.total)} ${pl(k.total, 'dia', 'dias')} de estudo no total. Recorde de ${num(k.recorde)} ${pl(k.recorde, 'dia seguido', 'dias seguidos')}</p>`;
}
function desempenho() {
    const d = C.desempenho(v.p, visao()), q = (o) => visao() === 'liquida' ? `${o.pontos} pts de ${o.total}` : `${o.certas} de ${o.total}`;
    return `<div><div class="entre" style="flex-wrap:wrap;align-items:center;margin-bottom:8px"><h2>Desempenho em questões</h2><select data-mu="visao" aria-label="Visão">${opcoes([['padrao', 'Visão padrão'], ['liquida', 'Visão líquida']], visao())}</select></div>
        ${d.tentativas ? `<p class="pq t3" style="margin-bottom:8px">${visao() === 'liquida' ? `${num(d.certas)} acertos menos ${num(d.erradas)} erros` : `${num(d.certas)} ${pl(d.certas, 'acerto', 'acertos')} em ${num(d.distintas)} ${pl(d.distintas, 'questão', 'questões')}`}${d.tentativas !== d.distintas ? `, ${num(d.tentativas)} respostas` : ''}. Do pior para o melhor</p>
        ${d.materias.map(m => `<details><summary class="tab"><span>${esc(m.nome)}</span><span class="q">${q(m)}</span><span class="v ${corPct(m.pct)}">${m.pct}%</span></summary><div class="sub">${m.assuntos.map(a => `<div class="tab"><span>${esc(C.semNumero(a.nome))}</span><span class="q">${q(a)}</span><span class="v ${corPct(a.pct)}">${a.pct}%</span></div>`).join('')}</div></details>`).join('')}` : '<p class="vazio">Nenhuma questão respondida no período</p>'}</div>`;
}
function grafico(pts) {
    const cel = window.innerWidth <= 760, L = cel ? Math.max(260, window.innerWidth - 40) : 640, A = 210, e = 6, dir = 40, topo = 26, base = 172, n = pts.length, x = (i) => n === 1 ? (L - dir) / 2 : e + i * (L - dir - 2 * e) / (n - 1), y = (p) => base - p / 100 * (base - topo);
    const passo = Math.max(1, Math.ceil(n / (cel ? 4 : 9))), u = pts[n - 1];
    return `<svg class="grafico" viewBox="0 0 ${L} ${A}" role="img" aria-label="Acerto de ${pts[0].pct}% em ${pts[0].rotulo} a ${u.pct}% em ${u.rotulo}">
        ${[0, 50, 100].map(p => `<line x1="0" x2="${L - dir}" y1="${y(p)}" y2="${y(p)}" stroke="var(--lin)"/><text x="${L - dir + 8}" y="${y(p) + 4}">${p}%</text>`).join('')}
        <polyline points="${pts.map((p, i) => `${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--tx2)" stroke-width="2" stroke-linejoin="round"/>
        ${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.pct).toFixed(1)}" r="${i === n - 1 ? 5.5 : 3.5}" fill="${i === n - 1 ? 'var(--mar)' : 'var(--bg)'}" stroke="${i === n - 1 ? 'var(--tx)' : 'var(--tx2)'}" stroke-width="1.6"><title>${esc(p.rotulo)}: ${p.pct}%, ${p.certas} de ${p.total}</title></circle>`).join('')}
        <text x="${n === 1 ? x(0) : x(n - 1)}" y="${y(u.pct) - 12}" text-anchor="${n === 1 ? 'middle' : 'end'}" style="font-size:15px;font-weight:600;fill:var(--tx)">${u.pct}%</text>
        ${pts.map((p, i) => i === n - 1 || (i % passo === 0 && n - 1 - i >= passo) ? `<text x="${x(i).toFixed(1)}" y="${A - 12}" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${esc(p.rotulo)}</text>` : '').join('')}</svg>`;
}
function evolucao() {
    const pts = C.evolucao(v.grupo, v.materia);
    return `<div><div class="entre" style="flex-wrap:wrap;align-items:center;margin-bottom:12px"><h2>Evolução do acerto</h2><div class="fila dupla"><select data-mu="grupo" aria-label="Agrupar">${opcoes([['semana', 'Por semana'], ['mes', 'Por mês']], v.grupo)}</select><select data-mu="materia" aria-label="Matéria" >${opcoes([['todas', 'Todas as matérias'], ...C.materiasRaiz().map(m => [m.id, m.nome])], v.materia)}</select></div></div>
        ${pts.length ? grafico(pts) : '<p class="vazio">Nenhuma questão respondida nesse filtro</p>'}</div>`;
}
function cobertura() {
    const c = C.cobertura(), t = C.totais(), lista = v.todas ? c : c.slice(0, 5);
    return `<div style="margin-top:32px"><h2>Cobertura de questões</h2><p class="pq t3" style="margin-bottom:4px">${num(t.materias)} matérias e ${num(t.assuntos)} assuntos ativos. Da menor cobertura para a maior</p>
        ${lista.map(r => `<div class="tab"><span>${esc(r.nome)}</span><span class="q">${num(r.feitas)} de ${num(r.total)}</span><span class="v">${r.pct}%</span></div>`).join('') || '<p class="vazio">Nenhuma questão cadastrada</p>'}
        ${c.length > 5 ? `<button type="button" class="bt" data-ac="todas" style="margin-top:12px">${v.todas ? 'Ver menos' : 'Ver todas as matérias'}</button>` : ''}</div>`;
}

const PARTES = { constancia, sessoes, numeros, hoje, metas, tempo, desempenho, evolucao, cobertura };
export const titulo = 'Início';
export function desenhar(el) {
    const foco = C.concursosEmFoco(), data = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 de /, ' 1º de ');
    el.innerHTML = `<header class="cab"><div><h1>Início</h1><p class="t2">${data[0].toUpperCase() + data.slice(1)}</p><p class="pq t3">${foco.length ? `Em foco: ${esc(foco.map(c => c.nome).join(', '))}` : 'Nenhum concurso em foco'}</p></div>
        <div class="fila"><label class="fila pq t2">Período <select data-mu="periodo">${opcoes(PERIODOS, v.p.tipo)}</select></label>
        ${v.p.tipo === 'escolher' ? `<label class="com-data">De <input type="date" data-mu="de" value="${v.p.de}"></label><label class="com-data">Até <input type="date" data-mu="ate" value="${v.p.ate}"></label>` : ''}</div></header>
        <div data-parte="numeros"></div><div data-parte="hoje"></div>
        <section class="sec semanas"><div data-parte="metas"></div><div data-parte="tempo"></div><div class="cartao baixo-s" data-parte="sessoes"></div><div class="cartao baixo-s" data-parte="constancia"></div></section>
        <section class="sec duas"><div data-parte="desempenho"></div><div><div data-parte="evolucao"></div><div data-parte="cobertura"></div></div></section>`;
    Object.keys(PARTES).forEach(n => parte(el, n));
}
const parte = (el, n) => { el.querySelector(`[data-parte=${n}]`).innerHTML = PARTES[n](); };

export const acoes = {
    semana(el, b) { v.semana = Math.min(0, v.semana + Number(b.dataset.v)); parte(el, 'tempo'); },
    todas(el) { v.todas = !v.todas; parte(el, 'cobertura'); },
    registrar() { formTempo(); }, historico() { historico(); }
};
export const mudancas = {
    periodo(el, s) { v.p = { tipo: s.value, de: v.p.de, ate: v.p.ate }; desenhar(el); },
    de(el, s) { v.p = { ...v.p, de: s.value }; ['numeros', 'sessoes', 'desempenho'].forEach(n => parte(el, n)); },
    ate(el, s) { v.p = { ...v.p, ate: s.value }; ['numeros', 'sessoes', 'desempenho'].forEach(n => parte(el, n)); },
    visao(el, s) { v.visao = s.value; parte(el, 'numeros'); parte(el, 'desempenho'); },
    async concNota(el, s) { await armazem.setItem('gabnovo_concurso_nota', s.value); parte(el, 'numeros'); const n = el.querySelector('[data-mu=concNota]'); if (n) n.focus(); },
    grupo(el, s) { v.grupo = s.value; parte(el, 'evolucao'); },
    materia(el, s) { v.materia = s.value; parte(el, 'evolucao'); }
};

const grupos = (atual) => `<optgroup label="Matérias">${opcoes(C.materiasRaiz().map(m => ['m' + m.id, m.nome]), atual)}</optgroup><optgroup label="Categorias">${opcoes(C.categorias().map(c => ['c' + c, c]), atual)}</optgroup>`;
function formTempo(reg, voltar) {
    const atual = reg ? (reg.categoria_custom ? 'c' + reg.categoria_custom : 'm' + reg.materia_id) : '';
    janela(reg ? 'Editar sessão' : 'Registrar sessão', `<form class="campos"><label>Data<input type="date" name="data" value="${reg ? esc(reg.data) : C.getTodayStr()}" required></label><label>Duração em minutos<input type="number" name="min" min="1" max="1440" inputmode="numeric" placeholder="50" value="${reg ? Number(reg.minutos) || '' : ''}" required></label>
        <label class="todo">Matéria ou categoria<select name="onde">${grupos(atual)}</select></label><div class="todo fila" style="justify-content:flex-end"><button class="bt pri">Salvar</button></div></form>`, (c, fechar) => {
        c.querySelector('form').onsubmit = async (e) => {
            e.preventDefault();
            const f = e.target, o = f.onde.value, novo = Object.assign({}, reg, { data: f.data.value, minutos: parseInt(f.min.value, 10), materia_id: o[0] === 'm' ? Number(o.slice(1)) : null, categoria_custom: o[0] === 'c' ? o.slice(1) : null });
            f.querySelector('button').disabled = true;
            await gravar('horas_estudo', novo);
            fechar(); recado(reg ? 'Sessão alterada' : 'Sessão registrada');
            if (voltar) voltar();
        };
    });
}
function historico(quantos = 60) {
    const todas = D.horas_estudo.slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')) || (b.id || 0) - (a.id || 0));
    janela('Histórico de tempo', `<p class="pq t3" style="margin-bottom:8px">${num(todas.length)} ${pl(todas.length, 'sessão', 'sessões')}</p>${todas.slice(0, quantos).map(h => `<div class="linha" style="padding:8px 0"><div><p>${esc(h.categoria_custom || C.nomeMateria(h.materia_id) || 'Geral')}</p><p class="pq t3">${dia(h.data)}, ${min(h.minutos)}</p></div><button type="button" class="bt" data-ed="${h.id}">Editar</button><button type="button" class="bt so perigo" data-ex="${h.id}" aria-label="Excluir sessão de ${dia(h.data)}">${ic('lixo')}</button></div>`).join('') || '<p class="vazio">Nenhuma sessão registrada</p>'}${todas.length > quantos ? '<button type="button" class="bt" data-mais style="margin-top:12px;width:100%">Ver mais</button>' : ''}`, (c) => {
        c.onclick = async (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.mais !== undefined) return historico(quantos + 100);
            const reg = todas.find(h => String(h.id) === (b.dataset.ed || b.dataset.ex));
            if (b.dataset.ed) return formTempo(reg, () => historico(quantos));
            await excluir('horas_estudo', reg.id); historico(quantos);
            recado('Sessão excluída', { texto: 'Desfazer', fazer: async () => { await gravar('horas_estudo', reg); } });
        };
    });
}
