// The teacher's settings and room cards of the breakout-room games, for lehrkraft.js (port of
// deutschacademy src/lib/breakout/lehrkraftSpiele.js; Explain the word and Domino – upstream's
// dictation and directions rooms are not ported). `beispiel`: example own words in the course's
// language (the course page passes them from src/data/breakout.json).
import course from "virtual:icanspeak/course";
import games from "virtual:icanspeak/app/course/games.js";
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { MEANING_LANGS } from "../spiele/common.js";
import { chip, esc, te } from "./lehrkraft.js";
import * as erk from "./erklaeren.js";
import * as dom from "./domino.js";
import { liesDominoEinst, SPRACHEN } from "./dominoSpiel.js";

const zeile = (label, inhalt) => `<div class="bo-k-zeile"><span class="bo-k-label">${label}</span>${inhalt}</div>`;
const gruppe = (aria, html, radio = true) => `<span class="bo-chips" role="${radio ? "radiogroup" : "group"}" aria-label="${aria}">${html}</span>`;

export function erklaerenLehrkraft({ beispiel = [] } = {}) {
  return {
    prefix: erk.PREFIX,
    trackName: "woerter_erklaeren",
    get titel() { return t("bo.erk.title", "Explain the word"); },
    get sogehts() { return t("bo.erk.k.how", "In every room one person explains at a time. Only their phone shows the word and the words they mustn't say. The others guess in the video call; whoever says it gets a point."); },
    liesEinst: erk.liesEinstellungen,
    liesKurz: erk.liesKurz,
    einstHtml: (e) =>
      zeile(te("bo.k.words", "Words"), gruppe(te("bo.k.level", "Level"), erk.LEVELS.map((l) => chip("k-level", l, e.levels.includes(l), l)).join(""), false)) +
      zeile(te("bo.k.time", "Time"), gruppe(te("bo.k.time.aria", "Time per round"), erk.ZEITEN.map((z) => chip("k-zeit", z, e.zeit === z, `${z} s`)).join(""))) +
      zeile(te("bo.erk.k.each", "Everyone explains"), gruppe(te("bo.erk.k.each.aria", "How often does everyone explain?"), erk.PRO_PERSON.map((n) => chip("k-pro", n, e.proPerson === n, `${n}×`)).join(""))),
    mehrHtml: (e) => `
      <label class="bo-k-label" for="bo-eigene">${te("bo.k.own", "Your own words")} <small class="ws-klein">${te("bo.k.own.hint", "(one per line; if there are words here, only these come up)")}</small></label>
      <textarea id="bo-eigene" class="bo-eigene" rows="5" lang="${esc(course.code)}" spellcheck="false" placeholder="${esc(beispiel.join("\n"))}">${esc(e.eigene.join("\n"))}</textarea>`,
    bindEinst(box, e, setze) {
      box.querySelectorAll("[data-k-level]").forEach((b) => b.addEventListener("click", () => {
        const l = b.dataset.kLevel;
        const levels = e.levels.includes(l) ? e.levels.filter((x) => x !== l) : [...e.levels, l];
        if (levels.length) setze({ levels });
      }));
      box.querySelectorAll("[data-k-zeit]").forEach((b) => b.addEventListener("click", () => setze({ zeit: Number(b.dataset.kZeit) })));
      box.querySelectorAll("[data-k-pro]").forEach((b) => b.addEventListener("click", () => setze({ proPerson: Number(b.dataset.kPro) })));
      const ta = box.querySelector("#bo-eigene");
      ta?.addEventListener("change", () => setze({ eigene: erk.eigeneAus(ta.value) }));
    },
    marke: (k, id) => (k && k.erklaerer === id && (k.phase === "bereit" || k.phase === "erklaeren") ? "🗣️ " : ""),
    status(k, name) {
      if (k.phase === "bereit") return te("bo.erk.k.ready", "{name} is next · round {n}", { name: name(k.erklaerer), n: k.zug });
      if (k.phase === "erklaeren") return `🗣️ ${te("bo.erk.k.explaining", "{name} is explaining · round {n} · {g} guessed", { name: name(k.erklaerer), n: k.zug, g: k.erraten })}`;
      if (k.phase === "pause") return te("bo.erk.k.pause", "Round {n} over · {g} guessed", { n: k.zug, g: k.erraten });
      return "";
    },
  };
}

export function dominoLehrkraft() {
  const TYP = {
    artikel: () => esc(games.print.dominoArticleLabel ?? t("bo.dom.typ.artikel", "Article")),
    plural: () => te("bo.dom.typ.plural", "Plural"),
    bedeutung: () => te("bo.dom.typ.bedeutung", "Word ↔ meaning"),
  };
  return {
    prefix: dom.PREFIX,
    trackName: "domino",
    get titel() { return t("bo.dom.title", "Domino"); },
    get sogehts() { return t("bo.dom.k.how", "Every room builds a chain. The tiles are shared out among the phones. Whoever has the matching tile lays it and says in the video call: \"I have … Who has …?\""); },
    liesEinst: liesDominoEinst,
    liesKurz: dom.liesKurz,
    endeEigen: true,
    einstHtml: (e) =>
      zeile(te("bo.k.level", "Level"), gruppe(te("bo.k.level", "Level"), dom.LEVELS.map((l) => chip("k-level", l, e.level === l, l)).join(""))) +
      zeile(te("bo.dom.k.type", "Type"), gruppe(te("bo.dom.k.type", "Type"), dom.TYPEN.map((x) => chip("k-typ", x, e.typ === x, TYP[x]())).join(""))) +
      (e.typ === "bedeutung" && SPRACHEN.length > 1 ? zeile(te("bo.dom.k.lang", "Meaning in"), gruppe(te("bo.dom.k.lang", "Meaning in"), SPRACHEN.map((l) => chip("k-lang", l, e.lang === l, esc(MEANING_LANGS[l].label))).join(""))) : "") +
      zeile(te("bo.dom.k.tiles", "Tiles"), gruppe(te("bo.dom.k.tiles.aria", "Tiles per room"), dom.ANZAHL.map((n) => chip("k-anzahl", n, e.anzahl === n, String(n))).join(""))),
    bindEinst(box, e, setze) {
      box.querySelectorAll("[data-k-level]").forEach((b) => b.addEventListener("click", () => setze({ level: b.dataset.kLevel })));
      box.querySelectorAll("[data-k-typ]").forEach((b) => b.addEventListener("click", () => setze({ typ: b.dataset.kTyp })));
      box.querySelectorAll("[data-k-lang]").forEach((b) => b.addEventListener("click", () => setze({ lang: b.dataset.kLang })));
      box.querySelectorAll("[data-k-anzahl]").forEach((b) => b.addEventListener("click", () => setze({ anzahl: Number(b.dataset.kAnzahl) })));
    },
    marke: () => "",
    status(k) {
      if (k.phase === "legen") return `🔗 ${te("bo.dom.k.laid", "{g}/{s} tiles laid · {f} mistakes", { g: k.gelegt, s: k.steine, f: k.fehler })}`;
      if (k.phase === "ende") return `🏁 ${te("bo.dom.k.done", "Chain complete in {z} · {f} mistakes", { z: dom.dauerText(k.dauer), f: k.fehler })}`;
      return "";
    },
  };
}
