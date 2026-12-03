// Explain the word in breakout rooms (port of deutschacademy src/lib/breakout/erklaeren.js,
// "Wörter erklären"), the rules of one room. One person after another explains: their phone
// shows a card (the word, the words they may not say), they explain it in the video call, and
// when someone says it, they tap that person's name – one point for each of the two, next card.
// "Skip" = next card, no points. The card never goes over the channel before it is done: the
// explainer's phone draws it and leads the room while it is here.
//
// Phases: warten → bereit (the next one gets ready, "Go!") → erklaeren (the time runs) →
// pause (everyone sees the words of the turn) → bereit … → ende. Pure, no DOM. Wiring: erklaerenSpiel.js.
import { basisStand, cleanId, int, liesBasis, naechsterDran, oneLine, plus } from "./raum.js";

export const PREFIX = "erk";
export const PHASEN = ["warten", "bereit", "erklaeren", "pause", "ende"];
export const ZEITEN = [60, 90, 120]; // seconds per turn
export const PRO_PERSON = [1, 2, 3]; // how often everyone explains
export const LEVELS = ["A1", "A2", "B1", "B2"];
export const BEREIT_MS = 20_000; // "Go!" – or it starts by itself
export const PAUSE_MS = 9_000; // the words of the turn stay this long
export const KARTEN_MAX = 40; // cards shown per turn

// ── Settings (teacher → every phone) ───────────────────────────────────────────────────
/** { levels, zeit, proPerson, eigene: [string] } from untrusted input. */
export function liesEinstellungen(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const levels = (Array.isArray(r.levels) ? r.levels : []).filter((l) => LEVELS.includes(l));
  const eigene = (Array.isArray(r.eigene) ? r.eigene : []).map((w) => oneLine(w, 40)).filter(Boolean).slice(0, 80);
  return {
    levels: levels.length ? [...new Set(levels)] : ["A1"],
    zeit: ZEITEN.includes(r.zeit) ? r.zeit : 60,
    proPerson: PRO_PERSON.includes(r.proPerson) ? r.proPerson : 2,
    eigene,
  };
}

// ── State ──────────────────────────────────────────────────────────────────────────────
// basis + { erklaerer, zug, karten: [{ w, von }], benutzt: [w] }   spieler: + { z }
// karten = the cards of this turn that are done (w = the word as shown, von = who said it, null = skipped)

export function neuerStand(jetzt = Date.now()) {
  return { ...basisStand(jetzt), erklaerer: null, zug: 0, zeit: 60, karten: [], benutzt: [] };
}

export const neuerSpieler = () => ({ z: 0 });

export function liesStand(raw) {
  const b = liesBasis(raw, PHASEN, (s) => ({ z: int(s.z, 0, 9, 0) }));
  if (!b) return null;
  return {
    ...b,
    erklaerer: cleanId(raw.erklaerer),
    zug: int(raw.zug, 0, 99, 0),
    zeit: ZEITEN.includes(raw.zeit) ? raw.zeit : 60,
    karten: (Array.isArray(raw.karten) ? raw.karten : []).slice(0, KARTEN_MAX)
      .map((k) => ({ w: oneLine(k?.w, 60), von: cleanId(k?.von) })).filter((k) => k.w),
    benutzt: (Array.isArray(raw.benutzt) ? raw.benutzt : []).map((w) => oneLine(w, 60)).filter(Boolean).slice(-150),
  };
}

/** The explainer leads while present (only their phone knows the card). */
export const vorrang = (stand) => (stand.phase === "bereit" || stand.phase === "erklaeren" ? stand.erklaerer : null);

/** The next turn: the next one gets ready. Ends the game when everyone present had their turns. */
export function naechsterZug(stand, hier, { proPerson, zeit }) {
  const id = naechsterDran(stand, hier, proPerson, stand.erklaerer);
  if (!id) return plus(stand, { los: true, phase: "ende", erklaerer: null, rest: 0 });
  return plus(stand, { los: true, phase: "bereit", erklaerer: id, zug: stand.zug + 1, rest: BEREIT_MS, zeit, karten: [] });
}

/** "Go!": the time runs; the turn counts for the explainer. */
export function los(stand) {
  if (stand.phase !== "bereit") return stand;
  return plus(stand, {
    phase: "erklaeren", rest: stand.zeit * 1000, karten: [],
    spieler: stand.spieler.map((s) => (s.id === stand.erklaerer ? { ...s, z: s.z + 1 } : s)),
  });
}

/** Someone said the word: a point for them and one for the explainer. von = null: skipped. */
export function karteFertig(stand, wort, von) {
  if (stand.phase !== "erklaeren" || !oneLine(wort, 60)) return stand;
  const gueltig = von && von !== stand.erklaerer && stand.spieler.some((s) => s.id === von) ? von : null;
  return plus(stand, {
    karten: [...stand.karten, { w: oneLine(wort, 60), von: gueltig }].slice(-KARTEN_MAX),
    benutzt: [...stand.benutzt, oneLine(wort, 60)].slice(-150),
    spieler: gueltig ? stand.spieler.map((s) => (s.id === gueltig || s.id === stand.erklaerer ? { ...s, punkte: s.punkte + 1 } : s)) : stand.spieler,
  });
}

/** Time is up (or the explainer is gone): everyone sees the words of the turn. */
export function zugEnde(stand) {
  if (stand.phase !== "erklaeren") return stand;
  return plus(stand, { phase: "pause", rest: PAUSE_MS });
}

/** The one getting ready left or passed: their turn counts, the next one gets ready. */
export function ueberspringeZug(stand, hier, opts) {
  if (stand.phase !== "bereit") return stand;
  const s = { ...stand, spieler: stand.spieler.map((x) => (x.id === stand.erklaerer ? { ...x, z: x.z + 1 } : x)) };
  return naechsterZug(s, hier, opts);
}

/** Same players, points to zero, everyone explains again. */
export function nochmal(stand) {
  return plus(stand, {
    phase: "warten", los: false, seit: Date.now(), erklaerer: null, zug: 0, rest: 0, karten: [],
    spieler: stand.spieler.map((s) => ({ ...s, punkte: 0, z: 0 })),
  });
}

/** Guessed in this turn. */
export const erraten = (stand) => stand.karten.filter((k) => k.von).length;

// ── The short summary for the teacher's room card ──────────────────────────────────────
export function kurzVon(stand) {
  return {
    v: stand.v, phase: stand.phase, los: stand.los, seit: stand.seit, zug: stand.zug, erklaerer: stand.erklaerer,
    erraten: erraten(stand), spieler: stand.spieler.map((s) => ({ id: s.id, name: s.name, punkte: s.punkte })),
  };
}
export function liesKurz(raw) {
  const b = liesBasis({ ...raw, rest: 0 }, PHASEN);
  if (!b) return null;
  return { ...b, zug: int(raw.zug, 0, 99, 0), erklaerer: cleanId(raw.erklaerer), erraten: int(raw.erraten, 0, 99, 0) };
}

// ── Cards (the explainer's phone draws them) ─────────────────────────────────────────────
// Upstream folds German (äöüß); here any language: lower case, accents off, letters only.
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}]/gu, "");

/** Own words of the teacher: one per line (or separated by ;). */
export function eigeneAus(text) {
  return String(text ?? "").split(/\n|;/).map((z) => oneLine(z, 40)).filter(Boolean).slice(0, 80);
}

/**
 * The next card from the pool: not done in this room yet (all done: from all again).
 * pool = [{ wort, verboten: [..], tr: { lang: text } }]
 */
export function naechsteKarte(pool, benutzt = [], rnd = Math.random) {
  if (!pool.length) return null;
  const weg = new Set(benutzt.map(norm));
  const frei = pool.filter((k) => !weg.has(norm(k.wort)));
  const aus = frei.length ? frei : pool;
  return aus[Math.floor(rnd() * aus.length)];
}
