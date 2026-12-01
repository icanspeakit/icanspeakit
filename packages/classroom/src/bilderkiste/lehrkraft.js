// Picture box, the teacher's side (the course's paths.teacher, e.g. /teachers/picture-box). Paste
// (Ctrl+V), drop or pick pictures onto a big white canvas; move them, resize them at the corner,
// zoom with the wheel. With "Share with phones" on, click a picture and "Show to the class": every
// phone in the room shows it. The set lives in this browser (IndexedDB), the picture on the phones
// comes as one broadcast. Protocol: protocol.js. Port of deutschacademy
// src/lib/bilderkiste/lehrkraft.js (03ee0271, 721faeea, da422281).
//
// The teacher's UI is English (lang="en"), like the other teacher tools that render in script.
import QRCode from "qrcode";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { LIVE_JOIN_PATH } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import course from "virtual:icanspeak/app/course/bilderkiste.js";
import { channelName, hashOf, makePin, PIN_RE, BILD_MAX, readId } from "./protocol.js";

const PIN_KEY = "da-bk-pin";
const SHARE_KEY = "da-bk-share"; // "1": phones may join (QR code, live channel). Off by default.
const KEEP_MS = 8 * 60 * 60 * 1000;
const MAX_BILDER = 60;
const DB = "da-bilderkiste";

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}

// ── The set of pictures, in this browser ────────────────────────────────────────
const dbOpen = () => new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore("bilder", { keyPath: "id" });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const run = async (mode, fn) => {
  const db = await dbOpen();
  return new Promise((ok, no) => {
    const tx = db.transaction("bilder", mode);
    const res = fn(tx.objectStore("bilder"));
    tx.oncomplete = () => { db.close(); ok(res?.result); };
    tx.onerror = () => { db.close(); no(tx.error); };
  });
};
const ladeAlle = async () => { try { return ((await run("readonly", (s) => s.getAll())) ?? []).sort((a, b) => a.t - b.t); } catch { return []; } };
const speichere = (b) => run("readwrite", (s) => s.put(b));
const loesche = (id) => run("readwrite", (s) => s.delete(id));

/** Any picture (a PNG from the clipboard too) to one JPEG data URL under BILD_MAX; null if it fails. */
async function verkleinere(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    for (const [seite, q] of [[1400, 0.72], [1200, 0.65], [1000, 0.6], [800, 0.55], [640, 0.5]]) {
      const k = Math.min(1, seite / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL("image/jpeg", q);
      if (d.length <= BILD_MAX) return d;
    }
  } catch {} finally { URL.revokeObjectURL(url); }
  return null;
}

function pinLaden() {
  try {
    const s = JSON.parse(localStorage.getItem(PIN_KEY) ?? "null");
    if (s && PIN_RE.test(s.pin) && Date.now() - s.at < KEEP_MS) return s.pin;
  } catch {}
  const pin = makePin();
  try { localStorage.setItem(PIN_KEY, JSON.stringify({ pin, at: Date.now() })); } catch {}
  return pin;
}

function teilenLaden() {
  try { return localStorage.getItem(SHARE_KEY) === "1"; } catch { return false; }
}

export async function mountBilderkiste(root) {
  const pin = pinLaden();
  let bilder = await ladeAlle();
  let zeigt = ""; // id shown to the class
  let sel = ""; // id selected on the canvas
  let hinweis = "";
  let teilen = teilenLaden(); // share with phones? Without it nothing leaves this browser.
  let sb = null, ch = null, connected = false, online = 0, sentAt = 0;
  const view = { x: 40, y: 40, z: 1 }; // the canvas: pan (x, y) and zoom (z)
  const bildVon = (id) => bilder.find((b) => b.id === id);
  // Pictures without a place yet: a tidy grid.
  bilder.forEach((b, i) => { if (typeof b.x !== "number") { b.x = (i % 3) * 520; b.y = Math.floor(i / 3) * 420; b.w = 480; } });

  // ── The channel ──────────────────────────────────────────────────────────────
  const track_ = () => { if (ch && connected) ch.track({ role: "host", bild: zeigt, at: Date.now() }); };
  const hello = () => { if (ch && connected) ch.send({ type: "broadcast", event: "hallo", payload: { id: zeigt } }); };
  function sendBild(force) {
    const b = bildVon(zeigt);
    if (!b || !ch || !connected) return;
    if (!force && Date.now() - sentAt < 2500) return; // 30 asking phones cause one send
    sentAt = Date.now();
    ch.send({ type: "broadcast", event: "bild", payload: { id: b.id, data: b.data } });
  }
  function connect() {
    sb = createBrowserSupabase();
    ch = sb.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
    ch.on("broadcast", { event: "frage" }, ({ payload }) => { if (zeigt && readId(payload?.id) === zeigt) sendBild(false); });
    ch.on("presence", { event: "sync" }, () => {
      const n = Object.keys(ch.presenceState()).filter((k) => k !== "host").length;
      if (n > online) hello();
      online = n; drawCount();
    });
    ch.subscribe((status) => {
      connected = status === "SUBSCRIBED";
      if (connected) { track_(); hello(); }
      drawCount();
    });
  }
  function disconnect() {
    try { if (sb && ch) sb.removeChannel(ch); } catch {}
    ch = null; connected = false; online = 0;
  }
  function setTeilen(an) {
    teilen = an;
    try { localStorage.setItem(SHARE_KEY, an ? "1" : "0"); } catch {}
    if (an) connect(); else disconnect();
    joinEl.hidden = !an;
    drawCount(); markSel();
  }

  // ── The canvas ───────────────────────────────────────────────────────────────
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const nodes = new Map();
  const world = h("div", { class: "bk-world" });
  const blank = h("div", { class: "bk-blank" });
  const zoomEl = h("span", { class: "bk-zoom" });
  const selbar = h("div", { class: "bk-selbar", hidden: true });
  const board = h("div", { class: "bk-board", tabindex: "0", role: "group", "aria-label": "White canvas with your pictures. Click a picture and drag it, use the mouse wheel to zoom." },
    world, blank, selbar,
    h("div", { class: "bk-ctl" },
      h("button", { type: "button", class: "bk-btn", "aria-label": "Zoom out", onclick: () => zoomMitte(0.8) }, "−"),
      zoomEl,
      h("button", { type: "button", class: "bk-btn", "aria-label": "Zoom in", onclick: () => zoomMitte(1.25) }, "+"),
      h("button", { type: "button", class: "bk-btn", onclick: () => fit() }, "Show all")));

  function applyView() {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
    world.style.setProperty("--inv", String(1 / view.z));
    zoomEl.textContent = `${Math.round(view.z * 100)} %`;
  }
  function zoomAt(cx, cy, f) {
    const r = board.getBoundingClientRect();
    const px = cx - r.left, py = cy - r.top;
    const nz = clamp(view.z * f, 0.1, 4), k = nz / view.z;
    view.x = px - (px - view.x) * k; view.y = py - (py - view.y) * k; view.z = nz;
    applyView();
  }
  function zoomMitte(f) { const r = board.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, f); }
  function fit() {
    const r = board.getBoundingClientRect();
    if (!bilder.length) { view.x = 40; view.y = 40; view.z = 1; applyView(); return; }
    const x0 = Math.min(...bilder.map((b) => b.x)), x1 = Math.max(...bilder.map((b) => b.x + b.w));
    const y0 = Math.min(...bilder.map((b) => b.y)), y1 = Math.max(...bilder.map((b) => b.y + b.w * (b.ar || 0.75)));
    const pad = 40;
    const z = clamp(Math.min((r.width - 2 * pad) / (x1 - x0), (r.height - 2 * pad) / (y1 - y0)), 0.1, 1.5);
    view.z = z; view.x = (r.width - (x1 - x0) * z) / 2 - x0 * z; view.y = (r.height - (y1 - y0) * z) / 2 - y0 * z;
    applyView();
  }
  const punkt = (cx, cy) => { const r = board.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z }; };
  const place = (b) => { const n = nodes.get(b.id); if (n) n.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px`; };

  function drawBoard() {
    nodes.clear();
    world.replaceChildren(...bilder.map((b) => {
      const img = h("img", { src: b.data, alt: "Picture", draggable: "false" });
      img.addEventListener("load", () => { if (!b.ar && img.naturalWidth) b.ar = img.naturalHeight / img.naturalWidth; });
      const n = h("div", { class: "bk-item", "data-id": b.id }, img, h("span", { class: "bk-handle" }), h("span", { class: "bk-badge" }, "Showing"));
      nodes.set(b.id, n); place(b);
      return n;
    }));
    markSel();
  }
  function markSel() {
    for (const [id, n] of nodes) { n.classList.toggle("is-sel", id === sel); n.classList.toggle("is-live", teilen && id === zeigt); }
    blank.hidden = bilder.length > 0;
    blank.replaceChildren(h("b", {}, "Your picture appears here."), h("span", {}, "Press Ctrl+V, drag a picture here or use a button above."));
    drawBar();
  }
  function drawBar() {
    selbar.hidden = !sel;
    selbar.replaceChildren(
      teilen ? h("button", { type: "button", class: "bk-btn", onclick: () => zeige(zeigt === sel ? "" : sel) }, zeigt === sel ? "Stop showing" : "Show to the class") : null,
      h("button", { type: "button", class: "bk-btn", onclick: () => entferne(sel) }, "Delete"));
  }

  let drag = null;
  board.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest(".bk-ctl, .bk-selbar")) return;
    const item = e.target.closest(".bk-item");
    const b = item && bildVon(item.dataset.id);
    const start = { px: e.clientX, py: e.clientY };
    if (b && e.target.closest(".bk-handle")) { sel = b.id; drag = { mode: "size", b, start, w: b.w }; }
    else if (b) { sel = b.id; drag = { mode: "move", b, start, x: b.x, y: b.y }; }
    else { sel = ""; drag = { mode: "pan", start, x: view.x, y: view.y }; }
    try { board.setPointerCapture(e.pointerId); } catch {}
    board.focus({ preventScroll: true });
    markSel();
  });
  board.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.start.px, dy = e.clientY - drag.start.py;
    if (drag.mode === "pan") { view.x = drag.x + dx; view.y = drag.y + dy; applyView(); }
    else if (drag.mode === "move") { drag.b.x = drag.x + dx / view.z; drag.b.y = drag.y + dy / view.z; place(drag.b); }
    else { drag.b.w = Math.max(60, drag.w + dx / view.z); place(drag.b); }
  });
  const ende = () => { if (drag?.b) speichere(drag.b).catch(() => {}); drag = null; };
  board.addEventListener("pointerup", ende);
  board.addEventListener("pointercancel", ende);
  board.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
  board.addEventListener("keydown", (e) => {
    if ((e.key === "Delete" || e.key === "Backspace") && sel) { e.preventDefault(); entferne(sel); }
    else if (e.key === "Escape" && sel) { sel = ""; markSel(); }
  });
  board.addEventListener("dragover", (e) => { e.preventDefault(); board.classList.add("is-over"); });
  board.addEventListener("dragleave", () => board.classList.remove("is-over"));
  board.addEventListener("drop", (e) => { e.preventDefault(); board.classList.remove("is-over"); fuegeHinzu(e.dataTransfer?.files ?? [], punkt(e.clientX, e.clientY)); });

  // ── Adding pictures ──────────────────────────────────────────────────────────
  const masse = (data) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalHeight / i.naturalWidth || 0.75); i.onerror = () => ok(0.75); i.src = data; });
  async function fuegeHinzu(files, at) {
    const liste = [...files].filter((f) => f && f.type.startsWith("image/"));
    if (!liste.length) return;
    hinweis = "Making the picture smaller …"; drawHinweis();
    let neu = 0, fehl = 0, letzte = "";
    const r = board.getBoundingClientRect();
    const mitte = at ?? punkt(r.left + r.width / 2, r.top + r.height / 2);
    const w = Math.max(120, Math.min(480, (r.width / view.z) * 0.5));
    for (const f of liste) {
      if (bilder.length >= MAX_BILDER) { hinweis = `At most ${MAX_BILDER} pictures: delete a few first.`; break; }
      const data = await verkleinere(f);
      if (!data) { fehl++; continue; }
      const ar = await masse(data);
      const b = { id: hashOf(data + Date.now()).slice(0, 8), data, t: Date.now(), ar, w, x: mitte.x - w / 2 + neu * 30, y: mitte.y - (w * ar) / 2 + neu * 30 };
      try { await speichere(b); } catch { /* still shown for this visit if the browser refuses to store it */ }
      bilder.push(b); neu++; letzte = b.id;
    }
    if (neu) { sel = letzte; hinweis = neu === 1 ? "Picture added. Drag to move it, use the corner to make it bigger." : `${neu} pictures added.`; }
    if (fehl) hinweis += ` ${fehl} could not be read.`;
    drawBoard(); drawHinweis();
  }
  document.addEventListener("paste", (e) => {
    const files = [...(e.clipboardData?.files ?? [])];
    if (files.length) { e.preventDefault(); fuegeHinzu(files); }
  });

  // The paste button: the same as Ctrl+V, for people who look for a button.
  async function ausZwischenablage() {
    if (!navigator.clipboard?.read) { hinweis = "This browser can't do that with a button. Press Ctrl+V."; drawHinweis(); return; }
    try {
      const blobs = [];
      for (const item of await navigator.clipboard.read()) {
        const typ = item.types.find((t) => t.startsWith("image/"));
        if (typ) blobs.push(await item.getType(typ));
      }
      if (!blobs.length) { hinweis = "There is no picture on the clipboard. Copy a picture or a screenshot first."; drawHinweis(); return; }
      fuegeHinzu(blobs);
    } catch {
      hinweis = "The browser did not allow access to the clipboard. Allow it or press Ctrl+V."; drawHinweis();
    }
  }

  function zeige(id) {
    zeigt = id; sentAt = 0;
    track_(); hello(); if (id) sendBild(true);
    markSel();
  }
  async function entferne(id) {
    try { await loesche(id); } catch {}
    bilder = bilder.filter((b) => b.id !== id);
    if (sel === id) sel = "";
    if (zeigt === id) zeige("");
    drawBoard();
  }

  // ── Page ─────────────────────────────────────────────────────────────────────
  const link = `${location.origin}${withBase(course.paths.phone)}?pin=${pin}`;
  const qr = h("div", { class: "bk-qr", "aria-hidden": "true" });
  QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then((svg) => { qr.innerHTML = svg; }).catch(() => {});
  const countEl = h("p", { class: "bk-count", role: "status", "aria-live": "polite" });
  const hinweisEl = h("p", { class: "bk-hint", role: "status", "aria-live": "polite" });
  const file = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: (e) => { fuegeHinzu(e.target.files); e.target.value = ""; } });
  const foto = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, onchange: (e) => { fuegeHinzu(e.target.files); e.target.value = ""; } });

  function drawCount() {
    countEl.textContent = !connected ? "Connecting …" : online ? `${online} ${online === 1 ? "phone" : "phones"} connected` : "No phone connected yet";
  }
  function drawHinweis() { hinweisEl.textContent = hinweis; }

  const joinEl = h("div", { class: "bk-join", hidden: !teilen }, qr,
    h("div", {},
      h("p", { class: "bk-pin" }, h("span", {}, "PIN"), h("b", {}, `${pin.slice(0, 3)} ${pin.slice(3)}`)),
      h("p", { class: "bk-small" }, `Scan the code on the phone, open this link, or type the PIN at ${location.host}${withBase(LIVE_JOIN_PATH)}.`),
      h("button", { type: "button", class: "bk-btn", onclick: async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(link); b.textContent = "Copied"; } catch {} } }, "Copy link"),
      countEl));
  const teilenBox = h("input", { type: "checkbox", id: "bk-teilen", checked: teilen || null, onchange: (e) => setTeilen(e.target.checked) });
  root.replaceChildren(
    h("section", { class: "bk-top" },
      h("label", { class: "bk-share", for: "bk-teilen" }, teilenBox,
        h("span", {}, h("b", {}, "Share with phones"), h("small", {}, "QR code and PIN: the class sees the picture you show live on their phones. Off: the pictures stay with you."))),
      joinEl),
    h("div", { class: "bk-add" },
      h("button", { type: "button", class: "bk-btn", onclick: ausZwischenablage }, "Paste from clipboard"),
      h("button", { type: "button", class: "bk-btn", onclick: () => foto.click() }, "Take a photo"),
      h("button", { type: "button", class: "bk-btn", onclick: () => file.click() }, "Upload a file")),
    board, hinweisEl, file, foto);
  applyView(); drawBoard(); drawCount();
  if (bilder.length) fit();
  if (teilen) connect();
}
