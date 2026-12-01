// Domino in breakout rooms ("I have … – who has …?"): the screens, for handy.js (port of
// deutschacademy src/lib/breakout/dominoSpiel.js). Rules: domino.js. The tiles come from the same
// word lists and the same course rules as the printed domino (../spiele/domino.js itemsFor); the
// leader's phone builds the ring and deals it.
//
// opts.sag: the sentence a learner says in the call, in the course's language, with {l} and {r}
// (the course page passes it; upstream: „Ich habe … Wer hat …?“).
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { confetti } from "virtual:icanspeak/app/lib/liveQuiz/confetti.js";
import { sfx } from "virtual:icanspeak/app/lib/liveQuiz/sound.js";
import { loadLevel, MEANING_LANGS } from "../spiele/common.js";
import { itemsFor } from "../spiele/domino.js";
import { rangliste, WEG_MS } from "./raum.js";
import {
  PREFIX, liesEinstellungen, neuerStand, liesStand, neuerSpieler, kurzVon, nochmal, austeilen, lege, ausgleichen,
  ringAus, offen, passt, dauerText, TIPP_MS, ZEIGEN_MS,
} from "./domino.js";

export const SPRACHEN = Object.keys(MEANING_LANGS);
export const liesDominoEinst = (raw) => liesEinstellungen(raw, SPRACHEN);

const daten = new Map(); // level → { words } | Promise
function lade(level) {
  if (!daten.has(level)) daten.set(level, loadLevel(level).then((d) => { daten.set(level, d); return d; }).catch(() => { daten.delete(level); }));
  const d = daten.get(level);
  return d && !(d instanceof Promise) ? d : null;
}
const items = (d, e) => itemsFor(d.words, e.typ, e.lang);
const FRAGE = {
  artikel: ["bo.dom.q.artikel", "Which noun goes with this?"],
  plural: ["bo.dom.q.plural", "Who has the singular for this plural?"],
  bedeutung: ["bo.dom.q.bedeutung", "Who has the word for this?"],
};

export function dominoSpiel({ sag = "I have “{l}”. Who has “{r}”?" } = {}) {
  let zugSeit = Date.now(); // when the chain last grew (this phone's clock): for the hints
  let letzteLaenge = -1;
  const wegSeit = new Map(); // id → since when gone (leader)

  const meine = (ctx) => ctx.stand.hand[ctx.ich.id] ?? [];
  function tippe(ctx, i) {
    const s = ctx.stand;
    if (!s || s.phase !== "legen") return;
    if (ctx.binFuehrer()) ctx.aendere(lege(s, ctx.ich.id, i));
    else ctx.senden("lege", { id: ctx.ich.id, i, runde: s.runde });
  }
  // The right half is in the meaning language for "word ↔ meaning".
  const rechtsLang = (ctx, s) => {
    if (s.typ !== "bedeutung") return ctx.kursLang();
    const l = ctx.einst.lang;
    return { lang: l, dir: MEANING_LANGS[l]?.rtl ? "rtl" : "ltr" };
  };
  const stein = (ctx, s, st, { cls = "", attrs = {} } = {}) => ctx.h("span", { class: `bo-dom-stein ${cls}`.trim(), ...attrs },
    ctx.h("span", { class: "bo-dom-halb bo-dom-l", ...ctx.kursLang() }, st.l), ctx.h("span", { class: "bo-dom-mitte", "aria-hidden": "true" }), ctx.h("span", { class: "bo-dom-halb bo-dom-r", ...rechtsLang(ctx, s) }, st.r));

  return {
    prefix: PREFIX,
    get titel() { return t("bo.dom.title", "Domino"); },
    get intro() { return t("bo.dom.intro", "You play in small groups. Everyone has domino tiles on their phone. Together you build a chain."); },
    get regel() { return t("bo.dom.rule", "Everyone gets tiles. Whoever has the matching tile lays it and says it in the video call: \"I have … Who has …?\""); },
    liesEinst: liesDominoEinst,
    neuerStand, liesStand, neuerSpieler, kurzVon, nochmal,
    phasenSchluessel: (s) => `${s.runde}|${s.phase}`,
    vorbereiten: (einst) => { lade(einst.level); },

    start(ctx) {
      const e = ctx.einst;
      const d = lade(e.level);
      if (!d) return null;
      const it = items(d, e);
      if (it.length < 6) return null;
      return austeilen(ctx.stand, ringAus(it, e.anzahl), ctx.hier, e.typ);
    },
    pflege(ctx) {
      const s = ctx.stand;
      if (s.phase !== "legen") return s;
      // Someone gone a while: their tiles go to the others (back = a share again).
      const jetzt = Date.now();
      for (const sp of s.spieler) {
        if (ctx.hier.includes(sp.id)) wegSeit.delete(sp.id);
        else if (!wegSeit.has(sp.id)) wegSeit.set(sp.id, jetzt);
      }
      const da = s.spieler.map((x) => x.id).filter((id) => ctx.hier.includes(id) || jetzt - (wegSeit.get(id) ?? jetzt) < WEG_MS);
      return ausgleichen(s, da);
    },
    ereignisse: {
      lege: (ctx, p) => (Number.isInteger(p.i) && p.runde === ctx.stand.runde && typeof p.id === "string" ? lege(ctx.stand, p.id, p.i) : null),
    },
    nachStand(ctx, alt, neu) {
      if (neu.kette.length !== letzteLaenge) { letzteLaenge = neu.kette.length; zugSeit = Date.now(); }
      const v = neu.versuch;
      if (v && v.n !== alt?.versuch?.n && v.id === ctx.ich.id) sfx(v.ok ? "correct" : "wrong");
      if (neu.phase === "ende" && alt?.phase === "legen") { sfx("correct"); confetti({ count: 160 }); }
    },
    wartenHinweis(ctx) {
      const e = ctx.einst;
      const d = lade(e.level);
      if (!d || items(d, e).length >= 6) return null;
      return ctx.h("p", { class: "zrp-fb zrp-fb--falsch" }, ctx.t("bo.dom.few", "Not enough matching words. Your teacher can choose another level or type."));
    },
    istAktiv: (s, id) => s.versuch?.ok && s.versuch.id === id && s.kette.at(-1) === s.versuch.i,
    markeVon: (s, id) => (s.phase === "legen" ? `🔗${(s.hand[id] ?? []).length} ` : ""),
    sig: (ctx) => {
      const s = ctx.stand;
      return [s.runde, s.kette.length, meine(ctx).join(","), s.fehler, s.versuch?.id === ctx.ich.id ? s.versuch.n : 0];
    },
    uhr(ctx, view) {
      const s = ctx.stand;
      if (!s || s.phase !== "legen") return;
      const z = view.querySelector("[data-dom-zeit]");
      if (z) z.textContent = dauerText(Date.now() - s.start);
      const lange = Date.now() - zugSeit;
      const tipp = view.querySelector("[data-dom-tipp]");
      const hab = meine(ctx).some((i) => passt(s, i));
      if (tipp) tipp.hidden = !(hab && lange > TIPP_MS);
      view.querySelectorAll("[data-dom-i]").forEach((b) => b.classList.toggle("is-tipp", lange > ZEIGEN_MS && passt(s, Number(b.dataset.domI))));
    },

    ansicht(ctx) {
      const { h, t } = ctx;
      const s = ctx.stand;
      if (s.phase === "legen") {
        const v = s.versuch;
        const ichLegte = v?.ok && v.id === ctx.ich.id && s.kette.at(-1) === v.i;
        const falschIch = v && !v.ok && v.id === ctx.ich.id;
        const zuletzt = s.kette.slice(-3);
        const hand = meine(ctx);
        const [fk, fd] = FRAGE[s.typ];
        return [
          h("div", { class: "zrp-head" },
            h("span", { class: "zrp-round" }, `${s.kette.length}/${s.steine.length}`),
            h("span", { class: "bo-dom-fehler" }, t("bo.dom.mistakes", "Mistakes: {n}", { n: s.fehler })),
            h("span", { class: "zrp-clock", "data-dom-zeit": "", role: "timer" }, dauerText(Date.now() - s.start))),
          h("div", { class: "bo-dom-kette", "aria-label": t("bo.dom.chain", "The chain") },
            ...zuletzt.map((i, n) => stein(ctx, s, s.steine[i], { cls: `${n === zuletzt.length - 1 ? "is-letzt" : ""}${s.neu.includes(i) && n > 0 ? " is-neu" : ""}` }))),
          ichLegte
            ? h("p", { class: "bo-dom-sag" }, t("bo.dom.say", "Say in the call:"), " ", h("b", ctx.kursLang(), sag.replace("{l}", s.steine[v.i].l).replace("{r}", s.steine[v.i].r)))
            : h("p", { class: "bo-dom-frage" }, h("small", {}, t(fk, fd)), h("b", rechtsLang(ctx, s), offen(s))),
          falschIch ? h("p", { class: "zrp-fb zrp-fb--falsch", role: "status" }, t("bo.dom.wrong", "That doesn't fit. Read it again carefully.")) : null,
          h("p", { class: "bo-dom-tipp", "data-dom-tipp": "", hidden: true, role: "status" }, t("bo.dom.hint", "Look carefully: one of your tiles fits!")),
          h("h2", { class: "bo-dom-h" }, t("bo.dom.mine", "Your tiles"), " ", h("small", {}, t("bo.dom.tap", "(tap = lay)"))),
          hand.length
            ? h("div", { class: "bo-dom-hand" }, ...hand.map((i) => h("button", { type: "button", class: "bo-dom-knopf", "data-dom-i": String(i), onclick: () => tippe(ctx, i) }, stein(ctx, s, s.steine[i]))))
            : h("p", { class: "zrp-state" }, t("bo.dom.none", "You have no tiles left. Help the others!")),
        ];
      }
      // ende
      const rows = rangliste(s);
      const kette = s.kette.map((i) => s.steine[i]);
      const rl = rechtsLang(ctx, s);
      return [
        h("h1", { class: "lq-title" }, t("bo.dom.done", "The chain is complete!")),
        h("p", { class: "zrp-lead" }, t("bo.dom.result", "Time: {z} · Mistakes: {f}", { z: dauerText(s.dauer), f: s.fehler })),
        h("p", { class: "ws-klein" }, t("bo.dom.read", "Read the chain out loud together:")),
        h("ol", { class: "bo-dom-loesung" }, ...kette.map((st, n) => h("li", {}, n > 0 ? h("b", rl, kette[n - 1].r) : null, n > 0 ? " – " : "", h("b", ctx.kursLang(), st.l))),
          kette.length > 1 && s.neu.length === 1 ? h("li", { class: "bo-dom-zu" }, h("b", rl, kette.at(-1).r), " – ", h("b", ctx.kursLang(), kette[0].l), " ↺") : null),
        h("ol", { class: "zr-scores" }, ...rows.map((r, i) => h("li", { class: ctx.istIch(r.id) ? "is-me" : "" },
          h("span", { class: "bo-rank" }, `${i + 1}.`), h("span", { class: `bo-name ${ctx.maskCls}`, ...ctx.MASK }, r.name), h("b", {}, `🔗 ${r.punkte}`)))),
        h("button", { type: "button", class: "zr-btn zr-btn--main", onclick: () => ctx.bitte("nochmal") }, t("bo.dom.again", "New chain")),
      ];
    },
  };
}
