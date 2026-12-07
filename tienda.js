"use strict";

const $ = (selector) => document.querySelector(selector);
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem("plug." + key)) ?? fallback; }
  catch { return fallback; }
};
const save = (key, value) => localStorage.setItem("plug." + key, JSON.stringify(value));
const safe = (value) => String(value ?? "").replace(/[&<>"']/g, (char) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const fold = (value) => value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const money = (value) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(value);
const catalog = window.PERFUMES;
const byId = new Map(catalog.map((product) => [product.id, product]));
const edits = read("edits", {});
const cart = read("cart", []);
const orders = read("orders", []);
const events = read("events", []);
const statuses = ["Pendiente", "Pagado", "Enviado", "Cancelado"];
const consent = $("#consent");
const modal = $("#modal");
const body = $("#dialog-body");
const labels = { view: "Vista de producto", search: "Búsqueda", brand: "Filtro de marca", add: "Agregado a bolsa", remove: "Eliminado de bolsa", cart: "Bolsa abierta", checkout: "Inicio de pedido", order: "Pedido generado", decants: "Exploró decants" };
let decants = false;
let noticeTimer;

function track(type, ids = []) {
  if (!consent.checked) return;
  events.push({ type, ids, at: new Date().toISOString() });
  if (events.length > 1000) events.shift();
  save("events", events);
}

consent.checked = read("consent", false);
consent.addEventListener("change", () => save("consent", consent.checked));

function notify(message) {
  $("#notice").textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $("#notice").textContent = ""; }, 3000);
}

function photo(product) {
  return product.image
    ? '<img class="product-photo" loading="lazy" src="' + safe(encodeURI(product.image)) + '" alt="' + safe(product.name) + '">'
    : '<div class="placeholder">Foto de catálogo pendiente</div>';
}

function inventory(product) {
  return edits[product.id] ?? { price: product.price, stock: product.stock };
}

function available(product) {
  const allocated = orders.filter((order) => order.status !== "Cancelado")
    .flatMap((order) => order.lines)
    .filter((line) => line.id === product.id && line.format === "Frasco")
    .reduce((sum, line) => sum + line.quantity, 0);
  return Math.max(0, inventory(product).stock - allocated);
}

function price(product, format) {
  return format === "Decant 5 ml" ? Math.round(inventory(product).price / 14) : inventory(product).price;
}

function matches() {
  const query = fold($("#busqueda").value.trim());
  const brand = $("#brand").value;
  return catalog.filter((p) => (!brand || p.brand === brand) &&
    fold(p.name + " " + p.brand + " " + p.description).includes(query) && (!decants || !p.review));
}

function showCatalog() {
  const products = matches();
  $("#results").textContent = products.length + (decants ? " perfumes en formato decant de prueba" : " perfumes · Precios de demostración");
  $("#products").innerHTML = products.map((p) =>
    '<article class="card"><button class="open" data-product="' + p.id + '">' + photo(p) +
    '<div class="card-copy"><small>' + safe(p.brand) + '</small><h3>' + safe(p.name) + '</h3><span>' +
    (p.review ? "Presentación por confirmar" : safe(money(price(p, decants ? "Decant 5 ml" : "Frasco")))) +
    '</span></div></button></article>').join("");
}

const brands = [...new Set(catalog.map((p) => p.brand))].sort((a, b) => a.localeCompare(b, "es"));
$("#brand").insertAdjacentHTML("beforeend", brands.map((brand) => '<option>' + safe(brand) + '</option>').join(""));
$("#brands").innerHTML = brands.slice(0, 8).map((brand) => '<button data-brand="' + safe(brand) + '">' + safe(brand) + '</button>').join("");
$("#brands").onclick = (event) => {
  const button = event.target.closest("[data-brand]");
  if (!button) return;
  $("#brand").value = button.dataset.brand;
  brandFilter();
  location.hash = "catalogo";
};

function brandFilter() {
  const brand = $("#brand").value;
  track("brand", brand ? matches().map((product) => product.id) : []);
  showCatalog();
}

$("#brand").onchange = brandFilter;
$("#busqueda").oninput = showCatalog;
$("#search-form").onsubmit = (event) => {
  event.preventDefault();
  if ($("#busqueda").value.trim()) track("search", matches().map((p) => p.id));
  showCatalog();
};
$("#decant-filter").onclick = () => {
  decants = !decants;
  $("#decant-filter").textContent = decants ? "Ver todos los perfumes" : "Ver decants";
  if (decants) track("decants");
  showCatalog();
  location.hash = "catalogo";
};

function display(content) {
  body.innerHTML = content;
  if (!modal.open) modal.showModal();
}

$("#close").onclick = () => modal.close();
$("#products").onclick = (event) => {
  const button = event.target.closest("[data-product]");
  if (!button) return;
  const p = byId.get(Number(button.dataset.product));
  track("view", [p.id]);
  display('<div class="detail">' + photo(p) + '<div><small>' + safe(p.brand) + '</small><h2>' + safe(p.name) +
    '</h2><p>' + safe(p.description) + '</p>' + (p.review ? '<p>Presentación por confirmar.</p>' :
    '<form id="product-form"><label>Presentación <select name="format"><option value="Frasco">Frasco ' +
    safe(p.size) + ' · ' + money(price(p, "Frasco")) + '</option><option value="Decant 5 ml"' +
    (decants ? ' selected' : '') + '>Decant 5 ml · ' + money(price(p, "Decant 5 ml")) +
    '</option></select></label><button>Agregar a bolsa</button></form>') + '</div></div>');
  const form = $("#product-form");
  if (!form) return;
  form.onsubmit = (submit) => {
    submit.preventDefault();
    const format = form.elements.format.value;
    const line = cart.find((item) => item.id === p.id && item.format === format);
    if (format === "Frasco" && (line?.quantity ?? 0) >= available(p)) {
      notify("Sin más unidades disponibles para este perfume.");
      return;
    }
    if (line) line.quantity++;
    else cart.push({ id: p.id, format, quantity: 1 });
    persistCart();
    track("add", [p.id]);
    modal.close();
    notify("Agregado a tu bolsa");
  };
};

function persistCart() {
  save("cart", cart);
  $("#count").textContent = cart.reduce((sum, line) => sum + line.quantity, 0);
}

function orderLines() {
  return cart.map((line) => {
    const p = byId.get(line.id);
    return { ...line, name: p.name, unit: price(p, line.format) };
  });
}

const total = (lines) => lines.reduce((sum, line) => sum + line.quantity * line.unit, 0);

function showCart() {
  const lines = orderLines();
  display('<h2>Tu bolsa</h2>' + (lines.length ? '<ul>' + lines.map((line, index) =>
    '<li>' + safe(line.name) + ' · ' + safe(line.format) + ' × ' + line.quantity + ' · ' +
    money(line.unit * line.quantity) + ' <button data-remove="' + index + '">Quitar</button></li>').join("") +
    '</ul><p>Subtotal: ' + money(total(lines)) + '</p><button id="checkout">Continuar pedido</button>' :
    '<p>Tu bolsa está vacía.</p>'));
  body.querySelectorAll("[data-remove]").forEach((button) => button.onclick = () => {
    const [removed] = cart.splice(Number(button.dataset.remove), 1);
    track("remove", [removed.id]);
    persistCart();
    showCart();
  });
  if ($("#checkout")) $("#checkout").onclick = checkout;
}

$("#open-cart").onclick = () => { track("cart"); showCart(); };

function checkout() {
  track("checkout");
  const lines = orderLines();
  display('<h2>Pedido de prueba</h2><p>Usa datos ficticios. El pedido se guarda en este navegador y no genera cobro ni envío.</p>' +
    '<form id="checkout-form"><label>Nombre para la orden <input name="buyer" required maxlength="80" placeholder="Cliente de prueba"></label>' +
    '<label>Código postal de prueba <input name="postal" required inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="00000"></label>' +
    '<p>Subtotal de prueba: ' + money(total(lines)) + '</p><button>Generar folio</button></form>');
  $("#checkout-form").onsubmit = (event) => {
    event.preventDefault();
    if (lines.some((line) => line.format === "Frasco" && line.quantity > available(byId.get(line.id)))) {
      notify("Hay productos que ya no tienen las unidades solicitadas.");
      return;
    }
    const data = new FormData(event.currentTarget);
    const folio = "PP-" + Date.now().toString(36).toUpperCase();
    orders.unshift({ folio, lines, buyer: data.get("buyer"), postal: data.get("postal"), status: "Pendiente" });
    save("orders", orders);
    track("order", lines.map((line) => line.id));
    cart.length = 0;
    persistCart();
    display('<h2>Pedido generado</h2><p>Folio <strong>' + folio + '</strong></p><p>Consulta el folio desde el panel demo.</p>');
    if (!$("#admin").hidden) renderAdmin();
  };
}

function table(headers, rows) {
  return '<div class="table-scroll"><table><thead><tr>' + headers.map((h) => '<th scope="col">' + h + '</th>').join("") +
    '</tr></thead><tbody>' + rows.map((row) => '<tr>' + row.map((cell) => '<td>' + cell + '</td>').join("") + '</tr>').join("") +
    '</tbody></table></div>';
}

function renderAdmin() {
  const paid = orders.filter(({ status }) => status === "Pagado" || status === "Enviado");
  const summary = [["Pedidos", orders.length], ["Ventas de prueba", money(paid.reduce((sum, order) => sum + total(order.lines), 0))],
    ["Vistas", events.filter((event) => event.type === "view").length], ["Búsquedas enviadas", events.filter((event) => event.type === "search").length]];
  $("#metrics").innerHTML = summary.map(([label, value]) => '<div>' + label + '<strong>' + value + '</strong></div>').join("");
  const sold = paid.flatMap(({ lines }) => lines);
  const counts = catalog.map((p) => {
    const count = (type) => events.filter((event) => event.type === type && event.ids.includes(p.id)).length;
    return { p, views: count("view"), searches: count("search"), adds: count("add"),
      sales: sold.filter((line) => line.id === p.id).reduce((sum, line) => sum + line.quantity, 0) };
  }).sort((a, b) => b.sales - a.sales || b.searches - a.searches || b.views - a.views);
  $("#ranking").innerHTML = table(["Perfume", "Vistas", "Coincidencias de búsquedas", "Agregados", "Unidades vendidas"],
    counts.map(({ p, views, searches, adds, sales }) => [safe(p.name), views, searches, adds, sales]));
  $("#orders").innerHTML = orders.length ? table(["Folio", "Cliente", "Productos", "Subtotal", "Estado"], orders.map((order, index) => [
    safe(order.folio), safe(order.buyer) + ' · CP ' + safe(order.postal),
    order.lines.map((line) => safe(line.name) + ' · ' + safe(line.format) + ' × ' + line.quantity).join("<br>"),
    money(total(order.lines)), '<select aria-label="Estado de ' + safe(order.folio) + '" data-order="' + index + '">' +
      statuses.map((status) => '<option' + (status === order.status ? " selected" : "") + '>' + status + '</option>').join("") + '</select>'
  ])) : "<p>Aún no hay pedidos de prueba.</p>";
  $("#inventory").innerHTML = table(["Perfume", "Precio MXN", "Inventario base", "Frascos disponibles"], catalog.map((p) => [
    safe(p.name), '<input aria-label="Precio de ' + safe(p.name) + '" type="number" min="1" max="999999" step="1" data-edit="price" data-id="' +
    p.id + '" value="' + inventory(p).price + '">', '<input aria-label="Inventario base de ' + safe(p.name) +
    '" type="number" min="0" max="999999" step="1" data-edit="stock" data-id="' + p.id + '" value="' + inventory(p).stock + '">', available(p)
  ]));
  $("#activity").innerHTML = events.length ? table(["Fecha", "Acción", "Perfumes"], events.slice(-30).reverse().map((event) => [
    safe(new Date(event.at).toLocaleString("es-MX")), labels[event.type],
    event.ids.length > 6 ? event.ids.length + " coincidencias" : event.ids.map((id) => safe(byId.get(id)?.name)).join(", ")
  ])) : "<p>Aún no hay actividad compartida.</p>";
}

$("#orders").onchange = (event) => {
  const field = event.target.closest("[data-order]");
  if (!field) return;
  const order = orders[Number(field.dataset.order)];
  if (order.status === "Cancelado" && field.value !== "Cancelado" && order.lines.some((line) =>
    line.format === "Frasco" && line.quantity > available(byId.get(line.id)))) {
    field.value = order.status;
    notify("No hay inventario suficiente para reactivar el pedido.");
    return;
  }
  order.status = field.value;
  save("orders", orders);
  renderAdmin();
};

$("#inventory").onchange = (event) => {
  const field = event.target.closest("[data-edit]");
  if (!field) return;
  const id = Number(field.dataset.id);
  const p = byId.get(id);
  if (!field.validity.valid || !field.value) {
    field.value = inventory(p)[field.dataset.edit];
    return;
  }
  edits[id] = { ...inventory(p), [field.dataset.edit]: Number(field.value) };
  save("edits", edits);
  const cell = field.closest("tr").lastElementChild;
  cell.textContent = available(p);
  showCatalog();
};

$("#export").onclick = () => {
  const lines = events.map((event) => [event.at, labels[event.type], event.ids.map((id) => byId.get(id)?.name).filter(Boolean).join(", ")].join(" | "));
  const url = URL.createObjectURL(new Blob([lines.join(String.fromCharCode(10))], { type: "text/plain;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "perfume-plug-actividad.txt" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function route() {
  const admin = location.hash === "#panel";
  $("#admin").hidden = !admin;
  $("#store").hidden = admin;
  if (admin) renderAdmin();
}

window.addEventListener("hashchange", route);
persistCart();
showCatalog();
route();

