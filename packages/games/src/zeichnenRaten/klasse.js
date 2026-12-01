// Draw and guess in breakout rooms, the rules of one room (port of deutschacademy
// src/lib/zeichnenRaten/klasse.js). The teacher's page (?class) only says who sits in which room;
// each room then plays on its own: one person draws a word only their phone knows, the others
// see the drawing live and type their guesses (or say them in the video call).
//
// Built on the breakout kit (../breakout/raum.js: versions, leader, joining; klasse.js: the
// assignment; netz.js: the channels). Channels `zrk:<course>:<pin>` (class) and
// `zrk:<course>:<pin>:<r>` (room: strokes, guesses, the room's state) – strokes never reach the
// other rooms. The drawer leads the room while here (only their phone knows the word; the word
// never goes over the channel before the solution).
//
// Differences from upstream: the words are the course's word file (word fields, not levels; own
// words with the course's articles, woerter.js), the article is whatever the course has (none in
// English), no example sentence. Pure, no DOM. Wiring: klasseSpiel.js (phones), klasseLehrkraft.js.
import { basisStand, cleanId, int, liesBasis, mischen, naechsterDran, oneLine, plus } from "../breakout/raum.js";
import { cleanArtikel } from "./protocol.js";
import { hinweisFuer, laengeVon, punkteFuer, PUNKTE } from "./raten.js";
import { GRUPPEN_IDS, poolFuer } from "./woerter.js";

export const PREFIX = "zrk";
export const PHASEN = ["warten", "wahl", "zeichnen", "aufloesung", "ende"];
export const ZEITEN = [60, 90, 120]; // seconds per drawing
export const PRO_PERSON = [1, 2, 3]; // how often everyone draws
export const WAHL_MS = 15_000; // the drawer's time to pick one of three words
export const AUFLOESUNG_MS = 7_000; // the solution stays this long, then the next one draws
export const FALSCHE_MAX = 8; // wrong guesses shown under the drawing
export const EIGENE_MAX = 60;

// ── The class settings (teacher → every phone, in the zuteilung) ───────────────────────

/** { gruppen, zeit, proPerson, eigene: [{ wort, artikel }] } from untrusted input. gruppen [] = all word fields. */
export function liesEinstellungen(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const gruppen = [...new Set((Array.isArray(r.gruppen) ? r.gruppen : []).filter((g) => GRUPPEN_IDS.includes(g)))];
  const eigene = (Array.isArray(r.eigene) ? r.eigene : []).slice(0, EIGENE_MAX)
    .map((e) => ({ wort: oneLine(e?.wort, 40), artikel: cleanArtikel(e?.artikel) })).filter((e) => e.wort);
  return {
    gruppen,
    zeit: ZEITEN.includes(r.zeit) ? r.zeit : 90,
    proPerson: PRO_PERSON.includes(r.proPerson) ? r.proPerson : 2,
    eigene,
  };
}

// ── The game state of one room ───────────────────────────────────────────────────────────
// basis + { zeichner, runde, zeit, laenge, buchstabe, artikel, geloest: { id: punkte },
//   falsche: [{ id, t }], aufl, benutzt }   spieler: + { z } (how often this player has drawn)
// rest = ms left of the choice / the drawing / the solution when this version was made.

export function neuerStand(jetzt = Date.now()) {
  return {
    ...basisStand(jetzt), zeichner: null, runde: 0, zeit: 90,
    laenge: [], buchstabe: "", artikel: "", geloest: {}, falsche: [], aufl: null, benutzt: [],
  };
}

/** A latecomer has not drawn yet, but must not draw before everyone else had a turn: level with the one who drew least. */
export const neuerSpieler = (stand) => ({ z: stand?.los && stand.spieler.length ? Math.min(...stand.spieler.map((s) => s.z ?? 0)) : 0 });

export function liesStand(raw) {
  const b = liesBasis(raw, PHASEN, (s) => ({ z: int(s.z, 0, 9, 0) }));
  if (!b) return null;
  const geloest = {};
  if (raw.geloest && typeof raw.geloest === "object") {
    for (const [id, p] of Object.entries(raw.geloest).slice(0, 36)) if (cleanId(id)) geloest[id] = int(p, 0, 999, 0);
  }
  const a = raw.aufl && typeof raw.aufl === "object" ? {
    wort: oneLine(raw.aufl.wort, 40), artikel: cleanArtikel(raw.aufl.artikel), plural: oneLine(raw.aufl.plural, 40), weg: raw.aufl.weg === true,
  } : null;
  const buchstabe = typeof raw.buchstabe === "string" && [...raw.buchstabe].length === 1 ? raw.buchstabe : "";
  return {
    ...b,
    zeichner: cleanId(raw.zeichner),
    runde: int(raw.runde, 0, 99, 0),
    zeit: ZEITEN.includes(raw.zeit) ? raw.zeit : 90,
    laenge: (Array.isArray(raw.laenge) ? raw.laenge : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 40).slice(0, 3),
    buchstabe,
    artikel: cleanArtikel(raw.artikel),
    geloest,
    falsche: (Array.isArray(raw.falsche) ? raw.falsche : []).slice(0, FALSCHE_MAX)
      .map((f) => ({ id: cleanId(f?.id) ?? "", t: oneLine(f?.t, 40) })).filter((f) => f.t),
    aufl: a?.wort || a?.weg ? a : null,
    benutzt: (Array.isArray(raw.benutzt) ? raw.benutzt : []).filter((w) => typeof w === "string").map((w) => oneLine(w, 40)).slice(-80),
  };
}

/** The drawer leads the room while present (only their phone knows the word). */
export const vorrang = (stand) => stand?.zeichner ?? null;

/** The game begins (or the next turn): the next drawer picks a word. Ends the game if nobody is left. */
export function naechsteRunde(stand, hier, { zeit, proPerson }) {
  const id = naechsterDran(stand, hier, proPerson, stand.zeichner);
  if (!id) return plus(stand, { los: true, phase: "ende", zeichner: null, rest: 0, laenge: [], buchstabe: "", artikel: "", geloest: {}, falsche: [] });
  return plus(stand, {
    los: true, phase: "wahl", zeichner: id, runde: stand.runde + 1, rest: WAHL_MS, zeit,
    laenge: [], buchstabe: "", artikel: "", geloest: {}, falsche: [], aufl: null,
  });
}

/** The drawer passes in the choice: their turn counts, the next one picks. */
export function weitergeben(stand, hier, opts) {
  if (stand.phase !== "wahl") return stand;
  const s = { ...stand, spieler: stand.spieler.map((x) => (x.id === stand.zeichner ? { ...x, z: x.z + 1 } : x)) };
  return naechsteRunde(s, hier, opts);
}

/** The drawer picked a word: the drawing starts. Only the blanks go into the state, never the word. */
export function wortGewaehlt(stand, lemma, zeitMs) {
  if (stand.phase !== "wahl") return stand;
  return plus(stand, {
    phase: "zeichnen", rest: zeitMs, buchstabe: "", artikel: "", geloest: {}, falsche: [],
    laenge: laengeVon(lemma),
    spieler: stand.spieler.map((s) => (s.id === stand.zeichner ? { ...s, z: s.z + 1 } : s)),
  });
}

/** A right guess: points by speed (+ article bonus), at most once per player and round. */
export function richtig(stand, id, art, restMs) {
  if (stand.phase !== "zeichnen" || id === stand.zeichner || stand.geloest[id] !== undefined) return stand;
  if (!stand.spieler.some((s) => s.id === id)) return stand;
  const { summe } = punkteFuer(art, restMs, stand.zeit * 1000);
  return plus(stand, {
    geloest: { ...stand.geloest, [id]: summe },
    spieler: stand.spieler.map((s) => (s.id === id ? { ...s, punkte: s.punkte + summe } : s)),
  });
}

/** A wrong guess shows under the drawing (newest first, a few only). */
export function falsch(stand, id, text) {
  const t = oneLine(text, 40);
  if (!t || stand.phase !== "zeichnen") return stand;
  return plus(stand, { falsche: [{ id, t }, ...stand.falsche].slice(0, FALSCHE_MAX) });
}

/** Hints as the time runs: the first letter after half the time, the article in the last quarter. wort = a pool entry. */
export function hinweise(stand, wort, restMs) {
  if (stand.phase !== "zeichnen") return stand;
  const { buchstabe, artikel } = hinweisFuer(restMs, stand.zeit * 1000, wort);
  if (buchstabe === stand.buchstabe && artikel === stand.artikel) return stand;
  return plus(stand, { buchstabe, artikel, rest: restMs });
}

/** Everyone present who guesses has it? (then the round ends early) */
export function alleHabenEs(stand, hier) {
  const rater = stand.spieler.filter((s) => s.id !== stand.zeichner && hier.includes(s.id));
  return rater.length > 0 && rater.every((s) => stand.geloest[s.id] !== undefined);
}

/**
 * The round ends: the solution for everyone, the drawer's points (per solver). wort = the pool
 * entry the drawer drew, or null when the drawer was gone (aufl.weg).
 */
export function rundeEnde(stand, wort) {
  if (stand.phase !== "zeichnen") return stand;
  const zp = Object.keys(stand.geloest).length * PUNKTE.zeichnerJeLoeser;
  return plus(stand, {
    phase: "aufloesung", rest: AUFLOESUNG_MS,
    aufl: wort ? { wort: wort.lemma, artikel: wort.artikel ?? "", plural: wort.plural ?? "", weg: false } : { wort: "", artikel: "", plural: "", weg: true },
    benutzt: wort ? [...stand.benutzt, wort.lemma].slice(-80) : stand.benutzt,
    spieler: stand.spieler.map((s) => (s.id === stand.zeichner ? { ...s, punkte: s.punkte + zp } : s)),
  });
}

/** Same players, points to zero, everyone draws again. */
export function nochmal(stand) {
  return plus(stand, {
    phase: "warten", los: false, seit: Date.now(), zeichner: null, runde: 0, rest: 0, laenge: [], buchstabe: "", artikel: "",
    geloest: {}, falsche: [], aufl: null, spieler: stand.spieler.map((s) => ({ ...s, punkte: 0, z: 0 })),
  });
}

// ── The short summary of a room for the teacher's overview (on the class channel) ─────────

export function kurzVon(stand) {
  return {
    v: stand.v, phase: stand.phase, los: stand.los, seit: stand.seit, runde: stand.runde, zeichner: stand.zeichner,
    geloest: Object.keys(stand.geloest).length,
    aufl: stand.aufl?.wort ? { wort: stand.aufl.wort, artikel: stand.aufl.artikel } : null,
    spieler: stand.spieler.map((s) => ({ id: s.id, name: s.name, punkte: s.punkte })),
  };
}

export function liesKurz(raw) {
  const b = liesBasis({ ...raw, rest: 0 }, PHASEN);
  if (!b) return null;
  const a = raw.aufl && typeof raw.aufl === "object" ? { wort: oneLine(raw.aufl.wort, 40), artikel: cleanArtikel(raw.aufl.artikel) } : null;
  return { ...b, runde: int(raw.runde, 0, 99, 0), zeichner: cleanId(raw.zeichner), geloest: int(raw.geloest, 0, 99, 0), aufl: a?.wort ? a : null };
}

// ── The sketch for the teacher's room card (drawer → class channel, every few seconds) ────
// A thinned copy of the drawing: points at least 14 apart, at most SKIZZE_MAX numbers in all,
// so a whole picture stays a few KB even with every room drawing at once.
export const SKIZZE_MAX = 2400;
export function skizzeVon(bild, minDist = 14) {
  const out = [];
  let n = 0;
  for (const s of bild?.striche ?? []) {
    const p = [];
    let lx = null, ly = null;
    for (let i = 0; i + 1 < s.p.length; i += 2) {
      const x = s.p[i], y = s.p[i + 1];
      const letzter = i + 2 >= s.p.length;
      if (lx !== null && !letzter && (x - lx) ** 2 + (y - ly) ** 2 < minDist * minDist) continue;
      p.push(Math.round(x), Math.round(y));
      lx = x; ly = y;
    }
    if (!p.length || n + p.length > SKIZZE_MAX) break;
    n += p.length;
    out.push({ f: s.f, w: s.w, p });
  }
  return out;
}
export function liesSkizze(raw) {
  const out = [];
  let n = 0;
  for (const s of Array.isArray(raw) ? raw.slice(0, 120) : []) {
    const p = (Array.isArray(s?.p) ? s.p : []).filter((v) => Number.isFinite(v)).map((v) => Math.max(0, Math.min(1000, Math.round(v))));
    const gerade = p.slice(0, p.length - (p.length % 2));
    if (gerade.length < 2 || n + gerade.length > SKIZZE_MAX) break;
    n += gerade.length;
    out.push({ f: int(s.f, 0, 3, 0), w: int(s.w, 0, 1, 0), p: gerade });
  }
  return out;
}

// ── Words (the drawer's phone picks them from the course's word file) ──────────────────────

/** The pool for the class settings: the teacher's own words first, then the chosen word fields ([] = all). */
export function poolAus(data, { gruppen = [], eigene = [] } = {}) {
  const eig = eigene.map((e, i) => ({ id: `own-${i}`, lemma: e.wort, artikel: e.artikel ?? "", plural: "", en: "", gruppe: "own", pos: e.artikel ? "noun" : "verb" }));
  return poolFuer(data, { gruppen, eigene: eig });
}

/** Three words not drawn in this room yet (fewer left: from all). benutzt = the lemmas drawn. */
export function dreiAus(pool, benutzt = [], rnd = Math.random) {
  const weg = new Set(benutzt);
  const out = mischen(pool.filter((e) => !weg.has(e.lemma)), rnd).slice(0, 3);
  for (const e of mischen(pool, rnd)) { if (out.length >= 3) break; if (!out.includes(e)) out.push(e); }
  return out;
}
