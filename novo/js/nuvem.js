// Conta e nuvem. Nesta etapa o sistema novo só LÊ os dados do sistema em uso. Não há nenhuma gravação na nuvem.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut, signInWithEmailAndPassword, EmailAuthProvider, linkWithCredential } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js';
import { getFirestore, collection, getDocsFromServer, query, where, Timestamp, getCountFromServer } from 'https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js';

const app = initializeApp({
    apiKey: 'AIzaSyCuO1PyUjppgT-F-IxBIYBXk9a3KzXNNo8',
    authDomain: 'gabaritei-app-b89bc.firebaseapp.com',
    projectId: 'gabaritei-app-b89bc',
    storageBucket: 'gabaritei-app-b89bc.firebasestorage.app',
    messagingSenderId: '1009364737606',
    appId: '1:1009364737606:web:5f69804814da5e41dcb447'
});
const auth = getAuth(app), banco = getFirestore(app);

export const aoMudarConta = (fn) => onAuthStateChanged(auth, fn);
export const entrarComGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
export const entrarComEmail = (email, senha) => signInWithEmailAndPassword(auth, email, senha);
export const conta = () => auth.currentUser ? { email: auth.currentUser.email || '', formas: auth.currentUser.providerData.map(p => p.providerId) } : null;
export const criarLoginEmail = (email, senha) => linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, senha));
export const sair = () => signOut(auth);

const colecao = (uid, nome) => collection(banco, 'users', uid, nome);
const limpar = (snap) => {
    let ate = 0;
    const regs = snap.docs.map(d => {
        const r = d.data(), ms = r._upd && r._upd.toMillis ? r._upd.toMillis() : 0;
        if (ms > ate) ate = ms;
        delete r._upd; delete r._dev;
        return r;
    });
    return { regs, ate };
};
export const lerTudo = async (uid, nome) => limpar(await getDocsFromServer(colecao(uid, nome)));
export const lerDesde = async (uid, nome, ms) => limpar(await getDocsFromServer(query(colecao(uid, nome), where('_upd', '>', Timestamp.fromMillis(Math.max(0, ms - 120000))))));
export const contar = async (uid, nome) => (await getCountFromServer(colecao(uid, nome))).data().count;
