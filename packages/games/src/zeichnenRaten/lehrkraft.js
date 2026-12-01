// Draw and guess, the teacher's side (port of deutschacademy src/lib/zeichnenRaten/lehrkraft.js,
// /lehrkraefte/zeichnen-raten).
//
// Default (as upstream): the free mode, an endless canvas on the projector, the class shouts.
// Nothing goes to phones, nothing is stored. With ?game the full game: setup + lobby (PIN, QR,
// names), the round (the drawing large, clock, blanks, wrong guesses), the solution (word with
// article and plural, who got it), the end (podium, the words of the game, print). The teacher's
// tab judges every guess; nothing is stored on a server, the running game lives in localStorage
// so a reload loses nothing. Everything that comes from the channel is untrusted and only ever
// set as text. UI text: zr.* keys (t()), course-language content marked with the course's lang.
//
// mountZeichnen(root, { data, qr, handy }): data = the course's word file (woerter.js),
// qr(text) → Promise<svg string> (the course page hands in its qrcode library), handy = the
// phones' page with the base (/english/games/draw-and-guess).
import course from "virtual:icanspeak/course";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { track } from "virtual:icanspeak/app/lib/track.js";
import { confettiShow } from "virtual:icanspeak/app/lib/liveQuiz/confetti.js";
import { isOn, sfx, victory, stopVictory, unlock } from "virtual:icanspeak/app/lib/liveQuiz/sound.js";
import {
  bildInStuecke, channelName, cleanName, GUESS_GAP_MS, GUESSES_PER_ROUND, leeresBild, luecken, makePin, PIN_RE, readArtikelAntwort,
  readBildStueck, readStrich, readTipp, readWahl, readWeg, stueckeSammler,
} from "./protocol.js";
import { artikelAbspalten, artikelNachtrag, geloest, hinweisFuer, laengeVon, pruefe, punkteFuer, zeichnerPunkte, PUNKTE } from "./raten.js";
import { dreiWoerter, fuerKanal, gruppenVon, mitArtikel, parseEigene, poolFuer } from "./woerter.js";
import { createBrett } from "./brett.js";
import { createLeinwand } from "./leinwand.js";
import { artikelKlasse, artSpan as artSpanFor, h, kursLang, MASK, maskCls, uhr, werkzeuge } from "./ui.js";

const KEY = `isk-zr-spiel-${course.code}`;
const EIGENE_KEY = `isk-zr-eigene-${course.code}`;
const KEEP_MS = 8 * 60 * 60 * 1000;
const WAHL_MS = 10000;

const fresh = () => ({
  pin: makePin(), phase: "lobby", runde: 0, spieler: {}, benutzt: [], verlauf: [], akt: null, zaehler: 0, letzter: -1, at: Date.now(),
  setup: { gruppen: [], modus: "rufen", zeit: 90, runden: 6, zeichnerArt: "ich", namenZeigen: true },
});
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && PIN_RE.test(s.pin) && Date.now() - s.at < KEEP_MS && s.setup) return { ...fresh(), ...s, setup: { ...fresh().setup, ...s.setup } };
  } catch {}
  return fresh();
}

export function mountZeichnen(root, { data = {}, qr = null, handy = "" } = {}) {
  // ?class: the class in breakout rooms (klasseLehrkraft.js, loaded only then).
  if (new URLSearchParams(location.search).has("class")) {
    import("./klasseLehrkraft.js").then((m) => m.mountKlasseLehrkraft(root, { data, qr, handy }));
    return;
  }
  const sprache = data.sprache ?? {};
  const artSpan = (a, w) => artSpanFor(sprache, a, w);
  const view = h("div", { class: "zr-view" });
  root.append(view);
  const setView = (...nodes) => view.replaceChildren(...nodes.filter(Boolean));

  // ── Free mode: zoom bar and Zen (leinwand.js) ─────────────────────────────────────────────
  let brett = null;
  /** − 100 % + and "Show all", in the corner of the canvas. */
  function ansichtLeiste() {
    const prozent = h("button", { type: "button", class: "zr-zoom-wert", title: t("zr.zoom.reset", "Back to 100 % (key 0)"), onclick: () => brett.ansichtZurueck() }, "100 %");
    const leiste = h("div", { class: "zr-zoom", role: "toolbar", "aria-label": t("zr.zoom", "View") },
      h("button", { type: "button", "aria-label": t("zr.zoom.out", "Zoom out"), title: t("zr.zoom.out", "Zoom out"), onclick: () => brett.zoomen(0.8) }, "−"),
      prozent,
      h("button", { type: "button", "aria-label": t("zr.zoom.in", "Zoom in"), title: t("zr.zoom.in", "Zoom in"), onclick: () => brett.zoomen(1.25) }, "+"),
      h("button", { type: "button", class: "zr-zoom-alles", title: t("zr.zoom.allTitle", "Show the whole drawing"), onclick: () => brett.allesZeigen() }, t("zr.zoom.all", "Show all")));
    brett.onAnsicht(({ zoom }) => { prozent.textContent = `${Math.round(zoom * 100)} %`; });
    return leiste;
  }
  /** In Zen: a way out that is always on screen (Esc works too). */
  const zenAusKnopf = () => h("button", { type: "button", class: "zr-zen-aus", title: t("zr.zen.offTitle", "End Zen (Esc)"), onclick: (e) => zenUmschalten(e.currentTarget.closest(".zr-board")) }, t("zr.zen.off", "✕ End Zen"));
  /** Zen: the canvas and its tools on the whole screen. The Fullscreen API where it exists, a fixed layer otherwise (iPhone Safari). */
  function zenUmschalten(board) {
    if (!board) return;
    const an = !(document.fullscreenElement === board || board.classList.contains("zr-zen"));
    if (an) {
      board.classList.add("zr-zen");
      document.documentElement.classList.add("zr-zen-an");
      board.requestFullscreen?.().catch(() => {});
    } else {
      board.classList.remove("zr-zen");
      document.documentElement.classList.remove("zr-zen-an");
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    }
    requestAnimationFrame(() => brett.redraw());
  }
  // Leaving fullscreen with Esc (the browser's own way out) ends Zen as well.
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement) return;
    document.querySelectorAll(".zr-zen").forEach((b) => b.classList.remove("zr-zen"));
    document.documentElement.classList.remove("zr-zen-an");
    requestAnimationFrame(() => brett?.redraw?.());
  });
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.fullscreenElement && document.querySelector(".zr-zen")) zenUmschalten(document.querySelector(".zr-zen"));
  });

  if (!new URLSearchParams(location.search).has("game")) {
    // An endless canvas (leinwand.js): nothing goes to phones, so no 4:3 frame – move the view,
    // zoom, and "Zen" for the whole screen.
    const canvas = h("canvas", { class: `zr-canvas zr-canvas--frei ${maskCls}`, ...MASK, role: "img", "aria-label": t("zr.free.canvas", "Drawing area: draw; move with the hand, the space bar or two fingers; zoom with Ctrl and the mouse wheel") });
    brett = createLeinwand({ canvas });
    root.classList.add("zr--frei");
    const board = h("div", { class: "zr-board zr-board--frei" }, canvas, ansichtLeiste(), zenAusKnopf());
    const tools = werkzeuge(brett);
    // The hand: moving the view without a key (touch screens, projector remotes).
    const hand = h("button", { type: "button", class: "zr-tool zr-tool--text", "aria-pressed": "false", title: t("zr.hand.title", "Move the view (also: hold the space bar, middle mouse button, two fingers)"), onclick: () => {
      brett.werkzeug = brett.werkzeug === "hand" ? "stift" : "hand";
      if (brett.werkzeug === "hand") tools.querySelectorAll(".zr-tool--farbe, .zr-tool--radierer").forEach((b) => b.setAttribute("aria-pressed", "false"));
      hand.setAttribute("aria-pressed", String(brett.werkzeug === "hand"));
    } }, t("zr.hand", "✋ Hand"));
    tools.addEventListener("click", (e) => { if (!hand.contains(e.target) && brett.werkzeug !== "hand") hand.setAttribute("aria-pressed", "false"); });
    const zen = h("button", { type: "button", class: "zr-tool zr-tool--text zr-tool--zen", title: t("zr.zen.title", "Zen: only the canvas, full screen (Esc ends it)"), onclick: () => zenUmschalten(board) }, t("zr.zen", "⛶ Zen"));
    tools.append(hand, zen);
    board.append(tools);
    setView(board);
    brett.redraw();
    return;
  }

  // ── The full game (?game) ───────────────────────────────────────────────────────────────
  root.classList.add("zr--spiel");
  let S = load();
  let eigeneText = "";
  try { eigeneText = localStorage.getItem(EIGENE_KEY) ?? ""; } catch {}
  let saveT = 0;
  const save = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { S.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 250);
  };
  let ch = null, connected = false, offline = false;
  let online = new Set();
  let synced = false;
  let screen = "";
  let peek = false; // show the word on the projector
  let joinOpen = false; // QR dropdown in the lobby
  let sammler = stueckeSammler();
  let refs = {};
  const druck = h("section", { class: "zr-druck" });
  document.body.append(druck);

  const akt = () => S.akt;
  const rest = () => (S.akt?.pause ? S.akt.restPause : Math.max(0, (S.akt?.bis ?? 0) - Date.now()));
  const zeichnerName = () => (S.akt?.zeichner === "host" ? t("zr.teacher", "Teacher") : S.spieler[S.akt?.zeichner]?.name ?? "");
  const spielerListe = () => Object.values(S.spieler).sort((a, b) => a.nr - b.nr);
  const onlineSpieler = () => spielerListe().filter((s) => online.has(s.id));
  const anzeigeName = (s) => (S.setup.namenZeigen ? s.name : t("zr.player", "Player {n}", { n: s.nr }));
  const wortText = (w) => mitArtikel(w.artikel, w.lemma);

  // ── Channel ────────────────────────────────────────────────────────────────────────────
  function raumPayload() {
    const a = S.akt;
    const w = a?.wort;
    const spielt = a && S.phase === "zeichnen";
    const hinweis = spielt && w ? hinweisFuer(rest(), S.setup.zeit * 1000, w) : { buchstabe: "", artikel: "" };
    const gast = onlineSpieler().filter((s) => s.id !== a?.zeichner);
    return {
      zr: true, modus: S.setup.modus, runde: S.runde, runden: S.setup.runden, phase: S.phase, zeichner: a?.zeichner ?? null, zeichnerName: zeichnerName(),
      rest: Math.round(rest()), zeit: S.setup.zeit, pause: !!a?.pause, laenge: spielt || S.phase === "aufloesung" ? laengeVon(w?.lemma ?? "") : [], hinweis,
      gerade: a ? Object.keys(a.geloest).length : 0, von: gast.length, namenZeigen: S.setup.namenZeigen, at: Date.now(),
    };
  }
  // Presence has a rate limit (Supabase: "Client presence rate limit exceeded" closes the
  // channel), so announcements are merged: at most one track + hello per second.
  let lastAnn = 0, annT = 0;
  const announce = () => {
    if (!ch || !connected) return;
    clearTimeout(annT);
    const wait = Math.max(0, lastAnn + 1000 - Date.now());
    annT = setTimeout(() => {
      if (!ch || !connected) return;
      lastAnn = Date.now();
      const p = raumPayload();
      ch.track({ role: "host", ...p });
      ch.send({ type: "broadcast", event: "hallo", payload: p });
    }, Math.max(wait, 150));
  };
  const sende = (event, payload) => ch && connected && ch.send({ type: "broadcast", event, payload });
  const sendeAn = (id, event, payload) => sende(event, { ...payload, an: id, runde: S.runde });

  let standT = 0;
  function standSenden() {
    clearTimeout(standT);
    standT = setTimeout(() => {
      const rows = spielerListe().map((s) => ({ id: s.id, name: anzeigeName(s), punkte: s.punkte, hat: !!S.akt?.geloest[s.id] }));
      sende("stand", { runde: S.runde, rows });
    }, 300);
  }
  function bildSenden() {
    if (!brett || !brett.bild?.striche.length) return;
    for (const st of bildInStuecke(brett.bild, S.runde)) sende("bild", { ...st, von: "host" });
  }
  let bildT = 0, snapT = 0;
  const bildSpaeter = () => { clearTimeout(bildT); bildT = setTimeout(bildSenden, 1200); };

  let retryT = 0, tries = 0, first = true;
  function connect() {
    clearTimeout(retryT);
    if (ch) { try { createBrowserSupabase().removeChannel(ch); } catch {} ch = null; }
    connected = false;
    const sb = createBrowserSupabase();
    const mine = ch = sb.channel(channelName(course.code, S.pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      const next = new Set();
      let neu = false;
      for (const [key, metas] of Object.entries(state)) {
        if (key === "host") continue;
        const m = metas[0] ?? {};
        const name = cleanName(m.name) || "?";
        next.add(key);
        if (!S.spieler[key]) { S.spieler[key] = { id: key, name, nr: ++S.zaehler, punkte: 0 }; neu = true; track("zr_join", { kurs: course.code }); }
        else if (S.spieler[key].name !== name) S.spieler[key].name = name;
      }
      if ([...next].some((k) => !online.has(k))) neu = true;
      online = next;
      synced = true;
      save();
      if (neu) { announce(); bildSpaeter(); }
      drawLive();
    });
    ch.on("broadcast", { event: "tipp" }, ({ payload }) => onTipp(readTipp(payload)));
    ch.on("broadcast", { event: "artikel" }, ({ payload }) => onArtikel(readArtikelAntwort(payload)));
    ch.on("broadcast", { event: "wahl" }, ({ payload }) => onWahl(readWahl(payload)));
    // The drawer's strokes: the teacher's tab holds a copy as a second source for late joiners.
    const fromDrawer = (p) => !!akt() && p?.runde === S.runde && p?.von === akt().zeichner && akt().zeichner !== "host";
    ch.on("broadcast", { event: "striche" }, ({ payload: p }) => { if (fromDrawer(p)) brett?.strich(readStrich(p)); });
    ch.on("broadcast", { event: "weg" }, ({ payload: p }) => { const w = readWeg(p); if (w && fromDrawer(p)) brett?.weg(w.s); });
    ch.on("broadcast", { event: "undo" }, ({ payload: p }) => { if (fromDrawer(p)) brett?.undo(); });
    ch.on("broadcast", { event: "leeren" }, ({ payload: p }) => { if (fromDrawer(p)) brett?.leeren(); });
    ch.on("broadcast", { event: "bild" }, ({ payload: p }) => {
      if (!fromDrawer(p)) return;
      const stk = readBildStueck(p);
      if (stk && stk.runde === S.runde && sammler.add(stk)) brett?.setBild(sammler.bild()); // the drawer's own snapshot is the truth
    });
    ch.subscribe((status) => {
      if (ch !== mine) return; // a channel connect() already replaced
      connected = status === "SUBSCRIBED";
      if (connected) {
        tries = 0;
        synced = false;
        if (offline) { offline = false; draw(); }
        announce();
        if (first) { first = false; track("zr_room_open", { kurs: course.code }); }
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        // The course sites run an offline stand-in until Realtime is switched on: say so in the
        // lobby. Rejoin after a dead spot, a bit later each time.
        if (!offline) { offline = true; if (S.phase === "lobby") draw(); }
        clearTimeout(retryT);
        tries += 1;
        retryT = setTimeout(connect, Math.min(10000, 800 * tries + Math.random() * 1500));
      }
      drawLive();
    });
  }
  addEventListener("online", () => { if (!connected) connect(); });

  // ── Game ───────────────────────────────────────────────────────────────────────────────
  const gruppen = gruppenVon(data);
  const pool = () => poolFuer(data, { gruppen: S.setup.gruppen, eigene: parseEigene(eigeneText, sprache) });

  function naechsterZeichner() {
    const art = S.setup.zeichnerArt;
    if (art === "ich") return "host";
    if (art === "waehle") return null;
    const da = onlineSpieler();
    if (!da.length) return null;
    if (art === "zufall") return da[Math.floor(Math.random() * da.length)].id;
    const order = spielerListe().map((s) => s.id);
    for (let i = 1; i <= order.length; i++) {
      const id = order[(S.letzter + i + order.length * 2) % order.length];
      if (online.has(id)) { S.letzter = order.indexOf(id); return id; }
    }
    return da[0].id;
  }

  function wahlStarten(zeichner) {
    const optionen = dreiWoerter(pool(), new Set(S.benutzt));
    S.akt = { zeichner, optionen, wort: null, wahlBis: Date.now() + WAHL_MS, bis: 0, pause: false, restPause: 0, geloest: {}, falsche: [], artikelFalsch: {}, tipps: {}, hint: 0, erraten: null, bildData: null };
    S.phase = "wahl";
    brett?.setBild?.(leeresBild());
    sammler = stueckeSammler();
    if (zeichner && zeichner !== "host") sendeAn(zeichner, "wort", { optionen: optionen.map(fuerKanal) });
    save();
    announce();
    draw();
  }
  function starten() {
    const [grund] = setupFehler();
    if (grund) return;
    unlock();
    stopVictory();
    S.runde += 1;
    wahlStarten(naechsterZeichner());
    track("zr_round", { kurs: course.code });
  }
  function zeichnerWaehlen(id) { S.akt.zeichner = id; S.akt.wahlBis = Date.now() + WAHL_MS; if (id !== "host") sendeAn(id, "wort", { optionen: S.akt.optionen.map(fuerKanal) }); save(); announce(); draw(); }

  function wortWaehlen(i) {
    const a = S.akt;
    const w = a?.optionen[i];
    if (!w || S.phase !== "wahl") return;
    a.wort = w;
    S.benutzt.push(w.id);
    a.bis = Date.now() + S.setup.zeit * 1000;
    a.pause = false;
    S.phase = "zeichnen";
    if (a.zeichner && a.zeichner !== "host") sendeAn(a.zeichner, "wort", { gewaehlt: { wort: w.lemma, artikel: w.artikel } });
    save();
    announce();
    draw();
  }
  const weitergeben = () => wahlStarten(S.setup.zeichnerArt === "waehle" ? null : naechsterZeichner());
  function onWahl(p) {
    const a = S.akt;
    if (!p || !a || S.phase !== "wahl" || p.runde !== S.runde || p.id !== a.zeichner) return;
    if (p.weiter) return weitergeben();
    if (p.wahl >= 0) wortWaehlen(p.wahl);
  }

  function onTipp(p) {
    const a = S.akt;
    if (!p || !a || S.phase !== "zeichnen" || a.pause || p.runde !== S.runde || S.setup.modus !== "tippen" || p.id === a.zeichner || !a.wort) return;
    const sp = S.spieler[p.id] ?? (S.spieler[p.id] = { id: p.id, name: p.name, nr: ++S.zaehler, punkte: 0 });
    const z = (a.tipps[p.id] ??= { n: 0, last: 0 });
    const now = Date.now();
    if (z.n >= GUESSES_PER_ROUND || now - z.last < GUESS_GAP_MS * 0.8) return;
    z.n += 1; z.last = now;
    if (a.geloest[p.id]) return sendeAn(p.id, "antwort", { art: "schon" });
    const art = pruefe(p.text, a.wort, sprache);
    if (geloest(art)) {
      const pt = punkteFuer(art, rest(), S.setup.zeit * 1000);
      a.geloest[p.id] = { art, punkte: pt.summe, zeit: now };
      sp.punkte += pt.summe;
      if (art === "falscher_artikel") {
        const g = artikelAbspalten(p.text, sprache).artikel;
        if (g) a.artikelFalsch[g] = (a.artikelFalsch[g] ?? 0) + 1;
      }
      sendeAn(p.id, "antwort", { art, punkte: pt.summe, gesamt: sp.punkte, wort: art === "falscher_artikel" ? "" : wortText(a.wort) });
      sfx("correct");
      standSenden();
      announce();
      if (onlineSpieler().filter((s) => s.id !== a.zeichner).every((s) => a.geloest[s.id])) { save(); return rundeBeenden("alle"); }
    } else {
      a.falsche.unshift({ id: p.id, text: p.text, art, at: now });
      a.falsche.length = Math.min(a.falsche.length, 40);
      sendeAn(p.id, "antwort", { art });
    }
    save();
    drawLive();
  }
  function onArtikel(p) {
    const a = S.akt;
    const g = p && a?.geloest[p.id];
    if (!g || p.runde !== S.runde || g.art !== "falscher_artikel" || g.nachtrag != null) return;
    const bonus = artikelNachtrag(p.artikel, a.wort);
    g.nachtrag = bonus;
    g.punkte += bonus;
    const sp = S.spieler[p.id];
    if (sp) sp.punkte += bonus;
    sendeAn(p.id, "antwort", { art: bonus ? "richtig_mit_artikel" : "richtig", punkte: g.punkte, gesamt: sp?.punkte ?? 0, wort: wortText(a.wort) });
    standSenden();
    save();
  }

  function rundeBeenden(grund) {
    const a = S.akt;
    if (!a || S.phase !== "zeichnen") return;
    const n = Object.keys(a.geloest).length;
    if (grund !== "uebersprungen" && a.zeichner && a.zeichner !== "host") {
      const pt = zeichnerPunkte(S.setup.modus, S.setup.modus === "rufen" ? (a.erraten ? 1 : 0) : n);
      const sp = S.spieler[a.zeichner];
      if (sp) sp.punkte += pt;
    }
    S.phase = "aufloesung";
    a.grund = grund;
    const w = a.wort;
    const loeser = Object.keys(a.geloest).map((id) => S.spieler[id]?.name).filter(Boolean);
    S.verlauf.push({
      runde: S.runde, lemma: w.lemma, artikel: w.artikel, plural: w.plural, zeichner: zeichnerName(), grund, geloest: loeser,
      bild: brett?.bild ? { striche: brett.bild.striche.map((s) => ({ ...s })) } : { striche: [] },
    });
    track("zr_solved", { n, kurs: course.code });
    sende("aufloesung", { runde: S.runde, wort: w.lemma, artikel: w.artikel, plural: w.plural, geloest: loeser });
    standSenden();
    save();
    announce();
    draw();
  }
  function rufenErraten(id) {
    const a = S.akt;
    if (!a || S.phase !== "zeichnen") return;
    a.erraten = id || "alle";
    if (id && S.spieler[id]) { S.spieler[id].punkte += PUNKTE.rufenName; a.geloest[id] = { art: "richtig", punkte: PUNKTE.rufenName }; }
    sfx("correct");
    rundeBeenden("erraten");
  }
  function pause() {
    const a = S.akt;
    if (!a || S.phase !== "zeichnen") return;
    if (a.pause) { a.bis = Date.now() + a.restPause; a.pause = false; } else { a.restPause = rest(); a.pause = true; }
    save(); announce(); draw();
  }
  function weiter() {
    if (S.runde >= S.setup.runden) return ende();
    starten();
  }
  function ende() {
    S.phase = "ende";
    standSenden();
    track("zr_end", { kurs: course.code });
    save();
    announce();
    draw();
    if (isOn()) victory();
    confettiShow({ duration: 6000 });
  }
  function neuesSpiel() {
    stopVictory();
    for (const s of Object.values(S.spieler)) s.punkte = 0;
    Object.assign(S, { phase: "lobby", runde: 0, benutzt: [], verlauf: [], akt: null, letzter: -1 });
    save(); announce(); draw();
  }

  // The loop: clock, hints, end of time, end of the choice time.
  function loop() {
    const a = S.akt;
    if (S.phase === "wahl" && a && a.zeichner && (synced || a.zeichner === "host") && Date.now() >= a.wahlBis) {
      if (a.zeichner === "host" || online.has(a.zeichner)) wortWaehlen(0);
      else weitergeben();
      return;
    }
    if (S.phase === "zeichnen" && a && !a.pause) {
      const r = rest();
      const f = r / (S.setup.zeit * 1000);
      const stufe = f <= 0.25 ? 2 : f <= 0.5 ? 1 : 0;
      if (stufe > (a.hint ?? 0)) { a.hint = stufe; save(); announce(); }
      if (r <= 0) return rundeBeenden("zeit");
    }
    drawLive();
  }
  setInterval(loop, 400);

  // ── Drawing board ──────────────────────────────────────────────────────────────────────
  function brettKarte() {
    const ich = S.akt?.zeichner === "host";
    if (!brett || brett.zeichnen !== ich) {
      brett?.destroy();
      const canvas = h("canvas", { class: `zr-canvas ${maskCls}`, ...MASK, role: "img", "aria-label": t("zr.canvas", "Drawing") });
      brett = createBrett({
        canvas, zeichnen: ich, onChange: (b) => {
          if (S.akt && (S.phase === "zeichnen" || S.phase === "wahl")) { S.akt.bildData = { striche: b.striche }; save(); }
          if (ich) { clearTimeout(snapT); snapT = setTimeout(bildSenden, 1500); } // heal lost batches
        },
        senden: (event, p) => sende(event, { ...p, von: "host", runde: S.runde }),
      });
      brett.zeichnen = ich;
      brett.canvas = canvas;
      // after a reload the drawing comes back from the stored game
      const bd = S.akt?.bildData;
      if (bd?.striche?.length) { const b = leeresBild(); for (const st of bd.striche) { b.striche.push({ ...st }); b.punkte += st.p.length; } brett.setBild(b); }
    }
    return h("div", { class: "zr-board zr-board--big" }, brett.canvas);
  }

  // ── Views ──────────────────────────────────────────────────────────────────────────────
  const btn = (text, fn, cls = "") => h("button", { type: "button", class: `zr-btn ${cls}`, onclick: fn }, text);
  const toggle = (text, on, fn) => h("button", { type: "button", class: "zr-btn zr-btn--toggle", "aria-pressed": String(on), onclick: fn }, text);
  const pinText = () => `${S.pin.slice(0, 3)} ${S.pin.slice(3)}`;
  function joinCard() {
    const link = `${location.origin}${handy}?pin=${S.pin}`;
    const qrBox = h("div", { class: "zr-qr", "aria-hidden": "true" });
    if (qr) qr(link).then((svg) => { qrBox.innerHTML = svg; }).catch(() => {});
    refs.namen = h("div", { class: "zr-names", "aria-live": "polite" });
    // Screen-only is the default: the QR code hides in a dropdown until phones are wanted.
    const offen = joinOpen || S.setup.zeichnerArt !== "ich" || S.setup.modus === "tippen" || onlineSpieler().length > 0;
    const det = h("details", { class: "zr-join zr-joinbox", open: offen || null },
      h("summary", {}, t("zr.join.summary", "Connect phones (optional): QR code and PIN")),
      offline ? h("p", { class: "zr-offline", role: "status" }, t("zr.offline.site", "Playing together on phones doesn't work on this site yet. You can still draw on the screen: “I draw on the screen” and “Shout”.")) : null,
      h("section", { class: "zr-top" },
        h("div", { class: "zr-joinrow" }, qrBox, h("div", {},
          h("p", { class: "zr-pinline" }, h("span", {}, t("zr.pin", "PIN")), " ", h("b", {}, pinText())),
          h("p", { class: "zr-small" }, t("zr.join.how", "On the phone: scan the code or open the link.")),
          btn(t("zr.copy", "Copy link"), async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(link); b.textContent = t("zr.copied", "Copied"); } catch {} }))),
        h("div", {}, h("p", { class: "zr-eyebrow" }, t("zr.who", "Who is here?")), refs.namen)));
    det.addEventListener("toggle", () => { joinOpen = det.open; });
    return det;
  }
  function drawNamen() {
    if (!refs.namen) return;
    const da = onlineSpieler();
    const sig = da.map((x) => x.id + x.name).join("|") + S.setup.namenZeigen;
    if (refs.namenSig === sig) return;
    refs.namenSig = sig;
    refs.namen.replaceChildren(da.length
      ? h("ul", { class: "zr-chips" }, ...da.map((s) => h("li", { class: `zr-chip ${maskCls}`, ...MASK }, anzeigeName(s))))
      : h("p", { class: "zr-empty" }, t("zr.nobody", "Nobody here yet. The class scans the code or opens the link.")));
    if (refs.los) { const [grund, ziel] = setupFehler(); setWaiting(refs.los, grund, ziel); }
  }
  /** [reason, what to mark] while the game cannot start yet, else [null]. */
  function setupFehler() {
    if (pool().length < 3) return [t("zr.why.words", "Choose at least three words: a word field or your own words."), ".zr-pool-info"];
    if (S.setup.zeichnerArt !== "ich" && onlineSpieler().length < 1) return [t("zr.why.phones", "Wait until the first phones are here."), ".zr-join"];
    return [null];
  }

  function drawLobby() {
    const set = S.setup;
    const chip = (text, on, fn) => toggle(text, on, () => { fn(); save(); draw(); });
    const eigeneArea = h("textarea", { class: "zr-in", rows: 4, maxlength: 2400, placeholder: data.beispiel ?? "", ...kursLang(), "aria-label": t("zr.own", "Your own words") });
    eigeneArea.value = eigeneText;
    const poolText = () => t("zr.poolCount", "{n} words in the game", { n: pool().length });
    refs.poolInfo = h("p", { class: "zr-small zr-pool-info", role: "status" }, poolText());
    eigeneArea.addEventListener("input", () => { eigeneText = eigeneArea.value; try { localStorage.setItem(EIGENE_KEY, eigeneText); } catch {} refs.poolInfo.textContent = poolText(); refs.namenSig = ""; drawNamen(); });
    const sel = (opts, val, fn, label) => h("select", { class: "zr-in", "aria-label": label, onchange: (e) => { fn(e.target.value); save(); drawNamen(); } },
      ...opts.map(([v, text]) => h("option", { value: String(v), selected: String(v) === String(val) }, text)));
    refs.los = h("button", { type: "button", class: "zr-btn zr-btn--main zr-los", onclick: starten }, t("zr.go", "Start"));
    { const [grund, ziel] = setupFehler(); setWaiting(refs.los, grund, ziel); }
    setView(joinCard(), h("section", { class: "zr-card", id: "zr-setup" },
      h("h2", { class: "zr-h2" }, t("zr.settings", "Settings")),
      h("p", { class: "zr-eyebrow" }, t("zr.fields", "Word field (none chosen = all)")),
      h("div", { class: "zr-row zr-row--tight" }, ...gruppen.map((g) => chip(t(`zr.g.${g.id}`, g.id), set.gruppen.includes(g.id), () => { set.gruppen = set.gruppen.includes(g.id) ? set.gruppen.filter((x) => x !== g.id) : [...set.gruppen, g.id]; }))),
      h("details", { class: "zr-eigene" }, h("summary", {}, t("zr.own.add", "Add your own words (optional)")),
        h("p", { class: "zr-small" }, sprache.artikel && Object.keys(sprache.artikel).length ? t("zr.own.hintArt", "One word per line, nouns with their article. They are added to the words above.") : t("zr.own.hint", "One word per line. They are added to the words above.")), eigeneArea,
        btn(t("zr.own.example", "Insert an example"), () => { eigeneArea.value = data.beispiel ?? ""; eigeneArea.dispatchEvent(new Event("input")); })),
      refs.poolInfo,
      h("div", { class: "zr-row" },
        h("label", { class: "zr-lab" }, t("zr.guessing", "Guessing"), sel([["rufen", t("zr.mode.shout", "Shout (out loud in class)")], ["tippen", t("zr.mode.type", "Type (on the phone)")]], set.modus, (v) => { set.modus = v; save(); draw(); }, t("zr.guessing", "Guessing"))),
        h("label", { class: "zr-lab" }, t("zr.time", "Time per round"), sel([60, 90, 120].map((n) => [n, t("zr.seconds", "{n} seconds", { n })]), set.zeit, (v) => { set.zeit = +v; }, t("zr.time", "Time per round"))),
        h("label", { class: "zr-lab" }, t("zr.rounds", "Rounds"), sel([3, 4, 5, 6, 8, 10, 12].map((n) => [n, String(n)]), set.runden, (v) => { set.runden = +v; }, t("zr.rounds", "Rounds"))),
        h("label", { class: "zr-lab" }, t("zr.drawer", "Who draws?"), sel([["ich", t("zr.drawer.me", "I draw on the screen")], ["reihum", t("zr.drawer.turns", "Taking turns (phones)")], ["zufall", t("zr.drawer.random", "At random (phones)")], ["waehle", t("zr.drawer.pick", "I choose (phones)")]], set.zeichnerArt, (v) => { set.zeichnerArt = v; save(); draw(); }, t("zr.drawer", "Who draws?")))),
      h("div", { class: "zr-row" }, refs.los, toggle(t("zr.names", "Show names"), set.namenZeigen, () => { set.namenZeigen = !set.namenZeigen; save(); draw(); }))));
    drawNamen();
  }

  function rundenKopf() {
    refs.uhr = h("div", { class: "zr-clock", role: "timer", "aria-live": "off" });
    refs.zaehler = h("p", { class: "zr-count", role: "status", "aria-live": "polite" });
    return h("header", { class: "zr-head" },
      h("p", { class: "zr-round" }, t("zr.round", "Round {n} of {total}", { n: S.runde, total: S.setup.runden }), h("span", { class: "zr-pin" }, ` · ${t("zr.pin", "PIN")} ${pinText()}`)),
      refs.uhr, refs.zaehler);
  }
  function drawWahl() {
    const a = S.akt;
    refs.wahlInfo = h("p", { class: "zr-wahl-t", role: "status" });
    const parts = [rundenKopf()];
    if (a.zeichner === null) {
      parts.push(h("div", { class: "zr-card" }, h("h2", { class: "zr-h2" }, t("zr.drawer", "Who draws?")),
        h("div", { class: "zr-row zr-row--tight" }, ...onlineSpieler().map((s) => h("button", { type: "button", class: `zr-btn ${maskCls}`, ...MASK, onclick: () => zeichnerWaehlen(s.id) }, anzeigeName(s))),
          btn(t("zr.iDraw", "I'll draw"), () => zeichnerWaehlen("host")))));
    } else if (a.zeichner === "host") {
      parts.push(h("div", { class: "zr-card" }, h("h2", { class: "zr-h2" }, t("zr.youDraw.choose", "You draw. Choose a word.")),
        h("p", { class: "zr-small" }, t("zr.youDraw.hide", "Everyone can see the screen: keep the words hidden until you choose.")),
        h("div", { class: "zrp-options" }, ...a.optionen.map((o, i) => h("button", { type: "button", class: "zrp-option", onclick: () => wortWaehlen(i) }, artSpan(o.artikel, o.lemma))))));
    } else {
      parts.push(h("div", { class: "zr-card zr-wahl" }, h("h2", { class: "zr-h2" }, t("zr.chooses", "{name} is choosing a word …", { name: S.spieler[a.zeichner]?.name ?? "?" })), refs.wahlInfo,
        h("div", { class: "zr-row zr-row--tight" }, btn(t("zr.pass", "Pass it on"), weitergeben), btn(t("zr.skip", "Skip the round"), () => { S.akt.wort = a.optionen[0]; S.phase = "zeichnen"; rundeBeenden("uebersprungen"); }, "zr-btn--quiet"))));
    }
    setView(...parts);
  }

  function drawRunde() {
    const a = S.akt;
    const ich = a.zeichner === "host";
    refs.strom = h("ul", { class: "zr-strom", "aria-label": t("zr.wrong", "Wrong guesses") });
    refs.blanks = h("p", { class: "zr-blanks", ...kursLang(), "aria-live": "off" });
    refs.hint = h("p", { class: "zr-hinweis" });
    refs.wort = h("p", { class: "zr-wort" });
    const bar = h("section", { class: "zr-bar", "aria-label": t("zr.controls", "Controls") },
      btn(a.pause ? t("zr.resume", "Go on") : t("zr.pause", "Pause"), pause),
      S.setup.modus === "rufen" ? btn(t("zr.guessed", "Guessed!"), () => { refs.erraten.hidden = !refs.erraten.hidden; }, "zr-btn--ok") : null,
      btn(t("zr.skip", "Skip the round"), () => rundeBeenden("uebersprungen"), "zr-btn--quiet"),
      toggle(t("zr.peek", "Show the word"), peek, () => { peek = !peek; draw(); }),
      toggle(t("zr.names", "Show names"), S.setup.namenZeigen, () => { S.setup.namenZeigen = !S.setup.namenZeigen; save(); draw(); }));
    refs.erraten = h("div", { class: "zr-card zr-erraten", hidden: "" }, h("p", { class: "zr-eyebrow" }, t("zr.whoGuessed", "Who guessed it?")),
      h("div", { class: "zr-row zr-row--tight" }, ...onlineSpieler().filter((s) => s.id !== a.zeichner).map((s) => h("button", { type: "button", class: `zr-btn ${maskCls}`, ...MASK, onclick: () => rufenErraten(s.id) }, anzeigeName(s))),
        btn(t("zr.nobodyInParticular", "Nobody in particular"), () => rufenErraten(null))));
    const side = h("aside", { class: "zr-side" }, refs.hint, refs.blanks, refs.wort, h("h2", { class: "zr-side-h" }, t("zr.wrong", "Wrong guesses")),
      S.setup.modus === "tippen" ? refs.strom : h("p", { class: "zr-small" }, t("zr.shoutHint", "The class shouts. Tap “Guessed!” once someone has said the word.")));
    setView(rundenKopf(), h("div", { class: "zr-stage" }, h("div", { class: "zr-stage-main" }, brettKarte(), ich ? werkzeuge(brett) : null), side), refs.erraten, bar);
    brett.redraw();
    drawLive();
  }

  function drawAufloesung() {
    const a = S.akt;
    const w = a.wort;
    const loeser = Object.keys(a.geloest).map((id) => S.spieler[id]?.name).filter(Boolean);
    const topArt = Object.entries(a.artikelFalsch ?? {}).sort((x, y) => y[1] - x[1])[0];
    const rows = spielerListe().sort((x, y) => y.punkte - x.punkte).slice(0, 10);
    const letzte = S.runde >= S.setup.runden;
    const von = onlineSpieler().filter((s) => s.id !== a.zeichner).length;
    setView(h("header", { class: "zr-head" }, h("p", { class: "zr-round" }, `${t("zr.round", "Round {n} of {total}", { n: S.runde, total: S.setup.runden })} · ${t("zr.solution", "Solution")}`)),
      h("div", { class: "zr-stage" }, h("div", { class: "zr-stage-main" }, brettKarte()),
        h("aside", { class: "zr-side zr-solution" },
          h("p", { class: "zr-solution-w" }, artSpan(w.artikel, w.lemma)),
          w.plural ? h("p", {}, `${t("zr.plural", "Plural")}: `, h("span", kursLang(), mitArtikel("", w.plural))) : null,
          h("p", { class: maskCls, ...MASK }, loeser.length
            ? `${t("zr.gotIt", "{n} of {total} got it", { n: loeser.length, total: von })}: ${loeser.map((n) => (S.setup.namenZeigen ? n : "•")).join(", ")}`
            : a.grund === "uebersprungen" ? t("zr.skipped", "Round skipped.") : t("zr.nobodyGot", "Nobody guessed it.")),
          topArt ? h("p", { class: "zr-small" }, `${t("zr.topWrongArticle", "Most common wrong article")}: `, h("b", kursLang(), topArt[0]), ` (${topArt[1]}×)`) : null,
          h("ol", { class: "zr-scores" }, ...rows.map((s, i) => h("li", {}, h("span", { class: "zr-rank" }, `${i + 1}.`), h("span", { class: `zr-name ${maskCls}`, ...MASK }, anzeigeName(s)), h("span", { class: "zr-pt" }, s.punkte)))))),
      h("section", { class: "zr-bar" }, btn(letzte ? t("zr.toEnd", "To the end") : t("zr.next", "Next round"), weiter, "zr-btn--main")));
    brett.redraw();
  }

  function drawEnde() {
    const rows = spielerListe().sort((a, b) => b.punkte - a.punkte);
    druckAufbauen();
    setView(h("header", { class: "zr-head" }, h("h2", { class: "zr-h2" }, t("zr.end", "Done!"))),
      rows.length ? h("ol", { class: "zr-scores zr-podium" }, ...rows.slice(0, 10).map((s, i) => h("li", { class: i < 3 ? `is-top is-top--${i + 1}` : "" }, h("span", { class: "zr-rank" }, i < 3 ? ["🥇", "🥈", "🥉"][i] : `${i + 1}.`), h("span", { class: `zr-name ${maskCls}`, ...MASK }, anzeigeName(s)), h("span", { class: "zr-pt" }, s.punkte)))) : null,
      h("section", { class: "zr-card zr-words" }, h("h2", { class: "zr-h2" }, t("zr.words", "Words of this game")),
        h("ul", { class: "zr-wordlist" }, ...S.verlauf.map((v) => h("li", {}, artSpan(v.artikel, v.lemma)))),
        h("div", { class: "zr-row zr-row--tight" }, btn(t("zr.print", "Print"), () => window.print()), btn(t("zr.newGame", "New game"), neuesSpiel, "zr-btn--main"))));
  }
  function druckAufbauen() {
    druck.replaceChildren(h("h1", {}, t("zr.printTitle", "Draw and guess: the words")), h("div", { class: "zr-print-grid" }, ...S.verlauf.map((v) => {
      const canvas = h("canvas", { class: "zr-print-canvas" });
      const b = createBrett({ canvas, zeichnen: false });
      const bild = leeresBild();
      for (const s of v.bild?.striche ?? []) { bild.striche.push({ ...s }); bild.punkte += s.p.length; }
      b.setBild(bild);
      return h("figure", {}, canvas, h("figcaption", kursLang(), `${mitArtikel(v.artikel, v.lemma)}${v.plural ? ` · ${v.plural}` : ""}`));
    })));
  }

  // The parts that move without rebuilding the page: clock, counter, blanks, stream.
  function drawLive() {
    drawNamen();
    const a = S.akt;
    if (refs.wahlInfo && a) refs.wahlInfo.textContent = t("zr.wahlInfo", "{n} s left, then the page takes the first word.", { n: Math.max(0, Math.ceil((a.wahlBis - Date.now()) / 1000)) });
    if (S.phase !== "zeichnen" || !a || !refs.uhr || !a.wort) return;
    refs.uhr.textContent = a.pause ? t("zr.pause", "Pause") : uhr(rest());
    refs.uhr.dataset.low = String(Math.ceil(rest() / 1000) <= 10);
    const von = onlineSpieler().filter((x) => x.id !== a.zeichner).length;
    refs.zaehler.textContent = S.setup.modus === "tippen" ? t("zr.gotIt", "{n} of {total} got it", { n: Object.keys(a.geloest).length, total: von }) : "";
    const hw = hinweisFuer(rest(), S.setup.zeit * 1000, a.wort);
    refs.blanks.textContent = luecken(laengeVon(a.wort.lemma), hw.buchstabe);
    refs.hint.replaceChildren(...(hw.artikel ? [h("span", { class: `zr-art ${artikelKlasse(sprache, hw.artikel)}`, ...kursLang() }, hw.artikel)] : []));
    refs.wort.replaceChildren(...(peek ? [artSpan(a.wort.artikel, a.wort.lemma)] : []));
    if (refs.strom) {
      refs.strom.replaceChildren(...a.falsche.slice(0, 12).map((f) => h("li", { class: `zr-fb zr-fb--${f.art}` },
        h("span", { class: `zr-fb-n ${maskCls}`, ...MASK }, S.spieler[f.id] ? anzeigeName(S.spieler[f.id]) : "?"),
        h("span", { class: `zr-fb-t ${maskCls}`, ...MASK, ...kursLang() }, f.text), f.art === "fast" ? h("span", { class: "zr-fast" }, t("zr.close", "close!")) : null)));
    }
  }

  function draw() {
    refs = {};
    if (S.phase !== screen) {
      const firstScreen = screen === "";
      screen = S.phase;
      view.classList.remove("zr-enter"); void view.offsetWidth; view.classList.add("zr-enter");
      // a new screen starts at its top (the setup is long, the round screen must not open scrolled down)
      if (!firstScreen) { view.style.scrollMarginTop = "84px"; view.scrollIntoView({ block: "start" }); }
    }
    if (S.phase === "lobby") drawLobby();
    else if (S.phase === "wahl") drawWahl();
    else if (S.phase === "zeichnen") drawRunde();
    else if (S.phase === "aufloesung") drawAufloesung();
    else drawEnde();
    drawLive();
  }

  onUiText(() => draw());
  draw();
  connect();
  addEventListener("pagehide", () => { try { S.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch {} });
}
