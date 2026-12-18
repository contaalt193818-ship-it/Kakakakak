import { auth, db, login, logout, onUser, isAdmin, $, $$, esc, brl, toast, tsOf, fmtDate, badge } from "./common.js";
import { collection, query, where, onSnapshot, addDoc, setDoc, doc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const fail = e => toast("Erro: " + e.message);
let services = [], myOrders = [], myReviews = {}, unsubMine = [], wf = "all";

$("#btn-login").onclick = login;
$("#btn-logout").onclick = logout;

onUser(u => {
  $("#btn-login").hidden = !!u;
  $("#user-box").hidden = !u;
  $("#nav-admin").hidden = !isAdmin(u);
  $("#mine").hidden = !u;
  if (u) {
    $("#user-name").textContent = u.displayName || u.email;
    if (u.photoURL) $("#user-pic").src = u.photoURL;
  }
  unsubMine.forEach(f => f());
  myOrders = [];
  myReviews = {};
  unsubMine = u ? [
    onSnapshot(query(collection(db, "orders"), where("uid", "==", u.uid)), s => { myOrders = s.docs.map(d => ({ id: d.id, ...d.data() })); renderMine(); }, fail),
    onSnapshot(query(collection(db, "reviews"), where("uid", "==", u.uid)), s => { myReviews = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); renderMine(); }, fail)
  ] : [];
  renderMine();
});

function renderMine() {
  $("#my-list").innerHTML = myOrders.length ? [...myOrders].sort((a, b) => tsOf(b) - tsOf(a)).map(o => {
    const rev = myReviews[o.id];
    const act = o.status !== "entregue" ? "" : rev ? `<span class="muted">★ ${rev.rating} · avaliado</span>` : `<button class="btn sm" data-review="${esc(o.id)}">Avaliar</button>`;
    return `<div class="ticket glass pop"><header><div><b>${esc(o.serviceName)}</b> · ${brl(o.price)}<br><small class="muted">${fmtDate(tsOf(o))}</small></div>${badge(o.status)}</header><div class="acts">${act}</div></div>`;
  }).join("") : `<p class="empty">Você ainda não fez pedidos.</p>`;
}

onSnapshot(query(collection(db, "services"), where("active", "==", true)), snap => {
  services = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  $("#services").innerHTML = services.length ? services.map(s => `<article class="card glass pop"><h3>${esc(s.name)}</h3><div class="price">${brl(s.price)}</div><p class="muted">${esc(s.description)}</p><button class="btn" data-order="${esc(s.id)}">Encomendar</button></article>`).join("") : `<p class="empty">Os serviços aparecem aqui quando forem cadastrados.</p>`;
}, fail);

onSnapshot(collection(db, "works"), snap => {
  const ws = snap.docs.map(d => d.data());
  $("#works").innerHTML = ws.length ? ws.map(w => `<figure class="card glass pop" data-cat="${esc(w.category)}"${wf !== "all" && wf !== w.category ? " hidden" : ""}>${/^https:\/\//.test(w.imageUrl || "") ? `<img src="${esc(w.imageUrl)}" alt="${esc(w.title)}" loading="lazy">` : `<div class="ph"></div>`}<figcaption><small class="muted">${w.category === "bot" ? "Bot" : "Design"}</small><h3>${esc(w.title)}</h3></figcaption></figure>`).join("") : `<p class="empty">Os trabalhos aparecem aqui quando forem cadastrados.</p>`;
}, fail);

$$("[data-f]").forEach(b => b.onclick = () => {
  wf = b.dataset.f;
  $$("[data-f]").forEach(x => x.classList.toggle("on", x === b));
  $$("#works [data-cat]").forEach(w => w.hidden = !(wf === "all" || w.dataset.cat === wf));
});

onSnapshot(query(collection(db, "reviews"), where("visible", "==", true)), snap => {
  const rs = snap.docs.map(d => d.data()).sort((a, b) => tsOf(b) - tsOf(a));
  $("#reviews").innerHTML = rs.length ? rs.map(r => `<figure class="card glass pop"><div class="stars-v">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div><blockquote>${esc(r.comment) || "Sem comentário"}</blockquote><figcaption class="muted">${esc((r.name || "").split(" ")[0])} · ${esc(r.serviceName)}</figcaption></figure>`).join("") : `<p class="empty">As avaliações dos clientes aparecem aqui.</p>`;
  $("#avg").textContent = rs.length ? (rs.reduce((a, r) => a + r.rating, 0) / rs.length).toFixed(1).replace(".", ",") : "–";
  $("#avg-n").textContent = rs.length + (rs.length === 1 ? " avaliação" : " avaliações");
}, fail);

$("#services").onclick = async e => {
  const b = e.target.closest("[data-order]");
  if (!b) return;
  if (!auth.currentUser) await login();
  const u = auth.currentUser;
  if (!u) return;
  $("#o-svc").innerHTML = services.map(s => `<option value="${esc(s.id)}"${s.id === b.dataset.order ? " selected" : ""}>${esc(s.name)} · ${brl(s.price)}</option>`).join("");
  $("#o-name").value = u.displayName || "";
  $("#o-contact").value = u.email || "";
  $("#dlg-order").showModal();
};

$("#form-order").onsubmit = async e => {
  e.preventDefault();
  const u = auth.currentUser, f = new FormData(e.target), s = services.find(x => x.id === f.get("serviceId"));
  if (!u || !s) return toast("Escolha um serviço e entre com o Google.");
  try {
    await addDoc(collection(db, "orders"), { uid: u.uid, email: u.email, name: f.get("name").trim(), contact: f.get("contact").trim(), idea: f.get("idea").trim(), serviceId: s.id, serviceName: s.name, price: s.price, status: "novo", createdAt: serverTimestamp() });
    e.target.reset();
    $("#dlg-order").close();
    toast("Pedido enviado! Te respondo pelo contato 💜");
  } catch (x) { fail(x); }
};

const rate = v => {
  $("#r-rating").value = v;
  $$("#r-stars button").forEach((b, i) => b.classList.toggle("on", i < v));
};
$$("#r-stars button").forEach((b, i) => b.onclick = () => rate(i + 1));

$("#my-list").onclick = e => {
  const b = e.target.closest("[data-review]");
  if (!b) return;
  const o = myOrders.find(x => x.id === b.dataset.review);
  $("#r-order").value = o.id;
  $("#r-svc").textContent = o.serviceName;
  rate(5);
  $("#dlg-review").showModal();
};

$("#form-review").onsubmit = async e => {
  e.preventDefault();
  const u = auth.currentUser, f = new FormData(e.target), o = myOrders.find(x => x.id === f.get("orderId"));
  if (!u || !o) return;
  try {
    await setDoc(doc(db, "reviews", o.id), { orderId: o.id, uid: u.uid, name: o.name, serviceName: o.serviceName, rating: Number(f.get("rating")), comment: f.get("comment").trim().slice(0, 600), visible: true, createdAt: serverTimestamp() });
    e.target.reset();
    $("#dlg-review").close();
    toast("Obrigada pela avaliação 💜");
  } catch (x) { fail(x); }
};
