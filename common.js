import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, ADMIN_EMAIL } from "./config.js";

export const auth = getAuth(initializeApp(firebaseConfig));
export const db = getFirestore(auth.app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

export const isAdmin = u => !!u && u.email === ADMIN_EMAIL && u.emailVerified === true;
export const onUser = cb => onAuthStateChanged(auth, cb);
export const logout = () => signOut(auth);
export async function login() {
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    const c = String(e.code);
    if (!c.includes("popup-closed") && !c.includes("cancelled-popup")) toast("Não consegui entrar: " + e.message);
  }
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const brl = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const tsOf = o => o?.createdAt?.toMillis?.() ?? Date.now();
export const fmtDate = t => new Date(t).toLocaleDateString("pt-BR");
export const STATUS = { novo: "Novo", em_andamento: "Em andamento", entregue: "Entregue", cancelado: "Cancelado" };
export const badge = s => `<span class="badge b-${esc(s)}">${STATUS[s] || esc(s)}</span>`;
export function toast(msg) {
  const t = $("#toast");
  if (!t) return alert(msg);
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.classList.remove("show"), 3000);
}
$$("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());
