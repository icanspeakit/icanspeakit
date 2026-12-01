// Draw and guess in breakout rooms, the teacher's side (port of deutschacademy
// src/lib/zeichnenRaten/klasseLehrkraft.js, /lehrkraefte/zeichnen-raten?klasse): the game part
// for the breakout kit's teacher page (../breakout/lehrkraft.js does the QR code, "Who assigns
// the rooms?", the room cards, moving people, latecomers, ending the class). Here: the settings
// (word fields, time, how often everyone draws, own words), the status line of a room, the
// drawing in small on its card (the drawer's `skizze` on the class channel) and "watch" (the
// room's drawing live, the room channel read only).
//
// mountKlasseLehrkraft(root, { data, qr, handy }): from the course's teacher page with ?class
// (lehrkraft.js mountZeichnen). Not ported: the 30-second film and Bruno (klasseFilm.js).
import course from "virtual:icanspeak/course";
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { chip, esc, mountLehrkraft, te } from "../breakout/lehrkraft.js";
import { kanal } from "../breakout/netz.js";
import { neuerer } from "../breakout/raum.js";
import "../breakout/breakout.css";
import { BREITEN, createBrett, FARBEN } from "./brett.js";
import { luecken, readBildStueck, readStrich, readWeg, stueckeSammler } from "./protocol.js";
import { gruppenVon, mitArtikel, parseEigene } from "./woerter.js";
import * as K from "./klasse.js";

const RAUM_EVENTS = ["frage", "stand", "striche", "weg", "undo", "leeren", "bild"];
const zeile = (label, inhalt) => `<div class="bo-k-zeile"><span class="bo-k-label">${label}</span>${inhalt}</div>`;
const gruppe = (aria, html, radio = true) => `<span class="bo-chips" role="${radio ? "radiogroup" : "group"}" aria-label="${aria}">${html}</span>`;

export function zeichnenKlasseLehrkraft({ data = {} } = {}) {
  const sprache = data.sprache ?? {};
  const mitArtikeln = Object.keys(sprache.artikel ?? {}).length > 0;
  const felder = gruppenVon(data).map((g) => g.id);
  const skizzen = new Map(); // "pin:r" → { runde, striche }
  const wort = (a) => `<b lang="${esc(course.code)}">${esc(mitArtikel(a.artikel, a.wort))}</b>`;

  // ── Watching a room: its drawing live ─────────────────────────────────────────────────
  const zuschauBox = document.createElement("div");
  zuschauBox.className = "zrk-zuschauen";
  zuschauBox.hidden = true;
  zuschauBox.setAttribute("role", "dialog");
  document.body.append(zuschauBox);
  let zuschau = null; // { r, kanal, brett, stand, sammler }
  addEventListener("keydown", (e) => { if (e.key === "Escape") schliesseZuschauen(); });
  function zuschauen(api, r) {
    schliesseZuschauen();
    const canvas = document.createElement("canvas");
    canvas.className = "zr-canvas ph-no-capture rr-mask";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", t("zrk.k.drawingIn", "The drawing in room {r}", { r }));
    zuschauBox.innerHTML = `
      <div class="zrk-zuschauen-karte">
        <header><span class="ws-raum-nr">${r}</span><b>${te("bo.room.n", "Room {r}", { r })}</b><span data-z-info></span><button type="button" class="zr-btn zr-btn--quiet" data-z-zu>${te("zr.close", "Close")}</button></header>
        <div class="zr-board" data-z-board></div>
        <p class="zrk-luecken" data-z-luecken lang="${esc(course.code)}"></p>
        <ul class="zrk-falsche" data-z-falsche></ul>
      </div>`;
    zuschauBox.setAttribute("aria-label", t("zrk.k.watchRoom", "Watch room {r}", { r }));
    zuschauBox.querySelector("[data-z-board]").append(canvas);
    zuschauBox.querySelector("[data-z-zu]").addEventListener("click", schliesseZuschauen);
    zuschauBox.hidden = false;
    const brett = createBrett({ canvas });
    const z = { r, brett, stand: null, sammler: stueckeSammler() };
    const vomZeichner = (p) => !!z.stand && p?.von === z.stand.zeichner && p?.runde === z.stand.runde;
    z.kanal = kanal(api.raumKanal(r), `lk-${r}-${Math.random().toString(36).slice(2, 6)}`, RAUM_EVENTS, {
      verbunden: () => z.kanal.senden("frage", { id: "lehrkraft" }),
      stand: (p) => {
        const s = K.liesStand(p.stand);
        if (!s || neuerer(z.stand, s) !== s) return;
        if (z.stand && (s.runde !== z.stand.runde || (s.phase === "wahl" && z.stand.phase !== "wahl"))) { brett.leeren(); z.sammler = stueckeSammler(); }
        z.stand = s;
        zeigeZuschau();
      },
      striche: (p) => { if (vomZeichner(p)) brett.strich(readStrich(p)); },
      weg: (p) => { const w = readWeg(p); if (w && vomZeichner(p)) brett.weg(w.s); },
      undo: (p) => { if (vomZeichner(p)) brett.undo(); },
      leeren: (p) => { if (vomZeichner(p)) brett.leeren(); },
      bild: (p) => {
        if (!vomZeichner(p)) return;
        const stk = readBildStueck(p);
        if (stk && stk.runde === z.stand.runde && z.sammler.add(stk)) brett.setBild(z.sammler.bild());
      },
    });
    z.kanal.melde({ rolle: "l", at: Date.now() });
    zuschau = z;
    requestAnimationFrame(() => brett.redraw());
  }
  function zeigeZuschau() {
    const s = zuschau?.stand;
    if (!s) return;
    const zn = s.spieler.find((x) => x.id === s.zeichner)?.name ?? "";
    const info = s.phase === "zeichnen" ? t("zrk.draws", "{name} is drawing.", { name: zn })
      : s.phase === "wahl" ? t("zr.chooses", "{name} is choosing a word …", { name: zn })
      : s.phase === "aufloesung" ? (s.aufl?.wort ? t("zrk.k.was", "It was: {w}", { w: mitArtikel(s.aufl.artikel, s.aufl.wort) }) : t("zrk.k.roundOver", "Round over"))
      : s.phase === "ende" ? t("bo.k.done", "Finished") : t("bo.k.notStarted", "Not started yet");
    zuschauBox.querySelector("[data-z-info]").textContent = info;
    zuschauBox.querySelector("[data-z-luecken]").textContent = s.phase === "zeichnen" ? luecken(s.laenge, s.buchstabe) : "";
    zuschauBox.querySelector("[data-z-falsche]").innerHTML = s.falsche.map((f) => `<li class="ph-no-capture rr-mask" lang="${esc(course.code)}">${esc(f.t)}</li>`).join("");
  }
  function schliesseZuschauen() {
    if (!zuschau) return;
    zuschau.kanal.schliessen();
    zuschau.brett.destroy();
    zuschau = null;
    zuschauBox.hidden = true;
    zuschauBox.innerHTML = "";
  }

  /** The room's drawing in small on its card (only the current round; a new round = empty). */
  function maleSkizze(api, r) {
    const c = api.box.querySelector(`[data-k-mini="${r}"] canvas`);
    if (!c) return;
    const g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    const sk = skizzen.get(`${api.pin}:${r}`);
    const k = api.kurz(r);
    if (!sk || !k || sk.runde !== k.runde || k.phase === "wahl") return;
    const f = c.width / 1000;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const s of sk.striche) {
      g.strokeStyle = FARBEN[s.f] ?? FARBEN[0];
      g.fillStyle = g.strokeStyle;
      g.lineWidth = Math.max(2, (BREITEN[s.w] ?? 10) * f);
      if (s.p.length === 2) { g.beginPath(); g.arc(s.p[0] * f, s.p[1] * f, g.lineWidth / 2, 0, Math.PI * 2); g.fill(); continue; }
      g.beginPath();
      g.moveTo(s.p[0] * f, s.p[1] * f);
      for (let i = 2; i + 1 < s.p.length; i += 2) g.lineTo(s.p[i] * f, s.p[i + 1] * f);
      g.stroke();
    }
  }

  return {
    prefix: K.PREFIX,
    trackName: "zeichnen_raten",
    get titel() { return t("zr.title", "Draw and guess"); },
    get sogehts() { return t("zrk.k.how", "In every room one person draws at a time. Only their phone shows the word, the others guess on their phones."); },
    liesEinst: K.liesEinstellungen,
    liesKurz: K.liesKurz,
    einstHtml: (e) =>
      zeile(te("zr.fields", "Word field (none chosen = all)"), gruppe(te("zr.fields", "Word field (none chosen = all)"), felder.map((g) => chip("k-feld", g, e.gruppen.includes(g), te(`zr.g.${g}`, g))).join(""), false)) +
      zeile(te("bo.k.time", "Time"), gruppe(te("zr.time", "Time per round"), K.ZEITEN.map((z) => chip("k-zeit", z, e.zeit === z, `${z} s`)).join(""))) +
      zeile(te("zrk.k.each", "Everyone draws"), gruppe(te("zrk.k.each.aria", "How often does everyone draw?"), K.PRO_PERSON.map((n) => chip("k-pro", n, e.proPerson === n, `${n}×`)).join(""))),
    mehrHtml: (e) => `
      <label class="bo-k-label" for="zrk-eigene">${te("zr.own", "Your own words")} <small class="ws-klein">${mitArtikeln ? te("zr.own.hintArt", "One word per line, nouns with their article. They are added to the words above.") : te("zr.own.hint", "One word per line. They are added to the words above.")}</small></label>
      <textarea id="zrk-eigene" class="bo-eigene" rows="4" lang="${esc(course.code)}" spellcheck="false" placeholder="${esc(data.beispiel ?? "")}">${esc(e.eigene.map((w) => mitArtikel(w.artikel, w.wort)).join("\n"))}</textarea>`,
    bindEinst(box, e, setze) {
      box.querySelectorAll("[data-k-feld]").forEach((b) => b.addEventListener("click", () => {
        const g = b.dataset.kFeld;
        setze({ gruppen: e.gruppen.includes(g) ? e.gruppen.filter((x) => x !== g) : [...e.gruppen, g] });
      }));
      box.querySelectorAll("[data-k-zeit]").forEach((b) => b.addEventListener("click", () => setze({ zeit: Number(b.dataset.kZeit) })));
      box.querySelectorAll("[data-k-pro]").forEach((b) => b.addEventListener("click", () => setze({ proPerson: Number(b.dataset.kPro) })));
      const ta = box.querySelector("#zrk-eigene");
      ta?.addEventListener("change", () => setze({ eigene: parseEigene(ta.value, sprache).slice(0, K.EIGENE_MAX).map((w) => ({ wort: w.lemma, artikel: w.artikel })) }));
    },
    marke: (k, id) => (k && k.zeichner === id && (k.phase === "zeichnen" || k.phase === "wahl") ? "✏️ " : ""),
    status(k, name) {
      if (k.phase === "wahl") return te("zrk.k.choosing", "{name} is choosing a word · picture {n}", { name: name(k.zeichner), n: k.runde });
      if (k.phase === "zeichnen") return `✏️ ${te("zrk.k.drawing", "{name} is drawing · picture {n} · {g} got it", { name: name(k.zeichner), n: k.runde, g: k.geloest })}`;
      if (k.phase === "aufloesung") return k.aufl ? `${te("zrk.k.wasLabel", "It was:")} ${wort(k.aufl)}` : te("zrk.k.roundOver", "Round over");
      return "";
    },
    karte: (r, k) => (k && (k.phase === "zeichnen" || k.phase === "aufloesung" || k.phase === "wahl")
      ? `<button type="button" class="zrk-mini" data-k-mini="${r}" title="${te("zrk.k.watch", "Watch it large")}" aria-label="${te("zrk.k.watchRoom", "Watch room {r}", { r })}"><canvas width="400" height="300" class="ph-no-capture rr-mask"></canvas>${k.phase === "wahl" ? `<span>✏️ ${te("zrk.k.soon", "starting in a moment")}</span>` : ""}</button>`
      : ""),
    ereignisse: {
      skizze: (p, api) => {
        const r = api.raumNr(p.r);
        if (!r || !Number.isInteger(p.runde)) return;
        skizzen.set(`${api.pin}:${r}`, { runde: p.runde, striche: K.liesSkizze(p.striche) });
        maleSkizze(api, r);
      },
    },
    nachZeichnen(box, api) {
      box.querySelectorAll("[data-k-mini]").forEach((b) => {
        const r = Number(b.dataset.kMini);
        maleSkizze(api, r);
        b.addEventListener("click", () => zuschauen(api, r));
      });
    },
    beenden: () => { schliesseZuschauen(); skizzen.clear(); },
  };
}

export function mountKlasseLehrkraft(root, { data = {}, qr = null, handy = "" } = {}) {
  const zurueck = { href: location.pathname, get text() { return t("zrk.k.back", "Other way to play: on one screen"); } };
  mountLehrkraft(root, zeichnenKlasseLehrkraft({ data }), { qr, handy, zurueck, extra: "class" });
}
