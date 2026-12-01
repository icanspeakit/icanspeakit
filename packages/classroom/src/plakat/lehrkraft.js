// Group poster, the teacher (the course's paths.teacher, e.g. /teachers/group-poster). One QR code
// per group (on the projector, or printed as cards for the tables); every group makes its poster
// on its phones, this page shows all posters live. "Present" shows one poster large, "Pens down"
// stops drawing on all phones while the groups present. The posters are kept in this browser
// (localStorage, 12 h), so a reload goes on; ⬇ saves them as PNG. Nothing goes to a server but the
// Realtime channel. Port of deutschacademy src/lib/plakat/lehrkraft.js (03ee0271, 721faeea, da422281).
//
// The teacher's UI is English (lang="en"), like the other teacher tools that render in script (the
// writing board, the timetable). The title and the task carry the course language (course.lang).
import QRCode from "qrcode";
import { track } from "virtual:icanspeak/app/lib/track.js";
import { LIVE_JOIN_PATH } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import course from "virtual:icanspeak/app/course/plakat.js";
import { kanal } from "./netz.js";
import { alsPng, createFlaeche } from "./flaeche.js";
import {
  GRUPPEN_EVENTS, GRUPPEN_MAX, GRUPPEN_MIN, TITEL_MAX, AUFGABE_MAX, VORLAGEN, VORLAGEN_NAMEN, PIN_RE,
  alsDaten, anwenden, ausDaten, entfernen, gruppenKanal, handysIn, inStuecke, klassenKanal, leeren, makePin, mischeEin,
  readBild, readEl, readMeta,
} from "./protocol.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const lies = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const schreib = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const KEY = "pk.lehrkraft";
const DAUER = 12 * 60 * 60 * 1000;
const ICH = "lehrkraft";
const KL = `lang="${esc(course.lang)}"`;

export function mountPlakatLehrkraft(root) {
  let klasse = lies(KEY);
  if (!klasse || !PIN_RE.test(klasse.pin ?? "") || !(Date.now() - (klasse.seit ?? 0) < DAUER)) klasse = null;
  const plakate = new Map(); // g → poster
  const netze = new Map(); // g → channel
  const listen = new Map(); // g → presence list
  const thumbs = new Map(); // g → flaeche
  const qr = new Map(); // g → data URL
  let klassenNetz = null;
  let praes = null; // { g, flaeche }
  let neuSicher = false;

  const meta = () => readMeta(klasse.meta);
  const joinWo = () => `${location.host}${withBase(LIVE_JOIN_PATH)}`;
  const link = (g) => `${location.origin}${withBase(course.paths.phone)}?raum=${klasse.pin}&g=${g}`;
  const codeText = () => `${klasse.pin.slice(0, 3)} ${klasse.pin.slice(3)}`;
  const plakatKey = (g) => `pk.p.${klasse.pin}.${g}`;
  const plakat = (g) => {
    if (!plakate.has(g)) plakate.set(g, ausDaten(lies(plakatKey(g))));
    return plakate.get(g);
  };
  const speicherT = new Map();
  const merke = (g) => {
    clearTimeout(speicherT.get(g));
    speicherT.set(g, setTimeout(() => schreib(plakatKey(g), alsDaten(plakat(g))), 700));
  };

  function neueKlasse() {
    // old posters out of the storage
    if (klasse) for (let g = 1; g <= GRUPPEN_MAX; g++) schreib(`pk.p.${klasse.pin}.${g}`, null);
    const vorher = readMeta(lies("pk.meta") ?? { titel: course.title, vorlage: "woche", gruppen: 4 });
    klasse = { pin: makePin(), seit: Date.now(), meta: { ...vorher, sperre: false } };
    schreib(KEY, klasse);
    plakate.clear();
    qr.clear();
    track("plakat_start", { gruppen: vorher.gruppen, vorlage: vorher.vorlage });
  }

  // ── Network ───────────────────────────────────────────────────────────────────────────
  function oeffneGruppe(g) {
    if (netze.has(g)) return;
    const netz = kanal(gruppenKanal(klasse.pin, g), ICH, GRUPPEN_EVENTS, {
      el: (p) => { if (anwenden(plakat(g), readEl(p.el))) geaendert(g); },
      weg: (p) => { if (entfernen(plakat(g), p.id)) geaendert(g); },
      bild: (p) => { const b = readBild(p); if (b && mischeEin(plakat(g), b)) geaendert(g); },
      frage: (p) => { for (const s of inStuecke(plakat(g))) netz.senden("bild", { an: p.id, ...s }); },
      presence: (l) => { listen.set(g, l); zeigeAnzahl(g); },
      // after a reload of this tab: the phones send what they drew meanwhile
      verbunden: () => netz.senden("frage", { id: ICH }),
    });
    netz.melde({ rolle: "l", meta: meta() });
    netze.set(g, netz);
  }
  function starteNetz() {
    klassenNetz?.schliessen();
    for (const n of netze.values()) n.schliessen();
    netze.clear();
    listen.clear();
    klassenNetz = kanal(klassenKanal(klasse.pin), ICH, [], {});
    klassenNetz.melde({ rolle: "l", meta: meta() });
    for (let g = 1; g <= meta().gruppen; g++) oeffneGruppe(g);
  }
  function sendeMeta() {
    const m = meta();
    klassenNetz?.melde({ rolle: "l", meta: m });
    for (const [g, n] of netze) {
      if (g > m.gruppen) { n.schliessen(); netze.delete(g); listen.delete(g); continue; }
      n.melde({ rolle: "l", meta: m });
      n.senden("meta", { meta: m });
    }
    for (let g = 1; g <= m.gruppen; g++) oeffneGruppe(g);
  }
  function setzeMeta(teil, neuZeichnen = false) {
    klasse.meta = readMeta({ ...klasse.meta, ...teil });
    schreib(KEY, klasse);
    const { sperre, ...rest } = klasse.meta;
    schreib("pk.meta", rest);
    sendeMeta();
    if (neuZeichnen) zeichne();
    else { for (const t of thumbs.values()) t.neu(); praes?.flaeche.neu(); }
  }
  function geaendert(g) {
    merke(g);
    thumbs.get(g)?.neu();
    if (praes?.g === g) praes.flaeche.neu();
    const st = root.querySelector(`[data-pk-stand="${g}"]`);
    if (st) st.textContent = standText(g);
  }
  const standText = (g) => {
    const n = plakat(g).els.size;
    return n ? `${n} ${n === 1 ? "item" : "items"}` : "still empty";
  };
  function zeigeAnzahl(g) {
    const el = root.querySelector(`[data-pk-anzahl="${g}"]`);
    if (el) el.textContent = `👥 ${handysIn(listen.get(g))}`;
  }

  // ── Drawing the page ──────────────────────────────────────────────────────────────────
  const chip = (attr, wert, an, text) => `<button type="button" class="pk-chip" data-${attr}="${esc(wert)}" aria-pressed="${an}">${text}</button>`;
  function zeichne() {
    for (const t of thumbs.values()) t.destroy();
    thumbs.clear();
    const m = meta();
    root.innerHTML = `
      <div class="pk-lk-kopf">
        <h1 class="lq-title">Group poster</h1>
        <button type="button" class="pk-info-knopf" data-pk-info aria-expanded="false" aria-controls="pk-info"><span aria-hidden="true">ⓘ</span> How it works <span aria-hidden="true">▾</span></button>
      </div>
      <div class="pk-lk-info" id="pk-info" hidden>
        <ol>
          <li>Each group scans <b>its own</b> QR code (or opens <b>${esc(joinWo())}</b> with the code ${codeText()} and picks the group).</li>
          <li>Everyone in the group draws and writes on the same poster: pen, text, sticky notes. You see all posters live here.</li>
          <li>To present: <b>🔒 Pens down</b>, then show one poster large. Save it as a picture with ⬇.</li>
        </ol>
        <p>No account. The posters stay only in this browser (12 hours) and on the phones while the page is open.</p>
      </div>
      <section class="pk-lk-einst" aria-label="Settings">
        <div class="pk-zeile"><span class="pk-label">Groups</span>
          <span class="pk-stepper"><button type="button" class="pk-chip" data-pk-gruppen="-1" aria-label="One group fewer">−</button><b>${m.gruppen}</b><button type="button" class="pk-chip" data-pk-gruppen="1" aria-label="One group more">+</button></span>
        </div>
        <div class="pk-zeile"><span class="pk-label">Template</span>
          <span class="pk-chips" role="group" aria-label="Template">${VORLAGEN.map((v) => chip("pk-vorlage", v, m.vorlage === v, VORLAGEN_NAMEN[v])).join("")}</span>
        </div>
        <div class="pk-zeile"><label class="pk-label" for="pk-titel">Title</label>
          <input id="pk-titel" class="pk-eingabe" type="text" maxlength="${TITEL_MAX}" ${KL} value="${esc(m.titel)}" placeholder="${esc(course.title)}" />
        </div>
        <details class="pk-zeile pk-aufgabe" ${m.aufgabe ? "open" : ""}>
          <summary class="pk-label">Task on the phones</summary>
          <textarea id="pk-aufgabe" class="pk-eingabe" rows="3" maxlength="${AUFGABE_MAX}" ${KL} placeholder="${esc(course.task)}">${esc(m.aufgabe)}</textarea>
          <button type="button" class="pk-link" data-pk-beispiel>Use the example</button>
        </details>
      </section>
      <div class="pk-lk-leiste">
        <span class="pk-code">Code <b>${codeText()}</b> · ${esc(joinWo())}</span>
        <span class="pk-lk-knoepfe">
          <button type="button" class="lq-btn ${m.sperre ? "lq-btn--primary" : "lq-btn--ghost"}" data-pk-sperre aria-pressed="${m.sperre}">${m.sperre ? "🔓 Pens back" : "🔒 Pens down"}</button>
          <button type="button" class="lq-btn lq-btn--ghost" data-pk-drucken>🖨 Print QR cards</button>
          <button type="button" class="lq-btn lq-btn--ghost" data-pk-alle-png>⬇ All as pictures</button>
          <button type="button" class="lq-btn lq-btn--ghost" data-pk-neu>${neuSicher ? "Sure? Clear everything" : "New round"}</button>
        </span>
      </div>
      <div class="pk-lk-grid" data-n="${m.gruppen}">
        ${Array.from({ length: m.gruppen }, (_, i) => i + 1).map((g) => `
          <article class="pk-karte">
            <header class="pk-karte-kopf">
              <b>Group ${g}</b>
              <span data-pk-anzahl="${g}" title="Phones in this group">👥 ${handysIn(listen.get(g))}</span>
              <span class="pk-karte-stand" data-pk-stand="${g}">${standText(g)}</span>
            </header>
            <div class="pk-karte-inhalt">
              <button type="button" class="pk-karte-qr" data-pk-qr="${g}" aria-label="Show group ${g}'s QR code large"><img alt="" data-pk-qr-bild="${g}" /></button>
              <canvas class="pk-karte-bild" data-pk-thumb="${g}" aria-label="Group ${g}'s poster"></canvas>
            </div>
            <footer class="pk-karte-fuss">
              <button type="button" class="lq-btn lq-btn--primary" data-pk-praes="${g}">⛶ Present</button>
              <button type="button" class="lq-btn lq-btn--ghost" data-pk-png="${g}">⬇ Picture</button>
            </footer>
          </article>`).join("")}
      </div>
      <div class="pk-gross" data-pk-gross hidden></div>
      <div class="pk-praes" data-pk-praes-box hidden></div>
      <div class="pk-druck" aria-hidden="true"></div>`;
    binde();
    for (let g = 1; g <= m.gruppen; g++) {
      thumbs.set(g, createFlaeche({ canvas: root.querySelector(`[data-pk-thumb="${g}"]`), plakat: () => plakat(g), meta, still: true }));
      qrFuer(g).then((url) => { const img = root.querySelector(`[data-pk-qr-bild="${g}"]`); if (img) img.src = url; }).catch(() => {});
    }
  }
  async function qrFuer(g) {
    if (!qr.has(g)) qr.set(g, await QRCode.toDataURL(link(g), { margin: 1, width: 480, color: { dark: "#1f2a44", light: "#ffffff" } }));
    return qr.get(g);
  }

  function binde() {
    const $ = (s) => root.querySelector(s);
    const info = $("#pk-info"), infoKnopf = $("[data-pk-info]");
    const infoAuf = (an) => { info.hidden = !an; infoKnopf.setAttribute("aria-expanded", String(an)); schreib("pk.info", an); };
    infoAuf(lies("pk.info") ?? true);
    infoKnopf.addEventListener("click", () => infoAuf(info.hidden));
    root.querySelectorAll("[data-pk-gruppen]").forEach((b) => b.addEventListener("click", () => {
      const n = Math.max(GRUPPEN_MIN, Math.min(GRUPPEN_MAX, meta().gruppen + Number(b.dataset.pkGruppen)));
      if (n !== meta().gruppen) setzeMeta({ gruppen: n }, true);
    }));
    root.querySelectorAll("[data-pk-vorlage]").forEach((b) => b.addEventListener("click", () => {
      setzeMeta({ vorlage: b.dataset.pkVorlage });
      root.querySelectorAll("[data-pk-vorlage]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
    let titelT = 0;
    $("#pk-titel").addEventListener("input", (e) => { clearTimeout(titelT); titelT = setTimeout(() => setzeMeta({ titel: e.target.value }), 400); });
    let aufgabeT = 0;
    const aufgabe = $("#pk-aufgabe");
    aufgabe.addEventListener("input", () => { clearTimeout(aufgabeT); aufgabeT = setTimeout(() => setzeMeta({ aufgabe: aufgabe.value }), 500); });
    $("[data-pk-beispiel]").addEventListener("click", () => { aufgabe.value = course.task; setzeMeta({ aufgabe: course.task }); });
    $("[data-pk-sperre]").addEventListener("click", () => {
      setzeMeta({ sperre: !meta().sperre });
      const b = $("[data-pk-sperre]");
      const an = meta().sperre;
      b.textContent = an ? "🔓 Pens back" : "🔒 Pens down";
      b.setAttribute("aria-pressed", String(an));
      b.classList.toggle("lq-btn--primary", an); b.classList.toggle("lq-btn--ghost", !an);
      if (an) track("plakat_sperre", {});
    });
    $("[data-pk-neu]").addEventListener("click", () => {
      if (!neuSicher) { neuSicher = true; $("[data-pk-neu]").textContent = "Sure? Clear everything"; setTimeout(() => { neuSicher = false; const b = root.querySelector("[data-pk-neu]"); if (b) b.textContent = "New round"; }, 4000); return; }
      neuSicher = false;
      for (const n of netze.values()) n.senden("leeren", {});
      neueKlasse();
      starteNetz();
      zeichne();
    });
    $("[data-pk-drucken]").addEventListener("click", drucken);
    $("[data-pk-alle-png]").addEventListener("click", () => { for (let g = 1; g <= meta().gruppen; g++) ladeBild(g); });
    root.querySelectorAll("[data-pk-png]").forEach((b) => b.addEventListener("click", () => ladeBild(Number(b.dataset.pkPng))));
    root.querySelectorAll("[data-pk-praes]").forEach((b) => b.addEventListener("click", () => praesentiere(Number(b.dataset.pkPraes))));
    root.querySelectorAll("[data-pk-qr]").forEach((b) => b.addEventListener("click", () => grossQr(Number(b.dataset.pkQr))));
  }

  function ladeBild(g) {
    const a = document.createElement("a");
    a.href = alsPng(plakat(g), meta(), 1);
    a.download = `poster-group-${g}.png`;
    document.body.append(a);
    a.click();
    a.remove();
  }

  async function grossQr(g) {
    const box = root.querySelector("[data-pk-gross]");
    box.innerHTML = `<div class="pk-gross-karte" role="dialog" aria-label="QR code group ${g}">
      <p class="pk-gross-titel">Group ${g}</p>
      <img src="${await qrFuer(g)}" alt="QR code for group ${g}" />
      <p class="pk-gross-code">${esc(joinWo())} · Code <b>${codeText()}</b> · Group ${g}</p>
      <button type="button" class="lq-btn lq-btn--ghost" data-pk-zu>Close</button></div>`;
    box.hidden = false;
    const zu = () => { box.hidden = true; box.innerHTML = ""; removeEventListener("keydown", taste); };
    const taste = (e) => { if (e.key === "Escape") zu(); };
    addEventListener("keydown", taste);
    box.onclick = (e) => { if (e.target === box || e.target.closest("[data-pk-zu]")) zu(); };
  }

  function praesentiere(g) {
    const box = root.querySelector("[data-pk-praes-box]");
    const n = meta().gruppen;
    praes?.flaeche.destroy();
    box.innerHTML = `
      <div class="pk-praes-kopf">
        <button type="button" class="lq-btn lq-btn--ghost" data-pk-vor="-1" aria-label="Previous group">‹</button>
        <b>Group ${g} presents</b>
        <button type="button" class="lq-btn lq-btn--ghost" data-pk-vor="1" aria-label="Next group">›</button>
        <span class="pk-praes-rechts">
          <button type="button" class="lq-btn lq-btn--ghost" data-pk-voll>⛶ Full screen</button>
          <button type="button" class="lq-btn lq-btn--ghost" data-pk-praes-png>⬇ Picture</button>
          <button type="button" class="lq-btn lq-btn--ghost" data-pk-schliessen aria-label="Close">✕</button>
        </span>
      </div>
      <canvas class="pk-praes-bild" aria-label="Group ${g}'s poster"></canvas>`;
    box.hidden = false;
    document.documentElement.classList.add("pk-praes-offen");
    praes = { g, flaeche: createFlaeche({ canvas: box.querySelector("canvas"), plakat: () => plakat(g), meta, bearbeiten: false }) };
    const zu = () => {
      praes?.flaeche.destroy();
      praes = null;
      box.hidden = true;
      box.innerHTML = "";
      document.documentElement.classList.remove("pk-praes-offen");
      removeEventListener("keydown", taste);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
    const geh = (d) => { removeEventListener("keydown", taste); praesentiere(((g - 1 + d + n) % n) + 1); };
    const taste = (e) => {
      if (e.key === "Escape" && !document.fullscreenElement) zu();
      else if (e.key === "ArrowRight") geh(1);
      else if (e.key === "ArrowLeft") geh(-1);
    };
    addEventListener("keydown", taste);
    box.querySelectorAll("[data-pk-vor]").forEach((b) => b.addEventListener("click", () => geh(Number(b.dataset.pkVor))));
    box.querySelector("[data-pk-schliessen]").addEventListener("click", zu);
    box.querySelector("[data-pk-praes-png]").addEventListener("click", () => ladeBild(g));
    box.querySelector("[data-pk-voll]").addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else box.requestFullscreen?.().catch(() => {});
    });
    track("plakat_praesentieren", { gruppe: g });
  }

  async function drucken() {
    const box = root.querySelector(".pk-druck");
    const m = meta();
    const karten = [];
    for (let g = 1; g <= m.gruppen; g++) {
      karten.push(`<div class="pk-druck-karte"><p class="pk-druck-titel">Group ${g}</p><img src="${await qrFuer(g)}" alt="" />
        <p class="pk-druck-text" ${m.titel ? KL : ""}>${esc(m.titel || "Group poster")}</p>
        <p class="pk-druck-code">No scanner? ${esc(joinWo())} · Code ${codeText()} · Group ${g}</p></div>`);
    }
    box.innerHTML = karten.join("");
    document.documentElement.classList.add("pk-drucken");
    const weg = () => { document.documentElement.classList.remove("pk-drucken"); removeEventListener("afterprint", weg); };
    addEventListener("afterprint", weg);
    // the images are data URLs: ready at once, but give the layout a frame
    requestAnimationFrame(() => setTimeout(() => print(), 50));
  }

  if (!klasse) neueKlasse();
  starteNetz();
  zeichne();
}
