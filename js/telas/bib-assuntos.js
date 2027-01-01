// Biblioteca: lista de assuntos, página do assunto e cadastro
import { D } from '../dados.js';
import * as C from '../calculos.js';
import * as E from '../estudo.js';
import * as S from '../resumo.js';
import * as Q from '../questao.js';
import * as K from '../cadastro.js';
import * as R from '../regras-base.js';
import { escolherAssuntos, rotuloAssunto } from '../assuntos.js';
import { esc, link, pl, num, dia, ic, opcoes, recado, janela, abas } from '../ui.js';

const v = { mat: '', conc: '', sit: '', ordem: '', busca: '', abertas: new Set(), lim: 60, parte: 'resumo', novo: null };
export const bt = (ac, val, t, cls = '', extra = '') => `<button type="button" class="bt ${cls}" data-ac="${ac}" data-v="${esc(val)}" ${extra}>${t}</button>`;
export const voltar = (ac, t) => `<button type="button" class="bt liso volta" data-ac="${ac}">${ic('ant')}${t}</button>`;
export const ass = (id) => C.porId('assuntos').get(Number(id));
export const nomeRaiz = (m) => String(m.nome || '').trim().replace(/\.$/, '');
export const raizes = () => C.lembrar('raizesB', () => D.materias.filter(K.ehRaiz).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
export const qtdQuestoes = () => C.lembrar('qtdQ', () => { const m = new Map(); D.questoes.forEach(q => m.set(Number(q.assunto_id), (m.get(Number(q.assunto_id)) || 0) + 1)); return m; });
const feitas = () => C.lembrar('feitasB', () => { const m = new Map(); D.historico_tentativas.forEach(t => { const k = Number(t.assunto_id), x = m.get(k) || [0, 0]; x[0]++; if (R.tentativaCerta(t)) x[1]++; m.set(k, x); }); return m; });
const temResumo = (a) => !!String(a.html_conteudo || '').trim(), temAula = (a) => R.linksDoAssunto(a).length > 0;
const pct = (a) => { const f = feitas().get(Number(a.id)); return f ? Math.round(f[1] / f[0] * 100) : null; };
const parado = (a) => !R.assuntoAEstudar(a) && !a.ultima_revisao_teorica && !feitas().has(Number(a.id)) && !qtdQuestoes().has(Number(a.id));
const espera = () => C.lembrar('esperaB', () => R.criarLeitorDeEspera(D));
const situacao = (a) => a.status_estudo_teorico === 'em_fechamento' ? 'Em fechamento' : R.assuntoAEstudar(a) ? (espera()(a) ? 'A estudar, edital fora de foco' : 'A estudar') : `Nível ${a.nivel_revisao || 1}`;
const SIT = [['', 'Todas'], ['estudar', 'A estudar'], ['estudados', 'Estudados'], ['semresumo', 'Sem resumo'], ['semquestao', 'Sem questões'], ['semaula', 'Sem aula'], ['parados', 'Nunca estudados, fora de A estudar'], ['semedital', 'Sem edital']];
const ORD = [['', 'Ordem das aulas'], ['menos', 'Menor acerto'], ['mais', 'Mais feitas'], ['questoes', 'Mais questões']];
const serve = { estudar: R.assuntoAEstudar, estudados: a => !R.assuntoAEstudar(a), semresumo: a => !temResumo(a), semquestao: a => !qtdQuestoes().has(Number(a.id)), semaula: a => !temAula(a), parados: parado, semedital: a => !D.concursos.some(c => K.pertence()(a, c.id)) };
function filtrados() {
    const p = K.plano(v.busca).split(/\s+/).filter(Boolean);
    return D.assuntos.filter(a => (!v.mat || Number(a.materia_id) === Number(v.mat)) && (!v.conc || K.pertence()(a, Number(v.conc))) && (!v.sit || serve[v.sit](a)) && (!p.length || p.every(x => K.plano(rotuloAssunto(a)).includes(x))));
}
const natural = (a, b) => R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b));
function linha(a, comMateria) {
    const f = feitas().get(Number(a.id)), n = qtdQuestoes().get(Number(a.id)) || 0, p = pct(a), falta = [!temResumo(a) && 'sem resumo', !temAula(a) && 'sem aula'].filter(Boolean).join(', ');
    return `<button type="button" class="l-bib" data-ac="assunto" data-v="${a.id}"><span class="n">${esc(C.nomeAssunto(a))}<small>${[comMateria && esc(C.nomeMateria(a.materia_id)), situacao(a), falta].filter(Boolean).join('. ')}</small></span><span class="q">${num(n)} ${pl(n, 'questão', 'questões')}<small>${f ? `${num(f[0])} ${pl(f[0], 'feita', 'feitas')}` : 'Nenhuma feita'}</small></span><span class="p ${p === null ? 't3' : p >= 80 ? 'pos' : p < 60 ? 'neg' : ''}">${p === null ? '' : p + '%'}</span>${ic('prox')}</button>`;
}
export const filtrosAssunto = () => `<div class="filtros-g">
    <label class="lb">Buscar<input type="search" data-dig="aBusca" value="${esc(v.busca)}" placeholder="Nome do assunto"></label>
    <label class="lb">Matéria<select data-mu="aMat"><option value="">Todas</option>${opcoes(raizes().map(m => [m.id, nomeRaiz(m)]), v.mat)}</select></label>
    <label class="lb">Concurso<select data-mu="aConc"><option value="">Todos</option>${opcoes(K.concursos().map(c => [c.id, c.nome]), v.conc)}</select></label>
    <label class="lb">Situação<select data-mu="aSit">${opcoes(SIT, v.sit)}</select></label>
    <label class="lb">Ordem<select data-mu="aOrdem">${opcoes(ORD, v.ordem)}</select></label></div>`;
export function lista() {
    const l = filtrados(), livre = !v.busca.trim() && !v.sit && !v.ordem;
    const conta = `<div class="entre" style="align-items:center;margin:20px 0 4px;flex-wrap:wrap"><p class="pq t3">${num(l.length)} ${pl(l.length, 'assunto', 'assuntos')}</p>${v.sit === 'parados' && l.length ? bt('pararTodos', '', 'Passar todos para A estudar') : ''}</div>`;
    if (!l.length) return conta + '<p class="vazio">Nenhum assunto com esses filtros</p>';
    if (v.ordem) {
        const k = { menos: a => pct(a) === null ? 999 : pct(a), mais: a => -(feitas().get(Number(a.id)) || [0])[0], questoes: a => -(qtdQuestoes().get(Number(a.id)) || 0) }[v.ordem];
        const o = l.slice().sort((a, b) => k(a) - k(b) || natural(a, b)); return conta + o.slice(0, v.lim).map(a => linha(a, true)).join('') + (o.length > v.lim ? bt('aMais', '', `Mostrar mais ${Math.min(60, o.length - v.lim)}`) : '');
    }
    const g = new Map(); l.forEach(a => { const k = Number(a.materia_id); if (!g.has(k)) g.set(k, []); g.get(k).push(a); });
    return conta + [...g].sort((x, y) => C.nomeMateria(x[0]).localeCompare(C.nomeMateria(y[0]), 'pt-BR')).map(([m, x]) => {
        const ab = v.mat || (!livre && l.length <= 80) || v.abertas.has(m), n = x.reduce((t, a) => t + (qtdQuestoes().get(Number(a.id)) || 0), 0), est = x.filter(a => !R.assuntoAEstudar(a)).length;
        return `<div class="mat"><button type="button" class="mat-b" data-ac="aMatB" data-v="${m}" aria-expanded="${!!ab}"><i class="seta"></i><span class="nome">${esc(C.nomeMateria(m) || 'Sem matéria')}<small>${num(est)} de ${num(x.length)} ${pl(x.length, 'assunto estudado', 'assuntos estudados')}</small></span><span class="pontos pq t3">${num(n)} ${pl(n, 'questão', 'questões')}</span></button>${ab ? `<div class="mat-c">${x.sort(natural).map(a => linha(a)).join('')}</div>` : ''}</div>`;
    }).join('');
}

// ----- Página do assunto -----
const proximaQ = (a) => D.revisoes.filter(r => Number(r.assunto_id) === Number(a.id) && r.status === 'Pendente').sort((x, y) => String(x.data_agendada).localeCompare(String(y.data_agendada)))[0];
function proximaT(a) {
    if (a.proxima_revisao_teorica_manual) return a.proxima_revisao_teorica_manual;
    const cfg = R.getTeoricaIntervals(), p = (qtdQuestoes().get(Number(a.id)) || 0) ? pct(a) : null; let d = cfg.inicial || 15;
    if (p !== null) { const f = feitas().get(Number(a.id)), t = f[1] / f[0] * 100; d = t >= 80 ? cfg.excelencia || 60 : t >= 60 ? cfg.alerta || 30 : cfg.perigo || 15; }
    return a.ultima_revisao_teorica ? R.addDaysToLocalStr(a.ultima_revisao_teorica, R.getIntervaloComPeso(a.materia_id, d)) : R.addDaysToLocalStr(a.data_cadastro || C.getTodayStr(), 15);
}
const atraso = (d) => { const t = d ? R.textoAtrasoRevisao(d) : null; return t && t.texto ? ` <span class="pq neg">${esc(t.texto)}</span>` : ''; };
export function pagina(id, el) {
    const a = ass(id); if (!a) { el.innerHTML = voltar('aVoltar', 'Assuntos') + '<p class="vazio">Este assunto foi excluído</p>'; return; }
    const est = R.assuntoAEstudar(a), pq = proximaQ(a), n = qtdQuestoes().get(Number(a.id)) || 0, f = feitas().get(Number(a.id)), eds = K.concursos().filter(c => K.pertence()(a, c.id)), antes = R.idsEstudarAntes(a).map(ass).filter(Boolean), l = R.linksDoAssunto(a), nb = E.caderno_nb(a), vesp = v.parte === 'vespera';
    const bloco = (t, ac, corpo) => `<div class="b-ass"><div class="entre" style="align-items:center"><h3>${t}</h3>${ac}</div>${corpo}</div>`;
    el.innerHTML = `${voltar('aVoltar', 'Assuntos')}<p class="t2">${esc(C.nomeMateria(a.materia_id))}</p><h2 class="tit-g">${esc(R.nomeCompletoAssunto(a))}</h2>
        <div class="fila" style="margin:12px 0 24px">${bt('aNome', a.id, 'Nome e lugar')}${bt('aSituar', a.id, est ? 'Já estudei' : 'Passar para A estudar')}${bt('aExcluir', a.id, 'Excluir', 'perigo liso')}</div>
        <div class="sessao"><section><div class="entre" style="align-items:center;flex-wrap:wrap;margin-bottom:16px">${abas('aParte', [['resumo', 'Resumo'], ['vespera', 'Véspera']], v.parte, 'Resumo ou véspera')}<div class="fila">${!vesp && temResumo(a) ? bt('resumo', a.id, 'Tela cheia') : ''}${bt(vesp ? 'aVesp' : 'aResumo', a.id, vesp ? (S.temVespera(a) ? 'Editar' : 'Escrever') : temResumo(a) ? 'Editar' : 'Cadastrar')}${bt('aInsight', a.id, 'Anotar insight')}</div></div><div id="papel">${vesp ? S.vespera(a) : ''}</div></section>
        <aside class="lateral">
            ${bloco('Questões', bt('aNivel', a.id, 'Ajustar', 'mini liso'), `<p>${num(n)} ${pl(n, 'cadastrada', 'cadastradas')}${f ? `, ${num(f[0])} ${pl(f[0], 'feita', 'feitas')}, ${pct(a)}% de acerto` : ''}</p><p class="t2">${est ? 'A estudar, sem revisão marcada' : `Nível ${a.nivel_revisao || 1}. ${pq ? `Próxima em ${dia(pq.data_agendada)}${atraso(pq.data_agendada)}` : 'Sem revisão marcada'}`}</p><div class="fila">${bt('questoes', a.id, 'Revisar', 'mini', n ? '' : 'disabled')}${bt('aQuestoes', a.id, 'Ver questões', 'mini', n ? '' : 'disabled')}${bt('aImportar', a.id, 'Importar', 'mini')}</div>`)}<hr>
            ${bloco('Teoria', bt('aTeoria', a.id, 'Ajustar', 'mini liso'), `<p>${a.ultima_revisao_teorica ? `Última leitura em ${dia(a.ultima_revisao_teorica)}` : 'Nunca lida'}</p>${est ? '' : `<p class="t2">Próxima em ${dia(proximaT(a))}${atraso(proximaT(a))}</p>`}<div class="fila">${bt('teoria', a.id, 'Revisar', 'mini')}</div>`)}<hr>
            ${bloco('Aulas', bt('aLinks', a.id, 'Editar', 'mini liso'), l.length || nb ? `<div class="fila">${S.materiais(a)}</div>` : '<p class="t3">Nenhuma aula ligada</p>')}<hr>
            ${bloco('Editais', bt('aEditais', a.id, 'Editar', 'mini liso'), `<p class="${eds.length ? '' : 't3'}">${eds.map(c => esc(c.nome)).join(', ') || 'Nenhum edital'}</p>`)}<hr>
            ${bloco('Estudar antes', bt('aAntes', a.id, 'Editar', 'mini liso'), antes.length ? `<ul class="sobre">${antes.map(x => `<li>${esc(C.nomeAssunto(x))}</li>`).join('')}</ul>` : '<p class="t3">Nenhum</p>')}
        </aside></div>`;
    if (!vesp) S.mostrarResumo(el.querySelector('#papel'), a);
}
const jan = (titulo, corpo, salvar, aoAbrir, botao = 'Salvar') => janela(titulo, `<form>${corpo}<div class="fila" style="justify-content:flex-end;margin-top:20px"><button class="bt pri">${botao}</button></div></form>`, (c, fechar) => { if (aoAbrir) aoAbrir(c); c.querySelector('form').onsubmit = async (e) => { e.preventDefault(); if (await salvar(e.target.elements, c) !== false) fechar(); }; });
export { jan };
export const caixas = (nome, lista, marcados) => `<div class="escolhas col">${lista.map(([i, t]) => `<label><input type="checkbox" name="${nome}" value="${i}"${marcados.has(Number(i)) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`;

// ----- Cadastro -----
export function formNovo(el, materia) {
    const n = v.novo = v.novo || { mat: '', nova: '', texto: '', conc: new Set(), est: '', primeira: '', antes: [] }; if (materia) n.mat = String(materia);
    if (n.feitos) { el.innerHTML = `${voltar('aVoltar', 'Assuntos')}<h2>Assuntos cadastrados</h2><p class="t2" style="margin:8px 0 16px">Falta colocar o resumo e as questões. Você pode fazer isso agora ou depois</p><div class="lista-m">${n.feitos.map(ass).filter(Boolean).map(a => `<div class="linha"><div><h3>${esc(C.nomeAssunto(a))}</h3><p class="pq t3">${esc(C.nomeMateria(a.materia_id))}</p></div><div class="fila">${bt('assunto', a.id, 'Abrir')}${bt('aImportar', a.id, 'Importar questões')}</div></div>`).join('')}</div><div class="fila" style="margin-top:20px">${bt('aOutro', '', 'Cadastrar outros', 'pri')}</div>`; return; }
    el.innerHTML = `${voltar('aVoltar', 'Assuntos')}<h2>Cadastrar assuntos</h2><p class="t2" style="margin:8px 0 24px">Um só ou a lista inteira de um edital. O que já existe não é repetido, só ganha o vínculo com o edital</p>
        <div class="campos" style="max-width:820px"><label>Matéria<select data-mu="nMat"><option value="">Escolha</option>${opcoes(raizes().map(m => [m.id, nomeRaiz(m)]), n.mat)}<option value="nova"${n.mat === 'nova' ? ' selected' : ''}>Nova matéria</option></select></label>${n.mat === 'nova' ? `<label>Nome da matéria<input data-dig="nNova" value="${esc(n.nova)}"></label>` : '<span></span>'}
        <label class="todo">Assuntos, um por linha<textarea rows="6" data-dig="nTexto" placeholder="Assunto Geral&#10;Assunto Geral > Assunto Específico&#10;Assunto Geral > Assunto Específico https://link-da-aula">${esc(n.texto)}</textarea></label>
        <label>Situação<select data-mu="nEst">${opcoes([['', 'A estudar'], ['1', 'Já estudado']], n.est)}</select></label>${n.est ? `<label>Primeira revisão<input type="date" data-mu="nPrim" value="${esc(n.primeira)}"></label>` : '<span></span>'}
        <div class="todo"><p class="pq t2">Editais em que caem</p><div class="escolhas">${K.concursos().map(c => `<label><input type="checkbox" data-mu="nConc" value="${c.id}"${n.conc.has(Number(c.id)) ? ' checked' : ''}><span>${esc(c.nome)}</span></label>`).join('') || '<p class="t3">Nenhum concurso cadastrado</p>'}</div></div>
        <div class="todo"><p class="pq t2" style="margin-bottom:6px">Estudar antes (opcional)</p><div id="nAntes"></div></div></div>
        <div class="fila" style="margin-top:20px">${bt('nVer', '', 'Ver prévia', n.plano ? '' : 'pri')}</div>${n.plano ? previa(n) : ''}`;
    n.ler = escolherAssuntos(el.querySelector('#nAntes'), n.antes);
}
function previa(n) {
    const c = (id) => esc((C.porId('concursos').get(id) || {}).nome || ''), novos = n.plano.filter(p => !p.existente && !p.repetido).length, ganha = n.plano.filter(p => p.existente && p.novosVinculos.length).length;
    return `<section class="sec"><h2>Prévia</h2><p class="t2" style="margin:4px 0 12px">${novos} ${pl(novos, 'novo', 'novos')}, ${ganha} ${pl(ganha, 'ganha', 'ganham')} vínculo, ${n.plano.length - novos - ganha} sem mudança</p>${n.conc.size ? '' : '<p class="neg pq">Nenhum edital marcado. Sem edital, os assuntos não entram no Ciclo nem no Diagnóstico</p>'}
        ${n.plano.map(p => `<div class="tab"><span>${esc(p.niveis.join(' › '))}<small class="bl t3">${p.repetido ? 'Repetido na lista, fica de fora' : !p.existente ? `Novo${p.links.length ? `, ${p.links.length} ${pl(p.links.length, 'aula', 'aulas')}` : ''}${(p.estudar_antes || []).length ? `. Depois de ${esc(p.estudar_antes.map(x => C.nomeAssunto(ass(x))).join(' e '))}` : ''}` : p.novosVinculos.length ? `Já existe, ganha o vínculo com ${p.novosVinculos.map(c).join(' e ')}` : 'Já existe, nada muda'}</small></span></div>`).join('')}
        <div class="fila" style="margin-top:20px">${bt('nGravar', '', 'Cadastrar', 'pri', novos + ganha ? '' : 'disabled')}</div></section>`;
}
export function acoes(nav) {
    const re = nav.re, soma = () => { const n = v.novo; if (n && n.ler) n.antes = n.ler(); };
    return {
        aMatB(el, b) { const id = Number(b.dataset.v); v.abertas.has(id) ? v.abertas.delete(id) : v.abertas.add(id); re(); }, aMais() { v.lim += 60; re(); },
        assunto(el, b) { nav.ir('assunto:' + b.dataset.v); }, aVoltar() { nav.ir('assuntos'); }, aParte(el, b) { v.parte = b.dataset.v; re(); },
        resumo(el, b) { S.telaCheia(b.dataset.v); }, aResumo(el, b) { S.editarResumo(b.dataset.v, re); }, aVesp(el, b) { S.editarVespera(b.dataset.v, re); }, aInsight(el, b) { Q.anotarInsight(null, 'biblioteca', Number(b.dataset.v)); },
        aSituar(el, b) { const a = ass(b.dataset.v); return K.situar(a, !R.assuntoAEstudar(a)); },
        async pararTodos() { const l = filtrados(); await K.aplicar([...l.map(a => ['assuntos', Object.assign({}, a, { status_estudo_teorico: 'aguardando_estudo' })]), ...D.revisoes.filter(r => r.status === 'Pendente' && l.some(a => Number(a.id) === Number(r.assunto_id))).map(r => ['revisoes', r.id, null])], `${l.length} ${pl(l.length, 'assunto passou', 'assuntos passaram')} para A estudar`); },
        aExcluir(el, b) { const a = ass(b.dataset.v), c = K.contaDo([a]); K.confirmar('Excluir assunto', `${R.nomeCompletoAssunto(a)} vai para a lixeira com ${c.questoes} ${pl(c.questoes, 'questão', 'questões')}, ${c.erros} ${pl(c.erros, 'erro', 'erros')} do Caderno e o resumo. Dá para restaurar por ${K.DIAS_LIXEIRA} dias.`, 'Excluir', async () => { nav.trocar('assuntos'); await K.excluirAssunto(a); }); },
        aNome(el, b) { nav.ir('materia:' + ass(b.dataset.v).materia_id); nav.editarNo(Number(ass(b.dataset.v).materia_l4_id || ass(b.dataset.v).materia_l3_id || ass(b.dataset.v).materia_l2_id)); },
        aQuestoes(el, b) { nav.ir('questoes:' + b.dataset.v); }, aImportar(el, b) { nav.ir('importar:' + b.dataset.v); },
        aNivel(el, b) {
            const a = ass(b.dataset.v), r = proximaQ(a), i = R.getRevisionIntervals();
            jan('Revisão de questões', `<div class="campos"><label>Nível<select name="n">${opcoes([1, 2, 3, 4, 5].map(x => [x, `Nível ${x} (${i[x]} ${pl(i[x], 'dia', 'dias')})`]), a.nivel_revisao || 1)}</select></label><label>Próxima revisão<input type="date" name="d" value="${esc(r ? r.data_agendada : '')}"></label></div>${R.assuntoAEstudar(a) ? '<p class="pq t3" style="margin-top:8px">Este assunto ainda está em A estudar. A data só passa a valer depois de estudado</p>' : ''}`, async (f) => {
                const ops = [['assuntos', Object.assign({}, a, { nivel_revisao: Number(f.n.value) })]]; if (f.d.value) ops.push(['revisoes', Object.assign({ assunto_id: Number(a.id), data_realizada: null, status: 'Pendente' }, r || {}, { data_agendada: f.d.value })]);
                await K.aplicar(ops, 'Revisão ajustada');
            });
        },
        aTeoria(el, b) { const a = ass(b.dataset.v); jan('Próxima leitura da teoria', `<label class="lb">Data<input type="date" name="d" value="${esc(a.proxima_revisao_teorica_manual || proximaT(a))}"></label><p class="pq t3" style="margin-top:8px">Em branco, o sistema calcula pelo seu acerto</p>`, (f) => K.editar('assuntos', a, { proxima_revisao_teorica_manual: f.d.value || null }, 'Data ajustada')); },
        aLinks(el, b) {
            const a = ass(b.dataset.v), atual = String(a.pdf_data || '').trim() ? R.linksDoAssunto(a).map(x => `${x.nome}: ${x.url}`).join('\n') : '';
            jan('Aulas', `<label class="lb">Uma por linha, com nome e link<textarea name="l" rows="6" placeholder="RFB Dir. Constitucional Aula 08: https://drive.google.com/...">${esc(atual)}</textarea></label><p class="pq t3" style="margin-top:8px">O link do NotebookLM fica na página da matéria</p>`, async (f) => {
                const t = f.l.value.trim(), ruim = t.split('\n').find(x => x.trim() && !/https?:\/\//.test(x)); if (ruim) { recado(`Falta o link em: ${ruim.trim().slice(0, 50)}`); return false; }
                const id = (u) => (String(u).match(/[-\w]{25,}/) || [u])[0], meus = (t.match(/https?:\/\/\S+/g) || []).map(id), outro = D.assuntos.find(x => x.id !== a.id && R.linksDoAssunto(x).some(k => meus.includes(id(k.url))));
                await K.editar('assuntos', a, { pdf_data: t || null, pdf_name: t ? a.pdf_name || 'Link Google Drive' : null }, outro ? `Aulas salvas. Uma delas já está em ${C.nomeAssunto(outro)}` : 'Aulas salvas');
            });
        },
        aEditais(el, b) { const a = ass(b.dataset.v), tem = new Set(D.concursos.filter(c => K.pertence()(a, c.id)).map(c => Number(c.id))); jan('Editais em que cai', caixas('c', K.concursos().map(c => [c.id, c.nome]), tem), async (f, c) => { const quer = new Set([...c.querySelectorAll('input:checked')].map(i => Number(i.value))), ops = D.concursos.filter(x => quer.has(Number(x.id)) !== tem.has(Number(x.id))).flatMap(x => K.opsVinculos(x.id, new Map([[Number(a.id), quer.has(Number(x.id))]]))); await K.aplicar(ops, 'Editais salvos'); }); },
        aAntes(el, b) { const a = ass(b.dataset.v); let ler; jan('Estudar antes', '<div id="ant"></div><p class="pq t3" style="margin-top:8px">O assunto só aparece no Ciclo depois destes</p>', async () => { const l = ler(); if (l.some(x => R.cadeiaEstudarAntes && ciclico(a.id, x))) { recado('Um deles já depende deste assunto'); return false; } await K.editar('assuntos', a, { estudar_antes: l }); }, (c) => { ler = escolherAssuntos(c.querySelector('#ant'), R.idsEstudarAntes(a), x => x.id !== a.id); }); },
        nVer(el) {
            soma(); const n = v.novo, itens = R.lerListaDeAssuntos(n.texto), nova = n.mat === 'nova' ? n.nova.trim() : ''; if (!n.mat || (n.mat === 'nova' && !nova)) return recado('Escolha a matéria'); if (!itens.length) return recado('Escreva pelo menos um assunto');
            const ja = nova && D.materias.find(m => K.ehRaiz(m) && R.chaveAssunto(m.nome) === R.chaveAssunto(nova)), mid = nova ? (ja ? Number(ja.id) : 0) : Number(n.mat);
            n.plano = R.planejarAssuntos(D, itens.map(i => Object.assign(i, { materia_id: mid, nova_materia: nova, concursos: [...n.conc] })));
            n.plano.filter(p => !p.existente && !p.repetido).forEach(p => { p.estudar_antes = n.antes.length ? n.antes : mid ? R.anteriorNaNumeracao(D.assuntos, p) : []; }); re(); const s = el.querySelector('.sec'); if (s) s.scrollIntoView({ block: 'start' });
        },
        async nGravar() { const n = v.novo; const ids = await K.criarAssuntos(n.plano, !!n.est, n.primeira); v.novo = { feitos: ids, mat: n.mat === 'nova' ? '' : n.mat }; re(); window.scrollTo(0, 0); },
        aOutro() { v.novo = null; re(); }
    };
}
const ciclico = (meu, x, vistos = new Set()) => { if (Number(x) === Number(meu)) return true; if (vistos.has(x)) return false; vistos.add(x); return R.idsEstudarAntes(ass(x)).some(y => ciclico(meu, y, vistos)); };
export const comecarNovo = () => { if (v.novo && v.novo.feitos) v.novo = null; };
export function mudancas(nav) {
    const n = () => v.novo, limpa = () => { if (n().ler) n().antes = n().ler(); n().plano = null; nav.re(); };
    return { aMat(el, s) { v.mat = s.value; nav.re(); }, aConc(el, s) { v.conc = s.value; nav.re(); }, aSit(el, s) { v.sit = s.value; v.lim = 60; nav.re(); }, aOrdem(el, s) { v.ordem = s.value; v.lim = 60; nav.re(); },
        nMat(el, s) { n().mat = s.value; limpa(); }, nEst(el, s) { n().est = s.value; limpa(); }, nPrim(el, s) { n().primeira = s.value; }, nConc(el, s) { s.checked ? n().conc.add(Number(s.value)) : n().conc.delete(Number(s.value)); limpa(); } };
}
export const digitar = { aBusca(el, i) { v.busca = i.value; el.querySelector('#lista-b').innerHTML = lista(); }, nNova(el, i) { v.novo.nova = i.value; }, nTexto(el, i) { v.novo.texto = i.value; } };
