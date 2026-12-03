// Draw and guess, the phone's side (port of deutschacademy src/lib/zeichnenRaten/schueler.js,
// /zeichnen-raten?pin=…). As the drawer: three words to choose from, then the board with the
// tools. As a guesser: the drawing live, the blanks and one input. The teacher's tab judges
// every guess and answers the one phone. Protocol: protocol.js. Without ?pin the page asks for
// the PIN (upstream sends the phone to /live, which this site does not have for this game).
//
// mountHandy(root, { data }): data = the course's word file (articles, special letters).
import course from "virtual:icanspeak/course";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { confetti } from "virtual:icanspeak/app/lib/liveQuiz/confetti.js";
import { sfx } from "virtual:icanspeak/app/lib/liveQuiz/sound.js";
import { drawAnimal } from "virtual:icanspeak/app/lib/liveQuiz/names.js";
import {
  absenderOk, bildInStuecke, channelName, cleanName, darfTippen, leeresBild, luecken, makeId, PIN_RE, pinFromInput, raumOfPresence, readAntwort,
  readAufloesung, readBildStueck, readRaum, readStand, readStrich, readWeg, readWoerter, stueckeSammler,
} from "./protocol.js";
import { createBrett } from "./brett.js";
import { mitArtikel } from "./woerter.js";
import { artikelKlasse, artSpan as artSpanFor, h, kursLang, MASK, maskCls, uhr, werkzeuge } from "./ui.js";

const NAME_KEY = "isk-zr-name";
const ID_KEY = "isk-zr-id";
const WAHL_S = 10;

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export function mountHandy(root, { data = {} } = {}) {
  const sprache = data.sprache ?? {};
  const artikelListe = Object.keys(sprache.artikel ?? {});
  const artSpan = (a, w) => artSpanFor(sprache, a, w);
  const view = h("div", { class: "zrp-view" });
  root.append(view);

  const pin = pinFromInput(new URLSearchParams(location.search).get("pin"));
  if (!PIN_RE.test(pin)) return pinFrage();

  let id = get(ID_KEY);
  if (!id) { id = makeId(); put(ID_KEY, id); }
  const KEY = `isk-zr:${course.code}:${pin}`;

  // Kept across reloads: the round, my drawing (when I draw), my word, what I solved.
  let L = { runde: -1, phase: "", bild: null, wort: null, geloest: false, gesamt: 0, tipps: { n: 0, last: 0 } };
  try { Object.assign(L, JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch {}
  const save = () => put(KEY, JSON.stringify({ runde: L.runde, phase: L.phase, bild: L.bild, wort: L.wort, geloest: L.geloest, gesamt: L.gesamt, tipps: L.tipps }));

  let name = cleanName(get(NAME_KEY));
  if (!name) { name = drawAnimal().name; put(NAME_KEY, name); }
  let nameForm = false;
  let raum = null;
  let bis = 0; // local end of the round / of the choice time
  let wahlBis = 0;
  let optionen = null;
  let aufl = null;
  let stand = null;
  let feedback = null; // { art, wort?, punkte? }
  let artikelFrage = false;
  let pause = false;
  let ch = null, subscribed = false, offline = false, retryT = 0, tries = 0, helloT = 0;
  let brett = null;
  let sammler = stueckeSammler();
  let tick = 0;
  let wortMsgs = [];
  // After a pause in drawing the drawer sends the whole picture once more: a lost batch heals.
  let snapT = 0;
  const snapSpaeter = () => { clearTimeout(snapT); snapT = setTimeout(bildSenden, 1500); };
  function applyWoerter() {
    let changed = false;
    for (const w of wortMsgs) {
      if (!raum || w.runde !== raum.runde) continue;
      if (w.optionen.length && !L.wort) { optionen = w.optionen; changed = true; }
      if (w.gewaehlt) { L.wort = w.gewaehlt; optionen = null; save(); changed = true; }
    }
    wortMsgs = wortMsgs.filter((w) => !raum || w.runde >= raum.runde);
    return changed;
  }

  // ── Channel ────────────────────────────────────────────────────────────────────────────
  const istZeichner = () => !!raum && raum.zeichner === id;
  function senden(event, payload) {
    if (!ch || !subscribed || !raum) return;
    ch.send({ type: "broadcast", event, payload: { ...payload, von: id, runde: raum.runde, id } });
  }
  function bildSenden() {
    if (!brett || !istZeichner()) return;
    for (const st of bildInStuecke(brett.bild, raum.runde)) senden("bild", st);
  }

  function neueRunde(r) {
    L = { runde: r.runde, phase: r.phase, bild: null, wort: null, geloest: false, gesamt: 0, tipps: { n: 0, last: 0 } };
    optionen = null; aufl = null; feedback = null; artikelFrage = false;
    brett?.setBild(leeresBild());
    sammler = stueckeSammler();
  }

  function setRaum(r) {
    if (!r) return;
    if (L.runde > r.runde && r.runde > 0) return; // an old announcement
    const alt = raum;
    // The same room announced again must not rebuild the page: under a drawing hand that would
    // tear the canvas out of the page and lose the stroke; under a typing hand the input focus.
    const sig = (x) => JSON.stringify([x.phase, x.runde, x.runden, x.zeichner, x.zeichnerName, x.pause, x.laenge, x.hinweis, x.modus]);
    const gleich = !!alt && sig(alt) === sig(r) && r.runde === L.runde;
    const neu = r.runde !== L.runde;
    if (neu) neueRunde(r);
    raum = r;
    const wechsel = !alt || alt.phase !== r.phase || alt.runde !== r.runde || alt.pause !== r.pause || alt.rest !== r.rest;
    if (wechsel) {
      bis = Date.now() + r.rest;
      pause = r.pause;
      if (r.phase !== "zeichnen") wahlBis = r.phase === "wahl" ? Date.now() + WAHL_S * 1000 : 0;
    }
    if (r.phase === "zeichnen" && L.phase !== "zeichnen") { feedback = null; L.geloest = false; L.tipps = { n: 0, last: 0 }; }
    if (r.phase === "aufloesung" && L.phase !== "aufloesung" && !L.geloest) sfx("wrong");
    L.phase = r.phase;
    applyWoerter();
    save();
    if (!gleich) draw();
    else zaehlerAktualisieren();
  }
  const zaehlerText = () => (raum?.von ? t("zr.gotIt", "{n} of {total} got it", { n: raum.gerade, total: raum.von }) : "");
  function zaehlerAktualisieren() { const c = document.getElementById("zrp-count"); if (c) c.textContent = zaehlerText(); }

  function connect() {
    clearTimeout(retryT);
    if (ch) { try { createBrowserSupabase().removeChannel(ch); } catch {} ch = null; }
    subscribed = false;
    const sb = createBrowserSupabase();
    const mine = (ch = sb.channel(channelName(course.code, pin), { config: { broadcast: { self: false }, presence: { key: id } } }));
    ch.on("broadcast", { event: "hallo" }, ({ payload: p }) => {
      const r = readRaum(p);
      if (r) { setRaum(r); clearTimeout(helloT); helloT = setTimeout(bildSenden, 200 + Math.random() * 600); }
    });
    ch.on("presence", { event: "sync" }, () => { const r = raumOfPresence(ch.presenceState()); if (r && (!raum || r.at > raum.at)) setRaum(r); });
    ch.on("broadcast", { event: "striche" }, ({ payload: p }) => { if (fremdOk(p)) brett?.strich(readStrich(p)); });
    ch.on("broadcast", { event: "weg" }, ({ payload: p }) => { const w = readWeg(p); if (w && fremdOk(p)) brett?.weg(w.s); });
    ch.on("broadcast", { event: "undo" }, ({ payload: p }) => { if (fremdOk(p)) brett?.undo(); });
    ch.on("broadcast", { event: "leeren" }, ({ payload: p }) => { if (fremdOk(p)) brett?.leeren(); });
    ch.on("broadcast", { event: "bild" }, ({ payload: p }) => {
      if (!fremdOk(p) || istZeichner()) return;
      const stk = readBildStueck(p);
      if (!stk || stk.runde !== raum.runde) return;
      // The drawer's own snapshot is the truth; the teacher's copy only fills in what is missing.
      if (sammler.add(stk)) {
        const b = sammler.bild();
        if (brett && (p.von !== "host" || b.punkte > brett.bild.punkte)) brett.setBild(b);
      }
    });
    ch.on("broadcast", { event: "wort" }, ({ payload: p }) => {
      const w = readWoerter(p);
      if (!w || w.an !== id) return;
      wortMsgs.push(w); // may arrive before the room announcement: kept until its round is here
      wortMsgs = wortMsgs.slice(-4);
      if (raum && applyWoerter()) draw();
    });
    ch.on("broadcast", { event: "antwort" }, ({ payload: p }) => onAntwort(readAntwort(p)));
    ch.on("broadcast", { event: "stand" }, ({ payload: p }) => { const s = readStand(p); if (s) { stand = s; if (raum?.phase === "aufloesung" || raum?.phase === "ende") draw(); } });
    ch.on("broadcast", { event: "aufloesung" }, ({ payload: p }) => { const a = readAufloesung(p); if (a && raum && a.runde === raum.runde) { aufl = a; draw(); } });
    ch.subscribe(async (status) => {
      if (ch !== mine) return;
      const war = subscribed;
      subscribed = status === "SUBSCRIBED";
      if (subscribed) {
        tries = 0;
        offline = false;
        await ch.track({ role: "student", name, at: Date.now() });
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        const warOffline = offline;
        if (status === "CHANNEL_ERROR") offline = true;
        clearTimeout(retryT);
        tries += 1;
        retryT = setTimeout(connect, Math.min(15000, 1000 * tries + Math.random() * 3000));
        if (offline !== warOffline) draw();
      }
      if (subscribed !== war) draw();
    });
  }
  /** Drawing messages count only from the drawer of this round (or the teacher's tab). */
  const fremdOk = (p) => !!raum && !istZeichner() && absenderOk(raum, p?.von) && p?.runde === raum.runde;
  addEventListener("online", () => { if (!subscribed) connect(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !subscribed) connect(); });

  function onAntwort(a) {
    if (!a || a.an !== id || !raum || a.runde !== raum.runde) return;
    L.gesamt = a.gesamt || L.gesamt;
    if (a.art === "falsch") { feedback = { art: "falsch" }; sfx("wrong"); }
    else if (a.art === "fast") feedback = { art: "fast" };
    else if (a.art === "schon") feedback = { art: "schon" };
    else {
      L.geloest = true;
      artikelFrage = a.art === "falscher_artikel" && artikelListe.length > 0;
      feedback = { art: a.art, wort: a.wort, punkte: a.punkte };
      if (!artikelFrage) { sfx("correct"); confetti({ count: 80 }); }
    }
    save();
    draw();
  }

  // ── Actions ────────────────────────────────────────────────────────────────────────────
  function wahlen(i) {
    if (!optionen?.[i]) return;
    ch?.send({ type: "broadcast", event: "wahl", payload: { id, runde: raum.runde, wahl: i } });
    L.wort = { wort: optionen[i].wort, artikel: optionen[i].artikel };
    optionen = null;
    save();
    draw();
  }
  function weitergeben() {
    ch?.send({ type: "broadcast", event: "wahl", payload: { id, runde: raum.runde, wahl: -1, weiter: true } });
    optionen = null;
    draw();
  }
  function tippen(text) {
    const now = Date.now();
    if (!darfTippen(L.tipps, now)) { feedback = { art: "langsam" }; draw(); return false; }
    L.tipps = { n: L.tipps.n + 1, last: now };
    save();
    ch?.send({ type: "broadcast", event: "tipp", payload: { id, name, runde: raum.runde, text } });
    return true;
  }
  function artikelWahl(a) {
    ch?.send({ type: "broadcast", event: "artikel", payload: { id, runde: raum.runde, artikel: a } });
    artikelFrage = false;
    feedback = { art: "artikel_gesendet" };
    draw();
  }

  // ── View ───────────────────────────────────────────────────────────────────────────────
  const sek = (until) => Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const uhrText = () => uhr(bis - Date.now());

  function kopf() {
    return h("p", { class: "zrp-who" },
      h("span", {}, t("zr.you", "You are:"), " ", h("b", { class: maskCls, ...MASK }, name)),
      h("button", { type: "button", class: "zrp-link", onclick: () => { nameForm = true; draw(); } }, t("zr.name.change", "Change name")));
  }
  const titel = () => h("h1", { class: "zr-title" }, t("zr.title", "Draw and guess"));
  const runde = () => (raum.runde ? t("zr.round", "Round {n} of {total}", { n: raum.runde, total: raum.runden }) : "");
  function brettKarte(zeichnen) {
    // One canvas for the whole page life, re-attached when the view is rebuilt.
    if (!brett || brett.zeichnen !== zeichnen) {
      brett?.destroy();
      const canvas = h("canvas", { class: `zr-canvas ${maskCls}`, ...MASK, "aria-label": t("zr.canvas", "Drawing"), role: "img" });
      brett = createBrett({ canvas, zeichnen, senden, onChange: (b) => { if (zeichnen) { L.bild = b; save(); snapSpaeter(); } } });
      brett.zeichnen = zeichnen;
      brett.canvas = canvas;
      if (zeichnen && L.bild?.striche) brett.setBild(L.bild);
    }
    return h("div", { class: "zr-board" }, brett.canvas);
  }

  function standListe() {
    const rows = (stand?.rows ?? []).slice().sort((a, b) => b.punkte - a.punkte);
    const mine = rows.findIndex((r) => r.id === id);
    if (!rows.length) return { el: null, rows, mine };
    const top = rows.slice(0, 5);
    const eigene = mine >= 5 ? rows[mine] : null;
    const line = (r, i) => h("li", { class: r.id === id ? "is-me" : "" }, h("span", { class: "zr-rank" }, `${i + 1}.`), h("span", { class: `zr-name ${maskCls}`, ...MASK }, r.name), h("span", { class: "zr-pt" }, r.punkte));
    return { el: h("ol", { class: "zr-scores zrp-board" }, ...top.map(line), eigene ? line(eigene, mine) : null), rows, mine };
  }

  function draw() {
    clearInterval(tick);
    if (nameForm) return drawName();
    const parts = [kopf()];
    if (offline) parts.push(h("p", { class: "zrp-state zrp-state--lock", role: "status" }, t("zr.offline.phone", "Playing together doesn't work on this site yet.")));
    if (!raum) {
      parts.push(titel(), h("p", { class: "zrp-state", role: "status" }, subscribed ? t("zr.wait", "Waiting for the teacher …") : t("zr.connecting", "Connecting …")));
      view.replaceChildren(...parts);
      return;
    }
    if (!subscribed && !offline) parts.push(h("p", { class: "zrp-state zrp-state--lock", role: "status" }, t("zr.reconnect", "No connection. Trying again.")));
    const zeichner = istZeichner();
    const ph = raum.phase;

    if (ph === "lobby") {
      parts.push(titel(), h("p", { class: "zrp-state", role: "status" }, t("zr.lobby", "You're in. It starts in a moment.")));
    } else if (ph === "wahl") {
      parts.push(h("p", { class: "zrp-round" }, runde()));
      if (zeichner) {
        parts.push(h("h1", { class: "zr-title" }, t("zr.youDraw", "You draw!")));
        if (optionen) {
          parts.push(h("p", { class: "zrp-lead" }, t("zr.choose", "Choose a word.")), h("p", { class: "zrp-time", id: "zrp-wahl" }, `${sek(wahlBis)} s`),
            h("div", { class: "zrp-options" }, ...optionen.map((o, i) => h("button", { type: "button", class: "zrp-option", onclick: () => wahlen(i) },
              artSpan(o.artikel, o.wort), o.en ? h("small", { lang: "en" }, o.en) : null))),
            h("button", { type: "button", class: "zrp-link", onclick: weitergeben }, t("zr.pass", "Pass it on")));
          tick = setInterval(() => { const e = document.getElementById("zrp-wahl"); if (e) e.textContent = `${sek(wahlBis)} s`; }, 500);
        } else parts.push(h("p", { class: "zrp-state", role: "status" }, t("zr.wait.words", "The words are coming …")));
      } else {
        parts.push(h("p", { class: "zrp-state", role: "status" }, t("zr.chooses", "{name} is choosing a word …", { name: raum.zeichnerName || "?" })));
      }
    } else if (ph === "zeichnen") {
      parts.push(h("div", { class: "zrp-head" }, h("span", { class: "zrp-round" }, runde()), h("span", { class: "zrp-clock", id: "zrp-clock", role: "timer" }, uhrText())));
      if (zeichner) {
        const w = L.wort;
        parts.push(h("p", { class: "zrp-word" }, t("zr.drawWord", "Draw:"), " ", w ? artSpan(w.artikel, w.wort) : "…"),
          h("p", { class: "zrp-rule" }, t("zr.rule", "No letters, no numbers.")), brettKarte(true), werkzeuge(brett));
      } else {
        parts.push(brettKarte(false), h("p", { class: "zrp-blanks", ...kursLang(), "aria-label": t("zr.blanks", "The word has {n} letters", { n: raum.laenge.reduce((a, b) => a + b, 0) }) }, luecken(raum.laenge, raum.hinweis.buchstabe)),
          raum.hinweis.artikel ? h("p", { class: "zrp-hint" }, t("zr.hint.article", "The article:"), " ", h("span", { class: `zr-art ${artikelKlasse(sprache, raum.hinweis.artikel)}`, ...kursLang() }, raum.hinweis.artikel)) : null,
          h("p", { class: "zrp-count", id: "zrp-count", "aria-live": "polite" }, zaehlerText()));
        if (raum.modus === "rufen") parts.push(h("p", { class: "zrp-shout" }, t("zr.shout", "Shout the word!")));
        else parts.push(rateBox());
      }
      if (pause) parts.push(h("p", { class: "zrp-state", role: "status" }, t("zr.pause", "Pause")));
      tick = setInterval(() => { const e = document.getElementById("zrp-clock"); if (e && !pause) e.textContent = uhrText(); }, 500);
    } else if (ph === "aufloesung") {
      parts.push(h("p", { class: "zrp-round" }, runde()), brettKarte(zeichner));
      if (aufl) {
        parts.push(h("div", { class: "zrp-solution" }, h("p", { class: "zrp-solution-word" }, artSpan(aufl.artikel, aufl.wort)),
          aufl.plural ? h("p", { class: "zrp-solution-plural" }, `${t("zr.plural", "Plural")}: `, h("span", kursLang(), aufl.plural)) : null));
      }
      if (!zeichner) parts.push(h("p", { class: "zrp-state", role: "status" }, L.geloest ? t("zr.youGot", "You got it!") : t("zr.youNot", "Not this time.")));
      const s = standListe();
      if (s.el) parts.push(s.el);
    } else if (ph === "ende") {
      parts.push(h("h1", { class: "zr-title" }, t("zr.end", "Done!")));
      const s = standListe();
      if (s.mine >= 0) parts.push(h("p", { class: "zrp-lead" }, t("zr.place", "You came {n}.", { n: s.mine + 1 })));
      if (s.el) parts.push(s.el);
      if (s.mine === 0 && s.rows.length > 1) confetti({ count: 160 });
    }
    view.replaceChildren(...parts.filter(Boolean));
    // the canvas needs its size once it sits in the page again
    brett?.redraw();
  }

  function rateBox() {
    if (L.geloest && !artikelFrage) {
      return h("div", { class: "zrp-done", role: "status" }, h("b", {}, feedback?.wort ? `${t("zr.right", "Right:")} ` : t("zr.rightShort", "Right!")),
        feedback?.wort ? h("b", kursLang(), feedback.wort) : null,
        feedback?.punkte ? h("span", {}, ` +${feedback.punkte}`) : null, h("p", {}, t("zr.waitOthers", "You've got it. Wait for the others.")));
    }
    if (artikelFrage) {
      return h("div", { class: "zrp-article", role: "group", "aria-label": t("zr.which", "Which article?") },
        h("p", {}, h("b", {}, t("zr.rightWhich", "Right! Which article?"))),
        h("div", { class: "zrp-art-row" }, ...artikelListe.map((a) => h("button", { type: "button", class: `zrp-art-btn ${artikelKlasse(sprache, a)}`, ...kursLang(), onclick: () => artikelWahl(a) }, a))));
    }
    const input = h("input", {
      class: `zrp-input ${maskCls}`, ...MASK, type: "text", ...kursLang(), maxlength: "40", autocomplete: "off", autocorrect: "off", autocapitalize: "off", spellcheck: "false",
      enterkeyhint: "send", "aria-label": t("zr.guess.label", "Your guess"), placeholder: artikelListe.length ? t("zr.guess.phArt", "What is it? (with the article)") : t("zr.guess.ph", "What is it?"),
    });
    const go = h("button", { type: "submit", class: "zr-btn zr-btn--main zrp-go" }, t("zr.guess.go", "Guess"));
    const check = () => setWaiting(go, input.value.trim() ? null : t("zr.guess.first", "Type your word first."), ".zrp-input");
    input.addEventListener("input", check);
    const fb = feedbackText();
    const tasten = Array.isArray(sprache.tasten) ? sprache.tasten.slice(0, 8) : [];
    const form = h("form", { class: "zrp-guess", onsubmit: (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      if (tippen(text)) { input.value = ""; feedback = null; check(); }
      else draw();
      input.focus({ preventScroll: true });
    } },
      h("div", { class: "zrp-guess-row" }, input, go),
      tasten.length ? h("div", { class: "zrp-keys", role: "group", "aria-label": t("zr.keys", "Special letters") }, ...tasten.map((k) => h("button", { type: "button", class: "zrp-key", tabindex: "-1", ...kursLang(), onpointerdown: (e) => e.preventDefault(), onclick: () => { const a = input.selectionStart ?? input.value.length; input.setRangeText(k, a, input.selectionEnd ?? a, "end"); input.dispatchEvent(new Event("input")); input.focus({ preventScroll: true }); } }, k))) : null,
      fb ? h("p", { class: `zrp-fb zrp-fb--${feedback.art}`, role: "status" }, fb) : h("p", { class: "zrp-fb", role: "status" }));
    check();
    return form;
  }
  function feedbackText() {
    if (!feedback) return "";
    return {
      falsch: t("zr.fb.wrong", "No. Try again."), fast: t("zr.fb.close", "Close!"), schon: t("zr.fb.already", "You've already got it."),
      langsam: t("zr.fb.slow", "One moment. You're typing too fast."), artikel_gesendet: t("zr.fb.thanks", "Thanks!"),
    }[feedback.art] ?? "";
  }

  function drawName() {
    const input = h("input", { class: "zr-in", id: "zrp-name", type: "text", maxlength: "16", autocomplete: "nickname", enterkeyhint: "go", value: name });
    const go = h("button", { type: "submit", class: "zr-btn zr-btn--main" }, t("zr.name.go", "Continue"));
    const check = () => setWaiting(go, input.value.trim() ? null : t("zr.name.first", "Type your name first."), "#zrp-name");
    input.addEventListener("input", check);
    view.replaceChildren(h("form", { class: "zrp-name", onsubmit: (e) => {
      e.preventDefault();
      const n = cleanName(input.value);
      if (!n) return;
      name = n; put(NAME_KEY, n); nameForm = false;
      ch?.track({ role: "student", name, at: Date.now() });
      draw();
    } }, titel(), h("label", { for: "zrp-name" }, t("zr.name.label", "Your name")), input, go,
      h("button", { type: "button", class: "zr-btn", onclick: () => { nameForm = false; draw(); } }, t("zr.name.cancel", "Cancel"))));
    check();
    input.focus();
  }

  // The on-screen keyboard must not cover board and input.
  const vv = window.visualViewport;
  const kb = () => {
    const gap = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
    document.documentElement.style.setProperty("--zr-kb", `${Math.round(gap)}px`);
    if (gap > 80 && document.activeElement?.classList?.contains("zrp-input")) setTimeout(() => document.activeElement?.scrollIntoView({ block: "end", behavior: "smooth" }), 50);
  };
  vv?.addEventListener("resize", kb);
  vv?.addEventListener("scroll", kb);

  addEventListener("pagehide", save);
  onUiText(() => { if (!document.activeElement?.classList?.contains("zrp-input")) draw(); });
  draw();
  connect();

  /** No PIN in the link: ask for it (six digits), then reload with ?pin=. */
  function pinFrage() {
    const input = h("input", { class: "zr-in zrp-pin", id: "zrp-pin", inputmode: "numeric", maxlength: "7", autocomplete: "off", placeholder: "123456" });
    const go = h("button", { type: "submit", class: "zr-btn zr-btn--main" }, t("zr.name.go", "Continue"));
    const check = () => setWaiting(go, PIN_RE.test(pinFromInput(input.value)) ? null : t("zr.pin.first", "Type the six-digit PIN from the screen."), "#zrp-pin");
    input.addEventListener("input", check);
    const render = () => view.replaceChildren(h("form", { class: "zrp-name", onsubmit: (e) => {
      e.preventDefault();
      const p = pinFromInput(input.value);
      if (!PIN_RE.test(p)) return;
      const u = new URL(location.href);
      u.searchParams.set("pin", p);
      location.assign(u.toString());
    } }, h("h1", { class: "zr-title" }, t("zr.title", "Draw and guess")), h("label", { for: "zrp-pin" }, t("zr.pin.label", "Game PIN")), input, go));
    render();
    check();
    // the labels follow a later language switch; the typed PIN stays
    onUiText(() => { const v = input.value; render(); input.value = v; check(); });
  }
}
