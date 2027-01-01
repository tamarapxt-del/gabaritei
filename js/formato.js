// Como cada registro é escrito na nuvem. Separado da conexão para poder ser testado
export const NOMES = { sessoes: 'novo_sessoes', lixeira: 'novo_lixeira', exclusoes: 'novo_exclusoes' };
// A nuvem não aceita campo indefinido nem lista dentro de lista
export function limpar(v, emLista) {
    if (Array.isArray(v)) { if (emLista) throw new Error('lista dentro de lista'); return v.map(x => x === undefined ? null : limpar(x, true)); }
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, limpar(x)]));
    return typeof v === 'number' && !Number.isFinite(v) ? null : v;
}
export const paraNuvem = (n, r) => n === 'sessoes' ? { id: r.id, txt: JSON.stringify(r) } : limpar(r);
const SO_DE_TELA = ['_upd', '_dev', '_ass', '_q', '_mNome', '_nbLink'];
export function daNuvem(n, r) { if (n === 'sessoes') return JSON.parse(r.txt); SO_DE_TELA.forEach(c => { delete r[c]; }); return r; }
// As metas são guardadas como número e sim ou não. O resto é texto, como no sistema anterior
export const valorCfg = (k, v) => { if (!k.startsWith('meta_')) return v; try { return JSON.parse(v); } catch (e) { return v; } };
