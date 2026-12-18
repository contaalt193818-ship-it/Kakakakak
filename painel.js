import { db, login, logout, onUser, isAdmin, $, $$, esc, brl, toast, tsOf, fmtDate, badge } from "./common.js";
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const fail = e => toast("Erro: " + e.message);
const NEXT = { novo: [["em_andamento", "Iniciar"]], em_andamento: [["entregue", "Marcar entregue"]] };
let orders = [], reviews = [], services = [], works = [], unsubs = [];

$("#gate-login").onclick = login;
$("#gate-logout").onclick = logout;
$("#logout").onclick = logout;

onUser(u => {
  const ok = isAdmin(u);
  $("#gate").hidden = ok;
  $("#dash").hidden = !ok;
  $("#gate-login").hidden = !!u;
  $("#gate-logout").hidden = !u;
  $("#gate-msg").textContent = u ? `A conta ${u.email} não tem acesso a este painel.` : "Entre com a conta Google autorizada.";
  unsubs.forEach(f => f());
  unsubs = ok ? listen() : [];
});

function listen() {
  const on = (q, set) => onSnapshot(q, s => set(s.docs.map(d => ({ id: d.id, ...d.data() }))), fail);
  return [
    on(query(collection(db, "orders"), orderBy("createdAt", "desc")), r => { orders = r; stats(); renderOrders(); }),
    on(collection(db, "reviews"), r => { reviews = r.sort((a, b) => tsOf(b) - tsOf(a)); stats(); renderReviews(); }),
    on(collection(db, "services"), r => { services = r; renderServices(); }),
    on(collection(db, "works"), r => { works = r; renderWorks(); })
  ];
}

function stats() {
  const n = s => orders.filter(o => o.status === s).length;
  const done = orders.filter(o => o.status === "entregue");
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;
  $("#k-novo").textContent = n("novo");
  $("#k-and").textContent = n("em_andamento");
  $("#k-ent").textContent = done.length;
  $("#k-money").textContent = brl(done.reduce((a, o) => a + Number(o.price || 0), 0));
  $("#k-avg").textContent = reviews.length ? avg.toFixed(1).replace(".", ",") : "–";
  $("#k-rev").textContent = reviews.length;
}

$$("[data-tab]").forEach(b => b.onclick = () => {
  $$("[data-tab]").forEach(x => x.classList.toggle("on", x === b));
  $$(".pane").forEach(p => p.hidden = p.id !== "tab-" + b.dataset.tab);
});

$("#f-status").onchange = () => renderOrders();

function renderOrders() {
  const f = $("#f-status").value;
  const list = f === "all" ? orders : orders.filter(o => o.status === f);
  $("#orders").innerHTML = list.length ? list.map(o => {
    const btns = (NEXT[o.status] || []).map(([s, t]) => `<button class="btn sm" data-set="${s}">${t}</button>`);
    if (!["entregue", "cancelado"].includes(o.status)) btns.push(`<button class="btn sm danger" data-set="cancelado">Cancelar</button>`);
    btns.push(`<button class="btn sm ghost" data-note>Anotar</button>`, `<button class="btn sm ghost" data-del>Excluir</button>`);
    return `<article class="ticket glass pop" data-id="${esc(o.id)}">
      <header><div><b>${esc(o.serviceName)}</b> · ${brl(o.price)}<br><small class="muted">#${esc(o.id.slice(0, 6))} · ${fmtDate(tsOf(o))}</small></div>${badge(o.status)}</header>
      <p><b>${esc(o.name)}</b> · ${esc(o.contact)} · <a href="mailto:${esc(o.email)}">${esc(o.email)}</a></p>
      ${o.idea ? `<p class="idea">${esc(o.idea)}</p>` : ""}${o.note ? `<p class="note">📝 ${esc(o.note)}</p>` : ""}
      <div class="acts">${btns.join("")}</div></article>`;
  }).join("") : `<p class="empty">Nenhum pedido aqui.</p>`;
}

$("#orders").onclick = async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const id = b.closest("[data-id]").dataset.id, o = orders.find(x => x.id === id);
  try {
    if (b.hasAttribute("data-del")) {
      if (confirm("Excluir este pedido?")) await deleteDoc(doc(db, "orders", id));
    } else if (b.hasAttribute("data-note")) {
      const n = prompt("Anotação sobre este cliente:", o.note || "");
      if (n !== null) await updateDoc(doc(db, "orders", id), { note: n.trim().slice(0, 500) });
    } else {
      await updateDoc(doc(db, "orders", id), { status: b.dataset.set, updatedAt: serverTimestamp() });
      toast(b.dataset.set === "entregue" ? "Entregue! O cliente já pode avaliar ⭐" : "Pedido atualizado");
    }
  } catch (x) { fail(x); }
};

function renderReviews() {
  $("#reviews-admin").innerHTML = reviews.length ? reviews.map(r => `<article class="ticket glass pop" data-id="${esc(r.id)}">
    <header><div><b>${esc(r.name)}</b> · ${esc(r.serviceName)}<br><small class="muted">${fmtDate(tsOf(r))} · ${r.visible ? "visível no site" : "oculta"}</small></div><span class="stars-v">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</span></header>
    <p>${esc(r.comment) || "<i>Sem comentário</i>"}</p>
    <div class="acts"><button class="btn sm ghost" data-toggle>${r.visible ? "Ocultar do site" : "Mostrar no site"}</button><button class="btn sm danger" data-del>Excluir</button></div></article>`).join("") : `<p class="empty">Nenhuma avaliação ainda.</p>`;
}

$("#reviews-admin").onclick = async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const id = b.closest("[data-id]").dataset.id, r = reviews.find(x => x.id === id);
  try {
    if (b.hasAttribute("data-del")) {
      if (confirm("Excluir esta avaliação?")) await deleteDoc(doc(db, "reviews", id));
    } else {
      await updateDoc(doc(db, "reviews", id), { visible: !r.visible });
    }
  } catch (x) { fail(x); }
};

function renderServices() {
  $("#svc-list").innerHTML = services.length ? services.map(s => `<article class="ticket glass pop" data-id="${esc(s.id)}">
    <header><div><b>${esc(s.name)}</b> · ${brl(s.price)}<br><small class="muted">${esc(s.description)}</small></div><span class="badge ${s.active ? "b-entregue" : "b-cancelado"}">${s.active ? "No site" : "Oculto"}</span></header>
    <div class="acts"><button class="btn sm ghost" data-edit>Editar</button><button class="btn sm ghost" data-toggle>${s.active ? "Ocultar" : "Mostrar"}</button><button class="btn sm danger" data-del>Excluir</button></div></article>`).join("") : `<p class="empty">Nenhum serviço cadastrado.</p>`;
}

$("#svc-list").onclick = async e => {
  const b = e.target.closest("button");
  if (!b) return;
  const s = services.find(x => x.id === b.closest("[data-id]").dataset.id);
  try {
    if (b.hasAttribute("data-edit")) {
      $("#s-id").value = s.id;
      $("#s-name").value = s.name;
      $("#s-price").value = s.price;
      $("#s-desc").value = s.description ?? "";
      $("#s-active").checked = !!s.active;
      $("#s-name").focus();
    } else if (b.hasAttribute("data-toggle")) {
      await updateDoc(doc(db, "services", s.id), { active: !s.active });
    } else if (confirm(`Excluir "${s.name}"?`)) {
      await deleteDoc(doc(db, "services", s.id));
    }
  } catch (x) { fail(x); }
};

$("#form-svc").onsubmit = async e => {
  e.preventDefault();
  const id = $("#s-id").value, price = $("#s-price").value;
  if (price === "" || Number(price) < 0) return toast("Digite um preço válido");
  const data = { name: $("#s-name").value.trim(), price: Number(price), description: $("#s-desc").value.trim(), active: $("#s-active").checked };
  try {
    if (id) await updateDoc(doc(db, "services", id), data);
    else await addDoc(collection(db, "services"), { ...data, createdAt: serverTimestamp() });
    e.target.reset();
    $("#s-id").value = "";
    toast("Serviço salvo ✔");
  } catch (x) { fail(x); }
};

function renderWorks() {
  $("#works-admin").innerHTML = works.length ? works.map(w => `<article class="ticket glass pop" data-id="${esc(w.id)}"><header><div><b>${esc(w.title)}</b><br><small class="muted">${w.category === "bot" ? "Bot" : "Design"}</small></div><button class="btn sm danger" data-del>Excluir</button></header></article>`).join("") : `<p class="empty">Nenhum trabalho cadastrado.</p>`;
}

$("#works-admin").onclick = async e => {
  const b = e.target.closest("[data-del]");
  if (!b || !confirm("Excluir este trabalho?")) return;
  try { await deleteDoc(doc(db, "works", b.closest("[data-id]").dataset.id)); } catch (x) { fail(x); }
};

$("#form-work").onsubmit = async e => {
  e.preventDefault();
  try {
    await addDoc(collection(db, "works"), { title: $("#w-title").value.trim(), category: $("#w-cat").value, imageUrl: $("#w-img").value.trim(), createdAt: serverTimestamp() });
    e.target.reset();
    toast("Trabalho adicionado ✔");
  } catch (x) { fail(x); }
};
