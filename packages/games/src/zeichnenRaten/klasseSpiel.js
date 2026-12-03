// Draw and guess in breakout rooms, a phone (port of deutschacademy
// src/lib/zeichnenRaten/klasseSchueler.js): the game part for the breakout kit's phone side
// (../breakout/handy.js does name → room → the room's game, the channels, the leader). Rules:
// klasse.js. The drawer picks one of three words (only their phone knows it), draws, and judges
// every typed guess; they can also tap whoever said it in the video call. The others see the
// drawing live, the blanks and the hints, and type their guesses.
//
// Kept per class in localStorage (through ctx.merke): the drawer's word and drawing, so a reload
// lands in the same seat with the same word. URL: the course's Draw and guess phone page with
// ?pin=<PIN>&class[&room=<n>].
//
// Not ported: the simulation bots (simBot.js). Upstream's ä/ö/ü/ß keys are the course's
// special letters (sprache.tasten).
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { confetti } from "virtual:icanspeak/app/lib/liveQuiz/confetti.js";
import { sfx } from "virtual:icanspeak/app/lib/liveQuiz/sound.js";
import { rangliste, WEG_MS } from "../breakout/raum.js";
import "../breakout/breakout.css";
import { createBrett } from "./brett.js";
import { bildInStuecke, darfTippen, GUESSES_PER_ROUND, leeresBild, luecken, readAntwort, readBildStueck, readStrich, readWeg, stueckeSammler } from "./protocol.js";
import { pruefe, geloest as istGeloest } from "./raten.js";
import { mitArtikel } from "./woerter.js";
import { artikelKlasse, artSpan as artSpanFor, kursLang, werkzeuge } from "./ui.js";
import * as K from "./klasse.js";

/** data = the course's word file (zeichnen-raten.json: sprache, gruppen). */
export function zeichnenKlasseSpiel({ data = {} } = {}) {
  const sprache = data.sprache ?? {};
  const mitArtikeln = Object.keys(sprache.artikel ?? {}).length > 0;
  const tasten = Array.isArray(sprache.tasten) ? sprache.tasten.slice(0, 8) : [];
  const artSpan = (a, w) => artSpanFor(sprache, a, w);

  let C = null; // the phone's ctx (handy.js), kept for the board's callbacks
  let brett = null;
  let sammler = stueckeSammler();
  let feedback = null; // { art, wort, punkte } – the answer to my last guess
  let tipps = { n: 0, last: 0, runde: -1 };
  let tippteAt = 0; // to put the focus back into the input after a redraw
  let zeichnerWegSeit = 0;
  const tippZaehler = new Map(); // the drawer: guesses per phone this round
  let meinWort = null; // the drawer's: { r, runde, v0, optionen: [entry], wort: entry | null }

  const istZeichner = (ctx) => !!ctx.stand && ctx.istIch(ctx.stand.zeichner);
  const wortGilt = (ctx, s = ctx.stand) => !!meinWort && !!s && meinWort.r === ctx.ich.raum && meinWort.runde === s.runde && meinWort.v0 === s.seit;
  const meinAktuellesWort = (ctx, s) => (wortGilt(ctx, s) ? meinWort.wort : null);
  const loesungText = (w) => (w ? mitArtikel(w.artikel, w.lemma) : "");
  const opts = (ctx) => ({ zeit: ctx.einst.zeit, proPerson: ctx.einst.proPerson });

  // ── The drawer's words ─────────────────────────────────────────────────────────────────
  function merkeWort(ctx) { ctx.merke("wort", meinWort); }
  function vorbereiteWahl(ctx) {
    const s = ctx.stand;
    if (!s || !istZeichner(ctx) || s.phase !== "wahl") return;
    if (!meinWort) meinWort = ctx.hole("wort");
    if (wortGilt(ctx)) return;
    const pool = K.poolAus(data, ctx.einst);
    meinWort = { r: ctx.ich.raum, runde: s.runde, v0: s.seit, optionen: K.dreiAus(pool.length ? pool : K.poolAus(data, {}), s.benutzt), wort: null };
    merkeWort(ctx);
    ctx.neuZeichnen();
  }
  function waehle(ctx, i) {
    const w = meinWort?.optionen?.[i];
    const s = ctx.stand;
    if (!w || !s || !istZeichner(ctx) || s.phase !== "wahl" || !wortGilt(ctx) || !ctx.binFuehrer()) return;
    meinWort.wort = w;
    merkeWort(ctx);
    ctx.aendere(K.wortGewaehlt({ ...s, zeit: ctx.einst.zeit }, w.lemma, ctx.einst.zeit * 1000));
  }

  // ── The drawer judges ──────────────────────────────────────────────────────────────────
  function beurteile(ctx, p) {
    const s = ctx.stand;
    const w = meinAktuellesWort(ctx, s);
    if (!s || !istZeichner(ctx) || s.phase !== "zeichnen" || !w) return null;
    const id = typeof p.id === "string" ? p.id : "";
    const text = typeof p.text === "string" ? p.text.replace(/\s+/g, " ").trim().slice(0, 40) : "";
    if (!id || !text || p.runde !== s.runde || ctx.istIch(id) || !s.spieler.some((x) => x.id === id)) return null;
    const n = (tippZaehler.get(id) ?? 0) + 1;
    tippZaehler.set(id, n);
    if (n > GUESSES_PER_ROUND) return null;
    if (s.geloest[id] !== undefined) { ctx.senden("antwort", { an: id, runde: s.runde, art: "schon" }); return null; }
    const art = pruefe(text, { lemma: w.lemma, artikel: w.artikel, plural: w.plural }, sprache);
    if (istGeloest(art)) {
      const neu = K.richtig(s, id, art, ctx.restMs());
      ctx.senden("antwort", { an: id, runde: s.runde, art, punkte: neu.geloest[id] ?? 0, wort: loesungText(w) });
      return neu;
    }
    ctx.senden("antwort", { an: id, runde: s.runde, art });
    return art === "falsch" ? K.falsch(s, id, text) : null;
  }
  /** The drawer heard it in the video call: that person gets it (no article bonus). */
  function gesagt(ctx, id) {
    const s = ctx.stand;
    if (!s || !istZeichner(ctx) || s.phase !== "zeichnen" || s.geloest[id] !== undefined || !ctx.binFuehrer()) return;
    const neu = K.richtig(s, id, "richtig", ctx.restMs());
    if (neu === s) return;
    ctx.aendere(neu);
    ctx.senden("antwort", { an: id, runde: s.runde, art: "richtig", punkte: neu.geloest[id] ?? 0, wort: loesungText(meinAktuellesWort(ctx, s)) });
  }

  // ── Drawing messages ───────────────────────────────────────────────────────────────────
  const vomZeichner = (ctx, p) => !!ctx.stand && !istZeichner(ctx) && p?.von === ctx.stand.zeichner && p?.runde === ctx.stand.runde;
  function sendeStrich(event, payload) {
    if (!C || !istZeichner(C)) return;
    C.senden(event, { ...payload, von: C.ich.id, runde: C.stand.runde });
  }
  function bildSenden(ctx) {
    if (!brett || !istZeichner(ctx) || ctx.stand?.phase !== "zeichnen") return;
    for (const st of bildInStuecke(brett.bild, ctx.stand.runde)) ctx.senden("bild", { ...st, von: ctx.ich.id, runde: ctx.stand.runde });
  }
  // After a pause in drawing the drawer sends the whole picture once more: a lost batch heals.
  let snapT = 0;
  const snapSpaeter = () => { clearTimeout(snapT); snapT = setTimeout(() => C && bildSenden(C), 1500); skizzeSpaeter(); };
  // A thinned copy for the teacher's room card, at most every 3 s while drawing (klasse.js skizzeVon).
  let skizzeT = 0, skizzeLetzt = 0;
  function skizzeSpaeter() {
    if (skizzeT) return;
    skizzeT = setTimeout(() => {
      skizzeT = 0;
      skizzeLetzt = Date.now();
      if (brett && C && istZeichner(C)) C.klasseSenden("skizze", { r: C.ich.raum, runde: C.stand.runde, striche: K.skizzeVon(brett.bild) });
    }, Math.max(400, skizzeLetzt + 3000 - Date.now()));
  }
  function leereBrett(ctx) {
    brett?.setBild(leeresBild());
    ctx.merke("bild", null);
    sammler = stueckeSammler();
  }

  // ── Pieces of the view ─────────────────────────────────────────────────────────────────
  function brettKarte(ctx, zeichnen) {
    const { h } = ctx;
    if (!brett || brett.zeichnen !== zeichnen) {
      const alt = brett?.bild;
      brett?.destroy();
      const canvas = h("canvas", { class: `zr-canvas ${ctx.maskCls}`, ...ctx.MASK, "aria-label": t("zr.canvas", "Drawing"), role: "img" });
      brett = createBrett({
        canvas, zeichnen, senden: sendeStrich,
        onChange: (b) => { if (zeichnen && C?.stand) { C.merke("bild", { runde: C.stand.runde, v0: C.stand.seit, bild: b }); snapSpaeter(); } },
      });
      brett.zeichnen = zeichnen;
      brett.canvas = canvas;
      const gemerkt = ctx.hole("bild");
      if (zeichnen && gemerkt?.runde === ctx.stand?.runde && gemerkt?.v0 === ctx.stand?.seit && gemerkt.bild?.striche) brett.setBild(gemerkt.bild);
      else if (alt?.striche?.length) brett.setBild(alt);
    }
    return h("div", { class: "zr-board" }, brett.canvas);
  }
  function rateBox(ctx) {
    const { h } = ctx;
    const s = ctx.stand;
    const fbOk = feedback && istGeloest(feedback.art) ? feedback : null;
    if (s.geloest[ctx.ich.id] !== undefined || fbOk) {
      return h("div", { class: "zrp-done", role: "status" },
        h("b", {}, fbOk?.wort ? `${t("zr.right", "Right:")} ` : t("zr.rightShort", "Right!")), fbOk?.wort ? h("b", kursLang(), fbOk.wort) : null,
        fbOk?.punkte ? h("span", {}, ` +${fbOk.punkte}`) : null,
        fbOk?.art === "falscher_artikel" ? h("p", {}, t("zrk.wrongArticle", "The word is right, the article isn't. Remember the right one!")) : null,
        h("p", {}, t("zr.waitOthers", "You've got it. Wait for the others.")));
    }
    const input = h("input", {
      class: `zrp-input ${ctx.maskCls}`, ...ctx.MASK, type: "text", ...kursLang(), maxlength: "40", autocomplete: "off", autocorrect: "off", autocapitalize: "off", spellcheck: "false",
      enterkeyhint: "send", "aria-label": t("zr.guess.label", "Your guess"), placeholder: mitArtikeln ? t("zr.guess.phArt", "What is it? (with the article)") : t("zr.guess.ph", "What is it?"),
    });
    const go = h("button", { type: "submit", class: "zr-btn zr-btn--main zrp-go" }, t("zr.guess.go", "Guess"));
    const check = () => setWaiting(go, input.value.trim() ? null : t("zr.guess.first", "Type your word first."), ".zrp-input");
    input.addEventListener("input", check);
    const fbText = feedback ? {
      falsch: t("zr.fb.wrong", "No. Try again."), fast: t("zr.fb.close", "Close!"), schon: t("zr.fb.already", "You've already got it."),
      langsam: t("zr.fb.slow", "One moment. You're typing too fast."),
    }[feedback.art] ?? "" : "";
    const form = h("form", { class: "zrp-guess", onsubmit: (e) => {
      e.preventDefault();
      const text = input.value.trim();
      const st = ctx.stand;
      if (!text || !st) return;
      tippteAt = Date.now();
      if (tipps.runde !== st.runde) tipps = { n: 0, last: 0, runde: st.runde };
      if (!darfTippen(tipps)) { feedback = { art: "langsam" }; ctx.draw(); return; }
      tipps = { ...tipps, n: tipps.n + 1, last: Date.now() };
      ctx.senden("tipp", { id: ctx.ich.id, runde: st.runde, text });
      input.value = "";
      check();
      input.focus({ preventScroll: true });
    } },
      h("div", { class: "zrp-guess-row" }, input, go),
      tasten.length ? h("div", { class: "zrp-keys", role: "group", "aria-label": t("zr.keys", "Special letters") }, ...tasten.map((k) => h("button", { type: "button", class: "zrp-key", tabindex: "-1", ...kursLang(), onpointerdown: (e) => e.preventDefault(), onclick: () => { const a = input.selectionStart ?? input.value.length; input.setRangeText(k, a, input.selectionEnd ?? a, "end"); input.dispatchEvent(new Event("input")); input.focus({ preventScroll: true }); } }, k))) : null,
      h("p", { class: `zrp-fb${feedback ? ` zrp-fb--${feedback.art}` : ""}`, role: "status" }, fbText));
    check();
    return form;
  }

  return {
    prefix: K.PREFIX,
    get titel() { return t("zr.title", "Draw and guess"); },
    get intro() { return t("zrk.intro", "You play in small groups. One person draws, the others guess."); },
    get regel() {
      return mitArtikeln
        ? t("zrk.rule.art", "One person draws, only their phone shows the word. The others guess on their phones. With the article you get more points.")
        : t("zrk.rule", "One person draws, only their phone shows the word. The others guess on their phones.");
    },
    liesEinst: K.liesEinstellungen,
    neuerStand: K.neuerStand, liesStand: K.liesStand, neuerSpieler: K.neuerSpieler, vorrang: K.vorrang, kurzVon: K.kurzVon, nochmal: K.nochmal,
    phasenSchluessel: (s) => `${s.runde}|${s.phase}`,
    istAktiv: (s, id) => s.zeichner === id && (s.phase === "wahl" || s.phase === "zeichnen"),
    markeVon: (s, id) => (s.zeichner === id && (s.phase === "wahl" || s.phase === "zeichnen") ? "✏️ " : s.geloest?.[id] !== undefined ? "✓ " : ""),

    start: (ctx) => K.naechsteRunde(ctx.stand, ctx.hier, opts(ctx)),
    pflege(ctx) {
      const s = ctx.stand;
      if (s.phase === "wahl" || s.phase === "zeichnen") {
        const weg = !ctx.hier.includes(s.zeichner);
        zeichnerWegSeit = weg ? zeichnerWegSeit || Date.now() : 0;
        if (weg) {
          if (Date.now() - zeichnerWegSeit <= WEG_MS) return s;
          zeichnerWegSeit = 0;
          return s.phase === "wahl" ? K.naechsteRunde(s, ctx.hier, opts(ctx)) : K.rundeEnde(s, null);
        }
        if (!ctx.istIch(s.zeichner)) return s;
        const w = meinAktuellesWort(ctx, s);
        if (s.phase === "wahl") {
          if (ctx.restMs() > 0) return s;
          const erstes = wortGilt(ctx, s) ? meinWort.optionen?.[0] : null;
          if (!erstes) return K.weitergeben(s, ctx.hier, opts(ctx));
          meinWort.wort = erstes;
          merkeWort(ctx);
          return K.wortGewaehlt({ ...s, zeit: ctx.einst.zeit }, erstes.lemma, ctx.einst.zeit * 1000);
        }
        if (!w) return ctx.restMs() <= 0 ? K.rundeEnde(s, null) : s; // my word got lost (storage cleared)
        if (ctx.restMs() <= 0 || K.alleHabenEs(s, ctx.hier)) return K.rundeEnde(s, w);
        return K.hinweise(s, w, ctx.restMs());
      }
      if (s.phase === "aufloesung" && ctx.restMs() <= 0) return K.naechsteRunde(s, ctx.hier, opts(ctx));
      return s;
    },
    bitten: {
      aufloesen: (ctx, p) => {
        const s = ctx.stand;
        const w = meinAktuellesWort(ctx, s);
        return p.id === s.zeichner && ctx.istIch(s.zeichner) && s.phase === "zeichnen" && w ? K.rundeEnde(s, w) : null;
      },
      weiter: (ctx, p) => (p.id === ctx.stand.zeichner && ctx.stand.phase === "wahl" ? K.weitergeben(ctx.stand, ctx.hier, opts(ctx)) : null),
    },
    ereignisse: { tipp: beurteile },
    empfang: {
      striche: (ctx, p) => { if (vomZeichner(ctx, p)) brett?.strich(readStrich(p)); },
      weg: (ctx, p) => { const w = readWeg(p); if (w && vomZeichner(ctx, p)) brett?.weg(w.s); },
      undo: (ctx, p) => { if (vomZeichner(ctx, p)) brett?.undo(); },
      leeren: (ctx, p) => { if (vomZeichner(ctx, p)) brett?.leeren(); },
      bild: (ctx, p) => {
        if (!vomZeichner(ctx, p)) return;
        const stk = readBildStueck(p);
        if (stk && stk.runde === ctx.stand.runde && sammler.add(stk)) brett?.setBild(sammler.bild());
      },
      antwort: (ctx, raw) => {
        const a = readAntwort(raw);
        if (!a || a.an !== ctx.ich.id || a.runde !== ctx.stand.runde) return;
        feedback = { art: a.art, wort: a.wort, punkte: a.punkte };
        if (istGeloest(a.art)) { sfx("correct"); confetti({ count: 80 }); }
        else if (a.art === "falsch") sfx("wrong");
        ctx.draw();
      },
    },
    beiFrage: (ctx) => { if (istZeichner(ctx)) setTimeout(() => bildSenden(ctx), 300 + Math.random() * 500); },
    klassenFrage: (ctx) => { C = ctx; if (istZeichner(ctx) && brett?.bild.striche.length) skizzeSpaeter(); },
    neuerRaum: (ctx) => { C = ctx; brett?.setBild(leeresBild()); sammler = stueckeSammler(); feedback = null; },
    nachStand(ctx, alt, neu) {
      C = ctx;
      if (!meinWort) meinWort = ctx.hole("wort");
      const sigAlt = alt ? `${alt.runde}|${alt.phase}` : "";
      if (alt && sigAlt !== `${neu.runde}|${neu.phase}`) {
        if (alt.runde !== neu.runde || neu.phase === "wahl" || neu.phase === "warten") { leereBrett(ctx); feedback = null; }
        if (neu.phase === "aufloesung" && alt.phase === "zeichnen") sfx(neu.geloest[ctx.ich.id] !== undefined || ctx.istIch(neu.zeichner) ? "correct" : "wrong");
        if (neu.phase === "zeichnen") tippZaehler.clear();
      }
      queueMicrotask(() => vorbereiteWahl(ctx));
    },
    takt: (ctx) => { C = ctx; vorbereiteWahl(ctx); },
    aufraeumen: (ctx) => { ctx.merke("wort", null); ctx.merke("bild", null); meinWort = null; },
    sig(ctx) {
      const s = ctx.stand;
      const z = istZeichner(ctx);
      // The drawer's screen does not show the blanks and hints: a new hint must not rebuild it under the drawing finger.
      return [s.runde, s.zeichner, z ? null : [s.laenge, s.buchstabe, s.artikel], s.aufl, s.geloest[ctx.ich.id] !== undefined, feedback,
        z && wortGilt(ctx) ? [!!meinWort.wort, meinWort.optionen?.length ?? 0] : null];
    },
    klein(ctx, view) {
      const { h } = ctx;
      const s = ctx.stand;
      const f = view.querySelector("[data-falsche]");
      if (f) f.replaceChildren(...s.falsche.map((x) => h("li", { class: ctx.maskCls, ...ctx.MASK }, h("small", {}, ctx.nameVon(x.id)), " ", h("span", kursLang(), x.t))));
      const g = view.querySelector("[data-gesagt]");
      if (g) g.replaceChildren(...s.spieler.filter((x) => !ctx.istIch(x.id) && ctx.hier.includes(x.id)).map((x) => {
        const hat = s.geloest[x.id] !== undefined;
        return h("button", { type: "button", class: `zr-btn bo-gesagt${hat ? " is-hat" : ""}`, "aria-pressed": String(hat), onclick: () => gesagt(ctx, x.id) }, hat ? "✓ " : "", h("span", { class: ctx.maskCls, ...ctx.MASK }, x.name));
      }));
    },
    nachAnsicht(ctx, view) {
      brett?.redraw();
      if (Date.now() - tippteAt < 20_000) view.querySelector(".zrp-input")?.focus({ preventScroll: true });
    },

    ansicht(ctx) {
      C = ctx;
      const { h } = ctx;
      const s = ctx.stand;
      const z = istZeichner(ctx);
      const zn = ctx.nameVon(s.zeichner);
      const bildNr = h("span", { class: "zrp-round" }, t("zrk.pic", "Picture {n}", { n: s.runde }));
      if (s.phase === "wahl") {
        const parts = [h("div", { class: "zrp-head" }, bildNr, h("span", { class: "zrp-clock", "data-uhr": "s", role: "timer" }, `${ctx.sek()} s`))];
        if (!z) return [...parts, h("p", { class: "zrp-state", role: "status" }, t("zr.chooses", "{name} is choosing a word …", { name: zn }))];
        parts.push(h("h1", { class: "lq-title" }, t("zr.youDraw", "You draw!")));
        if (!wortGilt(ctx) || !meinWort.optionen?.length) return [...parts, h("p", { class: "zrp-state", role: "status" }, t("zr.wait.words", "The words are coming …"))];
        return [...parts,
          h("p", { class: "zrp-lead" }, t("zr.choose", "Choose a word.")),
          h("div", { class: "zrp-options" }, ...meinWort.optionen.map((o, i) => h("button", { type: "button", class: "zrp-option", onclick: () => waehle(ctx, i) },
            artSpan(o.artikel, o.lemma), o.en ? h("small", { lang: "en" }, o.en) : null))),
          h("p", { class: "ws-klein" }, t("zrk.secret", "Psst! Only you can see the word.")),
          h("button", { type: "button", class: "zrp-link", onclick: () => ctx.bitte("weiter") }, t("zr.pass", "Pass it on"))];
      }
      if (s.phase === "zeichnen") {
        const kopf = h("div", { class: "zrp-head" }, bildNr, h("span", { class: "zrp-clock", "data-uhr": "", role: "timer" }, ctx.uhrText()));
        if (z) {
          const w = meinAktuellesWort(ctx, s);
          const board = brettKarte(ctx, true);
          return [kopf,
            h("p", { class: "zrp-word" }, t("zr.drawWord", "Draw:"), " ", w ? artSpan(w.artikel, w.lemma) : "…"),
            h("p", { class: "zrp-rule" }, t("zr.rule", "No letters, no numbers.")), board, werkzeuge(brett),
            h("p", { class: "bo-gesagt-titel" }, t("zrk.said", "Someone said it in the video call? Tap them:")), h("div", { class: "bo-gesagt-reihe", "data-gesagt": "" }),
            h("button", { type: "button", class: "zrp-link", onclick: () => ctx.bitte("aufloesen") }, t("zrk.reveal", "End the round and show the word")),
            h("ul", { class: "zrk-falsche", "data-falsche": "" })];
        }
        return [kopf,
          h("p", { class: "bo-wer" }, t("zrk.draws", "{name} is drawing.", { name: zn })), brettKarte(ctx, false),
          h("p", { class: "zrp-blanks", ...kursLang(), "aria-label": t("zr.blanks", "The word has {n} letters", { n: s.laenge.reduce((a, b) => a + b, 0) }) }, luecken(s.laenge, s.buchstabe)),
          s.artikel ? h("p", { class: "zrp-hint" }, t("zr.hint.article", "The article:"), " ", h("span", { class: `zr-art ${artikelKlasse(sprache, s.artikel)}`, ...kursLang() }, s.artikel)) : null,
          rateBox(ctx), h("ul", { class: "zrk-falsche", "data-falsche": "" })];
      }
      if (s.phase === "aufloesung") {
        const parts = [bildNr, brettKarte(ctx, z)];
        const a = s.aufl;
        if (a?.wort) {
          parts.push(h("div", { class: "zrp-solution" }, h("p", { class: "zrp-solution-word" }, artSpan(a.artikel, a.wort)),
            a.plural ? h("p", { class: "zrp-solution-plural" }, `${t("zr.plural", "Plural")}: `, h("span", kursLang(), a.plural)) : null));
        } else parts.push(h("p", { class: "zrp-state" }, t("zrk.gone", "{name} has gone. The next person draws.", { name: zn })));
        if (!z) parts.push(h("p", { class: "zrp-state", role: "status" }, s.geloest[ctx.ich.id] !== undefined ? t("zr.youGot", "You got it!") : t("zr.youNot", "Not this time.")));
        return parts;
      }
      // ende
      const rows = rangliste(s);
      const platz = rows.findIndex((r) => ctx.istIch(r.id));
      if (platz === 0 && rows.length > 1) confetti({ count: 160 });
      return [h("h1", { class: "lq-title" }, t("zr.end", "Done!")),
        platz >= 0 ? h("p", { class: "zrp-lead" }, t("bo.place", "Your place: {n}", { n: platz + 1 })) : null,
        h("ol", { class: "zr-scores" }, ...rows.map((r, i) => h("li", { class: ctx.istIch(r.id) ? "is-me" : "" },
          h("span", { class: "bo-rank" }, `${i + 1}.`), h("span", { class: `bo-name ${ctx.maskCls}`, ...ctx.MASK }, r.name), h("b", {}, String(r.punkte))))),
        h("button", { type: "button", class: "zr-btn zr-btn--main", onclick: () => ctx.bitte("nochmal") }, t("bo.again", "Play again"))];
    },
  };
}
