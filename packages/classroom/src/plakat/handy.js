// Group poster, the phone (the course's paths.phone, e.g. /poster?raum=<PIN>&g=<n>). The group's QR
// code leads here; the live PIN page leads here without g (the phone picks its group). Everyone in
// the group draws and writes on the same poster. Port of deutschacademy src/lib/plakat/handy.js
// (03ee0271, 721faeea, da422281). UI strings pk.* come from the app's public/i18n/*.json (the
// English text here is the fallback); what is written on the poster carries the course language.
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { LIVE_JOIN_PATH } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import course from "virtual:icanspeak/app/course/plakat.js";
import { kanal } from "./netz.js";
import { createFlaeche } from "./flaeche.js";
import {
  BREITEN, FARBEN, FARBEN_KEYS, GROESSEN, GRUPPEN_EVENTS, GRUPPEN_MAX, PIN_RE, TEXT_MAX, ZETTEL,
  anwenden, antwortetHandy, cleanText, entfernen, gruppenKanal, handysIn, inStuecke, klassenKanal,
  lehrkraftIn, leeren, leeresPlakat, makeId, mischeEin, neueId, readBild, readEl, readMeta,
} from "./protocol.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const meineId = () => {
  try {
    let id = sessionStorage.getItem("pk.id");
    if (!id) { id = "h" + makeId().replace(/[^A-Za-z0-9]/g, "").slice(0, 14); sessionStorage.setItem("pk.id", id); }
    return id;
  } catch { return "h" + makeId().replace(/[^A-Za-z0-9]/g, "").slice(0, 14); }
};

/** The phone's UI strings: key → English fallback. */
const TX = {
  "pk.title": "Group poster",
  "pk.badLink": "This link has no valid code.",
  "pk.enterCode": "Enter the code",
  "pk.moment": "One moment …",
  "pk.noTeacher": "Your teacher isn't here right now. Is the poster still running?",
  "pk.whichGroup": "Which group are you in?",
  "pk.group": "Group {n}",
  "pk.phones": "Phones in your group",
  "pk.offline": "⚠ no connection",
  "pk.taskBtn": "Task",
  "pk.canvas": "Your poster",
  "pk.zoomIn": "Bigger",
  "pk.zoomOut": "Smaller",
  "pk.zoomFit": "Whole poster",
  "pk.locked": "🔒 Presentation: pens are down. Look to the front.",
  "pk.tools": "Tool",
  "pk.tool.pen": "Pen",
  "pk.tool.text": "Text",
  "pk.tool.move": "Move",
  "pk.tool.eraser": "Erase",
  "pk.undo": "Undo",
  "pk.colours": "Colour",
  "pk.color.black": "Black",
  "pk.color.blue": "Blue",
  "pk.color.red": "Red",
  "pk.color.green": "Green",
  "pk.color.orange": "Orange",
  "pk.width.thin": "Thin line",
  "pk.width.medium": "Medium line",
  "pk.width.thick": "Thick line",
  "pk.tip.stift": "Draw with your finger. Two fingers: move and zoom.",
  "pk.tip.text": "Tap the poster where the text should go. Tap a text to change it.",
  "pk.tip.hand": "Drag a text to its place, or drag the poster around.",
  "pk.tip.radierer": "Swipe over a line or a text and it's gone.",
  "pk.sheet": "Text",
  "pk.size": "Size",
  "pk.size.small": "small",
  "pk.size.medium": "medium",
  "pk.size.large": "large",
  "pk.note": "Sticky note",
  "pk.cancel": "Cancel",
  "pk.delete": "Delete",
  "pk.place": "Put on the poster",
  "pk.writeFirst": "Write something first.",
};
const tx = (k, vars) => t(k, TX[k], vars);
/** Attributes that let `uebersetze` repaint an element when the dictionary arrives. */
const tA = (k, n) => ` data-pk-t="${k}"${n != null ? ` data-pk-n="${n}"` : ""}`;
const aA = (k) => ` data-pk-ta="${k}" aria-label="${esc(tx(k))}"`;
function uebersetze(root) {
  root.querySelectorAll("[data-pk-t]").forEach((el) => { el.textContent = tx(el.dataset.pkT, el.dataset.pkN ? { n: el.dataset.pkN } : undefined); });
  root.querySelectorAll("[data-pk-ta]").forEach((el) => el.setAttribute("aria-label", tx(el.dataset.pkTa)));
}

export function mountHandy(root, pin, g) {
  root.classList.add("pk-h");
  onUiText(() => uebersetze(root));
  if (!PIN_RE.test(pin ?? "")) {
    root.innerHTML = `<div class="pk-h-hinweis"><p${tA("pk.badLink")}>${esc(tx("pk.badLink"))}</p><a class="lq-btn lq-btn--primary" href="${esc(withBase(LIVE_JOIN_PATH))}"${tA("pk.enterCode")}>${esc(tx("pk.enterCode"))}</a></div>`;
    return;
  }
  const n = Number(g);
  if (Number.isInteger(n) && n >= 1 && n <= GRUPPEN_MAX) return gruppe(root, pin, n);
  waehle(root, pin);
}

/** Without a group number: which group are you? The number of groups comes from the teacher. */
function waehle(root, pin) {
  root.innerHTML = `<div class="pk-h-hinweis"><h1 class="pk-h-titel"${tA("pk.title")}>${esc(tx("pk.title"))}</h1><p data-pk-text${tA("pk.moment")}>${esc(tx("pk.moment"))}</p><div class="pk-h-gruppen" data-pk-gruppen></div></div>`;
  const text = root.querySelector("[data-pk-text]");
  const liste = root.querySelector("[data-pk-gruppen]");
  const sag = (k) => { text.dataset.pkT = k; text.textContent = tx(k); };
  let gezeigt = 0;
  const netz = kanal(klassenKanal(pin), "", [], {
    presence: (l) => {
      const lk = lehrkraftIn({ x: l });
      if (!lk) { sag("pk.noTeacher"); return; }
      const meta = readMeta(lk.meta);
      sag("pk.whichGroup");
      if (gezeigt === meta.gruppen) return;
      gezeigt = meta.gruppen;
      liste.innerHTML = Array.from({ length: meta.gruppen }, (_, i) => `<button type="button" class="pk-h-gruppe" data-g="${i + 1}"${tA("pk.group", i + 1)}>${esc(tx("pk.group", { n: i + 1 }))}</button>`).join("");
      liste.querySelectorAll("[data-g]").forEach((b) => b.addEventListener("click", () => {
        netz.schliessen();
        const q = new URLSearchParams(location.search);
        q.set("g", b.dataset.g);
        history.replaceState(null, "", `${location.pathname}?${q}`);
        gruppe(root, pin, Number(b.dataset.g));
      }));
    },
  });
}

function gruppe(root, pin, g) {
  const ich = meineId();
  const plakat = leeresPlakat();
  let meta = readMeta({});
  let lkDa = false;
  let liste = [];
  const eigene = []; // ids I made, for ↶
  let text = null; // the open text sheet: { x, y } or { el }
  let groesse = 1, zettel = true;
  const GROESSEN_KEYS = ["pk.size.small", "pk.size.medium", "pk.size.large"];
  const BREITEN_KEYS = ["pk.width.thin", "pk.width.medium", "pk.width.thick"];
  const tool = (id, icon, k) => `<button type="button" data-pk-tool="${id}" aria-pressed="${id === "stift"}">${icon}<small${tA(k)}>${esc(tx(k))}</small></button>`;

  root.innerHTML = `
    <div class="pk-h-kopf">
      <b class="pk-h-gruppe-nr"${tA("pk.group", g)}>${esc(tx("pk.group", { n: g }))}</b>
      <span class="pk-h-anzahl" data-pk-anzahl title="${esc(tx("pk.phones"))}">👥 1</span>
      <span class="pk-h-netz" data-pk-netz aria-live="polite"></span>
      <button type="button" class="pk-h-aufgabe-knopf" data-pk-aufgabe-knopf aria-expanded="false" hidden><span${tA("pk.taskBtn")}>${esc(tx("pk.taskBtn"))}</span> ▾</button>
    </div>
    <p class="pk-h-aufgabe" data-pk-aufgabe lang="${esc(course.lang)}" hidden></p>
    <div class="pk-h-flaeche">
      <canvas${aA("pk.canvas")}></canvas>
      <div class="pk-h-zoom">
        <button type="button" data-pk-zoom="in"${aA("pk.zoomIn")}>+</button>
        <button type="button" data-pk-zoom="out"${aA("pk.zoomOut")}>−</button>
        <button type="button" data-pk-zoom="fit"${aA("pk.zoomFit")}>⤢</button>
      </div>
      <p class="pk-h-sperre" data-pk-sperre hidden${tA("pk.locked")}>${esc(tx("pk.locked"))}</p>
    </div>
    <div class="pk-h-leiste" data-pk-leiste>
      <div class="pk-h-werkzeuge" role="group"${aA("pk.tools")}>
        ${tool("stift", "✏️", "pk.tool.pen")}${tool("text", "🅰️", "pk.tool.text")}${tool("hand", "✋", "pk.tool.move")}${tool("radierer", "🧽", "pk.tool.eraser")}
        <button type="button" data-pk-undo>↶<small${tA("pk.undo")}>${esc(tx("pk.undo"))}</small></button>
      </div>
      <div class="pk-h-farben" role="group"${aA("pk.colours")}>
        ${FARBEN.map((f, i) => `<button type="button" class="pk-farbe" data-pk-farbe="${i}" style="--f:${f}" aria-pressed="${i === 0}"${aA(`pk.color.${FARBEN_KEYS[i]}`)}></button>`).join("")}
        <span class="pk-h-trenner" aria-hidden="true"></span>
        ${BREITEN.map((_, i) => `<button type="button" class="pk-breite" data-pk-breite="${i}" aria-pressed="${i === 0}"${aA(BREITEN_KEYS[i])}><i style="--b:${4 + i * 5}px"></i></button>`).join("")}
      </div>
      <p class="pk-h-tipp" data-pk-tipp></p>
    </div>
    <div class="pk-h-blatt" data-pk-blatt hidden role="dialog"${aA("pk.sheet")}>
      <textarea data-pk-eingabe rows="3" maxlength="${TEXT_MAX}" lang="${esc(course.lang)}" placeholder="${esc(course.textHint)}"></textarea>
      <div class="pk-h-blatt-zeile">
        <span class="pk-chips" role="group"${aA("pk.size")}>
          ${GROESSEN.map((_, i) => `<button type="button" class="pk-chip" data-pk-groesse="${i}" aria-pressed="${i === 1}"${tA(GROESSEN_KEYS[i])}>${esc(tx(GROESSEN_KEYS[i]))}</button>`).join("")}
        </span>
        <button type="button" class="pk-chip" data-pk-zettel aria-pressed="true"><span class="pk-zettel-punkt" style="background:${ZETTEL}"></span> <span${tA("pk.note")}>${esc(tx("pk.note"))}</span></button>
      </div>
      <div class="pk-h-blatt-zeile">
        <button type="button" class="lq-btn lq-btn--ghost" data-pk-abbrechen${tA("pk.cancel")}>${esc(tx("pk.cancel"))}</button>
        <button type="button" class="lq-btn lq-btn--ghost pk-loeschen" data-pk-text-weg hidden${tA("pk.delete")}>${esc(tx("pk.delete"))}</button>
        <button type="button" class="lq-btn lq-btn--primary" data-pk-setzen${tA("pk.place")}>${esc(tx("pk.place"))}</button>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const canvas = $("canvas");
  const blatt = $("[data-pk-blatt]");
  const eingabe = $("[data-pk-eingabe]");
  const setzen = $("[data-pk-setzen]");

  // ── The network ───────────────────────────────────────────────────────────────────────
  let flaeche = null;
  const neu = () => flaeche?.neu();
  let verbunden = true;
  const zeigeNetz = () => { $("[data-pk-netz]").textContent = verbunden ? "" : tx("pk.offline"); };
  const netz = kanal(gruppenKanal(pin, g), ich, GRUPPEN_EVENTS, {
    el: (p) => { if (anwenden(plakat, readEl(p.el))) neu(); },
    weg: (p) => { if (entfernen(plakat, p.id)) neu(); },
    leeren: () => { if (leeren(plakat)) neu(); },
    meta: (p) => zeigeMeta(readMeta(p.meta)),
    bild: (p) => { const b = readBild(p); if (b && mischeEin(plakat, b)) neu(); },
    frage: (p) => {
      // The teacher's tab answers; without it (or when the teacher asks after a reload) the
      // phone with the lowest id sends what it has.
      if (lkDa && p.id !== "lehrkraft") return;
      if (antwortetHandy(liste, p.id) !== ich || !plakat.els.size) return;
      for (const s of inStuecke(plakat)) netz.senden("bild", { an: p.id, ...s });
    },
    presence: (l) => {
      liste = l;
      const lk = lehrkraftIn({ x: l });
      lkDa = !!lk;
      if (lk) zeigeMeta(readMeta(lk.meta));
      $("[data-pk-anzahl]").textContent = `👥 ${Math.max(1, handysIn(l))}`;
    },
    verbunden: () => netz.senden("frage", { id: ich }),
    status: (ok) => { verbunden = ok; zeigeNetz(); },
  });
  netz.melde({ rolle: "s", id: ich, at: Date.now() });

  const senden = (art, payload) => netz.senden(art, payload);

  // ── The canvas ────────────────────────────────────────────────────────────────────────
  flaeche = createFlaeche({
    canvas,
    plakat: () => plakat,
    meta: () => meta,
    bearbeiten: true,
    autor: ich,
    onStrich: (el) => {
      const sauber = readEl(el);
      if (!sauber || !anwenden(plakat, sauber)) return;
      eigene.push(sauber.id);
      senden("el", { el: sauber });
      neu();
    },
    onVerschoben: (el) => {
      const sauber = readEl({ ...el, v: Math.max((el.v ?? 0) + 1, Date.now()) });
      if (!sauber || !anwenden(plakat, sauber)) return;
      senden("el", { el: sauber });
      neu();
    },
    onWeg: (id) => { if (entfernen(plakat, id)) { senden("weg", { id }); neu(); } },
    onText: (wo) => oeffneText(wo),
  });

  // ── Tools ─────────────────────────────────────────────────────────────────────────────
  function werkzeug(x) {
    flaeche.werkzeug = x;
    root.querySelectorAll("[data-pk-tool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pkTool === x)));
    root.querySelectorAll("[data-pk-breite]").forEach((b) => { b.hidden = x !== "stift"; });
    const tipp = $("[data-pk-tipp]");
    tipp.dataset.pkT = `pk.tip.${x}`;
    tipp.textContent = tx(`pk.tip.${x}`);
  }
  root.querySelectorAll("[data-pk-tool]").forEach((b) => b.addEventListener("click", () => werkzeug(b.dataset.pkTool)));
  root.querySelectorAll("[data-pk-farbe]").forEach((b) => b.addEventListener("click", () => {
    flaeche.farbe = Number(b.dataset.pkFarbe);
    root.querySelectorAll("[data-pk-farbe]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (flaeche.werkzeug === "radierer" || flaeche.werkzeug === "hand") werkzeug("stift");
  }));
  root.querySelectorAll("[data-pk-breite]").forEach((b) => b.addEventListener("click", () => {
    flaeche.breite = Number(b.dataset.pkBreite);
    root.querySelectorAll("[data-pk-breite]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  }));
  $("[data-pk-undo]").addEventListener("click", () => {
    while (eigene.length) {
      const id = eigene.pop();
      if (plakat.els.has(id)) { entfernen(plakat, id); senden("weg", { id }); neu(); return; }
    }
  });
  root.querySelectorAll("[data-pk-zoom]").forEach((b) => b.addEventListener("click", () => {
    const z = b.dataset.pkZoom;
    if (z === "fit") flaeche.einpassen(); else flaeche.zoomen(z === "in" ? 1.3 : 1 / 1.3);
  }));

  // ── The text sheet ────────────────────────────────────────────────────────────────────
  const pruefeSetzen = () => setWaiting(setzen, cleanText(eingabe.value) ? null : tx("pk.writeFirst"), "[data-pk-eingabe]");
  function waehleGroesse(i) { groesse = i; root.querySelectorAll("[data-pk-groesse]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.pkGroesse) === i))); }
  function waehleZettel(an) { zettel = an; $("[data-pk-zettel]").setAttribute("aria-pressed", String(an)); }
  function oeffneText(wo) {
    if (meta.sperre) return;
    text = wo;
    eingabe.value = wo.el?.text ?? "";
    if (wo.el) { waehleGroesse(wo.el.g); waehleZettel(wo.el.z); }
    $("[data-pk-text-weg]").hidden = !wo.el;
    blatt.hidden = false;
    pruefeSetzen();
    eingabe.focus();
  }
  const schliesseText = () => { blatt.hidden = true; text = null; eingabe.blur(); };
  eingabe.addEventListener("input", pruefeSetzen);
  root.querySelectorAll("[data-pk-groesse]").forEach((b) => b.addEventListener("click", () => waehleGroesse(Number(b.dataset.pkGroesse))));
  $("[data-pk-zettel]").addEventListener("click", () => waehleZettel(!zettel));
  $("[data-pk-abbrechen]").addEventListener("click", schliesseText);
  $("[data-pk-text-weg]").addEventListener("click", () => {
    const id = text?.el?.id;
    if (id && entfernen(plakat, id)) { senden("weg", { id }); neu(); }
    schliesseText();
  });
  setzen.addEventListener("click", () => {
    const inhalt = cleanText(eingabe.value);
    if (!inhalt || !text) return;
    const alt = text.el;
    const el = readEl({
      id: alt?.id ?? neueId("t"), t: "t", text: inhalt,
      x: alt?.x ?? text.x, y: alt?.y ?? text.y,
      f: alt && flaeche.farbe === 0 ? alt.f : flaeche.farbe, g: groesse, z: zettel,
      v: Math.max((alt?.v ?? 0) + 1, Date.now()), a: alt?.a ?? ich,
    });
    if (el && anwenden(plakat, el)) {
      if (!alt) eigene.push(el.id);
      senden("el", { el });
      neu();
    }
    schliesseText();
  });

  // ── The teacher's settings ────────────────────────────────────────────────────────────
  let aufgabeAuf = false;
  const aufgabeKnopf = $("[data-pk-aufgabe-knopf]");
  aufgabeKnopf.addEventListener("click", () => {
    aufgabeAuf = !aufgabeAuf;
    aufgabeKnopf.setAttribute("aria-expanded", String(aufgabeAuf));
    $("[data-pk-aufgabe]").hidden = !aufgabeAuf;
    flaeche.redraw();
  });
  function zeigeMeta(m) {
    const vorher = JSON.stringify(meta);
    meta = m;
    if (JSON.stringify(m) === vorher) return;
    aufgabeKnopf.hidden = !m.aufgabe;
    $("[data-pk-aufgabe]").textContent = m.aufgabe;
    if (!m.aufgabe) $("[data-pk-aufgabe]").hidden = true;
    else if (!aufgabeAuf && !vorher.includes(m.aufgabe.slice(0, 20))) { aufgabeAuf = true; aufgabeKnopf.setAttribute("aria-expanded", "true"); $("[data-pk-aufgabe]").hidden = false; }
    $("[data-pk-sperre]").hidden = !m.sperre;
    $("[data-pk-leiste]").hidden = m.sperre;
    flaeche.gesperrt = m.sperre;
    if (m.sperre) schliesseText();
    flaeche.redraw();
  }

  werkzeug("stift");
  onUiText(() => { zeigeNetz(); pruefeSetzen(); $("[data-pk-anzahl]").title = tx("pk.phones"); });
}
