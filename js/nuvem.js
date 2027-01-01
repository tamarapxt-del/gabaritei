// Conta e nuvem. Usa as mesmas coleções e os mesmos campos de controle do sistema anterior (_upd e _dev).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, signInWithEmailAndPassword, EmailAuthProvider, linkWithCredential } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import { getFirestore, collection, doc, getDocFromServer, getDocsFromServer, query, where, Timestamp, getCountFromServer, onSnapshot, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';
import { NOMES, paraNuvem, daNuvem, valorCfg } from './formato.js';

const app = initializeApp({
    apiKey: 'AIzaSyCuO1PyUjppgT-F-IxBIYBXk9a3KzXNNo8',
    authDomain: 'gabaritei-app-b89bc.firebaseapp.com',
    projectId: 'gabaritei-app-b89bc',
    storageBucket: 'gabaritei-app-b89bc.firebasestorage.app',
    messagingSenderId: '1009364737606',
    appId: '1:1009364737606:web:5f69804814da5e41dcb447'
});
const auth = getAuth(app), banco = getFirestore(app);
const aparelho = (() => { try { let id = localStorage.getItem('gabaritei_id_aparelho'); if (!id) { id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('gabaritei_id_aparelho', id); } return id; } catch (e) { return Math.random().toString(36).slice(2); } })();

export const aoMudarConta = (fn) => onAuthStateChanged(auth, fn);
export const entrarComGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const entrarComEmail = (email, senha) => signInWithEmailAndPassword(auth, email, senha);
export const conta = () => auth.currentUser ? { email: auth.currentUser.email || '', formas: auth.currentUser.providerData.map(p => p.providerId) } : null;
export const criarLoginEmail = (email, senha) => linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, senha));
export const sair = () => signOut(auth);
export { valorCfg };

const colecao = (uid, n) => collection(banco, 'users', uid, NOMES[n] || n);
const ms = (r) => r._upd && r._upd.toMillis ? r._upd.toMillis() : 0;
export async function lerTudo(uid, n) {
    const s = await getDocsFromServer(colecao(uid, n)), m = new Map(); let ate = 0;
    s.forEach(d => { const r = d.data(); ate = Math.max(ate, ms(r)); const x = daNuvem(n, r); m.set(x.id, x); });
    return { regs: [...m.values()], ate, semId: s.size - m.size };
}
export const contar = async (uid, n) => (await getCountFromServer(colecao(uid, n))).data().count;
export const lerUm = async (uid, n, id) => { const d = await getDocFromServer(doc(colecao(uid, n), String(id))); return d.exists() ? daNuvem(n, d.data()) : null; };
// Avisa a cada mudança feita em qualquer aparelho depois de "desde"
export function ouvir(uid, n, desde, mudou, falhou) {
    return onSnapshot(query(colecao(uid, n), where('_upd', '>', Timestamp.fromMillis(Math.max(0, desde - 120000)))), { includeMetadataChanges: true }, (s) => {
        const regs = [], fora = []; let ate = 0;
        s.docChanges().forEach(c => {
            if (c.type === 'removed') { fora.push(c.doc.id); return; }
            if (c.doc.metadata.hasPendingWrites) return;
            const r = c.doc.data(), t = ms(r); ate = Math.max(ate, t); regs.push({ ms: t, meu: r._dev === aparelho, reg: daNuvem(n, r) });
        });
        mudou(regs, ate, fora, !s.metadata.fromCache);
    }, falhou);
}
export async function gravarLote(uid, l) {
    const b = writeBatch(banco), selo = { _upd: serverTimestamp(), _dev: aparelho }, cfg = {};
    l.forEach(r => {
        if (r.c === 'ajustes') { cfg[r.id] = valorCfg(r.id, r.valor.valor); return; }
        const ref = doc(colecao(uid, r.c), String(r.id)); if (r.valor === null) b.delete(ref); else b.set(ref, Object.assign(paraNuvem(r.c, r.valor), selo));
    });
    if (Object.keys(cfg).length) b.set(doc(colecao(uid, 'config_usuario'), '1'), Object.assign({ id: 1 }, cfg, selo), { merge: true });
    await b.commit();
}
