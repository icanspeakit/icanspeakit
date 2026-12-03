// A breakout-room game, the teacher's side (port of deutschacademy src/lib/breakout/lehrkraft.js):
// the course's printable-game page with ?class. Straight to the QR code: "Who assigns the rooms?"
// (this page = rooms by "learners per room", the video call = every phone taps its breakout-room
// number), the game's settings, one card per room with names, points and what is happening.
// The game plugs in through `lk` (lehrkraftSpiele.js). The class (PIN, rooms, assignment,
// settings) is kept in localStorage, so a reload continues.
//
// Not ported: upstream's 30-second film and Bruno pointing at it (film.js, brunoIntro.js); the
// page hands in its `qr` function (the course's qrcode library), as Draw and guess does.
import course from "virtual:icanspeak/course";
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { track } from "virtual:icanspeak/app/lib/track.js";
import {
  makePin, kleinsterRaum, raumNr, MAX_RAEUME, MIN_GRUPPE, MAX_GRUPPE, regelPlatz, regelText, neuAufteilen, startStatus,
} from "./klasse.js";
import { kanal } from "./netz.js";
import { KLASSEN_EVENTS, klassenKanal } from "./handy.js";
import { rangliste } from "./raum.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
/** t() escaped for HTML; `vars` are escaped too. */
export const te = (key, en, vars) => esc(t(key, en, vars));
const lies = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const schreib = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ALLEIN_MS = 60_000; // nobody plays alone: a single person in a room moves after a minute (this page assigns)
export const chip = (attr, wert, an, text) => `<button type="button" class="bo-chip" data-${attr}="${esc(wert)}" aria-pressed="${an}">${text}</button>`;

/**
 * lk: the game (lehrkraftSpiele.js); opts: { qr: (text) => Promise<svg>, handy: the phones' page
 * path with the base, zurueck: { href, text } back to the printable sheets }.
 */
export function mountLehrkraft(root, lk, { qr: qrSvg, handy, zurueck, extra = "" }) {
  const box = document.createElement("div");
  box.className = "bo-lk";
  root.replaceChildren(box);
  const P = lk.prefix;
  const KEY = `isk-${P}-${course.code}.lehrkraft`;
  const PK = (k) => `isk-${P}-${course.code}.${k}`;

  let klasse = lies(KEY);
  if (!klasse || !/^[1-9]\d{5}$/.test(klasse.pin) || !(Date.now() - (klasse.seit ?? 0) < 3 * 60 * 60 * 1000)) klasse = null;
  let netz = null;
  let da = []; // phones on the class channel: { rolle: "s", id, name, raum, at }
  const kurz = new Map(); // room → summary
  let umzug = null;
  let mehrOffen = false;
  let verbunden = false, jeVerbunden = false, nichtDa = false;
  const speichern = () => schreib(KEY, klasse);
  // extra: a switch the phones' page needs besides the PIN (Draw and guess: "class").
  const link = (r) => `${location.origin}${handy}?pin=${klasse.pin}${extra ? `&${extra}` : ""}${r ? `&room=${r}` : ""}`;
  const anzeigeLink = (r) => link(r).replace(/^https?:\/\//, "");
  const ohnePin = () => `${location.host}${handy}${extra ? `?${extra}` : ""}`;
  const codeText = () => `${klasse.pin.slice(0, 3)} ${klasse.pin.slice(3)}`;
  const hierIn = (r) => da.filter((p) => p.raum === r).map((p) => p.id);
  const nameVon = (id) => da.find((p) => p.id === id)?.name ?? [...kurz.values()].flatMap((k) => k.spieler).find((s) => s.id === id)?.name;
  /** What the game's teacher part (lk.ereignisse, lk.nachZeichnen) may see. */
  const lkApi = {
    box,
    get raeume() { return klasse?.raeume ?? 0; },
    get pin() { return klasse?.pin ?? ""; },
    kurz: (r) => kurz.get(r),
    raumKanal: (r) => `${klassenKanal(P, klasse.pin)}:${r}`,
    raumNr: (raw) => raumNr(raw, klasse?.raeume || undefined),
  };

  function neueKlasse() {
    const g = Number(lies(PK("groesse")));
    klasse = { pin: makePin(), seit: Date.now(), raeume: 0, map: {}, groesse: g >= MIN_GRUPPE && g <= MAX_GRUPPE ? g : 4, ankunft: {}, wartet: {}, einst: lk.liesEinst(lies(PK("einst")) ?? {}) };
    if (lies(PK("wahl")) === true) { klasse.wahl = true; klasse.raeume = Math.max(2, Number(lies(PK("zoomRaeume"))) || 3); }
    kurz.clear();
    speichern();
    starteNetz();
    zeichne();
    track(`${lk.trackName}_klasse_start`, { kurs: course.code });
  }

  // ── Assignment ────────────────────────────────────────────────────────────────────────
  const alleLaufen = () => {
    const besetzt = [...new Set(Object.values(klasse.map))].filter((r) => r >= 1 && r <= klasse.raeume);
    return besetzt.length > 0 && besetzt.every((r) => kurz.get(r)?.los);
  };
  function platzFuer(id) {
    if (!klasse || klasse.map[id] || klasse.wahl || klasse.wartet?.[id]) return false;
    if (alleLaufen()) { (klasse.wartet ??= {})[id] = Date.now(); speichern(); return false; }
    klasse.ankunft ??= {};
    klasse.ankunft[id] = Date.now();
    const res = regelPlatz({ map: klasse.map, raeume: klasse.raeume, groesse: klasse.groesse, ankunft: klasse.ankunft }, id);
    klasse.raeume = res.raeume;
    klasse.map[id] = res.map[id];
    if (res.umzuege.length) setzeUm(res.umzuege);
    return true;
  }
  function teileOffeneZu() {
    let neu = false;
    for (const p of da) if (!klasse.map[p.id] && platzFuer(p.id)) neu = true;
    return neu;
  }
  function sendeZuteilung() {
    if (!klasse) return;
    netz?.senden("zuteilung", {
      raeume: klasse.raeume, map: klasse.map, wahl: klasse.wahl === true, wartet: Object.keys(klasse.wartet ?? {}),
      groesse: klasse.groesse, einst: klasse.einst,
    });
  }
  function setzeUm(zuege) {
    for (const [id, r] of zuege) { klasse.map[id] = r; if (klasse.wartet) delete klasse.wartet[id]; }
    speichern();
    sendeZuteilung();
    zeichne();
  }
  function setzeWahl(an) {
    if (!!klasse.wahl === an) return;
    klasse.wahl = an;
    if (an) { klasse.raeume = Math.max(2, klasse.raeume || 0); klasse.wartet = {}; }
    else teileOffeneZu();
    schreib(PK("wahl"), an);
    speichern();
    sendeZuteilung();
    zeichne();
  }
  function setzeGroesse(d) {
    klasse.groesse = Math.max(MIN_GRUPPE, Math.min(MAX_GRUPPE, klasse.groesse + d));
    schreib(PK("groesse"), klasse.groesse);
    const offen = Array.from({ length: klasse.raeume }, (_, i) => i + 1).filter((r) => !kurz.get(r)?.los);
    const res = neuAufteilen({ map: klasse.map, raeume: klasse.raeume, groesse: klasse.groesse, ankunft: klasse.ankunft ?? {} }, offen);
    klasse.raeume = res.raeume;
    if (res.umzuege.length) setzeUm(res.umzuege);
    else { speichern(); sendeZuteilung(); zeichne(); }
  }
  function setzeZoomRaeume(d) {
    klasse.raeume = Math.max(1, Math.min(MAX_RAEUME, klasse.raeume + d));
    schreib(PK("zoomRaeume"), klasse.raeume);
    for (const [id, r] of Object.entries(klasse.map)) if (r > klasse.raeume) delete klasse.map[id];
    speichern();
    sendeZuteilung();
    zeichne();
  }
  function setzeEinst(teil) {
    klasse.einst = lk.liesEinst({ ...klasse.einst, ...teil });
    schreib(PK("einst"), klasse.einst);
    speichern();
    sendeZuteilung();
    zeichne();
  }
  const alleinSeit = new Map();
  function pruefeAllein() {
    if (!klasse || klasse.wahl || klasse.raeume < 2) { alleinSeit.clear(); return; }
    const jetzt = Date.now();
    for (let r = 1; r <= klasse.raeume; r++) {
      const hier = hierIn(r);
      if (hier.length !== 1) { alleinSeit.delete(r); continue; }
      if (!alleinSeit.has(r)) { alleinSeit.set(r, jetzt); continue; }
      if (jetzt - alleinSeit.get(r) < ALLEIN_MS) continue;
      const andere = Array.from({ length: klasse.raeume }, (_, i) => i + 1).filter((x) => x !== r && hierIn(x).length > 0);
      if (!andere.length) continue;
      alleinSeit.delete(r);
      setzeUm([[hier[0], andere.sort((a, b) => hierIn(a).length - hierIn(b).length || a - b)[0]]]);
    }
  }
  setInterval(pruefeAllein, 5000);

  function starteNetz() {
    netz?.schliessen();
    netz = kanal(klassenKanal(P, klasse.pin), "lehrkraft", KLASSEN_EVENTS, {
      status: (ok, s) => {
        verbunden = ok;
        if (ok) { jeVerbunden = true; nichtDa = false; } else if (!jeVerbunden && s === "CHANNEL_ERROR") nichtDa = true;
        zeichne();
      },
      verbunden: () => { sendeZuteilung(); netz.senden("frage", {}); },
      hallo: (p) => {
        if (typeof p.id === "string" && p.id.length <= 40 && platzFuer(p.id)) speichern();
        sendeZuteilung();
      },
      wunsch: (p) => {
        const r = raumNr(p.r, klasse.raeume);
        if (!r || typeof p.id !== "string" || p.id.length > 40) return;
        if (klasse.map[p.id] !== r) setzeUm([[p.id, r]]);
        else sendeZuteilung();
      },
      kurz: (p) => {
        const r = raumNr(p.r, klasse.raeume);
        const k = lk.liesKurz(p.kurz);
        if (!r || !k) return;
        const alt = kurz.get(r);
        if (alt && alt.v > k.v) return;
        kurz.set(r, k);
        zeichne();
      },
      presence: (liste) => {
        da = liste.filter((p) => p.rolle === "s" && typeof p.id === "string" && p.id.length <= 40)
          .map((p) => ({ ...p, raum: raumNr(p.raum, MAX_RAEUME) }));
        if (teileOffeneZu()) { speichern(); sendeZuteilung(); }
        zeichne();
      },
      // the game's own class events (Draw and guess: "skizze")
      ...Object.fromEntries(Object.entries(lk.ereignisse ?? {}).map(([ev, f]) => [ev, (p) => { if (klasse) f(p, lkApi); }])),
    });
    netz.melde({ rolle: "l", at: Date.now() });
  }

  function beenden() {
    lk.beenden?.();
    netz?.senden("ende", {});
    setTimeout(() => { netz?.schliessen(); netz = null; }, 600);
    schreib(KEY, null);
    klasse = null;
    box.innerHTML = `
      <div class="bo-k-ende">
        <h2 class="bo-h2">${te("bo.k.ended", "The class has ended")}</h2>
        <p class="ws-klein">${te("bo.k.ended.text", "Every phone got \"The game is over\".")}</p>
        <button type="button" class="zr-btn zr-btn--main" data-k-neu>${te("bo.k.new", "Open a new class")}</button>
        <p><a href="${esc(zurueck.href)}" class="ws-klein">← ${esc(zurueck.text)}</a></p>
      </div>`;
    box.querySelector("[data-k-neu]").addEventListener("click", neueKlasse);
  }

  // ── QR big (tap = full screen for the projector / screen sharing) ─────────────────────
  const qrCache = new Map();
  function qr(el, url) {
    if (!el) return;
    if (qrCache.has(url)) { el.innerHTML = qrCache.get(url); return; }
    Promise.resolve(qrSvg?.(url)).then((svg) => { if (!svg) return; qrCache.set(url, svg); el.innerHTML = svg; }).catch(() => {});
  }
  const qrGross = document.createElement("div");
  qrGross.className = "bo-qr-gross";
  qrGross.hidden = true;
  qrGross.setAttribute("role", "dialog");
  document.body.append(qrGross);
  function zeigeQrGross() {
    qrGross.setAttribute("aria-label", t("bo.k.qrBig", "Large QR code"));
    qrGross.innerHTML = `
      <div class="bo-qr-gross-karte">
        <div class="bo-qr-gross-code" data-k-qr-gross-bild></div>
        <p class="bo-qr-gross-titel">${te("bo.k.scan", "Scan and play")}</p>
        <p class="bo-qr-gross-link">${esc(anzeigeLink(0))}</p>
        <p class="bo-qr-gross-zeile">${te("bo.k.orCode", "or {url} · code {code}", { url: ohnePin(), code: codeText() })}</p>
        <p class="ws-klein">${te("bo.k.close", "Tap anywhere to close")}</p>
      </div>`;
    qr(qrGross.querySelector("[data-k-qr-gross-bild]"), link(0));
    qrGross.hidden = false;
  }
  const schliesseQrGross = () => { qrGross.hidden = true; };
  qrGross.addEventListener("click", schliesseQrGross);
  addEventListener("keydown", (e) => { if (e.key === "Escape") schliesseQrGross(); });

  // ── The class view ───────────────────────────────────────────────────────────────────
  let geplant = 0;
  function zeichne() { cancelAnimationFrame(geplant); geplant = requestAnimationFrame(zeichneJetzt); }
  let tippFokus = false;
  function zeichneJetzt() {
    if (!klasse) return;
    if (box.contains(document.activeElement) && document.activeElement.matches("textarea")) { tippFokus = true; return; }
    const lobby = da.filter((p) => !klasse.map[p.id]);
    const e = klasse.einst;
    const nameE = (id) => esc(nameVon(id) ?? "");
    const raumKarten = Array.from({ length: klasse.raeume || 0 }, (_, i) => {
      const r = i + 1;
      const k = kurz.get(r);
      const ids = Object.entries(klasse.map).filter(([id, x]) => x === r && (da.some((p) => p.id === id) || k?.spieler.some((y) => y.id === id))).map(([id]) => id);
      const namen = ids.map((id) => {
        const online = da.some((p) => p.id === id && p.raum === r);
        const pkt = k?.spieler.find((s) => s.id === id)?.punkte;
        const tausch = umzug && umzug !== id && klasse.map[umzug] && klasse.map[umzug] !== r;
        const cls = [online ? "" : "ws-offline", umzug === id ? "ws-gewaehlt" : "", tausch ? "ws-tausch" : ""].join(" ").trim();
        const marke = lk.marke?.(k, id) ?? "";
        return `<li${cls ? ` class="${cls}"` : ""}><button type="button" data-k-person="${esc(id)}" aria-pressed="${umzug === id}">${marke}<span class="ph-no-capture rr-mask" data-private>${esc(nameVon(id) ?? "…")}</span>${pkt ? ` <small>${pkt}</small>` : ""}</button></li>`;
      }).join("");
      const hierher = umzug && klasse.map[umzug] !== r ? `<button type="button" class="zr-btn zr-btn--main ws-hierher" data-k-hierher="${r}">${te("bo.k.here", "{name} here", { name: nameVon(umzug) ?? t("bo.k.person", "Person") })}</button>` : "";
      let status = te("bo.k.notStarted", "Not started yet");
      if (!ids.length) status = te("bo.k.empty", "Nobody in the room");
      else if (k) {
        if (k.phase === "warten") {
          const st = startStatus({ spieler: k.spieler, los: k.los, seit: k.seit }, klasse.groesse);
          status = st.bereit ? te("bo.k.startsSoon", "Starting in a moment") : `⏳ ${te(...st.grund)}`;
        } else if (k.phase === "ende" && !lk.endeEigen) {
          const erst = rangliste({ spieler: k.spieler })[0];
          status = `🏆 ${erst ? te("bo.k.doneLead", "Finished – in front: {name} ({n})", { name: erst.name, n: erst.punkte }) : te("bo.k.done", "Finished")}`;
        } else status = lk.status(k, nameE);
      }
      return `
        <article data-k-raum="${r}" class="ws-raum${umzug && klasse.map[umzug] === r ? " ws-raum--von" : ""}${hierher ? " ws-raum--ziel" : ""}">
          <header><span class="ws-raum-nr">${r}</span><b>${te("bo.room.n", "Room {r}", { r })}</b><span class="bo-zahl">${ids.length === 1 ? te("bo.k.one", "1 person") : te("bo.k.people", "{n} people", { n: ids.length })}</span></header>
          <ul class="ws-raum-namen">${namen || `<li class="ws-offline ws-leer">${te("bo.k.stillEmpty", "still empty")}</li>`}</ul>
          ${hierher}
          <div class="ws-raum-status"><p>${status}</p>${lk.karte?.(r, k) ?? ""}</div>
          <details class="ws-nach" data-k-nach="${r}">
            <summary>${te("bo.k.late", "Latecomers")}</summary>
            <div class="ws-nach-qr" data-k-qr="${r}"></div>
            <a href="${esc(link(r))}" target="_blank" rel="noopener" class="ws-klein">${esc(anzeigeLink(r))}</a>
          </details>
        </article>`;
    }).join("");
    const offeneNach = new Set([...box.querySelectorAll("details[open][data-k-nach]")].map((d) => d.dataset.kNach));
    const netzHinweis = nichtDa
      ? `<p class="zrp-state zrp-state--lock" role="status">${te("bo.k.offline", "Phones can't join on this site yet: the live connection is not switched on.")}</p>`
      : !verbunden ? `<p class="zrp-state" role="status">${te("bo.connecting", "Connecting …")}</p>` : "";
    box.innerHTML = `
      <p class="ws-klein"><a href="${esc(zurueck.href)}">← ${esc(zurueck.text)}</a></p>
      <h1 class="zr-title">${esc(lk.titel)} <small>${te("bo.k.inRooms", "in breakout rooms")}</small></h1>
      ${netzHinweis}
      <section class="bo-k-oben">
        <button type="button" class="bo-k-qr" data-k-qr-gross title="${te("bo.k.big.title", "Show it large (for the projector or screen sharing)")}">
          <span class="bo-lobby-qr" data-k-qr="0"></span>
          <span class="ws-klein">⤢ ${te("bo.k.big", "show large")}</span>
        </button>
        <div class="bo-k-info">
          <p class="bo-sogehts">${esc(lk.sogehts)}</p>
          <div class="bo-k-zeile">
            <span class="bo-k-label">${te("bo.k.who", "Who assigns the rooms?")}</span>
            <span class="bo-chips" role="radiogroup" aria-label="${te("bo.k.who", "Who assigns the rooms?")}">
              <button type="button" class="bo-chip" role="radio" aria-checked="${!klasse.wahl}" aria-pressed="${!klasse.wahl}" data-k-wer="seite" title="${te("bo.k.page.title", "This page puts everyone into rooms at random. Then build the same rooms in the video call.")}">${te("bo.k.page", "This page")}</button>
              <button type="button" class="bo-chip" role="radio" aria-checked="${!!klasse.wahl}" aria-pressed="${!!klasse.wahl}" data-k-wer="zoom" title="${te("bo.k.call.title", "Create the rooms in the video call. Everyone taps their room number on the phone.")}">${te("bo.k.call", "The video call")}</button>
            </span>
          </div>
          ${klasse.wahl ? `
          <div class="bo-k-zeile">
            <span class="bo-k-label">${te("bo.k.callRooms", "Rooms in the call")}</span>
            <span class="bo-stepper">
              <button type="button" data-k-zoom="-1" aria-label="${te("bo.k.roomLess", "one room fewer")}">−</button>
              <output>${klasse.raeume}</output>
              <button type="button" data-k-zoom="1" aria-label="${te("bo.k.roomMore", "one room more")}">+</button>
            </span>
          </div>
          <p class="ws-klein">${te("bo.k.call.hint", "Create and assign the rooms in the video call. On the phone, everyone taps their room number.")}</p>` : `
          <div class="bo-k-zeile">
            <span class="bo-k-label">${te("bo.k.perRoom", "Learners per room")}</span>
            <span class="bo-stepper">
              <button type="button" data-k-gruppe="-1" aria-label="${te("bo.k.less", "one learner fewer per room")}">−</button>
              <output>${klasse.groesse}</output>
              <button type="button" data-k-gruppe="1" aria-label="${te("bo.k.more", "one learner more per room")}">+</button>
            </span>
          </div>`}
          ${lk.einstHtml(e)}
          <p class="bo-k-status"><span class="bo-punkt" aria-hidden="true"></span>${te("bo.k.count", "{n} here · {r} rooms", { n: da.length, r: klasse.raeume || 0 })}</p>
          <p class="ws-klein">${te("bo.k.noScan", "Without scanning: {url} · code {code}", { url: ohnePin(), code: codeText() })}</p>
          <div class="bo-knoepfe">
            <button type="button" class="zr-btn" data-k-kopieren>${te("bo.k.copy", "Copy link")}</button>
          </div>
          <details class="bo-k-mehr" data-k-mehr${mehrOffen ? " open" : ""}>
            <summary>${te("bo.k.moreOptions", "More options")}</summary>
            ${lk.mehrHtml?.(e) ?? ""}
            ${klasse.wahl ? "" : `<p class="ws-klein">${te(...regelText(klasse.groesse))}</p>`}
            <button type="button" class="zr-btn zr-btn--quiet" data-k-ende>${te("bo.k.end", "End the class")}</button>
          </details>
        </div>
      </section>
      ${lobby.length && klasse.raeume ? `
        <section class="bo-k-wartet" aria-label="${te("bo.k.noRoom", "No room yet")}">
          <h3 class="bo-h3">⏳ ${te("bo.k.noRoom", "No room yet")} <span class="bo-zahl">${lobby.length}</span></h3>
          <p class="ws-klein">${klasse.wahl ? te("bo.k.noRoom.call", "They haven't tapped their room number yet. Tap a name, then \"here\" works too.") : te("bo.k.noRoom.page", "Came later, every room is already playing. Tap a name, then \"here\" – and send them to the same room in the video call.")}</p>
          <ul class="ws-raum-namen">${lobby.map((p) => `<li${umzug === p.id ? ' class="ws-gewaehlt"' : ""}><button type="button" data-k-person="${esc(p.id)}" aria-pressed="${umzug === p.id}"><span class="ph-no-capture rr-mask" data-private>${esc(p.name || "…")}</span></button></li>`).join("")}</ul>
          ${klasse.wahl ? "" : `<button type="button" class="zr-btn" data-k-auto-zu>${te("bo.k.auto", "Automatically into the smallest rooms")}</button>`}
        </section>` : ""}
      ${klasse.raeume ? `
        <div class="bo-raeume-kopf">
          <h3 class="bo-h3">${te("bo.k.rooms", "Rooms")}</h3>
          <p class="ws-klein">${umzug ? te("bo.k.moving", "Moving {name}: \"here\" at the new room – or tap a name in another room and the two swap.", { name: nameVon(umzug) ?? t("bo.k.person", "Person") }) : te("bo.k.tap", "Tap a name = move to another room.")}</p>
        </div>
        <div class="ws-raeume">${raumKarten}</div>` : `<p class="ws-klein">${te("bo.k.auto.rooms", "As soon as someone scans, the rooms appear by themselves.")}</p>`}`;

    qr(box.querySelector('[data-k-qr="0"]'), link(0));
    box.querySelectorAll("details[data-k-nach]").forEach((d) => {
      if (offeneNach.has(d.dataset.kNach)) { d.open = true; qr(d.querySelector("[data-k-qr]"), link(Number(d.dataset.kNach))); }
      d.addEventListener("toggle", () => { if (d.open) qr(d.querySelector("[data-k-qr]"), link(Number(d.dataset.kNach))); });
    });
    box.querySelector("[data-k-mehr]").addEventListener("toggle", (ev) => { mehrOffen = ev.target.open; });
    box.querySelector("[data-k-qr-gross]").addEventListener("click", zeigeQrGross);
    box.querySelectorAll("[data-k-wer]").forEach((b) => b.addEventListener("click", () => setzeWahl(b.dataset.kWer === "zoom")));
    box.querySelectorAll("[data-k-gruppe]").forEach((b) => b.addEventListener("click", () => setzeGroesse(Number(b.dataset.kGruppe))));
    box.querySelectorAll("[data-k-zoom]").forEach((b) => b.addEventListener("click", () => setzeZoomRaeume(Number(b.dataset.kZoom))));
    lk.bindEinst(box, e, setzeEinst);
    box.querySelectorAll("textarea").forEach((ta) => ta.addEventListener("blur", () => { if (tippFokus) { tippFokus = false; zeichne(); } }));
    box.querySelector("[data-k-kopieren]").addEventListener("click", async (ev) => {
      const b = ev.currentTarget;
      try { await navigator.clipboard.writeText(link(0)); b.textContent = t("bo.k.copied", "Copied ✓"); } catch { b.textContent = t("bo.k.copyHand", "Please select and copy"); }
      setTimeout(() => { b.textContent = t("bo.k.copy", "Copy link"); }, 2500);
    });
    let endeFrage = 0;
    box.querySelector("[data-k-ende]").addEventListener("click", (ev) => {
      if (Date.now() - endeFrage > 4000) { endeFrage = Date.now(); ev.currentTarget.textContent = t("bo.k.endSure", "Really end? Tap again"); return; }
      beenden();
    });
    box.querySelectorAll("[data-k-person]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.kPerson;
      if (umzug && umzug !== id && klasse.map[umzug] && klasse.map[id] && klasse.map[umzug] !== klasse.map[id]) {
        const a = umzug;
        umzug = null;
        setzeUm([[a, klasse.map[id]], [id, klasse.map[a]]]);
        return;
      }
      umzug = umzug === id ? null : id;
      zeichne();
    }));
    box.querySelectorAll("[data-k-hierher]").forEach((b) => b.addEventListener("click", () => {
      const r = raumNr(b.dataset.kHierher, klasse.raeume);
      if (!r || !umzug) return;
      const a = umzug;
      umzug = null;
      setzeUm([[a, r]]);
    }));
    box.querySelector("[data-k-auto-zu]")?.addEventListener("click", () => {
      const m = { ...klasse.map };
      const zuege = da.filter((p) => !klasse.map[p.id]).map((p) => { const r = kleinsterRaum(m, klasse.raeume, Math.random); m[p.id] = r; return [p.id, r]; });
      if (zuege.length) setzeUm(zuege);
    });
    lk.nachZeichnen?.(box, lkApi);
  }

  onUiText(() => zeichne());
  if (klasse) { klasse.einst = lk.liesEinst(klasse.einst ?? {}); starteNetz(); zeichne(); }
  else neueKlasse();
}
