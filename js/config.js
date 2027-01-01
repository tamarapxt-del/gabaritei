// Configurações: vêm da conta dela (sincronizadas pelo sistema em uso) e, se não houver, deste aparelho.
// Durante a construção, nada é gravado de volta: o que mudar aqui fica só nesta tela.
let daConta = {};
let daqui = new Map(), aoGravar = null;
export const armazem = {
    // ajustes: o que ela mudou no sistema novo, guardado na área própria
    usar(registro, ajustes, gravador) { daConta = registro || {}; daqui = new Map((ajustes || []).map(a => [a.id, a.valor])); aoGravar = gravador || aoGravar; },
    getItem(chave) {
        if (daqui.has(chave)) return daqui.get(chave);
        const v = daConta[chave];
        if (v !== undefined && v !== null) return typeof v === 'string' ? v : JSON.stringify(v);
        try { return localStorage.getItem(chave); } catch (e) { return null; }
    },
    setItem(chave, valor) { daqui.set(chave, String(valor)); return aoGravar ? aoGravar(chave, String(valor)) : null; },
    campo(chave) { if (daqui.has(chave)) { try { return JSON.parse(daqui.get(chave)); } catch (e) { return daqui.get(chave); } } return daConta[chave]; }
};
// Preferências só deste aparelho, com nome próprio para não misturar com o sistema em uso.
export const preferencia = {
    ler(chave, padrao) { try { const v = localStorage.getItem('gabnovo_' + chave); return v === null ? padrao : JSON.parse(v); } catch (e) { return padrao; } },
    gravar(chave, valor) { try { localStorage.setItem('gabnovo_' + chave, JSON.stringify(valor)); } catch (e) { /* sem espaço ou bloqueado */ } }
};
