// Regras de cálculo copiadas do sistema em uso (versão f4f7de8), sem alteração, para dar o mesmo resultado.
// Gerado por ferramenta. Não editar à mão.
import { armazem } from './config.js';
const window = {};
const lerVezDoCiclo = () => {
    try { return Object.assign({ cred: {}, atual: null, modo: 'm', c: 0, ai: 0, dc: 0 }, JSON.parse(armazem.getItem('gabaritei_ciclo_vez') || '{}')); }
    catch (e) { return { cred: {}, atual: null, modo: 'm', c: 0, ai: 0, dc: 0 }; }
};
// J47: a mesma busca, sem remontar o mapa a cada chamada
const mapasDeMateria = new WeakMap();
const getRootMateriaGeralId = (materiaId, allMaterias) => {
    if (!materiaId || !allMaterias) return 0;
    let g = mapasDeMateria.get(allMaterias);
    if (!g || g.n !== allMaterias.length) {
        g = { n: allMaterias.length, m: {} };
        allMaterias.forEach(m => { g.m[m.id] = m; });
        mapasDeMateria.set(allMaterias, g);
    }
    let curr = g.m[materiaId];
    while (curr && curr.parent_id && g.m[curr.parent_id]) curr = g.m[curr.parent_id];
    return curr ? Number(curr.id) : Number(materiaId);
};
const criarFiltroMateriaTeste = (materias) => {
    const ids = new Set((materias || []).filter(m => String(m.nome || '').trim().toLowerCase() === 'teste').map(m => Number(m.id)));
    const materia = (id) => ids.size > 0 && (ids.has(Number(id)) || ids.has(Number(getRootMateriaGeralId(id, materias))));
    return { materia, assunto: (ass) => !!ass && materia(ass.materia_id) };
};
const chaveNoCiclo = (materias, a) => {
    const geral = materias.get(Number(a.materia_l2_id));
    return (materias.get(Number(a.materia_id)) || {}).separar_no_ciclo && geral && Number(geral.parent_id) === Number(a.materia_id) ? 'm' + Number(geral.id) : 'm' + Number(a.materia_id);
};
let globalConcursosCache = [];
const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const concursoEncerrado = (c) => !!c && /^\d{4}-\d{2}-\d{2}$/.test(String(c.data_prova || '')) && c.data_prova < getTodayStr();
function getConcursosFocoIdsAtivos(listaConcursosOverride, comEncerrados) {
    const lista = Array.isArray(listaConcursosOverride) ? listaConcursosOverride
        : ((typeof globalConcursosCache !== 'undefined' && Array.isArray(globalConcursosCache)) ? globalConcursosCache : []);
    // Item 8 (11/12/2026): antes, se NENHUM concurso da lista tivesse eh_foco
    // definido, a função toda caía pro armazem (que não sincroniza entre
    // aparelhos) — isso deixava o celular preso num estado de foco antigo
    // (ex.: um concurso desmarcado na web continuava aparecendo como foco no
    // celular). Agora decide por concurso: usa eh_foco quando o registro já
    // tem esse campo (fonte sincronizada), e só cai no armazem pros
    // registros que ainda não foram migrados.
    let focoIdsLocalStorage = null;
    const getFocoIdsLocalStorage = () => {
        if (focoIdsLocalStorage) return focoIdsLocalStorage;
        try {
            const focusStr = armazem.getItem('gabaritei_concursos_foco');
            const ids = focusStr ? JSON.parse(focusStr) : [];
            focoIdsLocalStorage = new Set(Array.isArray(ids) ? ids.map(id => parseInt(id, 10)).filter(id => !isNaN(id)) : []);
        } catch (e) { focoIdsLocalStorage = new Set(); }
        return focoIdsLocalStorage;
    };

    if (lista.length === 0) {
        return Array.from(getFocoIdsLocalStorage());
    }

    return lista
        .filter(c => {
            if (!c || (!comEncerrados && concursoEncerrado(c))) return false;
            if (c.eh_foco !== undefined) return c.eh_foco === true;
            return getFocoIdsLocalStorage().has(Number(c.id));
        })
        .map(c => Number(c.id));
}
function compararConcursosPorOrdem(a, b) {
    const ordA = (typeof a.ordem === 'number' && !isNaN(a.ordem)) ? a.ordem : Infinity;
    const ordB = (typeof b.ordem === 'number' && !isNaN(b.ordem)) ? b.ordem : Infinity;
    if (ordA !== ordB) return ordA - ordB;
    return (a.nome || '').localeCompare(b.nome || '', 'pt-BR', { sensitivity: 'base' });
}
const criarLeitorDeConcursos = (joins) => {
    const porAssunto = new Set(), porMateria = new Set(), temEspecifico = new Set();
    joins.forEach(j => {
        if (j.assunto_id) { porAssunto.add(`${j.concurso_id}_${Number(j.assunto_id)}`); temEspecifico.add(`${j.concurso_id}_${Number(j.materia_id)}`); }
        else porMateria.add(`${j.concurso_id}_${Number(j.materia_id)}`);
    });
    return (a, concursoId) => {
        if (porAssunto.has(`${concursoId}_${Number(a.id)}`)) return true;
        if (temEspecifico.has(`${concursoId}_${Number(a.materia_id)}`)) return false;
        return [a.materia_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id].some(id => id && porMateria.has(`${concursoId}_${Number(id)}`));
    };
};
const criarLeitorDeMateriaNoEdital = (joins) => {
    const porVinculo = new Map();
    (joins || []).forEach(j => { if (j.assunto_id && j.materia_id) porVinculo.set(`${Number(j.concurso_id)}_${Number(j.assunto_id)}`, Number(j.materia_id)); });
    return (a, concursoId) => {
        const propria = Number(a.materia_id || a.materia_l1_id), dela = porVinculo.get(`${Number(concursoId)}_${Number(a.id)}`);
        return !dela || [a.materia_id, a.materia_l1_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id].some(id => Number(id) === dela) ? propria : dela;
    };
};
const CICLO_FASE_SEM_EDITAL = 98;
const CICLO_FASE_AULAS = 99;
const linksDoAssunto = (a) => String(a.pdf_data || '').split(/[\n,;]+/).map(t => t.trim()).filter(Boolean).map(t => {
    const i = t.indexOf('http');
    if (i < 0) return null;
    return { url: t.slice(i).trim(), nome: t.slice(0, i).replace(/[:\-–—\s]+$/, '').trim() || 'Abrir aula' };
}).filter(Boolean);
const cicloLerNomeLink = (nome) => {
    const m = String(nome || '').match(/^(.+?)\s+Aula\s+(\d{1,2})(.*)$/i);
    return m ? { curso: m[1].trim().toLowerCase(), n: parseInt(m[2], 10), inteira: !m[3].trim() } : null;
};
const chaveAssunto = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/^\s*\d+\s*[.)\-–]\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const cicloMapaDeLinks = (assuntos) => {
    const mapa = new Map();
    assuntos.forEach(a => linksDoAssunto(a).forEach(k => {
        const r = cicloLerNomeLink(k.nome);
        const chave = r && r.inteira ? `${r.curso}|${r.n}` : `nome|${chaveAssunto(k.nome)}`;
        if (!mapa.has(chave)) mapa.set(chave, []);
        if (!mapa.get(chave).includes(a)) mapa.get(chave).push(a);
    }));
    return mapa;
};
const cicloInfoAula = (c, n) => (c.aulas_lista || []).find(x => Number(x.n) === Number(n)) || {};
const cicloAssuntosDaAula = (mapa, c, n) => {
    const rot = (c.nomes_link || []).length ? cicloInfoAula(c, n).rot : null, proprio = rot ? mapa.get(`nome|${chaveAssunto(rot)}`) || [] : [];
    return [...new Set((c.nomes_link || []).flatMap(x => mapa.get(`${String(x).toLowerCase()}|${n}`) || []).concat(proprio))];
};
const criarLeitorDeEspera = (d) => {
    const foco = new Set(getConcursosFocoIdsAtivos(d.concursos).map(Number));
    const editais = (d.concursos || []).map(c => Number(c.id));
    const pertence = criarLeitorDeConcursos(d.concurso_materia || []);
    return (a) => {
        if (!a || a.status_estudo_teorico !== 'aguardando_estudo') return false;
        const dele = editais.filter(c => pertence(a, c));
        return dele.length > 0 && !dele.some(c => foco.has(c));
    };
};
const assuntoAEstudar = (a) => !!a && (a.status_estudo_teorico === 'aguardando_estudo' || a.status_estudo_teorico === 'em_fechamento');
const nomeNoCiclo = (m) => String(m.nome).trim().replace(/^\d+\s*[.)\-–]\s*/, '').replace(/\.$/, '');
const cicloFaixa = (c) => {
    const ini = Number.isInteger(c.aula_inicial) ? c.aula_inicial : 1;
    const fim = Number.isInteger(c.aula_final) ? c.aula_final : (parseInt(c.aulas_total) || 0);
    return { ini, fim, total: Math.max(0, fim - ini + 1) };
};
const cicloTipo = (l) => {
    if (l.tipo) return l.tipo;
    if ((parseInt(l.aulas_total) || 0) > 0) return 'curso';
    return l.materia_oficial_id || l.zerada || l.status === 'Concluida' ? 'antiga' : 'atividade';
};
const MATERIA_DISCURSIVA = /^discursivas?\.?$/i;
const cicloOrdemNatural = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
const idsEstudarAntes = (a) => (Array.isArray(a && a.estudar_antes) ? a.estudar_antes : []).map(Number).filter(n => n > 0 && n !== Number(a.id));
const cadeiaEstudarAntes = (porId, id) => {
    const vistos = new Set(), pilha = idsEstudarAntes(porId.get(Number(id)));
    while (pilha.length) {
        const x = pilha.pop();
        if (vistos.has(x) || !porId.has(x)) continue;
        vistos.add(x); pilha.push(...idsEstudarAntes(porId.get(x)));
    }
    return vistos;
};
const assuntoEmFechamento = (a) => !!a && a.status_estudo_teorico === 'em_fechamento';
const nomeCompletoAssunto = (a) => [a.subassunto_1 || a.nome_assunto, a.subassunto_2, a.subassunto_3].map(x => String(x || '').trim()).filter(Boolean).join(' › ');
const getTamanhoCicloAtivo = () => {
    const saved = armazem.getItem('gabaritei_ciclo_tamanho_ativo');
    const num = parseInt(saved);
    return (!isNaN(num) && num > 0) ? num : 6;
};
const cicloAulaAvulsa = (i) => i.status === 'Pendente' && !i.porVir.length;
const montarCiclo = (d, estado) => {
    estado = estado || lerVezDoCiclo();
    const teste = criarFiltroMateriaTeste(d.materias);
    const assuntos = d.assuntos.filter(a => !teste.assunto(a));
    const porId = new Map(assuntos.map(a => [Number(a.id), a]));
    const raizes = new Map(d.materias.filter(m => !m.parent_id).map(m => [Number(m.id), m]));
    const materiaPorId = new Map(d.materias.map(m => [Number(m.id), m]));
    const chaveDe = (a) => chaveNoCiclo(materiaPorId, a);
    const foco = new Set(getConcursosFocoIdsAtivos(d.concursos).map(Number));
    const concursos = d.concursos.filter(c => foco.has(Number(c.id))).sort(compararConcursosPorOrdem);
    const pertence = criarLeitorDeConcursos(d.concurso_materia), materiaNoEdital = criarLeitorDeMateriaNoEdital(d.concurso_materia);
    const fases = [];
    if (concursos.length > 1) fases.push({ id: 1, nome: concursos.length === 2 ? 'Nos dois editais' : 'Em mais de um edital' });
    concursos.forEach((c, i) => fases.push({ id: 2 + i, nome: concursos.length > 1 ? `Só ${c.nome}` : c.nome }));
    fases.push({ id: CICLO_FASE_SEM_EDITAL, nome: 'Fora dos editais em foco' }, { id: CICLO_FASE_AULAS, nome: 'Aulas que faltam' });
    const editaisDo = new Map(assuntos.map(a => [Number(a.id), concursos.filter(c => pertence(a, Number(c.id)))]));
    const faseDoAssunto = (a) => {
        const dele = editaisDo.get(Number(a.id)) || [];
        return dele.length > 1 ? 1 : dele.length ? 2 + concursos.indexOf(dele[0]) : CICLO_FASE_SEM_EDITAL;
    };
    const mapa = cicloMapaDeLinks(assuntos);
    const cursoPorId = new Map(d.planejamento_materias.map(l => [Number(l.id), l]));
    const comecados = new Set(d.planejamento_aulas.filter(r => r.em_andamento && r.status !== 'Concluida' && r.status !== 'Dispensada' && cursoPorId.has(Number(r.materia_id)))
        .flatMap(r => cicloAssuntosDaAula(mapa, cursoPorId.get(Number(r.materia_id)), parseInt(r.numero_aula))).map(a => Number(a.id)));
    assuntos.forEach(a => { if (a.comecado_em) comecados.add(Number(a.id)); });
    const lerEspera = criarLeitorDeEspera(d);
    const emEspera = (a) => lerEspera(a) && !comecados.has(Number(a.id)) && !a.turno_discursiva;
    const naFila = (a) => assuntoAEstudar(a) && !emEspera(a);
    const linhas = d.planejamento_materias.slice().sort((a, b) => (parseInt(a.prioridade) || 0) - (parseInt(b.prioridade) || 0));
    const situacao = new Map();
    d.planejamento_aulas.forEach(r => {
        const k = `${Number(r.materia_id)}|${parseInt(r.numero_aula)}`, atual = situacao.get(k);
        if (!atual || (atual.status !== 'Concluida' && r.status === 'Concluida')) situacao.set(k, r);
    });

    const grupos = new Map();
    const grupo = (chave, nome, materiaId) => {
        if (!grupos.has(chave)) grupos.set(chave, { chave, nome, materiaId, ficha: null, cursos: [], assuntos: [], fila: [], dispensadas: [], linhas: [], valem: [], valemDepois: [], raizId: materiaId });
        return grupos.get(chave);
    };
    const grupoDaMateria = (id) => {
        const m = raizes.get(Number(id));
        if (m) return grupo('m' + m.id, String(m.nome).trim().replace(/\.$/, ''), Number(m.id));
        const geral = materiaPorId.get(Number(id)), raiz = geral && raizes.get(Number(geral.parent_id));
        if (!raiz || !raiz.separar_no_ciclo) return null;
        const g = grupo('m' + geral.id, nomeNoCiclo(geral), Number(geral.id));
        g.raizId = Number(raiz.id);
        return g;
    };
    const partesDe = new Map([...raizes.values()].filter(m => m.separar_no_ciclo).map(m => [Number(m.id), d.materias.filter(x => Number(x.parent_id) === Number(m.id))]));
    // O curso vai para a parte que está no nome dele. Se tiver mais de uma, cada aula vai para a parte do assunto ligado a ela.
    const partesDoCurso = (c) => {
        const partes = partesDe.get(Number(c.materia_oficial_id)) || [], nome = chaveAssunto(c.nome);
        const doNome = partes.filter(p => nome.includes(chaveAssunto(nomeNoCiclo(p))));
        return doNome.length ? doNome : partes;
    };
    const daParte = (g, c, n) => {
        if (!partesDe.has(Number(c.materia_oficial_id))) return true;
        const partes = partesDoCurso(c).map(p => 'm' + Number(p.id));
        if (partes.length < 2) return true;
        // Aula de assunto já estudado não tem link: vale o assunto marcado na lista do curso.
        const parteDaAula = (k) => {
            const base = porId.get(Number(cicloInfoAula(c, k).a));
            const l = cicloAssuntosDaAula(mapa, c, k).concat(base || []).filter(a => partes.includes(chaveDe(a))), a = l.find(assuntoAEstudar) || l[0];
            return a ? chaveDe(a) : null;
        };
        const f = cicloFaixa(c);
        for (let k = n; k >= f.ini; k--) { const p = parteDaAula(k); if (p) return p === g.chave; }
        for (let k = n + 1; k <= f.fim; k++) { const p = parteDaAula(k); if (p) return p === g.chave; }
        return partes[0] === g.chave;
    };
    linhas.filter(l => cicloTipo(l) !== 'atividade').forEach(l => {
        const tipo = cicloTipo(l);
        if (partesDe.has(Number(l.materia_oficial_id))) {
            if (tipo === 'curso') partesDoCurso(l).forEach(p => { const g = grupoDaMateria(p.id); g.cursos.push(l); g.linhas.push(l); });
            else if (tipo === 'materia') partesDe.get(Number(l.materia_oficial_id)).forEach(p => { grupoDaMateria(p.id).fichaAntiga = l; });
            return;
        }
        const g = (l.materia_oficial_id && grupoDaMateria(l.materia_oficial_id)) || (tipo === 'curso' ? grupo('c' + l.id, l.nome, null) : l.curso_solto ? grupo('c' + l.curso_solto, l.nome, null) : null);
        if (!g) return;
        if (tipo === 'materia') g.ficha = l;
        else if (tipo === 'curso') g.cursos.push(l);
        if (tipo !== 'materia') g.linhas.push(l);
    });
    assuntos.forEach(a => { const g = grupoDaMateria(chaveDe(a).slice(1)); if (g) g.assuntos.push(a); });
    grupos.forEach(g => {
        const topo = g.linhas[0], ficha = g.ficha || g.fichaAntiga;
        g.peso = 1;
        g.ordem = ficha ? (parseInt(ficha.prioridade) || 0) : 1000 + (topo ? (parseInt(topo.prioridade) || 0) : 900);
        g.pausada = !!(ficha && ficha.pausada);
        g.motivo = (ficha && ficha.motivo_pausa) || '';
        g.discursiva = !!g.materiaId && MATERIA_DISCURSIVA.test(g.nome);
    });
    const todos = [...grupos.values()].sort((a, b) => a.ordem - b.ordem || cicloOrdemNatural(a.nome, b.nome));
    const discursiva = todos.find(g => g.discursiva) || null;

    // Quanto vale cada assunto em cada edital: pontos da matéria divididos pelos assuntos dela. Sem peso cadastrado, entra por último.
    const pontos = new Map(), quantos = new Map();
    d.concurso_pesos.forEach(p => { const k = `${Number(p.concurso_id)}|${Number(p.materia_id)}`; pontos.set(k, (pontos.get(k) || 0) + (parseFloat(p.peso) || 0)); });
    assuntos.forEach(a => editaisDo.get(Number(a.id)).forEach(c => { const k = `${Number(c.id)}|${materiaNoEdital(a, c.id)}`; quantos.set(k, (quantos.get(k) || 0) + 1); }));
    const valorEm = (a, c) => {
        if (!editaisDo.get(Number(a.id)).includes(c)) return 0;
        const k = `${Number(c.id)}|${materiaNoEdital(a, c.id)}`;
        return Math.max((pontos.get(k) || 0) / quantos.get(k), 0.0001);
    };
    const vale = (a, pesos) => { let t = 0; pesos.forEach((w, c) => { t += w * valorEm(a, c); }); return t; };

    // Assuntos que disputam o rodízio: a estudar, fora do turno da Discursiva e de matéria que não foi tirada do rodízio.
    const grupoDe = (a) => grupos.get(chaveDe(a));
    const disputam = assuntos.filter(a => naFila(a) && !a.turno_discursiva && grupoDe(a) && !grupoDe(a).pausada && !grupoDe(a).discursiva);
    const trava = new Set(disputam.filter(a => a.status_estudo_teorico === 'aguardando_estudo').map(a => Number(a.id)));
    const cadeia = new Map(disputam.map(a => [Number(a.id), new Set([...cadeiaEstudarAntes(porId, a.id)].filter(x => trava.has(x) && x !== Number(a.id)))]));
    const esperaDireta = (a) => idsEstudarAntes(a).filter(x => trava.has(x));
    const distribuir = (l) => new Map(l.map((c, i) => [c, l.length - i]));
    const comAssunto = (l) => l.filter(c => disputam.some(a => editaisDo.get(Number(a.id)).includes(c)));
    const pesosDaVez = distribuir(comAssunto(concursos)), pesosDeTodos = pesosDaVez;
    const heranca = (pesos) => {
        const h = new Map();
        disputam.forEach(a => { const v = vale(a, pesos); if (v) [Number(a.id), ...cadeia.get(Number(a.id))].forEach(x => h.set(x, (h.get(x) || 0) + v)); });
        return h;
    };
    const herda = heranca(pesosDaVez), herdaDeTodos = heranca(pesosDeTodos);

    // O assunto começado como base fica na vaga da matéria que precisa dele.
    const donoDe = (a) => (a.base_de && grupos.has(a.base_de) && !grupos.get(a.base_de).pausada && (comecados.has(Number(a.id)) || assuntoEmFechamento(a)) && grupos.get(a.base_de)) || grupoDe(a);
    const itemAssunto = (a, extra) => { const fecha = assuntoEmFechamento(a); return Object.assign({ tipo: 'assunto', a, fecha, fase: fecha || comecados.has(Number(a.id)) ? 0 : faseDoAssunto(a), faseReal: faseDoAssunto(a) }, extra || {}); };
    // Fila de uma lista de assuntos: o que vale mais primeiro, sempre com o que vem antes na frente.
    const emOrdem = (g, lista, herdado, feitos, saida) => {
        const resto = new Set(lista.filter(a => !feitos.has(Number(a.id))));
        const melhor = (l) => l.reduce((m, a) => {
            const dif = (herdado.get(Number(a.id)) || 0) - (herdado.get(Number(m.id)) || 0);
            return dif > 1e-9 || (Math.abs(dif) <= 1e-9 && cicloOrdemNatural(nomeCompletoAssunto(a), nomeCompletoAssunto(m)) < 0) ? a : m;
        });
        const livre = (a) => esperaDireta(a).every(x => feitos.has(x));
        const por = (a, extra) => { feitos.add(Number(a.id)); resto.delete(a); saida.push(itemAssunto(a, extra)); };
        while (resto.size) {
            const livres = [...resto].filter(livre);
            if (livres.length) { por(melhor(livres)); continue; }
            const alvo = melhor([...resto]);
            const antes = [...cadeia.get(Number(alvo.id))].filter(x => !feitos.has(x)).map(x => porId.get(x)).filter(livre);
            if (!antes.length) { por(alvo); continue; } // dependência em círculo: não trava a fila
            const daMateria = antes.filter(a => grupoDe(a) === g);
            por(melhor(daMateria.length ? daMateria : antes), daMateria.length ? null : { base: true, alvo });
        }
    };

    grupos.forEach(g => {
        const doEdital = g.assuntos.filter(a => !a.turno_discursiva || g.discursiva).filter(a => foco.size === 0 || faseDoAssunto(a) !== CICLO_FASE_SEM_EDITAL || naFila(a)).filter(a => !emEspera(a));
        g.esperando = g.assuntos.filter(emEspera);
        g.totalAssuntos = doEdital.length;
        g.estudados = doEdital.filter(a => !assuntoAEstudar(a));
        const andando = [], avulsas = [], tarde = [], fim = [];
        g.doFim = [];
        g.aulas = [];
        g.cursos.forEach(c => {
            const f = cicloFaixa(c), info = new Map((c.aulas_lista || []).map(x => [Number(x.n), x]));
            for (let n = f.ini; n <= f.fim; n++) {
                // J43: número que não existe na numeração do curso (ex.: pula da Aula 04 para a 06)
                if ((c.aulas_fora || []).includes(n)) continue;
                if (!daParte(g, c, n)) continue;
                const reg = situacao.get(`${Number(c.id)}|${n}`), i = info.get(n) || {};
                const ligados = cicloAssuntosDaAula(mapa, c, n);
                const porVir = ligados.filter(a => a.status_estudo_teorico === 'aguardando_estudo');
                const base = i.a ? porId.get(Number(i.a)) : null;
                const visto = ligados.find(a => !assuntoAEstudar(a)) || (base && !assuntoAEstudar(base) ? base : null);
                const status = reg && (reg.status === 'Concluida' || reg.status === 'Dispensada') ? reg.status : 'Pendente';
                const aula = { tipo: 'aula', c, n, ligados, titulo: i.t || '', url: i.url || '', tema: i.tema || '', ordem: i.ordem || 0, assunto: ligados.find(a => !assuntoAEstudar(a)) || ligados.slice().sort((x, y) => faseDoAssunto(x) - faseDoAssunto(y) || cicloOrdemNatural(nomeCompletoAssunto(x), nomeCompletoAssunto(y)))[0] || null, reg, status, porVir, visto, espera: porVir.length > 0 && porVir.every(emEspera), andamento: status === 'Pendente' && !!(reg && reg.em_andamento) };
                g.aulas.push(aula);
                if (status === 'Dispensada') g.dispensadas.push(aula);
                if (status !== 'Pendente') continue;
                aula.noFim = !!c.estudar_no_fim && !g.discursiva && !porVir.length;
                if (aula.noFim) g.doFim.push(aula);
                if (aula.andamento) andando.push(Object.assign(aula, { fase: 0 }));
                else if (aula.noFim) fim.push(Object.assign(aula, { fase: CICLO_FASE_AULAS }));
                else if (porVir.length && !g.discursiva) continue;
                else tarde.push(Object.assign(aula, { fase: CICLO_FASE_AULAS, peso: visto ? 5 : 4 }));
            }
        });
        tarde.sort((x, y) => x.peso - y.peso);
        if (g.discursiva) {
            // Turno próprio: segue a ordem dos temas. Aula sem ordem fica no fim, e não vale para ela o aviso de tema já visto.
            const doTurno = assuntos.filter(a => a.turno_discursiva && assuntoAEstudar(a)).map(a => itemAssunto(a, { ordem: Number(a.turno_discursiva), tema: nomeCompletoAssunto(a).replace(/^\d+\./, '') }));
            g.fila = andando.concat(tarde, doTurno).sort((x, y) => (x.fase === 0 ? 0 : 1) - (y.fase === 0 ? 0 : 1) || (x.ordem || 9999) - (y.ordem || 9999));
            return;
        }
        // Assunto com aula já concluída e outra por começar também está começado.
        const meus = disputam.filter(a => donoDe(a) === g), inicio = meus.filter(a => assuntoEmFechamento(a) || comecados.has(Number(a.id)));
        g.comecada = andando.length > 0 || inicio.length > 0;
        g.fila = inicio.filter(assuntoEmFechamento).map(a => itemAssunto(a, donoDe(a) !== grupoDe(a) ? { base: true } : null))
            .concat(andando, inicio.filter(a => !assuntoEmFechamento(a)).map(a => itemAssunto(a, donoDe(a) !== grupoDe(a) ? { base: true } : null)));
        const feitos = new Set(inicio.map(a => Number(a.id))), restantes = meus.filter(a => !feitos.has(Number(a.id)));
        g.valem = meus.filter(a => vale(a, pesosDaVez) > 0);
        g.valemDepois = meus.filter(a => vale(a, pesosDeTodos) > 0);
        emOrdem(g, restantes.filter(a => a.adiantado), herdaDeTodos, feitos, g.fila);
        emOrdem(g, restantes.filter(a => g.valem.includes(a)), herda, feitos, g.fila);
        // J26: as aulas marcadas para o fim vêm depois do último assunto dos editais em foco.
        const comEditalDaVez = g.assuntos.some(a => vale(a, pesosDaVez) > 0);
        g.soFaltamAulas = fim.length + andando.filter(x => x.noFim).length > 0 && !g.valem.length && (comEditalDaVez || !g.valemDepois.length);
        if (comEditalDaVez) g.fila.push(...fim);
        const k = g.fila.length;
        emOrdem(g, restantes.filter(a => g.valemDepois.includes(a)), herdaDeTodos, feitos, g.fila);
        if (!comEditalDaVez) g.fila.push(...fim);
        emOrdem(g, restantes, new Map(), feitos, g.fila);
        g.fila.slice(k).filter(i => i.a).forEach(i => { i.depois = pesosDaVez.size > 0 && !i.base; });
        g.fila = g.fila.concat(avulsas, tarde);
        if (g.pausada) g.assuntos.filter(a => naFila(a) && !a.turno_discursiva).forEach(a => g.fila.unshift(itemAssunto(a)));
    });

    const ativos = todos.filter(g => !g.pausada && !g.discursiva && g.fila.length);
    const faseDe = (g) => (g.fila.find(i => i.fase > 0) || { fase: CICLO_FASE_AULAS }).fase;
    ativos.forEach(g => { g.adiantada = !!(g.ficha && g.ficha.adiantada) && g.valemDepois.length > 0; g.temAdiantado = g.valemDepois.some(a => a.adiantado); });

    // Vagas do rodízio. A lista fica guardada com a vez, para a matéria não sair antes de terminar.
    const tam = getTamanhoCicloAtivo(), creditos = Object.assign({}, estado.cc || {});
    const nota = (g, c) => { const l = g.valem.length ? g.valem : g.valemDepois; return l.reduce((t, a) => t + valorEm(a, c), 0) / Math.max(1, l.length); };
    const vagas = (Array.isArray(estado.vagas) ? estado.vagas : []).map(v => ({ g: ativos.find(g => g.chave === v.k), x: v.x || 0 }))
        .map(v => v.g && v.x === 1 && v.g.valem.length ? { g: v.g, x: 0 } : v)
        .filter(v => v.g && (v.g.comecada || v.x !== 2 && (v.g.soFaltamAulas || (v.x ? v.g.valemDepois.length > 0 : v.g.valem.length > 0))));
    const espera = [], dentro = (g) => vagas.some(v => v.g === g) || espera.includes(g);
    ativos.filter(g => g.comecada && !dentro(g)).forEach(g => {
        if (vagas.length >= tam) { const i = vagas.map(v => !v.g.comecada).lastIndexOf(true); if (i >= 0) vagas.splice(i, 1); }
        vagas.push({ g, x: 2 }); // entrou só por causa do que está começado: terminou, a vaga é escolhida de novo
    });
    ativos.filter(g => (g.adiantada || g.temAdiantado) && !dentro(g)).forEach(g => { if (vagas.length < tam) vagas.push({ g, x: g.valem.length ? 0 : 1 }); });
    ativos.filter(g => g.soFaltamAulas && !dentro(g)).forEach(g => { if (vagas.length < tam) vagas.push({ g, x: 0 }); });
    const sortear = (pesos, serve) => {
        const livres = ativos.filter(g => !dentro(g) && serve(g));
        const cs = [...pesos.keys()].filter(c => livres.some(g => nota(g, c) > 0));
        if (!cs.length) return null;
        cs.forEach(c => { creditos[c.id] = (creditos[c.id] || 0) + pesos.get(c); });
        const c = cs.reduce((m, x) => creditos[x.id] > creditos[m.id] ? x : m);
        creditos[c.id] -= cs.reduce((t, x) => t + pesos.get(x), 0);
        return livres.filter(g => nota(g, c) > 0).reduce((m, g) => nota(g, c) > nota(m, c) + 1e-9 ? g : m);
    };
    // Matéria que só completava vaga sai quando há outra de edital em foco esperando.
    const esperandoVaga = ativos.filter(g => !dentro(g) && g.valem.length).length;
    for (let i = vagas.length - 1, n = esperandoVaga - Math.max(0, tam - vagas.length); i >= 0 && n > 0; i--) if (vagas[i].x === 1 && !vagas[i].g.comecada && !vagas[i].g.soFaltamAulas) { vagas.splice(i, 1); n--; }
    let nova;
    while (vagas.length < tam && (nova = sortear(pesosDaVez, g => g.valem.length > 0))) vagas.push({ g: nova, x: 0 });
    while (vagas.length < tam && (nova = sortear(pesosDeTodos, g => g.valemDepois.length > 0))) vagas.push({ g: nova, x: 1 });
    // Se ainda faltar, completam as matérias só com aulas que faltam ou assuntos fora dos editais. Essas não ficam guardadas.
    const completam = ativos.filter(g => !dentro(g)).sort((a, b) => faseDe(a) - faseDe(b) || a.ordem - b.ordem).slice(0, Math.max(0, tam - vagas.length));
    while (vagas.length > tam) { const i = vagas.map(v => !v.g.comecada).lastIndexOf(true); vagas.splice(i >= 0 ? i : vagas.length - 1, 1); }
    const pool = vagas.map(v => v.g).concat(completam);
    // J23: continua a mesma conta, sem gravar, para saber em que ordem as outras vão entrar.
    const creditosDaVez = Object.assign({}, creditos), foraDoPool = (g) => !dentro(g) && !pool.includes(g);
    ativos.filter(g => g.comecada && foraDoPool(g)).forEach(g => espera.push(g));
    ativos.filter(g => (g.adiantada || g.temAdiantado) && foraDoPool(g)).forEach(g => espera.push(g));
    ativos.filter(g => g.soFaltamAulas && foraDoPool(g)).forEach(g => espera.push(g));
    while ((nova = sortear(pesosDaVez, g => g.valem.length > 0 && !pool.includes(g)))) espera.push(nova);
    while ((nova = sortear(pesosDeTodos, g => g.valemDepois.length > 0 && !pool.includes(g)))) espera.push(nova);
    // J22: o que falta para fechar cada matéria nos editais em foco
    todos.forEach(g => { g.restam = g.discursiva ? [] : disputam.filter(a => grupoDe(a) === g && editaisDo.get(Number(a.id)).length); });
    const notaGeral = (g) => { let m = 0; pesosDaVez.forEach((w, c) => { m = Math.max(m, w * nota(g, c)); }); return g.valem.length ? 1000 + m : g.valemDepois.length ? 100 + m : g.fila.length ? 1 : 0; };

    fases.forEach(f => {
        f.assuntos = ativos.reduce((t, g) => t + g.assuntos.filter(a => naFila(a) && !a.turno_discursiva && faseDoAssunto(a) === f.id).length, 0);
        f.aulas = f.id === CICLO_FASE_AULAS ? ativos.reduce((t, g) => t + g.aulas.filter(cicloAulaAvulsa).length, 0) : 0;
    });
    const atividades = linhas.filter(l => cicloTipo(l) === 'atividade' && !l.zerada && l.status !== 'Concluida');
    // Sem peso ou sem assunto ligado, não dá para calcular a prioridade do edital.
    const incompletos = concursos.map(c => ({ c, semPeso: !d.concurso_pesos.some(p => Number(p.concurso_id) === Number(c.id) && parseFloat(p.peso) > 0), semAssunto: !assuntos.some(a => editaisDo.get(Number(a.id)).includes(c)) })).filter(x => x.semPeso || x.semAssunto);
    return {
        grupos: todos, pool, fases, faseDe, mapa, raizes, porId, editais: concursos, discursiva: discursiva && !discursiva.pausada ? discursiva : null,
        vagas: vagas.map(v => v.x ? { k: v.g.chave, x: v.x } : { k: v.g.chave }), creditos: creditosDaVez, espera, chaveDe, pesosDaVez, incompletos, notaGeral, esperaDireta, naFila,
        atividades, rodizio: atividades.filter(l => !l.pausada), antigas: linhas.filter(l => cicloTipo(l) === 'antiga'), cursos: linhas.filter(l => cicloTipo(l) === 'curso')
    };
};
const cicloItemDaVez = (v, dados) => {
    if (v.modo === 'a') return { tipo: 'atividade', l: dados.rodizio[v.ai] };
    if (v.modo === 'd') return Object.assign({}, dados.discursiva.fila.find(i => i.a && Number(i.a.id) === Number(v.assunto)) || dados.discursiva.fila[0] || { tipo: 'pratica' }, { g: dados.discursiva });
    const g = dados.grupos.find(x => x.chave === v.atual);
    if (!g || !g.fila.length) return null;
    return Object.assign({}, (v.assunto && g.fila.find(i => i.a && Number(i.a.id) === Number(v.assunto))) || g.fila[0], { g });
};
const cicloEscolherMateria = (v, pool) => {
    if (!pool.length) { v.atual = null; return; }
    const cred = {}, total = pool.reduce((s, g) => s + g.peso, 0);
    pool.forEach(g => { cred[g.chave] = (v.cred[g.chave] || 0) + g.peso; });
    const outras = pool.filter(g => g.chave !== v.atual);
    const escolhida = (outras.length ? outras : pool).reduce((m, g) => cred[g.chave] > cred[m.chave] ? g : m);
    cred[escolhida.chave] -= total;
    v.cred = cred; v.atual = escolhida.chave;
};
const cicloAcertarVez = (vez, dados) => {
    const v = JSON.parse(JSON.stringify(vez));
    if (!Array.isArray(v.vagas)) v.cred = {}; // primeira vez com a regra nova: o acumulado dos pesos antigos não vale mais
    v.vagas = dados.vagas; v.cc = dados.creditos;
    if (v.modo === 'a' && !dados.rodizio.length) v.modo = 'm';
    if (v.modo === 'd') { if (dados.discursiva) return v; v.modo = 'm'; }
    if (v.modo === 'a') { v.ai = v.ai % dados.rodizio.length; return v; }
    const g = dados.grupos.find(x => x.chave === v.atual && x.fila.length);
    if (!g || (!dados.pool.includes(g) && v.fixo !== v.atual)) { delete v.fixo; delete v.assunto; cicloEscolherMateria(v, dados.pool); }
    if (!v.atual && dados.rodizio.length) v.modo = 'a';
    return v;
};
const getCicloIntervaloDiscursiva = () => { const n = parseInt(armazem.getItem('gabaritei_ciclo_discursiva_cada'), 10); return n >= 0 ? n : 6; };
const cicloProximaVez = (vez, dados, intervalo) => {
    const v = JSON.parse(JSON.stringify(vez));
    delete v.fixo; delete v.assunto;
    const temAtividade = intervalo > 0 && dados.rodizio.length > 0, cadaDiscursiva = getCicloIntervaloDiscursiva();
    const atividade = () => { v.modo = 'a'; v.c = 0; v.ai = v.ai % dados.rodizio.length; return v; };
    if (v.modo === 'a') { v.ai = (v.ai + 1) % Math.max(1, dados.rodizio.length); v.c = 0; }
    else {
        if (v.modo === 'm') { v.c++; v.dc = (v.dc || 0) + 1; }
        // Quando os dois turnos caem juntos, a Discursiva vem antes da atividade.
        if (v.modo === 'm' && dados.discursiva && cadaDiscursiva > 0 && v.dc >= cadaDiscursiva) { v.modo = 'd'; v.dc = 0; return v; }
        if (v.c >= intervalo && temAtividade) return atividade();
    }
    v.modo = 'm';
    cicloEscolherMateria(v, dados.pool);
    if (!v.atual && temAtividade) { v.modo = 'a'; v.ai = v.ai % dados.rodizio.length; }
    return v;
};
const getCicloIntervaloAtividade = () => { const n = parseInt(armazem.getItem('gabaritei_ciclo_atividade_cada'), 10); return n >= 0 ? n : 3; };
let cicloDados = null;
const nomeNaMateria = (a) => { const n = nomeCompletoAssunto(a), i = n.indexOf(' › '); return i > 0 && cicloDados.chaveDe(a) !== 'm' + Number(a.materia_id) ? n.slice(i + 3) : n; };
const cicloDois = (n) => String(n).padStart(2, '0');
const cicloTituloItem = (i) => i.tipo === 'pratica' ? 'Praticar discursiva' : i.tipo === 'assunto' ? nomeNaMateria(i.a) : i.tipo === 'aula' ? ((i.andamento && i.assunto && nomeNaMateria(i.assunto)) || i.titulo || `Aula ${cicloDois(i.n)}`) : i.l.nome;
const getL1MateriaId = (mId, matMap) => {
    if (!mId) return null;
    let curr = matMap[mId];
    if (!curr) return parseInt(mId, 10);
    let visited = new Set();
    while (curr && curr.parent_id && !visited.has(curr.id)) {
        visited.add(curr.id);
        const parent = matMap[curr.parent_id];
        if (!parent) break;
        curr = parent;
    }
    return curr ? curr.id : parseInt(mId, 10);
};
const getUnifiedL1MapForConcurso = (cId, concursoMateriasMap, pesosMap, matMap) => {
    let l1Map = {};
    const targetCId = Number(cId);
    if (concursoMateriasMap[targetCId]) {
        concursoMateriasMap[targetCId].forEach(mId => {
            const l1Id = getL1MateriaId(mId, matMap);
            if (l1Id && l1Map[l1Id] === undefined) {
                l1Map[l1Id] = 0;
            }
        });
    }
    Object.keys(pesosMap).forEach(key => {
        const parts = key.split('_');
        if (parts.length >= 2) {
            const keyCId = Number(parts[0]);
            const keyMId = Number(parts[1]);
            if (keyCId === targetCId && !isNaN(keyMId)) {
                const l1Id = getL1MateriaId(keyMId, matMap);
                const pVal = parseFloat(pesosMap[key] || 0);
                if (l1Id && !isNaN(pVal) && pVal > 0) {
                    l1Map[l1Id] = (l1Map[l1Id] || 0) + pVal;
                }
            }
        }
    });
    if (Object.keys(l1Map).length === 0) {
        Object.values(matMap).forEach(m => {
            if (m && (!m.parent_id || m.nivel === 1 || m.nivel === "1")) {
                l1Map[m.id] = 0;
            }
        });
    }
    return l1Map;
};
const lerIncidencia = (a) => { const n = Number(a && a.incidencia); return n > 0 ? n : 0; };
const incidenciaDeQuemFalta = (lista) => {
    const com = lista.map(lerIncidencia).filter(n => n > 0);
    return com.length ? com.reduce((t, n) => t + n, 0) / com.length / 2 : 1;
};
const partesPorIncidencia = (lista) => {
    const falta = incidenciaDeQuemFalta(lista), soma = lista.reduce((t, a) => t + (lerIncidencia(a) || falta), 0);
    return new Map(lista.map(a => [Number(a.id), (lerIncidencia(a) || falta) / soma]));
};
const MIN_QUESTOES_ACERTO_ASSUNTO = 10;
const aproveitamentoDaMateria = (lista, questByAssunto, ultimaPorQuestao, mode, acertoGeral) => {
    const partes = partesPorIncidencia(lista);
    let estudado = 0, nota = 0;
    lista.forEach(a => {
        if (assuntoAEstudar(a)) return;
        let feitas = 0, certas = 0, erradas = 0;
        (questByAssunto[a.id] || []).forEach(q => {
            const r = ultimaPorQuestao[q.id];
            if (!r) return;
            feitas++;
            if (r === 'Correto' || r === 'Correta' || r === true || r === 1) certas++;
            else if (r === 'Errado' || r === 'Incorreto' || r === false || r === 0) erradas++;
        });
        const acerto = feitas < MIN_QUESTOES_ACERTO_ASSUNTO ? acertoGeral : Math.max(0, mode === 'liquida' ? certas - erradas : certas) / feitas;
        estudado += partes.get(Number(a.id));
        nota += partes.get(Number(a.id)) * acerto;
    });
    return { estudado, nota, partes };
};
const getConcursoDiagnostics = (cId, concursoMateriasMap, pesosMap, matMap, allAssuntos, questByAssunto, latestAttemptByQuestaoId, indexMateria, linkedAssuntoIds, linkedMateriaIds, materiaHasAssLinks, materiaNoEdital, mode = 'padrao') => {
    const targetCId = Number(cId);
    const targetL1Map = getUnifiedL1MapForConcurso(targetCId, concursoMateriasMap, pesosMap, matMap);

    const isAssuntoInConcurso = (ass, cIdVal, l1IdVal) => {
        const cId = cIdVal || targetCId;
        const l1Id = l1IdVal;
        const keyL1 = `${cId}_${l1Id}`;
        const keyAss = `${cId}_${ass.id}`;

        // J36: cobrado em outra matéria neste edital, conta só nela
        if (materiaNoEdital(ass, cId) !== Number(ass.materia_id || ass.materia_l1_id)) return materiaNoEdital(ass, cId) === Number(l1Id);

        // 1. Prioridade Absoluta: Se a matéria L1 tem vinculação específica de subassuntos para este concurso
        if (materiaHasAssLinks.has(keyL1)) {
            return linkedAssuntoIds.has(keyAss);
        }

        // 2. Vinculação por Matéria L1 inteira
        if (linkedMateriaIds.has(keyL1)) return true;

        // 3. Vinculação por Submatéria L2/L3 intermediária
        const subParentIds = [ass.materia_id, ass.materia_l2_id, ass.materia_l3_id, ass.materia_l4_id]
            .filter(id => id && Number(id) !== Number(l1Id));

        for (let subId of subParentIds) {
            if (linkedMateriaIds.has(`${cId}_${subId}`)) return true;
        }

        return false;
    };

    let matDiagnostics = [];
    let grandTotalMaxScore = 0;
    let grandTotalScoreEstimated = 0;

    Object.keys(targetL1Map).forEach(l1IdStr => {
        const l1Id = parseInt(l1IdStr, 10);
        if (!matMap[l1Id]) return; // FILTER OUT ORPHANED MATERIAS

        const qtdConfig = targetL1Map[l1IdStr] || 0;
        const mName = indexMateria[l1Id] || ("Matéria #" + l1Id);

        const mAssuntosAll = allAssuntos.filter(a => 
            Number(a.materia_id) === l1Id || 
            Number(a.materia_l1_id) === l1Id || 
            Number(a.materia_l2_id) === l1Id || 
            Number(a.materia_l3_id) === l1Id || 
            Number(a.materia_l4_id) === l1Id ||
            materiaNoEdital(a, targetCId) === l1Id
        );
        const mAssuntos = mAssuntosAll.filter(ass => isAssuntoInConcurso(ass, targetCId, l1Id));

        let totalQuestionsInDb = 0;
        let totalExecuted = 0;
        let totalCorrectLatest = 0;
        let totalIncorrectLatest = 0;

        mAssuntos.forEach(ass => {
            const qList = questByAssunto[ass.id] || [];
            totalQuestionsInDb += qList.length;
            qList.forEach(q => {
                let res = latestAttemptByQuestaoId[q.id];
                if (res) {
                    totalExecuted++;
                    if (res === 'Correto' || res === 'Correta' || res === true || res === 1) {
                        totalCorrectLatest++;
                    } else if (res === 'Errado' || res === 'Incorreto' || res === false || res === 0) {
                        totalIncorrectLatest++;
                    }
                }
            });
        });

        let yieldRate = 0;
        if (mode === 'liquida') {
            const netPoints = Math.max(0, totalCorrectLatest - totalIncorrectLatest);
            yieldRate = totalExecuted > 0 ? (netPoints / totalExecuted) : 0;
        } else {
            yieldRate = totalExecuted > 0 ? (totalCorrectLatest / totalExecuted) : 0;
        }
        const maxScoreMat = qtdConfig;
        // I18 e J42: uma nota só. Assunto não estudado vale zero; dentro da matéria, cada assunto pesa pela incidência
        const assuntosEstudados = mAssuntos.filter(a => !assuntoAEstudar(a)).length;
        const aproveitamento = aproveitamentoDaMateria(mAssuntos, questByAssunto, latestAttemptByQuestaoId, mode, yieldRate);
        const estimatedScoreMat = maxScoreMat * aproveitamento.nota;

        grandTotalMaxScore += maxScoreMat;
        grandTotalScoreEstimated += estimatedScoreMat;

        matDiagnostics.push({
            mId: l1Id,
            mName: mName,
            qtdConfig: qtdConfig,
            totalQuestionsInDb: totalQuestionsInDb,
            maxScoreMat: maxScoreMat,
            totalExecuted: totalExecuted,
            totalCorrectLatest: totalCorrectLatest,
            totalIncorrectLatest: totalIncorrectLatest,
            yieldRate: yieldRate,
            estimatedScoreMat: estimatedScoreMat,
            assuntosEstudados: assuntosEstudados,
            parteEstudada: aproveitamento.estudado,
            partes: aproveitamento.partes,
            mAssuntos: mAssuntos
        });
    });

    const overallPct = grandTotalMaxScore > 0 ? Math.round((grandTotalScoreEstimated / grandTotalMaxScore) * 100) : 0;

    return {
        cId: targetCId,
        matDiagnostics: matDiagnostics,
        grandTotalMaxScore: grandTotalMaxScore,
        grandTotalScoreEstimated: grandTotalScoreEstimated,
        overallPct: overallPct
    };
};
const calcularEditalEstudado = (diag) => {
    let pontosEstudados = 0, pontosComQuestoes = 0, total = 0, feitos = 0;
    diag.matDiagnostics.forEach(m => {
        const n = m.mAssuntos.length;
        if (!n) return;
        const pontos = m.maxScoreMat * m.parteEstudada;
        total += n;
        feitos += m.assuntosEstudados;
        pontosEstudados += pontos;
        if (m.totalExecuted > 0) pontosComQuestoes += pontos;
    });
    return {
        total, feitos,
        pct: diag.grandTotalMaxScore > 0 ? Math.round(pontosEstudados / diag.grandTotalMaxScore * 100) : 0,
        acerto: pontosComQuestoes > 0 ? Math.round(diag.grandTotalScoreEstimated / pontosComQuestoes * 100) : null
    };
};
const getConcursoLinkedSubjects = (concId, cpList, cmList, allAssuntos, allMaterias) => {
    if (!concId) return null;

    const concIdStr = String(concId);
    const cmMatched = (cmList || []).filter(x => String(x.concurso_id) === concIdStr);
    const pesosConcurso = (cpList || []).filter(p => String(p.concurso_id) === concIdStr && p.peso !== undefined && p.peso !== null && String(p.peso).trim() !== "" && Number(p.peso) > 0);

    const fullMateriaIds = new Set();
    const specificAssuntoIds = new Set();
    const materiasWithSpecificAssuntos = new Set();

    const linkedAIds = new Set();
    const linkedMIds = new Set();
    const materiaHasAssLinks = new Set();

    cmMatched.forEach(x => {
        const mId = Number(x.materia_id);
        const aId = x.assunto_id ? Number(x.assunto_id) : null;
        if (aId) {
            linkedAIds.add(aId);
            specificAssuntoIds.add(aId);
            if (mId) {
                linkedMIds.add(mId);
                materiaHasAssLinks.add(mId);
                materiasWithSpecificAssuntos.add(mId);
                const rootId = typeof getRootMateriaGeralId === 'function' ? getRootMateriaGeralId(mId, allMaterias) : mId;
                if (rootId) {
                    linkedMIds.add(rootId);
                    materiaHasAssLinks.add(rootId);
                    materiasWithSpecificAssuntos.add(rootId);
                }
            }
        } else if (mId) {
            linkedMIds.add(mId);
            fullMateriaIds.add(mId);
            const rootId = typeof getRootMateriaGeralId === 'function' ? getRootMateriaGeralId(mId, allMaterias) : mId;
            if (rootId) {
                linkedMIds.add(rootId);
                fullMateriaIds.add(rootId);
            }
        }
    });

    // J36: o assunto cobrado em outra matéria continua aparecendo na matéria em que está cadastrado
    (allAssuntos || []).forEach(a => {
        if (linkedAIds.has(Number(a.id)) && a.materia_id && !fullMateriaIds.has(Number(a.materia_id))) materiasWithSpecificAssuntos.add(Number(a.materia_id));
    });

    pesosConcurso.forEach(p => {
        const mId = Number(p.materia_id);
        if (mId) {
            linkedMIds.add(mId);
            const rootId = typeof getRootMateriaGeralId === 'function' ? getRootMateriaGeralId(mId, allMaterias) : mId;
            if (rootId) linkedMIds.add(rootId);
            if (!materiasWithSpecificAssuntos.has(mId) && (!rootId || !materiasWithSpecificAssuntos.has(rootId))) {
                fullMateriaIds.add(mId);
                if (rootId) fullMateriaIds.add(rootId);
            }
        }
    });

    // Expand specificAssuntoIds for hierarchical subassuntos
    // Ajuste validado (item 12): removido o laço que marcava um assunto como
    // "especificamente vinculado" só por compartilhar matéria com outro assunto
    // linkado (`materiaHasAssLinks.has(mVal)`) — isso vazava assuntos-irmão não
    // linkados individualmente para o pool. Agora só conta o próprio assunto
    // (linkedAIds) ou um filho hierárquico direto de um assunto linkado (parent_id),
    // mesmo princípio já usado corretamente em isAssuntoInConcurso (Diagnóstico de Prova).
    (allAssuntos || []).forEach(a => {
        const aId = Number(a.id);
        if (linkedAIds.has(aId)) {
            specificAssuntoIds.add(aId);
        }

        if (a.parent_id && linkedAIds.has(Number(a.parent_id))) {
            specificAssuntoIds.add(aId);
        }
    });

    return {
        fullMateriaIds,
        specificAssuntoIds,
        materiasWithSpecificAssuntos,
        isEmpty: fullMateriaIds.size === 0 && specificAssuntoIds.size === 0
    };
};
const assuntosPermitidosPeloFoco = (concursos, pesos, concursoMateria, assuntos, materias) => {
    const focoIds = getConcursosFocoIdsAtivos(concursos);
    if (focoIds.length === 0) return null;
    const permitidos = new Set();
    const materiasInteiras = new Set();
    focoIds.forEach(concId => {
        const filtro = getConcursoLinkedSubjects(concId, pesos, concursoMateria, assuntos, materias);
        if (!filtro || filtro.isEmpty) return;
        filtro.fullMateriaIds.forEach(id => materiasInteiras.add(Number(id)));
        filtro.specificAssuntoIds.forEach(id => permitidos.add(Number(id)));
    });
    assuntos.forEach(a => {
        const ids = [a.materia_id, a.materia_l1_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id]
            .filter(id => id !== null && id !== undefined && id !== "").map(Number);
        if (ids.some(id => materiasInteiras.has(id))) permitidos.add(Number(a.id));
    });
    return permitidos;
};
let globalConcursoMateriaCache = [];
let _vinculosDaTela = null;
let _leitorDaTela = null;
const leitorDeConcursosDaTela = () => {
    if (_vinculosDaTela !== globalConcursoMateriaCache) { _vinculosDaTela = globalConcursoMateriaCache; _leitorDaTela = criarLeitorDeConcursos(_vinculosDaTela || []); }
    return _leitorDaTela;
};
let globalPesosCache = [];
const isMateriaHibernated = (materiaId, ass = null) => {
    if (!materiaId && !ass) return false;
    const activeFocusIds = getConcursosFocoIdsAtivos();
    if (!activeFocusIds || !Array.isArray(activeFocusIds) || activeFocusIds.length === 0) return false;
    
    const activeFocusNums = activeFocusIds.map(id => parseInt(id)).filter(id => !isNaN(id));
    if (activeFocusNums.length === 0) return false;
    
    // J7: revisão é só do que cai em edital em foco, assunto por assunto. Sem edital em foco, ele espera com o histórico guardado.
    if (ass && ass.id && (globalConcursoMateriaCache || []).length && !activeFocusNums.some(c => leitorDeConcursosDaTela()(ass, c))) return true;

    let mIds = [];
    if (ass) {
        mIds = [ass.materia_id, ass.materia_l2_id, ass.materia_l3_id, ass.materia_l4_id]
            .filter(id => id !== null && id !== undefined && id !== '')
            .map(id => parseInt(id));
    } else if (materiaId) {
        mIds = [parseInt(materiaId)];
    }
    mIds = mIds.filter(id => !isNaN(id));
    if (mIds.length === 0) return false;
    
    const links = (globalConcursoMateriaCache || []).filter(item => {
        const itemMatId = parseInt(item.materia_id);
        return !isNaN(itemMatId) && mIds.includes(itemMatId);
    });
    
    if (links.length === 0) {
        return false;
    }
    
    const activeLinks = links.filter(item => {
        const itemConcId = parseInt(item.concurso_id);
        return !isNaN(itemConcId) && activeFocusNums.includes(itemConcId);
    });
    
    if (activeLinks.length === 0) {
        return true;
    }
    
    let allZero = true;
    let hasExplicitWeight = false;
    
    activeLinks.forEach(link => {
        const l1Id = ass ? parseInt(ass.materia_id) : parseInt(materiaId);
        const linkConcId = parseInt(link.concurso_id);
        
        const pesoRecord = (globalPesosCache || []).find(p => parseInt(p.concurso_id) === linkConcId && parseInt(p.materia_id) === l1Id);
        if (pesoRecord) {
            hasExplicitWeight = true;
            const pVal = parseFloat(pesoRecord.peso);
            if (!isNaN(pVal) && pVal > 0) {
                allZero = false;
            }
        } else {
            allZero = false;
        }
    });
    
    if (hasExplicitWeight && allZero) {
        return true;
    }
    return false;
};
const tentativaCerta = (t) => {
    const res = String((t && t.resultado) || '').trim().toLowerCase();
    if (res) return ['correto', 'correta', 'certo', 'certa'].includes(res);
    return !!t && (t.acertou === true || t.acertou === 1);
};
const tentativaErrada = (t) => {
    const res = String((t && t.resultado) || '').trim().toLowerCase();
    if (res) return ['errado', 'errada', 'incorreto', 'incorreta'].includes(res);
    return !!t && (t.acertou === false || t.acertou === 0);
};
const diaLocal = (v) => {
    const t = String(v || '');
    if (!t.includes('T')) return t.slice(0, 10);
    const d = new Date(t);
    return isNaN(d) ? t.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const addDaysToLocalStr = (dateStr, days) => {
    if (!dateStr || typeof dateStr !== 'string') return dateStr;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const date = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    date.setDate(date.getDate() + days);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const getFullSubassuntoName = (ass) => {
    if (!ass) return "Geral";
    let parts = [];
    if (ass.subassunto_1 && ass.subassunto_1.trim()) parts.push(ass.subassunto_1.trim());
    if (ass.subassunto_2 && ass.subassunto_2.trim()) parts.push(ass.subassunto_2.trim());
    if (ass.subassunto_3 && ass.subassunto_3.trim()) parts.push(ass.subassunto_3.trim());
    
    if (parts.length === 0) {
        if (ass.nome_assunto && ass.nome_assunto.trim()) {
            parts.push(ass.nome_assunto.trim());
        } else {
            parts.push("Geral");
        }
    } else {
        if (ass.nome_assunto && ass.nome_assunto.trim()) {
            const lastPart = parts[parts.length - 1];
            const nameTrim = ass.nome_assunto.trim();
            if (lastPart !== nameTrim && !parts.includes(nameTrim)) {
                parts.push(nameTrim);
            }
        }
    }
    return parts.join(" ➔ ");
};
const getIntervaloComPeso = (materiaId, interval) => {
    if (!materiaId) return interval;
    materiaId = parseInt(materiaId);
    if (isNaN(materiaId)) return interval;

    const activeFocusIds = getConcursosFocoIdsAtivos();
    if (!activeFocusIds || !Array.isArray(activeFocusIds) || activeFocusIds.length === 0) return interval;
    
    const activeFocusNums = activeFocusIds.map(id => parseInt(id)).filter(id => !isNaN(id));
    if (activeFocusNums.length === 0) return interval;
    
    const l1MateriasWithWeights = new Set();
    (globalPesosCache || []).forEach(p => {
        const pConcId = parseInt(p.concurso_id);
        const pMatId = parseInt(p.materia_id);
        if (!isNaN(pConcId) && activeFocusNums.includes(pConcId)) {
            l1MateriasWithWeights.add(pMatId);
        }
    });
    
    if (l1MateriasWithWeights.size === 0) return interval;
    
    const focusPesosMap = {};
    let pesosSum = 0;
    let pesosCount = 0;
    
    l1MateriasWithWeights.forEach(mId => {
        let maxP = 0;
        let foundInFocus = false;
        activeFocusNums.forEach(cId => {
            const rec = (globalPesosCache || []).find(p => parseInt(p.concurso_id) === cId && parseInt(p.materia_id) === mId);
            if (rec && rec.peso !== undefined && rec.peso !== null && rec.peso !== "") {
                const val = parseFloat(rec.peso);
                if (!isNaN(val)) {
                    foundInFocus = true;
                    if (val > maxP) maxP = val;
                }
            }
        });
        if (foundInFocus && maxP > 0) {
            focusPesosMap[mId] = maxP;
            pesosSum += maxP;
            pesosCount++;
        }
    });
    
    if (pesosCount === 0 || !focusPesosMap[materiaId]) {
        return interval;
    }
    
    const avgPeso = pesosSum / pesosCount;
    const materiaPeso = focusPesosMap[materiaId];
    
    let multiplier = 1.0;
    if (materiaPeso > avgPeso * 1.3) {
        multiplier = 0.6;
    } else if (materiaPeso > avgPeso) {
        multiplier = 0.8;
    } else if (materiaPeso < avgPeso * 0.7) {
        multiplier = 1.4;
    }
    
    return Math.max(1, Math.round(interval * multiplier));
};
const getTeoricaIntervals = () => {
    const saved = armazem.getItem('config_intervals_teorica');
    if (saved) return JSON.parse(saved);
    return { inicial: 15, perigo: 15, alerta: 30, excelencia: 60 };
};
const criarLeitorDeIncidencia = (assuntos) => {
    const porMateria = new Map(), partes = new Map();
    assuntos.forEach(a => { const k = Number(a.materia_id); if (!porMateria.has(k)) porMateria.set(k, []); porMateria.get(k).push(a); });
    porMateria.forEach(lista => partesPorIncidencia(lista).forEach((v, id) => partes.set(id, { parte: v, relativa: v * lista.length })));
    return (a) => partes.get(Number(a && a.id)) || { parte: 0, relativa: 0 };
};
const revisaoMuitoVencida = (data, hoje) => String(data) < addDaysToLocalStr(hoje, -15);
const criarPesoDaMateria = (concursos, pesos, materias) => {
    const foco = new Set(getConcursosFocoIdsAtivos(concursos).map(Number));
    const mapa = {};
    pesos.forEach(p => { if (foco.has(Number(p.concurso_id))) mapa[Number(p.materia_id)] = (mapa[Number(p.materia_id)] || 0) + (parseFloat(p.peso || p.qtd_questoes || p.quantidade || 0) || 0); });
    const raiz = new Map();
    return (materiaId) => {
        if (!raiz.has(materiaId)) raiz.set(materiaId, Number(getRootMateriaGeralId(materiaId, materias)));
        return mapa[raiz.get(materiaId)] || 0;
    };
};
const getSessaoQtdConfig = () => {
    let q = parseInt(armazem.getItem('config_qtd_questoes_sessao'), 10);
    return (isNaN(q) || q <= 0) ? 5 : q;
};
const getWeekRangeWithOffset = (offsetWeeks) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let currentDayOfWeek = today.getDay();
    const daysToMonday = currentDayOfWeek === 0 ? 6 : currentDayOfWeek - 1;
    const monday = new Date(today);
    monday.setDate(today.getDate() - daysToMonday + (offsetWeeks * 7));
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { monday, sunday };
};
const isDateInWeekWithOffset = (dateStr, offsetWeeks) => {
    if (!dateStr) return false;
    const dParts = dateStr.split('-');
    if (dParts.length !== 3) return false;
    const logDate = new Date(parseInt(dParts[0]), parseInt(dParts[1]) - 1, parseInt(dParts[2]));
    const { monday, sunday } = getWeekRangeWithOffset(offsetWeeks);
    return logDate >= monday && logDate <= sunday;
};
function _evolucaoChaveSemana(dataStr) {
    const d = new Date(dataStr + 'T00:00:00');
    const diaSemana = (d.getDay() + 6) % 7; // 0 = segunda
    const segunda = new Date(d);
    segunda.setDate(d.getDate() - diaSemana);
    return segunda.toISOString().split('T')[0];
}
function _evolucaoFormatarChave(chave, modo) {
    if (modo === 'mes') {
        const [ano, mes] = chave.split('-');
        return `${mes}/${ano.slice(2)}`;
    }
    const d = new Date(chave + 'T00:00:00');
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const getCustomStudyCategories = () => {
    const saved = armazem.getItem('config_custom_study_categories');
    if (saved) return JSON.parse(saved);
    return ["Simulado", "Lei Seca", "Informativos"];
};
const getErrorTypes = () => {
    const saved = armazem.getItem('config_error_types');
    if (saved) return JSON.parse(saved);
    return [
        "Falta de Atenção",
        "Conteúdo não estudado",
        "Pegadinha da banca",
        "Confusão conceitual",
        "Erro de interpretação"
    ];
};
const getEvolucaoPctConfig = () => {
    let p = parseInt(armazem.getItem('config_pct_acerto_evoluir'), 10);
    return (isNaN(p) || p <= 0) ? 60 : p;
};
const ERR_ETAPAS_PADRAO = { 1: 1, 2: 7, 3: 15, 4: 30, 5: 60 };
const getErrorIntervals = () => {
    const n = (x, d) => { const v = parseInt(x, 10); return v > 0 ? v : d; };
    try {
        const v2 = armazem.getItem('config_intervals_errors_v2');
        if (v2) {
            const o = JSON.parse(v2);
            return { 1: n(o[1], 1), 2: n(o[2], 7), 3: n(o[3], 15), 4: n(o[4], 30), 5: n(o[5], 60) };
        }
        const antigo = armazem.getItem('config_intervals_errors');
        if (antigo) {
            const o = JSON.parse(antigo);
            if (Array.isArray(o)) return { 1: n(o[0], 1), 2: n(o[1], 7), 3: n(o[2], 15), 4: n(o[3], 30), 5: n(o[4], 60) };
            return { 1: 1, 2: n(o[1], 7), 3: n(o[2], 15), 4: n(o[3], 30), 5: n(o[4], 60) };
        }
    } catch (e) { /* configuração corrompida: usa o padrão */ }
    return { ...ERR_ETAPAS_PADRAO };
};
const diasEtapa1Erro = () => getErrorIntervals()[1] || 1;
const getRevisionIntervals = () => {
    const saved = armazem.getItem('config_intervals_revision');
    if (saved) return JSON.parse(saved);
    return { 1: 1, 2: 7, 3: 15, 4: 30, 5: 60 };
};
const RM_TIPO = 'revisao_materia';
const rmEhL1 = (m) => m.nivel === 1 || m.nivel === "1" || !m.parent_id || m.parent_id === null || m.parent_id === "null" || m.parent_id === 0 || m.parent_id === "0" || m.parent_id === "undefined" || m.nivel === undefined;
const rmCalcular = (d) => {
    const activeFocusIds = getConcursosFocoIdsAtivos();
    const baseInterval = parseInt(armazem.getItem('gabaritei_cfg_manutencao_intervalo') || "60", 10);
    const useAlgoFoco = armazem.getItem('gabaritei_cfg_manutencao_algoritmo_foco') !== "0";
    const todayStr = getTodayStr();
    const { materias, cmList, cpList, assuntos, simulados } = d;

    let totalFocusWeights = 0;
    const focusWeightsMap = {};
    cpList.forEach(p => {
        const cId = parseInt(p.concurso_id, 10);
        const mId = parseInt(p.materia_id, 10);
        const pVal = parseFloat(p.peso || 0);
        if (activeFocusIds.includes(cId) && !isNaN(mId) && !isNaN(pVal) && pVal > 0) {
            focusWeightsMap[mId] = (focusWeightsMap[mId] || 0) + pVal;
            totalFocusWeights += pVal;
        }
    });

    const concluidas = simulados.filter(s => s.tipo === RM_TIPO && s.status === 'concluido');
    const emAndamento = simulados.filter(s => s.tipo === RM_TIPO && s.status === 'em_andamento');
    const rows = [];

    materias.filter(rmEhL1).forEach(m => {
        const mId = Number(m.id);
        const eligible = assuntos.filter(a => {
            const aMatIds = [a.materia_id, a.materia_l1_id, a.materia_l2_id, a.materia_l3_id, a.materia_l4_id]
                .filter(id => id !== null && id !== undefined && id !== "").map(id => Number(id));
            const pertence = aMatIds.includes(mId) || (typeof getRootMateriaGeralId === 'function' ? getRootMateriaGeralId(a.materia_id || a.materia_l1_id, materias) === mId : false);
            if (!pertence) return false;
            if (activeFocusIds.length === 0) return true;
            return activeFocusIds.some(cId => {
                const cmMatched = cmList.filter(cm => Number(cm.concurso_id) === cId);
                if (cmMatched.length === 0) return !!(focusWeightsMap[mId] && focusWeightsMap[mId] > 0);
                if (cmMatched.some(cm => Number(cm.assunto_id) === Number(a.id))) return true;
                const temVinculoAssunto = cmMatched.some(cm => cm.assunto_id && (Number(cm.materia_id) === mId || aMatIds.includes(Number(cm.materia_id))));
                if (temVinculoAssunto) {
                    return cmMatched.some(cm => {
                        if (cm.assunto_id && Number(cm.assunto_id) === Number(a.id)) return true;
                        if (!cm.assunto_id && cm.materia_id && Number(cm.materia_id) !== mId && aMatIds.includes(Number(cm.materia_id))) return true;
                        return false;
                    });
                }
                return cmMatched.some(cm => Number(cm.materia_id) === mId || aMatIds.includes(Number(cm.materia_id)));
            });
        });
        if (eligible.length === 0) return;

        let interval = baseInterval;
        if (useAlgoFoco && totalFocusWeights > 0 && focusWeightsMap[mId] !== undefined) {
            const ratio = (focusWeightsMap[mId] || 0) / totalFocusWeights;
            const avgRatio = 1 / Math.max(1, Object.keys(focusWeightsMap).length);
            if (ratio >= 2 * avgRatio) interval = Math.round(baseInterval * 0.5);
            else if (ratio >= 1.2 * avgRatio) interval = Math.round(baseInterval * 0.75);
            else if (ratio <= 0.5 * avgRatio) interval = Math.round(baseInterval * 1.35);
        }
        interval = Math.max(15, Math.min(120, interval));

        // J39: a data digitada vale mais. Sem ela, a matéria conclui sozinha quando não sobra assunto a estudar
        // nos concursos foco, no dia em que o último foi concluído. É calculada, não gravada.
        const faltam = eligible.filter(assuntoAEstudar).length;
        const digitada = (m.data_conclusao_teoria || "").trim();
        const automatica = digitada || faltam ? "" : eligible.map(a => String(a.data_primeiro_estudo || a.data_cadastro || "").slice(0, 10)).sort().pop() || "";
        const concl = digitada || automatica;
        const temConcl = concl !== "";
        let ultimaRev = "";
        concluidas.filter(s => Number(s.materia_id) === mId).forEach(s => {
            const dt = String(s.data_conclusao || s.data_inicio || "").split('T')[0];
            if (dt > ultimaRev) ultimaRev = dt;
        });
        let ref = concl;
        if (ultimaRev && (!ref || ultimaRev > ref)) ref = ultimaRev;
        let manual = (m.data_proxima_varredura_manual || "").trim();
        if (automatica && manual <= automatica) manual = ""; // prazo de antes da conclusão não vale mais
        const proxima = temConcl ? (manual || addDaysToLocalStr(ref, interval)) : null;
        const vencida = temConcl && todayStr >= proxima;
        const pausada = emAndamento.find(s => Number(s.materia_id) === mId) || null;
        const subs = pausada ? (pausada.subassuntos || []) : [];

        rows.push({
            materia_id: mId,
            materia_nome: m.nome,
            subassuntos_foco: eligible,
            n_sub: eligible.length,
            interval, temConcl, concl, automatica: automatica !== "", faltam, ref, proxima, vencida,
            pausada,
            pausadaFeitos: subs.filter(s => s.estado !== 'pendente').length,
            pausadaTotal: subs.length
        });
    });

    rows.sort((a, b) => {
        const rank = (r) => r.pausada ? -1 : r.vencida ? 0 : (r.temConcl ? 1 : 2);
        const ra = rank(a), rb = rank(b);
        if (ra !== rb) return ra - rb;
        if (ra < 2 && a.proxima !== b.proxima) return (a.proxima || '9') < (b.proxima || '9') ? -1 : 1;
        return String(a.materia_nome).localeCompare(String(b.materia_nome), 'pt-BR', { sensitivity: 'base' });
    });
    return { rows, historico: concluidas };
};
const rmNumeroInicial = (nome) => {
    const mm = String(nome || '').trim().match(/^(\d+(?:\.\d+)*)/);
    return mm ? mm[1].split('.').map(Number) : null;
};
const rmCompararSub = (a, b) => {
    const na = rmNumeroInicial(a.nome), nb = rmNumeroInicial(b.nome);
    if (na && nb) {
        for (let i = 0; i < Math.max(na.length, nb.length); i++) {
            const d = (na[i] ?? -1) - (nb[i] ?? -1);
            if (d) return d;
        }
        return String(a.nome).localeCompare(String(b.nome), 'pt-BR', { numeric: true, sensitivity: 'base' });
    }
    if (na) return -1;
    if (nb) return 1;
    return String(a.nome).localeCompare(String(b.nome), 'pt-BR', { numeric: true, sensitivity: 'base' });
};
const parseHtmlSummaries = (htmlText) => {
    if (!htmlText) return [];
    const regex = /<!--\s*RESUMO:\s*([^-]+?)\s*-->/gi;
    let match;
    const markers = [];
    while ((match = regex.exec(htmlText)) !== null) {
        markers.push({
            title: match[1].trim(),
            index: match.index,
            length: match[0].length
        });
    }
    if (markers.length === 0) {
        const regexAlt = /\[\s*RESUMO:\s*([^\]]+?)\s*\]/gi;
        while ((match = regexAlt.exec(htmlText)) !== null) {
            markers.push({
                title: match[1].trim(),
                index: match.index,
                length: match[0].length
            });
        }
    }
    if (markers.length === 0) {
        return [{ title: "Resumo Geral", html: htmlText }];
    }
    const summaries = [];
    for (let i = 0; i < markers.length; i++) {
        const start = markers[i].index + markers[i].length;
        const end = (i + 1 < markers.length) ? markers[i + 1].index : htmlText.length;
        summaries.push({
            title: markers[i].title,
            html: htmlText.substring(start, end).trim()
        });
    }
    return summaries;
};
const CSS_ADAPTACAO_RESUMO = `
    .page-container, .main-container, .infografia-container { width: 100% !important; max-width: 100% !important; box-sizing: border-box !important; }
    table { display: block !important; overflow-x: auto !important; max-width: 100% !important; -webkit-overflow-scrolling: touch; }
    @media (max-width: 767px) {
        [class*="grid"], [class*="split-screen"], [class*="bento"] { display: block !important; }
        [class*="grid"] > *, [class*="split-screen"] > *, [class*="bento"] > * { width: 100% !important; max-width: 100% !important; margin-bottom: 0.75rem; }
    }
    @media (max-width: 639px) {
        body, body * { text-align: left !important; }
        table::before { content: "↔ Deslize a tabela para o lado para ver mais colunas"; display: block; font-size: 0.65rem; color: #6b7280; margin-bottom: 0.35rem; }
    }`;
const montarDocumentoResumo = (html) => {
    const meta = '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">';
    const adapt = '<style id="gab-adaptacao">' + CSS_ADAPTACAO_RESUMO + '</style>';
    const ehDocumentoCompleto = /<html[\s>]|<head[\s>]|<body[\s>]/i.test(html);
    if (!ehDocumentoCompleto) {
        return '<!DOCTYPE html><html><head>' + meta + adapt + '</head><body style="margin:0;padding:16px;">' + html + '</body></html>';
    }
    let doc = html;
    if (/<head[^>]*>/i.test(doc)) {
        doc = doc.replace(/<head[^>]*>/i, (m) => m + meta);
    } else {
        doc = doc.replace(/<html[^>]*>/i, (m) => m + '<head>' + meta + '</head>');
    }
    if (/<\/head>/i.test(doc)) return doc.replace(/<\/head>/i, adapt + '</head>');
    return adapt + doc;
};
const getMetaErrosDia = () => { const n = parseInt(armazem.getItem('config_meta_erros_dia'), 10); return n > 0 ? n : 10; };
const textoAtrasoRevisao = (dateStr) => {
    if (!dateStr) return { texto: '', atrasada: false };
    const [ya, ma, da] = String(dateStr).split('-').map(Number);
    const [yh, mh, dh] = getTodayStr().split('-').map(Number);
    if (!ya || !yh) return { texto: '', atrasada: false };
    const dias = Math.round((Date.UTC(yh, mh - 1, dh) - Date.UTC(ya, ma - 1, da)) / 86400000);
    if (dias > 0) return { texto: `Atrasada há ${dias} dia${dias === 1 ? '' : 's'}`, atrasada: true };
    if (dias === 0) return { texto: 'Vence hoje', atrasada: false };
    return { texto: '', atrasada: false };
};
const calcularMinimosDoEdital = (minimos, diag) => {
    const prova = diag.filter(x => x.maxScoreMat > 0), porMateria = minimos.materias || {}, temMinimo = (n) => n !== null && n !== undefined;
    const conta = (nome, min, lista) => {
        const soma = (campo) => lista.reduce((s, x) => s + x[campo], 0);
        const max = soma('maxScoreMat'), feitas = soma('totalExecuted'), certas = soma('totalCorrectLatest'), erradas = soma('totalIncorrectLatest');
        const pct = max > 0 ? soma('estimatedScoreMat') / max * 100 : 0;
        return { nome, min: temMinimo(min) ? min : null, pct, pontos: soma('estimatedScoreMat'), max, feitas, acerto: feitas ? Math.max(0, minimos.desconta_erro ? certas - erradas : certas) / feitas * 100 : null, materias: lista.length };
    };
    const linhas = (minimos.blocos || []).map(b => conta(b.nome, b.min, prova.filter(x => porMateria[x.mId] === b.id))).map((l, i) => ({ ...l, id: minimos.blocos[i].id })).filter(l => l.materias);
    if (temMinimo(minimos.total)) linhas.push(conta('Prova toda', minimos.total, prova));
    const vigiadas = minimos.nao_zerar === 'todas' ? prova : prova.filter(x => String(x.mId) === String(minimos.nao_zerar));
    return { linhas, vigiadas: vigiadas.length, zeradas: vigiadas.filter(x => !x.assuntosEstudados).map(x => x.mName), semBloco: (minimos.blocos || []).length ? prova.filter(x => !porMateria[x.mId]).map(x => x.mName) : [] };
};
const hojeDoMinimo = (l) => Math.floor(l.pct + 1e-9);
const faltaDoMinimo = (l) => l.min === null ? 0 : Math.max(0, l.min - hojeDoMinimo(l));
const plw = (n, um, varios) => (Number(n) === 1 ? um : varios);
const textoDoMinimo = (l) => {
    const falta = faltaDoMinimo(l);
    return l.min === null ? '' : falta ? `<i class="dot dot-neg"></i>${plw(falta, 'Falta', 'Faltam')} ${falta} ${plw(falta, 'ponto percentual', 'pontos percentuais')}` : '<i class="dot dot-pos"></i>No mínimo ou acima';
};
const agruparPorBloco = (minimos, itens, diagMinimos) => {
    if (!minimos || !(minimos.blocos || []).length) return null;
    const porMateria = minimos.materias || {}, linhas = calcularMinimosDoEdital(minimos, diagMinimos).linhas;
    const aGanhar = (x) => x.maxScoreMat - x.estimatedScoreMat;
    const grupos = minimos.blocos.map(b => ({ linha: linhas.find(l => l.id === b.id), nome: b.nome, itens: itens.filter(x => porMateria[x.mId] === b.id) }));
    const usados = new Set(grupos.flatMap(g => g.itens));
    const fora = itens.filter(x => !usados.has(x));
    grupos.push({ linha: null, nome: 'Sem bloco', dica: 'Escolha o bloco em Editais e Pesos, no botão Blocos e mínimos', itens: fora.filter(x => x.maxScoreMat > 0) });
    grupos.push({ linha: null, nome: 'Sem pontos neste edital', dica: '', itens: fora.filter(x => !(x.maxScoreMat > 0)) });
    grupos.forEach(g => g.itens.sort((a, b) => aGanhar(b) - aGanhar(a)));
    return grupos.filter(g => g.itens.length);
};
const getDiagMinQuestoes = () => {
    const v = parseInt(armazem.getItem('config_diag_min_questoes'), 10);
    return (isNaN(v) || v < 1) ? 20 : v;
};
const getEstagMinTentativas = () => { const v = parseInt(armazem.getItem('config_estag_min_tentativas'), 10); return (isNaN(v) || v < 2) ? 10 : v; };
const getEstagDeltaPP = () => { const v = parseFloat(armazem.getItem('config_estag_delta_pp')); return (isNaN(v) || v <= 0) ? 10 : v; };
const cicloNomeAula = (c, n) => cicloInfoAula(c, n).rot || `${(c.nomes_link && c.nomes_link[0]) || c.nome} Aula ${cicloDois(n)}`;
const nomeFolhaAssunto = (a) => String(a.subassunto_3 || a.subassunto_2 || a.subassunto_1 || a.nome_assunto || '').trim();
const cicloFaseNome = (id) => id === 0 ? 'Em andamento' : ((cicloDados.fases.find(f => f.id === id) || {}).nome || 'Aulas que faltam');
const cicloOrigemItem = (i, g) => {
    if (i.tipo === 'pratica') return 'As aulas acabaram';
    if (i.tipo === 'aula') return `${i.tema ? `${i.tema} · ` : ''}${cicloNomeAula(i.c, i.n)}${i.andamento ? ' · começada' : ''}`;
    if (i.fecha) return 'Em fechamento';
    const materia = i.base && (cicloDados.grupos.find(x => x.chave === cicloDados.chaveDe(i.a)) || {}).nome;
    if (i.alvo) return `${String(materia || '').replace(/\.$/, '')} · antes de ${nomeFolhaAssunto(i.alvo)}`;
    if (i.base) return `${String(materia || '').replace(/\.$/, '')} · começado`;
    if (i.tema) return i.tema;
    return `${i.fase === 0 ? 'Começado' : cicloFaseNome(i.fase)}${i.a.adiantado ? ' · adiantado' : ''}${i.depois && i.fase < CICLO_FASE_AULAS ? ' · fica para depois' : ''}`;
};
const cicloAvisoVisto = (i) => {
    if (!i.visto || i.andamento || i.tema) return '';
    // Aulas seguidas do mesmo curso saem juntas: "RFB Leg. Tributária Aula 03, 04 e 05"
    const porCurso = new Map();
    linksDoAssunto(i.visto).filter(k => k.nome !== 'Abrir aula').forEach(k => {
        const m = k.nome.match(/^(.+? Aula) (.+)$/), c = m ? m[1] : k.nome;
        porCurso.set(c, (porCurso.get(c) || []).concat(m ? m[2] : []));
    });
    const onde = [...porCurso].map(([c, l]) => l.length > 1 ? `${c} ${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : `${c} ${l[0] || ''}`.trim());
    return `Tema já estudado em ${nomeCompletoAssunto(i.visto)}${onde.length ? ` (${onde.join('; ')})` : ''}`;
};
function parseTempoGastoMinutos(str) {
    if (!str) return 0;
    const s = String(str).toLowerCase().trim();
    const m = s.match(/^(\d+)$/) || s.match(/^(\d+)\s*m(?:in(?:uto)?s?)?\.?$/);
    if (m) return parseInt(m[1]);
    const h = s.match(/^(\d+)\s*(?::|h(?:oras?|rs?)?\.?)\s*(?:e\s*)?(?:(\d{1,2})\s*(?:m(?:in(?:uto)?s?)?\.?)?)?$/);
    return h ? parseInt(h[1]) * 60 + parseInt(h[2] || 0) : 0;
}
const cicloAssuntosDaFase = (fase) => cicloDados.grupos.filter(g => !g.pausada)
    .map(g => ({ g, itens: g.fila.filter(i => i.tipo === 'assunto' && !i.base && i.faseReal === fase) })).filter(x => x.itens.length);
const anteriorNaNumeracao = (assuntos, p) => {
    const partes = (a) => a.niveis || [a.subassunto_1 || a.nome_assunto, a.subassunto_2, a.subassunto_3].map(x => String(x || '').trim()).filter(Boolean);
    const numero = (t) => { const m = String(t).match(/^\s*(\d+)\s*[.)\-–]/); return m ? parseInt(m[1], 10) : null; };
    const meu = partes(p), n = numero(meu[meu.length - 1]);
    if (n === null) return [];
    const pai = (l) => l.slice(0, -1).map(chaveAssunto).join('|');
    const irmaos = assuntos.filter(a => Number(a.materia_id) === Number(p.materia_id)).map(a => ({ a, l: partes(a) })).filter(x => x.l.length === meu.length && pai(x.l) === pai(meu)).map(x => ({ a: x.a, n: numero(x.l[x.l.length - 1]) })).filter(x => x.n !== null && x.n < n).sort((x, y) => y.n - x.n);
    return irmaos.length > 1 && idsEstudarAntes(irmaos[0].a).includes(Number(irmaos[1].a.id)) ? [Number(irmaos[0].a.id)] : [];
};
const normalizeForComparison = (text) => {
    if (!text) return "";
    return text.trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // remove all accents
        .replace(/[^a-z0-9]/g, "")         // remove punctuation and spaces completely
        .trim();
};
const BANCAS_CONHECIDAS = ['CEBRASPE', 'CESPE', 'FGV', 'FCC', 'VUNESP', 'ESAF', 'CESGRANRIO', 'QUADRIX', 'INSTITUTO AOCP', 'AOCP', 'IBFC', 'FEPESE',
    'INSTITUTO CONSULPLAN', 'CONSULPLAN', 'IDECAN', 'IADES', 'FADESP', 'IBADE', 'OBJETIVA', 'AVANÇASP', 'AVANÇA SP', 'IDIB', 'IESES', 'FUNCAB', 'SELECON', 'NC-UFPR',
    'FUNDATEC', 'FUNDEP', 'FAURGS', 'FUNRIO', 'FUNIVERSA', 'CEPERJ', 'CETRO', 'LEGALLE', 'FUMARC', 'FAPEC', 'CS-UFG', 'COMPERVE', 'COPEVE-UFAL', 'COPEVE', 'IGEDUC',
    'INSTITUTO VERBENA', 'NUCEPE', 'CETREDE', 'CONSULPAM', 'FAFIPA', 'UNIFIL', 'UNESC', 'AMEOSC', 'FURB', 'GUALIMP', 'ACCESS', 'COTEC', 'FUNDEPES', 'RBO', 'DIRENS', 'FBC', 'UNIVALE', 'METRO CAPITAL', 'METROCAPITAL',
    'COSEAC', 'IDCAP', 'MOVENS', 'FDC', 'SUGEP', 'ESPP', 'ISAE', 'INAZ', 'FPM CONCURSOS', 'UNIVERSA', 'PACTCPB', 'PAQTCPB', 'AGIRH',
    'FAUEL', 'FCM', 'CETAP', 'PUC-PR', 'IBGP', 'OMNI', 'CONSCAM', 'FUNPAR', 'NCE-UFRJ', 'NOSSO RUMO', 'IAUPE', 'COPESE', 'COVEST', 'CEV-UECE', 'UPENET',
    'SOUSÂNDRADE', 'SOUSANDRADE', 'FMP', 'CCV-UFC', 'IBEG', 'CONTEMAX', 'FACET', 'FADENOR', 'ZAMBINI', 'EXATUS', 'DÉDALUS', 'ÁPICE', 'CIEE', 'IBEST', 'CONPASS',
    'ADM&TEC', 'INST. EXCELÊNCIA', 'FUNDATECH', 'CS UFG', 'AVANÇA-SP', 'INST. CONSULPLAN', 'INSTITUTO ACCESS', 'INSTITUTO CONSULPAM', 'INAZ DO PARÁ', 'FESP', 'FJPF', 'CONED', 'MS-CONCURSOS', 'GESTÃO DE CONCURSOS', 'FAFERP', 'FUVEST', 'SS CENTEC', 'CENTEC', 'UNEMAT', 'CPCON UEPB', 'INSTITUTO MAIS', 'INST. AOCP', 'CONSULPLAM', 'ESTRATÉGIA'];
const BANCA_OFICIAL = { CESPE: 'CEBRASPE', 'INSTITUTO AOCP': 'AOCP', METROCAPITAL: 'METRO CAPITAL', FUNDATECH: 'FUNDATEC', 'CS UFG': 'CS-UFG', 'AVANÇA-SP': 'AVANÇASP',
    'INST. CONSULPLAN': 'CONSULPLAN', CONSULPLAM: 'CONSULPLAN', 'INST. AOCP': 'AOCP', 'INSTITUTO ACCESS': 'ACCESS', 'INSTITUTO CONSULPAM': 'CONSULPAM', 'INAZ DO PARÁ': 'INAZ', SOUSANDRADE: 'SOUSÂNDRADE', PACTCPB: 'PAQTCPB' };
const E_UNIVERSIDADE = /^(UF[A-Z]{1,5}|UNI[A-Z]{2,}|UE[A-Z]{1,3}|UDESC|IF[- ]?[A-Z]{1,3})(?:-[A-Z]{2})?$/i;
const PARECE_ORGAO = /^(CONSULTOR LEG|EXAME |SEFAZ|SEFIN|SEF\b|SEFA\b|SEGEP|SEPLAN|PGE|PGM|PGFN|TJ|TRF|TRT|TRE|TCE|TCM|TCU|MPE|MP-|MPU|DPE|DPU|PREF|C[ÂA]MARA|CM-|ISS|ICMS|RFB|RECEITA|STJ|STF|STM|CGE|CGM|CGU|AGU|PC\b|PC-|PF\b|PRF|AL-|ALE|CLDF|APO\b|PROC\b|PROCURADOR|AUDITOR|ANALISTA|FISCAL|T[ÉE]CNICO|AGENTE|JUIZ|MINIST|METR|CAGE|TEM-|MTE|INSS|BACEN|CVM|IPSMI|AFTN|TTN|ATRFB|AFRFB|CAU-|CRC-|MPOG|TSE|TST|DNIT|CADE|FUB\b|SUFRAMA|SUDENE|FUNPRESP|CNJ|CNMP|IPHAN|IBAMA|TELEBR|PETROBR|EBSERH|CORREIOS|LIQUIG|COPERG|CODEBA|TRANSPETRO|BNDES|MP TCE|SEAP|TC-DF|POL[ÍI]CIA|CM\b|SP-URBANISMO|SABESP|CEFET|AFRE|CUIAB[ÁA]$|ISS-)/i;
const lerCabecalhoProva = (enunciado) => {
    const t = String(enunciado || '').replace(/<[^>]+>/g, '').replace(/\u00a0/g, ' ').trim()
        .replace(/^\d{1,3}-Te[óo]rica\.\s*/i, '').replace(/^(?:Questão|Questao|Q)?\s*\d{1,3}\s*[.)\-:]+\s*/i, '');
    if (/^Quest[ãa]o In[ée]dita\s*(?:\n|$)/i.test(t)) return { banca: 'ESTRATÉGIA', cargo: 'INÉDITA', ano: '', inedita: true };
    let meta = null;
    const parenteses = /^[(\[]/.test(t);
    if (parenteses) {
        let nivel = 0;
        for (let i = 0; i < Math.min(t.length, 300); i++) {
            if (/[(\[]/.test(t[i])) nivel++;
            else if (/[)\]]/.test(t[i]) && --nivel === 0) { meta = t.substring(1, i); break; }
        }
    } else {
        const linha = t.split('\n')[0];
        const m = linha.match(/^(.{3,140}?\/\s*(?:19|20)\d{2})(?=\s|$|[).:])/)
            || linha.match(/^((?:CEBRASPE|CESPE|FCC|FGV|VUNESP|ESAF)\s*[-–—]\s*.{3,80}?\s(?:19|20)\d{2})(?=\s|$)/i);
        meta = m && m[1];
    }
    if (!meta) return null;
    meta = meta.replace(/\s+/g, ' ').trim();
    // ano no fim, no começo ou no meio do cabeçalho
    let ano = '', resto = meta, edicao = '';
    const fim = meta.match(/^(.*?)[\s\/\-–—,]*\b((?:19|20)\d{2})\s*$/), comeco = meta.match(/^((?:19|20)\d{2})\s*[\/\-–—]\s*(.+)$/);
    const anos = meta.match(/\b(?:19|20)\d{2}\b/g) || [];
    if (fim) { resto = fim[1].trim(); ano = fim[2]; }
    else if (parenteses && meta.length <= 140 && !/\b(lei|art|arts|decreto|emenda|s[úu]mula|resolu[çc][ãa]o)\b/i.test(meta)) {
        if (comeco && anos.length === 1) { ano = comeco[1]; resto = comeco[2].trim(); }
        else if (anos.length === 1) {
            const e = meta.match(/\b((?:19|20)\d{2})[.\-](\d)\b/);
            if (e) edicao = ` ${e[1]}.${e[2]}`;
            ano = anos[0];
            resto = meta.replace(/[\s\/\-–—]*\b(?:19|20)\d{2}\b(?:[.\-]\d\b)?[\s\/\-–—]*/, ' / ').replace(/^ \/ | \/ $/g, '').trim();
        }
    }
    const igualBanca = (x) => BANCAS_CONHECIDAS.find(b => b !== 'ESTRATÉGIA' && b === x.toUpperCase().replace(/\s*\((?:CESPE|CEBRASPE)\)$/, ''));
    const oficial = (b) => (BANCA_OFICIAL[b] || b);
    const alto = resto.toUpperCase();
    const conhecida = [...BANCAS_CONHECIDAS].sort((x, y) => y.length - x.length).find(b => alto === b || (alto.startsWith(b) && /^(?:\s*[\/\-–—|]|\s+[\(A-ZÀ-Ú])/.test(alto.substring(b.length))));
    if (/in[ée]dit/i.test(meta) && (!conhecida || conhecida === 'ESTRATÉGIA')) return { banca: 'ESTRATÉGIA', cargo: 'INÉDITA', ano, inedita: true };
    if (!ano && !(parenteses && meta.length <= 90)) return null;
    // a barra separa os campos, menos nas siglas com UF, como DPE/SP
    const protege = (x) => x.replace(/([A-Z]{2,}|[a-zà-ú]{3,})\/(A[CLPM]|BA|CE|DF|ES|GO|M[ATSG]|P[ABREI]|R[JNSOR]|S[CPE]|TO)(?![\wÀ-ú-])/g, '$1\u0001$2');
    const limpa = (x) => x.replace(/\u0001/g, '/').replace(/^[\s\-–—|]+|[\s\-–—|]+$/g, '');
    if (conhecida) {
        const cargo = resto.substring(conhecida.length).replace(/^\s*\((?:CESPE|CEBRASPE)\)/i, '');
        return { banca: oficial(conhecida), cargo: protege(cargo).split('/').map(limpa).filter(Boolean).join(' - ') + edicao, ano, partes: resto.split('/').length };
    }
    let campos = protege(resto).split(/\s*\/\s*|\s+[-–—]\s*|[-–—]\s+|[–—]/).map(limpa).filter(x => x && !/^concurso$/i.test(x));
    campos = campos.filter((x, i) => campos.findIndex(y => normalizeForComparison(y) === normalizeForComparison(x)) === i);
    const colada = (campos[0] || '').match(/^(UF[A-Z]{1,4})-(?![A-Z]{2}(?:$|\s))(.+)$/);
    if (colada) campos.splice(0, 1, colada[1], colada[2]);
    let banca = '', i = campos.findIndex(igualBanca);
    if (i >= 0) { banca = igualBanca(campos[i]); campos = campos.filter(x => !igualBanca(x)); }
    else {
        // banca solta no fim: "Petrobrás 2018 CESGRANRIO", "Prefeitura de Roseira/SP 2020 AGIRH"
        const n = campos.length - 1, solta = n >= 0 && campos[n].match(/^(.+)\s(\S+)$/);
        if (solta && igualBanca(solta[2])) { banca = igualBanca(solta[2]); campos[n] = solta[1]; }
        else if (campos.length && E_UNIVERSIDADE.test(campos[0])) banca = campos.shift();
        else if (campos.length > 1 && /^SEFA/i.test(campos[0]) && E_UNIVERSIDADE.test(campos[1])) banca = campos.splice(1, 1)[0];
    }
    // sem banca e sem separadores a mais, o texto fica como está no cabeçalho
    const inteiro = !banca && resto.split('/').length === 1 && !/^(.+?)\s*[-–—]\s*\1(?:$|\s*[-–—])/.test(resto);
    const cargo = inteiro ? resto : campos.reduce((x, y) => x + (/^[A-Z]{2}$/.test(y) && x ? '-' : x ? ' - ' : '') + y, '');
    // "CSEP / IF-PI": sigla desconhecida antes do órgão pode ser uma banca fora da lista. Não mexer
    const talvezBanca = !banca && campos.length > 1 && !PARECE_ORGAO.test(campos[0])
        && ((PARECE_ORGAO.test(campos[1]) && !/^(PROC|AUDITOR|ANALISTA|FISCAL|T[ÉE]CNICO|AGENTE|JUIZ|MINIST)/i.test(campos[1])) || E_UNIVERSIDADE.test(campos[1]) || /^(SAAE|PM[- ]|CR[A-Z]{1,5}\b|CORE|CAERN|BB$|ESA$|EFOMM|CEETEPS|PRODESP|PARANACIDADE)/i.test(campos[1]));
    return { banca: oficial(banca), cargo: cargo + edicao, ano, partes: resto.split('/').length, talvezBanca, edicao };
};
const tentarExtrairInfoEnunciado = (enunciado) => {
    let banca = "";
    let cargo = "";
    let ano = "";

    if (!enunciado) return { banca, cargo, ano };

    // J2: cabeçalho no começo do enunciado. Só o que ele não resolver segue para a leitura abaixo.
    const prova = lerCabecalhoProva(enunciado);
    if (prova && !prova.talvezBanca && (prova.banca ? (prova.ano || prova.inedita || prova.cargo) : (prova.cargo && (prova.ano || PARECE_ORGAO.test(prova.cargo))))) {
        return { banca: prova.banca || 'SEM BANCA', cargo: prova.cargo, ano: prova.ano || (prova.inedita ? '2026' : '') };
    }

    // 1. Limpar numerações iniciais comuns de cadernos ou apostilas (ex: "1.", "052.", "Questão 03 -", "01) ", "Q02 - ")
    let textoLimpo = enunciado.trim();
    textoLimpo = textoLimpo.replace(/^(Questão|Questao|Q)?\s*\d+[\.\)\s\-\/:]+/i, "").trim();
    
    // 2. Procurar por blocos entre () ou [] nas primeiras 300 posições do texto limpo
    const firstPart = textoLimpo.substring(0, 300);
    // Pega o primeiro bloco entre () ou [] respeitando parênteses aninhados,
    // ex.: "(Cebraspe - TRT 7ª Região (CE)/2017)" (antes cortava no primeiro ")").
    const match = (() => {
        const ini = firstPart.search(/[\(\[]/);
        if (ini === -1) return null;
        const abre = firstPart[ini];
        const fecha = abre === '(' ? ')' : ']';
        let nivel = 0;
        for (let i = ini; i < firstPart.length; i++) {
            if (firstPart[i] === abre) nivel++;
            else if (firstPart[i] === fecha) {
                nivel--;
                if (nivel === 0) return [null, firstPart.substring(ini + 1, i)];
            }
        }
        return null;
    })();
    
    let metadadoOriginal = "";
    if (match) {
        metadadoOriginal = match[1].trim();
    } else {
        // Se não há parênteses ou colchetes, tenta extrair das primeiras linhas com hifens, barras ou anos
        const lines = firstPart.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length > 0) {
            const firstLine = lines[0];
            if (firstLine.includes(' - ') || firstLine.includes(' / ') || firstLine.includes(' | ') || firstLine.includes('/20') || firstLine.includes('/19')) {
                metadadoOriginal = firstLine;
            }
        }
    }

    if (metadadoOriginal) {
        const lowerText = metadadoOriginal.toLowerCase();
        
        // Primeiro, tente ver se existem marcações explícitas de chave-valor
        if (lowerText.includes("banca:") || lowerText.includes("cargo:") || lowerText.includes("ano:") || lowerText.includes("orgao:") || lowerText.includes("órgão:")) {
            const itemParts = metadadoOriginal.split(/[,;\n\-\|]/);
            itemParts.forEach(p => {
                const kv = p.split(':');
                if (kv.length === 2) {
                    const key = kv[0].trim().toLowerCase();
                    const val = kv[1].trim();
                    if (key.includes("banca")) banca = val;
                    else if (key.includes("cargo") || key.includes("orgao") || key.includes("órgão")) cargo = val;
                    else if (key.includes("ano")) ano = val;
                }
            });
        }
        
        // Se não preencheu, use o split inteligente por separadores comuns
        if (!banca && !ano) {
            let separator = null;
            if (metadadoOriginal.includes(' - ')) separator = /\s*-\s*/;
            else if (metadadoOriginal.includes(' / ')) separator = /\s*\/\s*/;
            else if (metadadoOriginal.includes(' | ')) separator = /\s*\|\s*/;
            else if (metadadoOriginal.includes(',')) separator = /\s*,\s*/;
            else if (metadadoOriginal.includes('/')) separator = /\s*\/\s*/;
            
            if (separator) {
                const partes = metadadoOriginal.split(separator).map(p => p.trim()).filter(Boolean);
                
                // Encontrar se tem ano (sequência de 4 dígitos)
                let anoIdx = partes.findIndex(p => /^\d{4}$/.test(p));
                if (anoIdx !== -1) {
                    ano = partes[anoIdx];
                    partes.splice(anoIdx, 1);
                } else {
                    for (let i = 0; i < partes.length; i++) {
                        const anoMatch = partes[i].match(/\b(19|20)\d{2}\b/);
                        if (anoMatch) {
                            ano = anoMatch[0];
                            partes[i] = partes[i].replace(anoMatch[0], "").replace(/\s+/g, " ").replace(/^[\s\-\/,]+|[\s\-\/,]+$/g, "").trim();
                            if (!partes[i]) {
                                partes.splice(i, 1);
                                i--;
                            }
                            break;
                        }
                    }
                }
                
                if (partes.length >= 1) {
                    banca = partes[0];
                    if (partes.length >= 2) {
                        cargo = partes.slice(1).join(" - ").trim();
                    }
                }
            } else {
                const anoMatch = metadadoOriginal.match(/\b(19|20)\d{2}\b/);
                if (anoMatch) {
                    ano = anoMatch[0];
                    banca = metadadoOriginal.replace(ano, "").replace(/[\(\ ]\[\]\s\-\/,\/]/g, " ").replace(/\s+/g, " ").trim();
                } else {
                    banca = metadadoOriginal;
                }
            }
        }
    }

    if (!ano) {
        const anoMatch = firstPart.match(/\b(19|20)\d{2}\b/);
        if (anoMatch) ano = anoMatch[0];
    }

    // Regras de identificação de Inéditas/Simulados
    const txtLower = textoLimpo.toLowerCase();
    if (txtLower.includes("inédita") || txtLower.includes("inedita") || txtLower.includes("simulado") || txtLower.includes("autorla") || txtLower.includes("autoral")) {
        if (!banca || banca.toLowerCase().includes("n/a") || banca.length < 2) {
            banca = "Inédita";
        }
    }

    banca = banca.trim();
    cargo = cargo.trim();
    ano = ano.trim();

    const bancaLower = banca.toLowerCase();
    if (bancaLower.includes("cespe") || bancaLower.includes("cebraspe")) banca = "CEBRASPE";
    else if (bancaLower.includes("fgv")) banca = "FGV";
    else if (bancaLower.includes("fcc") || bancaLower.includes("chagas")) banca = "FCC";
    else if (bancaLower.includes("vunesp")) banca = "VUNESP";
    else if (bancaLower.includes("esaf")) banca = "ESAF";
    else if (bancaLower.includes("quadrix")) banca = "QUADRIX";
    else if (bancaLower.includes("aocp")) banca = "AOCP";
    else if (bancaLower.includes("ibfc")) banca = "IBFC";
    
    if (!banca) banca = "";
    if (!cargo) cargo = "";
    if (!ano) ano = "";

    return { banca, cargo, ano };
};
const CORRECAO_CASOS_REVISADOS = {
    '6830': { banca: 'SEM BANCA' },
    '6832': { banca: 'SEM BANCA' },
    '3892': { banca: 'SEM BANCA' },
    '522': { banca: 'ESTRATÉGIA', cargo: 'INÉDITA', ano: '2026' },
    '524': { banca: 'ESTRATÉGIA', cargo: 'INÉDITA', ano: '2026' },
    '734': { banca: 'TRE-PE', ano: '2017' }
};
const corrigirPeloCabecalhoProva = (q) => {
    const h = lerCabecalhoProva(q.enunciado);
    if (!h) return null;
    const b = String(q.banca ?? '').trim(), c = String(q.cargo ?? '').trim(), a = String(q.ano ?? '').trim();
    const r = { banca: b, cargo: c, ano: a }, motivos = [], bu = b.toUpperCase();
    const conhecida = BANCAS_CONHECIDAS.includes(bu) || bu === 'ESTRATÉGIA' || bu === 'SEM BANCA';
    if (h.ano && +h.ano >= 1990 && +h.ano <= 2026 && h.ano !== a) { r.ano = h.ano; motivos.push('ano lido do cabeçalho'); }
    if (h.inedita) {
        if (bu !== 'ESTRATÉGIA') { Object.assign(r, { banca: 'ESTRATÉGIA', cargo: 'INÉDITA', ano: h.ano || '2026' }); motivos.push('questão inédita'); }
        return motivos.length ? { campos: r, motivos } : null;
    }
    const texto = /julgue|assinale|acerca|considere|\n/i.test(c) || c.length > 110;
    const alvo = normalizeForComparison(h.cargo);
    // o que está gravado como banca é o começo do cabeçalho, e não uma banca
    const semEdicao = (x) => normalizeForComparison(h.edicao ? x.replace(h.edicao, '').replace(/-?[.\-]\d\b/, '') : x);
    const veioDoCabecalho = b && (semEdicao(h.cargo).startsWith(semEdicao(b)) || semEdicao(b).startsWith(semEdicao(h.cargo)));
    const cargoRepeteBanca = c && normalizeForComparison(c) === normalizeForComparison(b);
    if (!conhecida && h.banca && !E_UNIVERSIDADE.test(h.banca)) {
        Object.assign(r, { banca: h.banca, cargo: h.cargo || c }); motivos.push('banca lida do cabeçalho');
    } else if (!conhecida && h.banca && normalizeForComparison(b) !== normalizeForComparison(h.banca)) {
        Object.assign(r, { banca: h.banca, cargo: h.cargo || c }); motivos.push('banca lida do cabeçalho');
    } else if (!conhecida && b && !h.banca && h.cargo && veioDoCabecalho && !h.talvezBanca && !E_UNIVERSIDADE.test(b.split(' / ')[0]) && (h.ano || PARECE_ORGAO.test(b))) {
        Object.assign(r, { banca: 'SEM BANCA', cargo: h.cargo }); motivos.push('órgão ou cargo estava no lugar da banca');
    } else if (h.cargo && (!c || texto || cargoRepeteBanca) && (conhecida ? bu !== 'ESTRATÉGIA' : !!h.banca)) {
        r.cargo = h.cargo; motivos.push(texto ? 'texto do enunciado no cargo' : 'cargo lido do cabeçalho');
    }
    return motivos.length ? { campos: r, motivos } : null;
};
const lerCargoDoCabecalho = (enunciado) => {
    let t = String(enunciado || '').trim().replace(/^(Questão|Questao|Q)?\s*\d+[\.\)\s\-\/:]+/i, '').trim();
    const semAcento = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '');
    const ini = t.substring(0, 60).search(/[\(\[]/);
    if (ini !== -1) {
        const abre = t[ini], fecha = abre === '(' ? ')' : ']';
        let nivel = 0, fim = -1;
        for (let i = ini; i < Math.min(t.length, 500); i++) {
            if (t[i] === abre) nivel++;
            else if (t[i] === fecha) { nivel--; if (nivel === 0) { fim = i; break; } }
        }
        if (fim === -1) return null;
        const meta = t.substring(ini + 1, fim).replace(/\s+/g, ' ').trim();
        const partes = [];
        let atual = '', prof = 0;
        for (let i = 0; i < meta.length; i++) {
            const ch = meta[i];
            if (ch === '(' || ch === '[') prof++;
            else if (ch === ')' || ch === ']') prof = Math.max(0, prof - 1);
            if (prof === 0 && ch === '/') { partes.push(atual); atual = ''; continue; }
            if (prof === 0 && /^ [-–—] /.test(meta.substring(i, i + 3))) { partes.push(atual); atual = ''; i += 2; continue; }
            atual += ch;
        }
        partes.push(atual);
        const limpas = partes.map(p => p.replace(/^[\s\-–—]+|[\s\-–—]+$/g, ''))
            .filter(p => p && !/^(19|20)\d{2}$/.test(p))
            .map(p => p.replace(/\s*[-–\/]?\s*\b(19|20)\d{2}$/, '').trim())
            .filter(Boolean);
        if (limpas.length < 2) return null;
        return { tipo: 'parenteses', cargo: limpas.slice(1).join(' - ') };
    }
    const m = t.substring(0, 300).split('\n')[0].match(/^\s*([A-Za-zÀ-ÿ]+)\s*\/\s*(.{2,120}?)\s*\/\s*(?:19|20)\d{2}\b/);
    if (m) {
        const meio = m[2].split('/').map(x => x.trim()).filter(Boolean);
        if (meio.length) return { tipo: 'sem-parenteses', cargo: meio.join(' - ') };
    }
    return null;
};
const corrigirCargoPeloCabecalho = (q) => {
    const cargo = String(q.cargo ?? '');
    if (!cargo || !q.enunciado) return null;
    const h = lerCargoDoCabecalho(q.enunciado);
    if (!h || !h.cargo || /^institui[cç][aã]o$/i.test(h.cargo)) return null;
    const norm = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cn = norm(h.cargo), gn = norm(cargo);
    if (!cn) return null;
    const faltam = (cargo.match(/[\(\[]/g) || []).length - (cargo.match(/[\)\]]/g) || []).length;
    const fecha = (h.tipo === 'parenteses' && /\)$/.test(h.cargo)) ? ')'.repeat(Math.max(faltam, 0)) : '';
    // mesmo texto, mas com parêntese aberto ou sem os espaços (cabeçalho lido pelo leitor antigo)
    if (gn === cn) {
        if (faltam > 0 && fecha) return cargo.replace(/[\s\-–—\/,]+$/, '') + fecha;
        return null;
    }
    // 1) parêntese sem fechar: o cargo gravado é o começo do cargo do cabeçalho
    if (faltam > 0 && cn.startsWith(gn) && h.tipo === 'parenteses') {
        // acha, no cargo do cabeçalho, onde termina o trecho que já estava gravado
        let acum = '', fim = -1;
        for (let i = 0; i < h.cargo.length; i++) {
            acum += norm(h.cargo[i]);
            if (acum === gn) { fim = i; break; }
        }
        if (fim === -1) return null;
        let resto = h.cargo.substring(fim + 1);
        const fechados = (resto.match(/^[\)\]]+/) || [''])[0];
        if (fechados.length < faltam) return null;
        resto = resto.substring(fechados.length).replace(/^[\s\-–—\/,]+|[\s\-–—\/,]+$/g, '');
        const base = cargo.replace(/[\s\-–—\/,]+$/, '') + fechados;
        return resto ? base + ' - ' + resto : base;
    }
    // 2) texto do enunciado colado depois do cargo: corta onde o cargo do cabeçalho termina
    if (gn.startsWith(cn) && gn.length - cn.length >= 12) {
        let acum = '';
        for (let i = 0; i < cargo.length; i++) {
            acum += norm(cargo[i]);
            if (acum === cn) return cargo.substring(0, i + 1).replace(/[\s\-–—\/,]+$/, '');
        }
        return null;
    }
    // 3) cabeçalho sem parênteses (BANCA/ÓRGÃO/ANO): o cargo gravado é texto de enunciado
    if (h.tipo === 'sem-parenteses') {
        const palavras = cargo.trim().split(/\s+/).length;
        if (palavras >= 6 || /\n/.test(cargo)) return h.cargo;
    }
    return null;
};
const calcularCorrecaoQuestao = (q) => {
    const bancaOrig = String(q.banca ?? '');
    const cargoOrig = String(q.cargo ?? '');
    const anoOrig = String(q.ano ?? '');
    const limpa = (s) => s.replace(/^[\s.\-–]+|[\s.\-–]+$/g, '').trim();
    let b = limpa(bancaOrig);
    let c = limpa(cargoOrig);
    let a = anoOrig.trim();
    const motivos = [];
    const bu = b.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ');
    const revisado = CORRECAO_CASOS_REVISADOS[String(q.id)];
    const pelaProva = revisado ? null : corrigirPeloCabecalhoProva({ ...q, banca: b, cargo: c, ano: a });
    if (pelaProva) {
        b = pelaProva.campos.banca; c = pelaProva.campos.cargo; a = pelaProva.campos.ano;
        motivos.push(...pelaProva.motivos);
    } else if (revisado) {
        if (revisado.banca) b = revisado.banca;
        if (revisado.cargo) c = revisado.cargo;
        if (revisado.ano) a = revisado.ano;
        motivos.push('caso revisado');
    } else if (bu.startsWith('ESTRATEGIA') || bu === 'ESTRATEGIS') {
        b = 'ESTRATÉGIA'; motivos.push('banca Estratégia');
    } else if (/^PROF\.? DIEGO/.test(bu) || bu === 'PROF. HERBERT ALMEIDA') {
        b = 'ESTRATÉGIA'; motivos.push('professor como banca');
    } else if (bu === 'SEM BANCA') {
        b = 'SEM BANCA'; motivos.push('sem banca');
    } else if (bu === 'IDECAN') {
        b = 'IDECAN'; motivos.push('grafia IDECAN');
    } else if (bu === 'INEDITA') {
        b = 'ESTRATÉGIA'; c = 'INÉDITA'; a = '2026'; motivos.push('questão inédita');
    } else if (/^EXERCICIO\s*\d+$/.test(bu)) {
        b = 'ESTRATÉGIA'; c = 'INÉDITA'; a = '2026'; motivos.push('Exercício N');
    } else if (/^(AJUDANTE|EXAME) (DE )?DESPACHANTE ADU[AN]NEIRO/.test(bu)) {
        if (!c.trim()) { c = b; motivos.push('nome de prova movido para o cargo'); }
        else motivos.push('cargo já preenchido, mantido');
        b = 'SEM BANCA';
    } else if (bu === 'FUNDACAO GETULIO VARGAS') {
        b = 'FGV'; motivos.push('FGV por extenso');
    }
    if (/^\d+$/.test(a) && (+a < 1990 || +a > 2026)) { a = ''; motivos.push('ano fora da faixa 1990–2026'); }
    if (!revisado) {
        const novoCargo = corrigirCargoPeloCabecalho({ ...q, cargo: c });
        if (novoCargo !== null && novoCargo !== c) { c = novoCargo; motivos.push('cargo lido do cabeçalho do enunciado'); }
    }
    if (!revisado) {
        if (limpa(cargoOrig) !== cargoOrig) motivos.push('pontuação no cargo');
        if (limpa(bancaOrig) !== bancaOrig) motivos.push('pontuação na banca');
    }
    const mudou = b !== bancaOrig || c !== cargoOrig || a !== anoOrig;
    return mudou ? { campos: { banca: b, cargo: c, ano: a }, motivos } : null;
};
function corrigirMetadadosQuestao(q) {
    try {
        const r = calcularCorrecaoQuestao({ ...q, id: undefined });
        if (r) Object.assign(q, r.campos);
    } catch (err) { console.warn('Correção automática ignorada:', err); }
    return q;
}
const planejarAssuntos = (d, itens) => {
    const pertence = criarLeitorDeConcursos(d.concurso_materia);
    const vistos = new Map();
    return itens.map(item => {
        const daMateria = d.assuntos.filter(a => Number(a.materia_id) === Number(item.materia_id));
        const caminho = item.niveis.map(chaveAssunto).join('|');
        const unico = item.niveis.length === 1;
        const existente = daMateria.find(a => [a.subassunto_1 || a.nome_assunto, a.subassunto_2, a.subassunto_3].filter(x => String(x || '').trim()).map(chaveAssunto).join('|') === caminho)
            || (unico ? daMateria.find(a => chaveAssunto(nomeFolhaAssunto(a)) === caminho) : null);
        const repetido = !existente && vistos.has(`${item.materia_id}|${caminho}`);
        vistos.set(`${item.materia_id}|${caminho}`, true);
        const novosVinculos = (item.concursos || []).filter(c => !existente || !pertence(existente, Number(c))).map(Number);
        return Object.assign({}, item, { existente: existente || null, repetido, novosVinculos });
    });
};
const lerListaDeAssuntos = (texto) => String(texto || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf('http');
    const links = i >= 0 ? l.slice(i).split(/\s+/).filter(x => x.startsWith('http')) : [];
    const nome = (i >= 0 ? l.slice(0, i) : l).replace(/^[•*\-–]\s+/, '').replace(/[|:;\s]+$/, '');
    const niveis = nome.split(/\s*(?:>|›|➔|→)\s*/).map(x => x.trim()).filter(Boolean).slice(0, 3);
    return niveis.length ? { niveis, links } : null;
}).filter(Boolean);
const ajustarPara100 = (valores) => {
    if (!valores.length || valores.length > 100) return valores;
    const soma = valores.reduce((t, v) => t + Math.max(v, 0), 0), alvo = valores.map(v => soma > 0 ? Math.max(v, 0) / soma * 100 : 100 / valores.length);
    const r = alvo.map(v => Math.max(1, Math.floor(v)));
    let falta = 100 - r.reduce((t, v) => t + v, 0);
    while (falta !== 0) {
        const passo = falta > 0 ? 1 : -1;
        let i = -1;
        r.forEach((v, k) => { if (passo < 0 && v <= 1) return; if (i < 0 || (alvo[k] - v) * passo > (alvo[i] - r[i]) * passo) i = k; });
        r[i] += passo; falta -= passo;
    }
    return r;
};
const addMonthsToLocalStr = (dateStr, monthsToAdd) => {
    if (!dateStr || typeof dateStr !== 'string') return dateStr;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    let year = parseInt(parts[0], 10);
    let month = parseInt(parts[1], 10) - 1;
    let day = parseInt(parts[2], 10);
    let targetMonth = month + monthsToAdd;
    let targetYear = year + Math.floor(targetMonth / 12);
    targetMonth = (targetMonth % 12 + 12) % 12;
    let maxDays = new Date(targetYear, targetMonth + 1, 0).getDate();
    let finalDay = Math.min(day, maxDays);
    return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(finalDay).padStart(2, '0')}`;
};
Object.assign(window, { lerVezDoCiclo, getRootMateriaGeralId, criarFiltroMateriaTeste, chaveNoCiclo, getTodayStr, concursoEncerrado, getConcursosFocoIdsAtivos, compararConcursosPorOrdem, criarLeitorDeConcursos, criarLeitorDeMateriaNoEdital, CICLO_FASE_SEM_EDITAL, CICLO_FASE_AULAS, linksDoAssunto, cicloLerNomeLink, chaveAssunto, cicloMapaDeLinks, cicloInfoAula, cicloAssuntosDaAula, criarLeitorDeEspera, assuntoAEstudar, nomeNoCiclo, cicloFaixa, cicloTipo, MATERIA_DISCURSIVA, cicloOrdemNatural, idsEstudarAntes, cadeiaEstudarAntes, assuntoEmFechamento, nomeCompletoAssunto, getTamanhoCicloAtivo, cicloAulaAvulsa, montarCiclo, cicloItemDaVez, cicloEscolherMateria, cicloAcertarVez, getCicloIntervaloDiscursiva, cicloProximaVez, getCicloIntervaloAtividade, nomeNaMateria, cicloDois, cicloTituloItem, getL1MateriaId, getUnifiedL1MapForConcurso, lerIncidencia, incidenciaDeQuemFalta, partesPorIncidencia, MIN_QUESTOES_ACERTO_ASSUNTO, aproveitamentoDaMateria, getConcursoDiagnostics, calcularEditalEstudado, getConcursoLinkedSubjects, assuntosPermitidosPeloFoco, leitorDeConcursosDaTela, isMateriaHibernated, tentativaCerta, tentativaErrada, diaLocal, addDaysToLocalStr, getFullSubassuntoName, getIntervaloComPeso, getTeoricaIntervals, criarLeitorDeIncidencia, revisaoMuitoVencida, criarPesoDaMateria, getSessaoQtdConfig, getWeekRangeWithOffset, isDateInWeekWithOffset, _evolucaoChaveSemana, _evolucaoFormatarChave, getCustomStudyCategories, getErrorTypes, getEvolucaoPctConfig, ERR_ETAPAS_PADRAO, getErrorIntervals, diasEtapa1Erro, getRevisionIntervals, RM_TIPO, rmEhL1, rmCalcular, rmNumeroInicial, rmCompararSub, parseHtmlSummaries, CSS_ADAPTACAO_RESUMO, montarDocumentoResumo, getMetaErrosDia, textoAtrasoRevisao, calcularMinimosDoEdital, hojeDoMinimo, faltaDoMinimo, plw, textoDoMinimo, agruparPorBloco, getDiagMinQuestoes, getEstagMinTentativas, getEstagDeltaPP, cicloNomeAula, nomeFolhaAssunto, cicloFaseNome, cicloOrigemItem, cicloAvisoVisto, parseTempoGastoMinutos, cicloAssuntosDaFase, anteriorNaNumeracao, normalizeForComparison, BANCAS_CONHECIDAS, BANCA_OFICIAL, E_UNIVERSIDADE, PARECE_ORGAO, lerCabecalhoProva, tentarExtrairInfoEnunciado, CORRECAO_CASOS_REVISADOS, corrigirPeloCabecalhoProva, lerCargoDoCabecalho, corrigirCargoPeloCabecalho, calcularCorrecaoQuestao, corrigirMetadadosQuestao, planejarAssuntos, lerListaDeAssuntos, ajustarPara100, addMonthsToLocalStr });
export function usarDados(D) { globalConcursosCache = D.concursos; globalPesosCache = D.concurso_pesos; globalConcursoMateriaCache = D.concurso_materia; }
export function usarCiclo(c) { cicloDados = c; }
export { lerVezDoCiclo, getRootMateriaGeralId, criarFiltroMateriaTeste, chaveNoCiclo, getTodayStr, concursoEncerrado, getConcursosFocoIdsAtivos, compararConcursosPorOrdem, criarLeitorDeConcursos, criarLeitorDeMateriaNoEdital, CICLO_FASE_SEM_EDITAL, CICLO_FASE_AULAS, linksDoAssunto, cicloLerNomeLink, chaveAssunto, cicloMapaDeLinks, cicloInfoAula, cicloAssuntosDaAula, criarLeitorDeEspera, assuntoAEstudar, nomeNoCiclo, cicloFaixa, cicloTipo, MATERIA_DISCURSIVA, cicloOrdemNatural, idsEstudarAntes, cadeiaEstudarAntes, assuntoEmFechamento, nomeCompletoAssunto, getTamanhoCicloAtivo, cicloAulaAvulsa, montarCiclo, cicloItemDaVez, cicloEscolherMateria, cicloAcertarVez, getCicloIntervaloDiscursiva, cicloProximaVez, getCicloIntervaloAtividade, nomeNaMateria, cicloDois, cicloTituloItem, getL1MateriaId, getUnifiedL1MapForConcurso, lerIncidencia, incidenciaDeQuemFalta, partesPorIncidencia, MIN_QUESTOES_ACERTO_ASSUNTO, aproveitamentoDaMateria, getConcursoDiagnostics, calcularEditalEstudado, getConcursoLinkedSubjects, assuntosPermitidosPeloFoco, leitorDeConcursosDaTela, isMateriaHibernated, tentativaCerta, tentativaErrada, diaLocal, addDaysToLocalStr, getFullSubassuntoName, getIntervaloComPeso, getTeoricaIntervals, criarLeitorDeIncidencia, revisaoMuitoVencida, criarPesoDaMateria, getSessaoQtdConfig, getWeekRangeWithOffset, isDateInWeekWithOffset, _evolucaoChaveSemana, _evolucaoFormatarChave, getCustomStudyCategories, getErrorTypes, getEvolucaoPctConfig, ERR_ETAPAS_PADRAO, getErrorIntervals, diasEtapa1Erro, getRevisionIntervals, RM_TIPO, rmEhL1, rmCalcular, rmNumeroInicial, rmCompararSub, parseHtmlSummaries, CSS_ADAPTACAO_RESUMO, montarDocumentoResumo, getMetaErrosDia, textoAtrasoRevisao, calcularMinimosDoEdital, hojeDoMinimo, faltaDoMinimo, plw, textoDoMinimo, agruparPorBloco, getDiagMinQuestoes, getEstagMinTentativas, getEstagDeltaPP, cicloNomeAula, nomeFolhaAssunto, cicloFaseNome, cicloOrigemItem, cicloAvisoVisto, parseTempoGastoMinutos, cicloAssuntosDaFase, anteriorNaNumeracao, normalizeForComparison, BANCAS_CONHECIDAS, BANCA_OFICIAL, E_UNIVERSIDADE, PARECE_ORGAO, lerCabecalhoProva, tentarExtrairInfoEnunciado, CORRECAO_CASOS_REVISADOS, corrigirPeloCabecalhoProva, lerCargoDoCabecalho, corrigirCargoPeloCabecalho, calcularCorrecaoQuestao, corrigirMetadadosQuestao, planejarAssuntos, lerListaDeAssuntos, ajustarPara100, addMonthsToLocalStr };
