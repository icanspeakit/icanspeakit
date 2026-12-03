// Explain the word in breakout rooms: the screens and the explainer's cards, for handy.js (port of
// deutschacademy src/lib/breakout/erklaerenSpiel.js). Rules: erklaeren.js. The cards come from the
// same word lists as the printed cards (sections.teachers + games /woerter-<level>.json, with
// "Don't say" from ../spiele/erklaeren.js), or – when the teacher typed some – only from the
// teacher's own words. The meaning in the learner's UI language shows under the word when there
// is one (upstream: en/ar/ru/uk/tr from the lexicon; here the course's card languages).
import course from "virtual:icanspeak/course";
import { getLang } from "virtual:icanspeak/app/lib/i18n.js";
import { langsFor } from "virtual:icanspeak/app/lib/languages.js";
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { confetti } from "virtual:icanspeak/app/lib/liveQuiz/confetti.js";
import { sfx } from "virtual:icanspeak/app/lib/liveQuiz/sound.js";
import { loadLevel } from "../spiele/common.js";
import { relatedWords } from "../spiele/erklaeren.js";
import { rangliste, WEG_MS } from "./raum.js";
import {
  PREFIX, liesEinstellungen, neuerStand, liesStand, neuerSpieler, vorrang, naechsterZug, los, karteFertig, zugEnde,
  ueberspringeZug, nochmal, kurzVon, naechsteKarte, erraten,
} from "./erklaeren.js";

const CARD_LANGS = langsFor("cards");

// ── The pool of cards ────────────────────────────────────────────────────────────────────
const pools = new Map(); // key → Promise<cards>
function poolFuer(einst) {
  const key = JSON.stringify([einst.levels, einst.eigene]);
  if (!pools.has(key)) {
    const p = einst.eigene.length
      ? Promise.resolve(eigenePool(einst.eigene))
      : Promise.all(einst.levels.map((l) => loadLevel(l).catch(() => null))).then((xs) => xs.filter(Boolean).flatMap(kartenAus));
    pools.set(key, p.catch(() => { pools.delete(key); return []; }));
  }
  return pools.get(key);
}
function kartenAus(data) {
  const proSet = new Map();
  for (const w of data.words) { if (!proSet.has(w.unitId)) proSet.set(w.unitId, []); proSet.get(w.unitId).push(w); }
  return data.words.map((w) => ({
    wort: w.display, verboten: relatedWords(w, proSet.get(w.unitId)),
    tr: Object.fromEntries(CARD_LANGS.filter((l) => w[l]).map((l) => [l, w[l]])),
  }));
}
function eigenePool(eigene) {
  const ws = eigene.map((text) => ({ display: text, lemma: text }));
  return ws.map((w) => ({ wort: w.display, verboten: relatedWords(w, ws), tr: {} }));
}

export function erklaerenSpiel() {
  let karte = null; // the explainer's card: { zug, v0, wort, verboten, tr }
  let laedt = false;
  let wegSeit = 0;

  async function ziehe(ctx) {
    const s = ctx.stand;
    if (laedt || !s || s.phase !== "erklaeren" || !ctx.istIch(s.erklaerer)) return;
    if (karte && karte.zug === s.zug && karte.v0 === s.seit) return;
    laedt = true;
    const pool = await poolFuer(ctx.einst);
    laedt = false;
    const st = ctx.stand;
    if (!st || st.phase !== "erklaeren" || !ctx.istIch(st.erklaerer)) return;
    const k = naechsteKarte(pool, st.benutzt);
    karte = k ? { ...k, zug: st.zug, v0: st.seit } : { zug: st.zug, v0: st.seit, wort: "", verboten: [], tr: {}, leer: true };
    ctx.merke("karte", karte);
    ctx.neuZeichnen();
  }
  function fertig(ctx, von) {
    const s = ctx.stand;
    if (!karte?.wort || !s || s.phase !== "erklaeren" || !ctx.istIch(s.erklaerer)) return;
    const neu = karteFertig(s, karte.wort, von);
    if (von) { sfx("correct"); confetti({ count: 40 }); }
    karte = null;
    ctx.merke("karte", null);
    ctx.aendere(neu);
    ziehe(ctx);
  }

  function kartenListe(ctx, s) {
    const { h, t } = ctx;
    if (!s.karten.length) return null;
    return h("ul", { class: "bo-erk-liste" }, ...s.karten.map((k) => h("li", { class: k.von ? "is-ok" : "is-weg" },
      h("b", ctx.kursLang(), k.w), " ", k.von ? h("small", { class: ctx.maskCls, ...ctx.MASK }, `✓ ${ctx.nameVon(k.von)}`) : h("small", {}, t("bo.erk.skipped", "skipped")))));
  }

  return {
    prefix: PREFIX,
    get titel() { return t("bo.erk.title", "Explain the word"); },
    get intro() { return t("bo.erk.intro", "You play in small groups. One person explains words without saying them. The others guess in the video call."); },
    get regel() { return t("bo.erk.howto", "One person explains, only their phone shows the word. Whoever says it first gets a point – and so does the person explaining."); },
    liesEinst: liesEinstellungen,
    neuerStand, liesStand, neuerSpieler, vorrang, kurzVon, nochmal,
    phasenSchluessel: (s) => `${s.zug}|${s.phase}`,
    istAktiv: (s, id) => s.erklaerer === id && (s.phase === "bereit" || s.phase === "erklaeren"),
    markeVon: (s, id) => (s.erklaerer === id && (s.phase === "bereit" || s.phase === "erklaeren") ? "🗣️ " : ""),
    vorbereiten: (einst) => { poolFuer(einst); },

    start: (ctx) => naechsterZug(ctx.stand, ctx.hier, ctx.einst),
    pflege(ctx) {
      const s = ctx.stand;
      const weg = !ctx.hier.includes(s.erklaerer);
      if (s.phase === "bereit" || s.phase === "erklaeren") {
        wegSeit = weg ? wegSeit || Date.now() : 0;
        if (weg && Date.now() - wegSeit > WEG_MS) {
          wegSeit = 0;
          return s.phase === "bereit" ? ueberspringeZug(s, ctx.hier, ctx.einst) : zugEnde(s);
        }
        if (ctx.restMs() <= 0) return s.phase === "bereit" ? (weg ? s : los(s)) : zugEnde(s);
        return s;
      }
      if (s.phase === "pause" && ctx.restMs() <= 0) return naechsterZug(s, ctx.hier, ctx.einst);
      return s;
    },
    bitten: {
      los: (ctx, p) => (p.id === ctx.stand.erklaerer ? los(ctx.stand) : null),
      passen: (ctx, p) => (p.id === ctx.stand.erklaerer ? ueberspringeZug(ctx.stand, ctx.hier, ctx.einst) : null),
    },
    nachStand(ctx, alt, neu) {
      if (!karte) { const g = ctx.hole("karte"); if (g && g.zug === neu.zug && g.v0 === neu.seit) karte = g; }
      if (alt && alt.phase === "erklaeren" && neu.phase === "pause") sfx("wrong");
      if (neu.phase !== "erklaeren" && karte) { karte = null; ctx.merke("karte", null); }
      if (alt && neu.karten.length > alt.karten.length && !ctx.istIch(neu.erklaerer)) {
        const k = neu.karten.at(-1);
        if (k.von === ctx.ich.id) { sfx("correct"); confetti({ count: 60 }); }
      }
      queueMicrotask(() => ziehe(ctx));
    },
    takt: (ctx) => ziehe(ctx),
    aufraeumen: (ctx) => ctx.merke("karte", null),
    sig: (ctx) => {
      const s = ctx.stand;
      return [s.zug, s.erklaerer, s.karten.length, ctx.istIch(s.erklaerer) ? karte?.wort ?? null : null, getLang()];
    },

    ansicht(ctx) {
      const { h, t } = ctx;
      const s = ctx.stand;
      const ich = ctx.istIch(s.erklaerer);
      const wer = ctx.nameVon(s.erklaerer);
      const zug = h("span", { class: "zrp-round" }, t("bo.erk.turn", "Round {n}", { n: s.zug }));
      if (s.phase === "bereit") {
        if (ich) {
          return [h("div", { class: "zrp-head" }, zug, h("span", { class: "zrp-clock", "data-uhr": "s", role: "timer" }, `${ctx.sek()} s`)),
            h("h1", { class: "lq-title" }, t("bo.erk.you", "Your turn!")),
            h("p", { class: "zrp-lead" }, t("bo.erk.how", "Explain as many words as you can in {s} seconds. Don't say the word. When someone says it: tap their name.", { s: s.zeit })),
            h("button", { type: "button", class: "zr-btn zr-btn--main bo-gross", onclick: () => ctx.bitte("los") }, t("bo.erk.go", "Go!")),
            h("button", { type: "button", class: "zrp-link", onclick: () => ctx.bitte("passen") }, t("bo.erk.pass", "Pass"))];
        }
        return [h("div", { class: "zrp-head" }, zug, h("span", { class: "zrp-clock", "data-uhr": "s", role: "timer" }, `${ctx.sek()} s`)),
          h("p", { class: "zrp-state", role: "status" }, t("bo.erk.ready", "{name} is next. Listen carefully!", { name: wer }))];
      }
      if (s.phase === "erklaeren") {
        const kopf = h("div", { class: "zrp-head" }, zug, h("b", { class: "bo-erk-zahl" }, `✓ ${erraten(s)}`), h("span", { class: "zrp-clock", "data-uhr": "", role: "timer" }, ctx.uhrText()));
        if (ich) {
          if (!karte || karte.zug !== s.zug) return [kopf, h("p", { class: "zrp-state", role: "status" }, t("bo.erk.loading", "The words are coming …"))];
          if (karte.leer) return [kopf, h("p", { class: "zrp-state" }, t("bo.erk.empty", "No words found. Your teacher can choose other levels."))];
          const l = getLang();
          const tr = l && l !== course.code ? karte.tr?.[l] : "";
          const andere = ctx.stand.spieler.filter((x) => !ctx.istIch(x.id) && ctx.hier.includes(x.id));
          return [kopf,
            h("div", { class: "bo-erk-karte" },
              h("p", { class: "bo-erk-wort" }, h("span", ctx.kursLang(), karte.wort)),
              tr ? h("p", { class: "bo-erk-tr", lang: l }, tr) : null,
              karte.verboten.length
                ? h("div", { class: "bo-erk-verboten" }, h("span", {}, t("bo.erk.forbidden", "Don't say:")), ...karte.verboten.map((v) => h("b", ctx.kursLang(), v)))
                : h("p", { class: "bo-erk-regel" }, t("bo.erk.rule", "Explain the word without saying it."))),
            h("p", { class: "bo-gesagt-titel" }, t("bo.erk.who", "Who said it?")),
            h("div", { class: "bo-gesagt-reihe" }, ...andere.map((x) => h("button", { type: "button", class: "zr-btn bo-gesagt", onclick: () => fertig(ctx, x.id) }, h("span", { class: ctx.maskCls, ...ctx.MASK }, x.name)))),
            h("button", { type: "button", class: "zr-btn zr-btn--quiet bo-erk-skip", onclick: () => fertig(ctx, null) }, t("bo.erk.skip", "Skip")),
            kartenListe(ctx, s)];
        }
        return [kopf,
          h("p", { class: "bo-wer" }, t("bo.erk.explains", "{name} is explaining.", { name: wer })),
          h("p", { class: "bo-erk-rufen" }, t("bo.erk.shout", "Do you know it? Say it out loud in the call!")),
          kartenListe(ctx, s)];
      }
      if (s.phase === "pause") {
        return [zug,
          h("h2", { class: "bo-h2" }, t("bo.erk.words", "The words of this round")),
          kartenListe(ctx, s) ?? h("p", { class: "zrp-state" }, t("bo.erk.none", "None this time.")),
          h("p", { class: "zrp-state", role: "status" }, t("bo.erk.next", "The next person is up in a moment."))];
      }
      // ende
      const rows = rangliste(s);
      const platz = rows.findIndex((r) => ctx.istIch(r.id));
      if (platz === 0 && rows.length > 1) confetti({ count: 160 });
      return [h("h1", { class: "lq-title" }, t("bo.end", "Done!")),
        platz >= 0 ? h("p", { class: "zrp-lead" }, t("bo.place", "Your place: {n}", { n: platz + 1 })) : null,
        h("ol", { class: "zr-scores" }, ...rows.map((r, i) => h("li", { class: ctx.istIch(r.id) ? "is-me" : "" },
          h("span", { class: "bo-rank" }, `${i + 1}.`), h("span", { class: `bo-name ${ctx.maskCls}`, ...ctx.MASK }, r.name), h("b", {}, String(r.punkte))))),
        h("button", { type: "button", class: "zr-btn zr-btn--main", onclick: () => ctx.bitte("nochmal") }, t("bo.again", "Play again"))];
    },
  };
}
