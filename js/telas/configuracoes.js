// Configurações. Cada campo é salvo ao mudar.
import { D, conexao, temRetrato, retrato } from '../dados.js';
import { armazem } from '../config.js';
import * as R from '../regras-base.js';
import { concursos, lerBackup, aplicar } from '../cadastro.js';
import { bt, jan } from './bib-assuntos.js';
import { esc, pl, ic, opcoes, recado, abas, janela, centrar } from '../ui.js';

const v = { aba: 'metas' };
let tela = null;
const json = (k, padrao) => { try { return Object.assign({}, padrao, JSON.parse(armazem.getItem(k) || '{}')); } catch (e) { return padrao; } };
const inteiro = (k, p) => { const n = parseInt(armazem.getItem(k), 10); return n > 0 ? n : p; };
const num1 = (k, t, valor, o = {}) => `<label class="l-num"><span>${t}${o.d ? `<small>${o.d}</small>` : ''}</span><input type="number" inputmode="${o.passo ? 'decimal' : 'numeric'}" min="${o.min || 1}" max="${o.max || 999}" step="${o.passo || 1}" data-mu="num" data-k="${k}"${o.s ? ` data-s="${o.s}"` : ''} value="${esc(valor)}"></label>`;
const liga = (k, t, on, d) => `<label class="l-liga"><span>${t}${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" data-mu="liga" data-k="${k}"${on ? ' checked' : ''}></label>`;
const grupo = (t, d, corpo) => `<section class="g-cfg"><h2>${t}</h2>${d ? `<p class="pq t3" style="margin:4px 0 12px">${d}</p>` : ''}${corpo}</section>`;
const campo = (k) => armazem.campo(k);
const metas = () => grupo('Metas da semana', '', liga('meta_questoes_ativa', 'Meta de questões', campo('meta_questoes_ativa')) + num1('meta_questoes_valor', 'Questões por semana', campo('meta_questoes_valor') || '', { max: 9999 }) + liga('meta_tempo_ativa', 'Meta de tempo', campo('meta_tempo_ativa')) + num1('meta_tempo_valor_horas', 'Horas por semana', campo('meta_tempo_valor_horas') || '', { min: .5, max: 168, passo: .5 }))
    + grupo('Sessão de questões', '', num1('config_qtd_questoes_sessao', 'Questões por sessão', R.getSessaoQtdConfig(), { max: 50 }) + num1('config_pct_acerto_evoluir', 'Acerto para subir de nível, em %', R.getEvolucaoPctConfig(), { max: 100 }) + num1('config_meta_erros_dia', 'Erros do Caderno por dia', R.getMetaErrosDia()))
    + grupo('Diagnóstico', '', num1('config_diag_min_questoes', 'Mínimo de questões por matéria', R.getDiagMinQuestoes(), { d: 'Abaixo disso aparece Poucos dados' }) + num1('config_estag_min_tentativas', 'Mínimo de respostas por assunto', R.getEstagMinTentativas(), { min: 2, d: 'Para entrar em Assuntos que não evoluem' }) + num1('config_estag_delta_pp', 'Melhora mínima, em pontos', R.getEstagDeltaPP(), { d: 'Menos que isso conta como parado' }));
function revisoes() {
    const r = R.getRevisionIntervals(), t = R.getTeoricaIntervals(), e = R.getErrorIntervals(), T = [['inicial', 'Assunto novo'], ['perigo', 'Acerto abaixo de 60%'], ['alerta', 'Acerto de 60% a 79%'], ['excelencia', 'Acerto de 80% ou mais']];
    return grupo('Questões', 'Dias até a próxima revisão, em cada nível do assunto', [1, 2, 3, 4, 5].map(n => num1('config_intervals_revision', `Nível ${n}`, r[n], { s: n })).join(''))
        + grupo('Teoria', 'Dias até reler, conforme o seu acerto. O peso da matéria também ajusta', T.map(([k, x]) => num1('config_intervals_teorica', x, t[k], { s: k })).join(''))
        + grupo('Caderno de Erros', 'Dias até rever o erro, em cada etapa', [1, 2, 3, 4, 5].map(n => num1('config_intervals_errors_v2', `Etapa ${n}`, e[n], { s: n })).join(''))
        + grupo('Revisão por matéria', 'Para matérias com a teoria concluída', num1('gabaritei_cfg_manutencao_intervalo', 'Dias entre uma revisão e outra', inteiro('gabaritei_cfg_manutencao_intervalo', 60), { max: 365 }) + liga('gabaritei_cfg_manutencao_algoritmo_foco', 'Ajustar pelo peso no edital', armazem.getItem('gabaritei_cfg_manutencao_algoritmo_foco') !== '0', 'Matéria de peso alto volta antes'));
}
const prios = () => Array.from({ length: 10 }, (_, i) => String(armazem.getItem(`config_banca_prio_${i + 1}`) || '').trim()).filter(Boolean);
const itens = (l, tipo) => `<ul class="l-itens">${l.map((x, i) => `<li><span>${esc(x)}</span>${bt('tirar', tipo + ':' + i, ic('fechar'), 'so liso', `aria-label="Tirar ${esc(x)}"`)}</li>`).join('')}</ul><form class="rapida" data-lista="${tipo}"><input name="x" maxlength="80" placeholder="Adicionar" aria-label="Adicionar"><button class="bt">Adicionar</button></form>`;
function listas() {
    const p = prios(), cont = new Map(); D.questoes.forEach(q => { const b = String(q.banca || '').trim(); if (b) cont.set(b, (cont.get(b) || 0) + 1); });
    const tem = new Set(p.map(x => x.toUpperCase())), livres = [...cont].filter(([b]) => !tem.has(b.toUpperCase())).sort((a, b) => b[1] - a[1]).map(([b]) => [b, b]);
    return grupo('Bancas prioritárias', 'As questões são escolhidas nesta ordem. Até 10', `<ul class="l-itens">${p.map((b, i) => `<li><b>${i + 1}</b><span>${esc(b)}</span>${bt('banca', i + ':-1', ic('subir'), 'so liso', `aria-label="Subir ${esc(b)}"${i ? '' : ' disabled'}`)}${bt('banca', i + ':1', ic('descer'), 'so liso', `aria-label="Descer ${esc(b)}"${i < p.length - 1 ? '' : ' disabled'}`)}${bt('banca', i + ':0', ic('fechar'), 'so liso', `aria-label="Tirar ${esc(b)}"`)}</li>`).join('') || '<li class="t3">Nenhuma</li>'}</ul>${p.length < 10 ? `<label class="lb" style="max-width:360px;margin-top:12px">Adicionar banca<select data-mu="maisBanca"><option value="">Escolha</option>${opcoes(livres, '')}</select></label>` : ''}`)
        + grupo('Motivos de erro', 'Aparecem quando você salva uma questão no Caderno de Erros', itens(R.getErrorTypes(), 'erro')) + grupo('Categorias de tempo', 'Para registrar tempo que não é de uma matéria', itens(R.getCustomStudyCategories(), 'tempo'));
}
function conta() {
    const c = conexao.nuvem && conexao.nuvem.conta ? conexao.nuvem.conta() : null, tem = c && c.formas.includes('password');
    return grupo('Conta', c && c.email ? esc(c.email) : '', `<p class="t2">${tem ? 'Você pode entrar com o Google ou com e-mail e senha' : 'Você entra com o Google'}</p><div class="fila" style="margin-top:12px">${tem ? '' : bt('login', '', 'Criar login com e-mail e senha')}${bt('sair', '', 'Sair')}</div>`)
        + grupo('Seus dados', `${D.questoes.length.toLocaleString('pt-BR')} questões e ${D.assuntos.length} assuntos neste aparelho`, `<div class="fila">${bt('backup', '', 'Baixar backup')}${bt('edital', '', 'Baixar matérias e assuntos')}<label class="bt">Restaurar backup<input type="file" accept=".json,application/json" data-mu="volta" class="oculto"></label></div><div id="retrato"></div><p class="pq t3" style="margin-top:10px">O backup é um arquivo com tudo, para guardar. Restaurar mostra o que vai mudar antes de gravar</p>`)
        + grupo('Sistema anterior', 'Usa os mesmos dados. O que você fizer em um aparece no outro', `<a class="bt" href="antigo/">Abrir o sistema anterior</a>`);
}
const ABAS = [['metas', 'Metas e sessão'], ['revisoes', 'Intervalos'], ['listas', 'Bancas e listas'], ['conta', 'Conta e dados']];
export const titulo = 'Configurações';
export function abrir(s) { if (ABAS.some(a => a[0] === s)) v.aba = s; }
export function desenhar(el) {
    tela = el; el.innerHTML = `<header class="cab"><h1>Configurações</h1></header><div id="abas">${abas('aba', ABAS, v.aba, 'Partes')}</div><div id="corpo" style="max-width:680px">${{ metas, revisoes, listas, conta }[v.aba]()}</div>`;
    el.querySelectorAll('form[data-lista]').forEach(f => { f.onsubmit = (e) => { e.preventDefault(); const x = f.x.value.trim(), t = f.dataset.lista, l = t === 'erro' ? R.getErrorTypes() : R.getCustomStudyCategories(); if (!x) return; if (l.some(y => y.toLowerCase() === x.toLowerCase())) return recado('Já está na lista'); guardar({ [LISTA[t]]: JSON.stringify([...l, x]) }, 'Adicionado'); }; });
    if (v.aba === 'conta') temRetrato().then(s => { const r = el.querySelector('#retrato'); if (s && r) r.innerHTML = `<div class="fila" style="margin-top:8px">${bt('retrato', '', 'Baixar a cópia do dia da troca')}</div>`; }).catch(() => {});
    centrar(el);
}
const LISTA = { erro: 'config_error_types', tempo: 'config_custom_study_categories' };
const re = () => { const y = window.scrollY; desenhar(tela); window.scrollTo(0, y); };
// Grava e oferece Desfazer
async function guardar(novos, texto = 'Salvo', redesenhar = true) {
    const antes = Object.fromEntries(Object.keys(novos).map(k => { const x = armazem.campo(k), y = armazem.getItem(k); return [k, typeof x === 'boolean' ? String(x) : y === null ? '' : y]; }));
    for (const k in novos) await armazem.setItem(k, novos[k]); if (redesenhar) re();
    recado(texto, { texto: 'Desfazer', fazer: async () => { for (const k in antes) await armazem.setItem(k, antes[k]); re(); } });
}
const gravarBancas = (l, t) => guardar(Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`config_banca_prio_${i + 1}`, l[i] || ''])), t);
function baixar(nome, texto, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
export const acoes = {
    aba(el, b) { v.aba = b.dataset.v; re(); },
    banca(el, b) { const [i, d] = b.dataset.v.split(':').map(Number), l = prios(); if (d) [l[i], l[i + d]] = [l[i + d], l[i]]; else l.splice(i, 1); return gravarBancas(l, d ? 'Ordem salva' : 'Banca retirada'); },
    tirar(el, b) { const [t, i] = b.dataset.v.split(':'), l = (t === 'erro' ? R.getErrorTypes() : R.getCustomStudyCategories()).slice(); if (t === 'erro' && l.length < 2) return recado('Precisa ficar pelo menos um motivo'); l.splice(Number(i), 1); return guardar({ [LISTA[t]]: JSON.stringify(l) }, 'Retirado da lista. O que já foi registrado continua'); },
    login() { jan('Login com e-mail e senha', '<p class="t2" style="margin-bottom:12px">Vale para a mesma conta. Depois você entra de um jeito ou de outro</p><label class="lb">E-mail<input type="email" name="e" required autocomplete="username"></label><label class="lb" style="margin-top:16px">Senha, com 6 caracteres ou mais<input type="password" name="s" required minlength="6" autocomplete="new-password"></label>', async (f) => { try { await conexao.nuvem.criarLoginEmail(f.e.value.trim(), f.s.value); recado('Login criado'); re(); } catch (x) { recado({ 'auth/email-already-in-use': 'Este e-mail já está em outra conta', 'auth/credential-already-in-use': 'Este e-mail já está em outra conta', 'auth/weak-password': 'Senha fraca. Use 6 caracteres ou mais', 'auth/invalid-email': 'E-mail inválido', 'auth/provider-already-linked': 'Este login já existe na sua conta', 'auth/requires-recent-login': 'Saia, entre de novo e repita' }[x.code] || 'Não consegui criar o login. Tente de novo'); return false; } }, null, 'Criar'); },
    backup() { const d = {}; Object.keys(D).forEach(k => { if (!['sessoes', 'lixeira', 'exclusoes', 'ajustes'].includes(k)) d[k] = D[k]; }); baixar(`gabaritei_backup_${R.getTodayStr()}.json`, JSON.stringify({ sistema: 'gabaritei', data: new Date().toISOString(), dados: d }), 'application/json'); recado('Backup baixado'); },
    async retrato() { const r = await retrato(); if (!r) return; baixar(`gabaritei_antes_da_troca_${r.quando.slice(0, 10)}.json`, JSON.stringify({ sistema: 'gabaritei', data: r.quando, dados: r.dados }), 'application/json'); recado('Cópia baixada'); },
    edital() { const m = new Map(D.materias.map(x => [Number(x.id), x])), leitor = R.criarLeitorDeConcursos(D.concurso_materia), g = new Map(); D.assuntos.forEach(a => { const k = Number(a.materia_id); if (!g.has(k)) g.set(k, []); g.get(k).push(a); }); const t = [...g].sort((a, b) => String((m.get(a[0]) || {}).nome).localeCompare(String((m.get(b[0]) || {}).nome), 'pt-BR')).map(([k, l]) => `${(m.get(k) || {}).nome || 'Sem matéria'}\n${l.sort((a, b) => R.cicloOrdemNatural(R.nomeCompletoAssunto(a), R.nomeCompletoAssunto(b))).map(a => { const c = concursos().filter(x => leitor(a, Number(x.id))).map(x => x.nome); return `  ${R.nomeCompletoAssunto(a)}${c.length ? ` [${c.join(', ')}]` : ''}`; }).join('\n')}`).join('\n\n'); baixar(`gabaritei_assuntos_${R.getTodayStr()}.txt`, t, 'text/plain'); recado('Arquivo baixado'); }
};
export const mudancas = {
    async volta(el, s) {
        const f = s.files[0]; if (!f) return; let r = null; try { r = lerBackup(await f.text()); } catch (e) { /* arquivo com erro */ } s.value = '';
        if (!r) return recado('Este arquivo não é um backup do Gabaritei'); const { muda, volta, sai } = r.conta; if (!r.ops.length) return recado('O backup é igual aos dados atuais');
        janela('Restaurar backup', `<p>${esc(f.name)}</p><ul class="sobre" style="margin-top:12px"><li>${muda.toLocaleString('pt-BR')} ${pl(muda, 'registro volta', 'registros voltam')} a ser como no backup</li><li>${volta.toLocaleString('pt-BR')} ${pl(volta, 'excluído reaparece', 'excluídos reaparecem')}</li><li>${sai.toLocaleString('pt-BR')} ${pl(sai, 'criado depois do backup é apagado', 'criados depois do backup são apagados')}</li></ul><p class="pq t3" style="margin-top:12px">Vale para todos os aparelhos. Baixe um backup de hoje antes, se quiser poder voltar</p><div class="fila" style="justify-content:flex-end;margin-top:20px"><button type="button" class="bt" data-nao>Cancelar</button><button type="button" class="bt perigo" data-sim>Restaurar</button></div>`, (c, fechar) => { c.querySelector('[data-nao]').onclick = fechar; c.querySelector('[data-sim]').onclick = async () => { fechar(); await aplicar(r.ops, 'Backup restaurado'); }; });
    },
    num(el, s) {
        const k = s.dataset.k, x = Number(s.value), meio = s.step !== '1'; if (!(x >= Number(s.min) && x <= Number(s.max)) || (!meio && !Number.isInteger(x))) { recado(`Use um número${meio ? '' : ' inteiro'} de ${String(s.min).replace('.', ',')} a ${s.max}`); return re(); }
        if (!s.dataset.s) return guardar({ [k]: String(x) }, 'Salvo', false);
        const base = k === 'config_intervals_revision' ? R.getRevisionIntervals() : k === 'config_intervals_teorica' ? R.getTeoricaIntervals() : R.getErrorIntervals(), n = Object.assign({}, base, { [s.dataset.s]: x }), g = { [k]: JSON.stringify(n) };
        if (k === 'config_intervals_errors_v2') g.config_intervals_errors = JSON.stringify({ 1: n[2], 2: n[3], 3: n[4], 4: n[5] });
        return guardar(g, 'Salvo', false);
    },
    liga(el, s) { return guardar({ [s.dataset.k]: s.dataset.k === 'gabaritei_cfg_manutencao_algoritmo_foco' ? (s.checked ? '1' : '0') : String(s.checked) }, 'Salvo', false); },
    maisBanca(el, s) { if (s.value) return gravarBancas([...prios(), s.value], 'Banca adicionada'); }
};
