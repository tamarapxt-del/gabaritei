// Cronômetro de estudo. Fica guardado, então continua contando se ela trocar de tela ou fechar o app.
import { D, gravar } from './dados.js';
import { categorias, materiasRaiz, nomeMateria, getTodayStr } from './calculos.js';
import { ic, opcoes, janela, recado, min, fecharTudo } from './ui.js';

const AVISO = 3 * 3600 * 1000;
export const ler = () => { const c = D.sessoes.find(s => s.id === 'crono'); return c && !c.vazia ? c : null; };
const por = (c) => gravar('sessoes', c ? Object.assign(c, { id: 'crono' }) : { id: 'crono', vazia: true }, true).then(desenhar);
export const passado = (c = ler()) => c ? (c.acumulado || 0) + (c.inicio ? Math.max(0, Date.now() - c.inicio) : 0) : 0;
export const relogio = (ms) => { const s = Math.floor(ms / 1000), p = (n) => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}`; };
const texto = (c) => { const ms = passado(c); return !c.limite ? relogio(ms) : ms <= c.limite * 60000 ? relogio(c.limite * 60000 - ms) : '+' + relogio(ms - c.limite * 60000); };
const legenda = (c) => c.limite ? passado(c) <= c.limite * 60000 ? 'Falta no simulado' : 'Passou do tempo' : c.inicio ? 'Estudando' : 'Pausado';
let sugestao = () => '';
export const sugerir = (fn) => { sugestao = fn; };
export async function iniciar(x = {}) { const c = ler(); if (c && c.inicio) return; await por(c ? Object.assign({}, c, { inicio: Date.now(), visto: Date.now() }) : Object.assign({ inicio: Date.now(), acumulado: 0, visto: Date.now(), destino: sugestao() }, x)); }
export async function pausar() { const c = ler(); if (c && c.inicio) await por(Object.assign({}, c, { acumulado: passado(c), inicio: null })); }
export const alternar = () => { const c = ler(); return c && c.inicio ? pausar() : iniciar(); };
export const descartar = () => por(null);
export async function encerrar() {
    await pausar(); const c = ler(); if (!c) return;
    janela('Registrar tempo', `<form><div class="campos"><label>Minutos<input type="number" name="min" min="1" max="1440" required value="${Math.max(1, Math.round(passado(c) / 60000))}"></label><label>Data<input type="date" name="data" value="${getTodayStr()}"></label><label class="todo">Matéria ou categoria<select name="onde" required><option value="">Escolha</option><optgroup label="Matérias">${opcoes(materiasRaiz().map(m => ['m' + m.id, nomeMateria(m.id)]), c.destino)}</optgroup><optgroup label="Categorias">${opcoes([...new Set([...categorias(), 'Caderno de Erros', 'Simulado'])].sort((a, b) => a.localeCompare(b)).map(x => ['c' + x, x]), c.destino)}</optgroup></select></label></div><div class="fila" style="justify-content:flex-end;margin-top:16px"><button type="button" class="bt liso perigo" id="desc">Descartar</button><button class="bt pri">Registrar</button></div></form>`, (el, fechar) => {
        el.querySelector('#desc').onclick = async () => { const a = Object.assign({}, c); await por(null); fechar(); recado('Tempo descartado', { texto: 'Desfazer', fazer: () => por(a) }); };
        el.querySelector('form').onsubmit = async (e) => { e.preventDefault(); const f = e.target, o = f.onde.value, m = parseInt(f.min.value, 10); await gravar('horas_estudo', { data: f.data.value || getTodayStr(), minutos: m, materia_id: o[0] === 'm' ? Number(o.slice(1)) : null, categoria_custom: o[0] === 'c' ? o.slice(1) : null }); await por(null); fechar(); recado(`${min(m)} registrados`); };
    });
}
export function desenhar() {
    const c = ler(), bts = c ? `<button type="button" class="bt so" data-ac="crono" aria-label="${c.inicio ? 'Pausar' : 'Continuar'} cronômetro">${ic(c.inicio ? 'pausar' : 'tocar')}</button><button type="button" class="bt so" data-ac="cronoParar" aria-label="Encerrar e registrar">${ic('parar')}</button>` : '';
    const caixa = c ? `<div class="crono"><div><p class="pq t3" data-cl>${legenda(c)}</p><p class="hora" data-ct>${texto(c)}</p></div>${bts}</div>` : '';
    document.querySelectorAll('[data-crono]').forEach(e => { e.innerHTML = c ? caixa : e.dataset.crono === 'lado' ? `<button type="button" class="item" data-ac="crono">${ic('relogio')}<span>Cronômetro</span></button>` : ''; });
    document.body.classList.toggle('com-crono', !!c);
}
// quantas: respondidas no simulado quando o tempo acabou
let quantas = () => null; export const contarRespondidas = (fn) => { quantas = fn; };
setInterval(() => {
    const c = ler(); if (!c || !c.inicio) return;
    document.querySelectorAll('[data-ct]').forEach(e => { e.textContent = texto(c); }); document.querySelectorAll('[data-cl]').forEach(e => { e.textContent = legenda(c); });
    if (c.limite && !c.avisou && passado(c) >= c.limite * 60000) { por(Object.assign({}, c, { avisou: true, noLimite: quantas(c.simulado) })); recado('O tempo do simulado acabou. Você pode continuar e terminar'); }
    if (!c.limite && Date.now() - (c.visto || c.inicio) >= AVISO) { por(Object.assign({}, c, { visto: Date.now() })); janela('Você ainda está estudando?', `<p class="t2">O cronômetro está ligado há ${min(Math.round(passado(c) / 60000))}</p><div class="fila" style="justify-content:flex-end;margin-top:20px"><button type="button" class="bt" data-ac="cronoParar">Encerrar e registrar</button><button type="button" class="bt pri" id="sim">Sim, continuar</button></div>`, (el, fechar) => { el.querySelector('#sim').onclick = fechar; }); }
}, 1000);
export { fecharTudo };
