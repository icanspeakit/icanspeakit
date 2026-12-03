// Domino in breakout rooms (port of deutschacademy src/lib/breakout/domino.js), the rules of one
// room: "I have … – who has …?". The tiles of a closed ring (as on the printed sheet,
// ../spiele/domino.js) are dealt to the phones; the first one lies on the table. Every phone sees
// the chain and its own tiles. Whoever holds the tile that fits the open end lays it and says it
// in the video call. A wrong tile counts as a mistake for the room. The room plays together
// against the clock: done when the ring closes.
//
// Tile i is [A of item i | B of item i+1], so a tile j fits after the open end when B of item j
// equals it. With articles several tiles fit (articles repeat); should no tile fit any more
// although some are left, a new chain begins with one of them.
//
// Phases: warten → legen → ende. Pure, no DOM. Wiring: dominoSpiel.js. The items come from the
// printable domino's itemsFor (the course's article and plural rules, src/course/games.js print).
import { basisStand, cleanId, int, liesBasis, mischen, oneLine, plus } from "./raum.js";

export const PREFIX = "dom";
export const PHASEN = ["warten", "legen", "ende"];
export const TYPEN = ["artikel", "plural", "bedeutung"];
export const ANZAHL = [12, 16, 20, 24];
export const LEVELS = ["A1", "A2", "B1", "B2"];
export const STEINE_MAX = 24;
export const TIPP_MS = 25_000; // nobody lays: the phone with a fitting tile says so
export const ZEIGEN_MS = 45_000; // still nobody: the fitting tile lights up

// ── Settings ───────────────────────────────────────────────────────────────────────────
/** sprachen: the meaning languages this course has (common.js MEANING_LANGS keys). */
export function liesEinstellungen(raw, sprachen = ["en"]) {
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    level: LEVELS.includes(r.level) ? r.level : "A1",
    typ: TYPEN.includes(r.typ) ? r.typ : "artikel",
    anzahl: ANZAHL.includes(r.anzahl) ? r.anzahl : 16,
    lang: sprachen.includes(r.lang) ? r.lang : sprachen[0] ?? "en",
  };
}

// ── State ──────────────────────────────────────────────────────────────────────────────
// basis + { runde, typ, steine: [{ l, r }], hand: { id: [i] }, kette: [i], neu: [i] (tiles that
// began a new chain), fehler, start (ms the laying began), dauer (ms, at the end), versuch: { id, i, ok, n } }

export function neuerStand(jetzt = Date.now()) {
  return { ...basisStand(jetzt), runde: 0, typ: "artikel", steine: [], hand: {}, kette: [], neu: [], fehler: 0, start: 0, dauer: 0, versuch: null };
}
export const neuerSpieler = () => ({});

const idx = (n, k) => (Number.isInteger(n) && n >= 0 && n < k ? n : null);

export function liesStand(raw) {
  const b = liesBasis(raw, PHASEN);
  if (!b) return null;
  const steine = (Array.isArray(raw.steine) ? raw.steine : []).slice(0, STEINE_MAX)
    .map((s) => ({ l: oneLine(s?.l, 60), r: oneLine(s?.r, 60) }));
  if (steine.some((s) => !s.l || !s.r)) return null;
  const k = steine.length;
  const liste = (xs) => [...new Set((Array.isArray(xs) ? xs : []).map((n) => idx(n, k)).filter((n) => n !== null))];
  const hand = {};
  if (raw.hand && typeof raw.hand === "object") {
    for (const [id, xs] of Object.entries(raw.hand).slice(0, 40)) if (cleanId(id)) hand[id] = liste(xs);
  }
  const v = raw.versuch;
  return {
    ...b,
    runde: int(raw.runde, 0, 999, 0),
    typ: TYPEN.includes(raw.typ) ? raw.typ : "artikel",
    steine,
    hand,
    kette: liste(raw.kette),
    neu: liste(raw.neu),
    fehler: int(raw.fehler, 0, 999, 0),
    start: Number.isFinite(raw.start) ? raw.start : 0,
    dauer: int(raw.dauer, 0, 24 * 3600_000, 0),
    versuch: v && typeof v === "object" && cleanId(v.id) && idx(v.i, k) !== null ? { id: v.id, i: v.i, ok: v.ok === true, n: int(v.n, 0, 9999, 0) } : null,
  };
}

/** B of item j: what the open end must show for tile j to fit (the right half of the tile before it in the ring). */
export const bVon = (stand, j) => stand.steine[(j - 1 + stand.steine.length) % stand.steine.length]?.r;
/** The open end of the chain: the right half of the last tile laid. */
export const offen = (stand) => (stand.kette.length ? stand.steine[stand.kette.at(-1)]?.r ?? "" : "");
export const gelegt = (stand, i) => stand.kette.includes(i);
/** Does tile i fit the open end now? */
export const passt = (stand, i) => !gelegt(stand, i) && bVon(stand, i) === offen(stand);
/** Tiles not laid yet, in all hands. */
export const uebrig = (stand) => stand.steine.map((_, i) => i).filter((i) => !gelegt(stand, i));

/** Deal: tile 0 lies on the table, the rest go round the present players (shuffled). */
export function austeilen(stand, steine, hier, typ, rnd = Math.random, jetzt = Date.now()) {
  const ids = stand.spieler.map((s) => s.id).filter((id) => hier.includes(id));
  const hand = Object.fromEntries(ids.map((id) => [id, []]));
  mischen(steine.map((_, i) => i).slice(1), rnd).forEach((i, n) => hand[ids[n % ids.length]].push(i));
  return plus(stand, {
    los: true, phase: "legen", runde: stand.runde + 1, typ, steine, hand, kette: [0], neu: [0], fehler: 0, start: jetzt, dauer: 0, versuch: null,
  });
}

/**
 * A phone lays tile i. Fits: on the chain, a point, out of the hand (and the ring closed → ende).
 * Does not fit: a mistake for the room, the tile stays.
 */
export function lege(stand, id, i, jetzt = Date.now()) {
  if (stand.phase !== "legen" || !stand.hand[id]?.includes(i)) return stand;
  const n = (stand.versuch?.n ?? 0) + 1;
  if (!passt(stand, i)) return plus(stand, { fehler: stand.fehler + 1, versuch: { id, i, ok: false, n } });
  let s = plus(stand, {
    kette: [...stand.kette, i],
    hand: { ...stand.hand, [id]: stand.hand[id].filter((x) => x !== i) },
    spieler: stand.spieler.map((x) => (x.id === id ? { ...x, punkte: x.punkte + 1 } : x)),
    versuch: { id, i, ok: true, n },
  });
  if (s.kette.length >= s.steine.length) return plus(s, { phase: "ende", dauer: Math.max(0, jetzt - s.start) });
  return neueKetteWennNoetig(s);
}

/** No tile left fits the open end (only with articles): one of the rest begins a new chain. */
export function neueKetteWennNoetig(stand) {
  if (stand.phase !== "legen") return stand;
  const rest = uebrig(stand);
  if (!rest.length || rest.some((i) => passt(stand, i))) return stand;
  const i = rest[0];
  return plus(stand, {
    kette: [...stand.kette, i], neu: [...stand.neu, i],
    hand: Object.fromEntries(Object.entries(stand.hand).map(([id, xs]) => [id, xs.filter((x) => x !== i)])),
  });
}

/**
 * Hands for the players present: tiles of someone gone go to those here, a newcomer gets a share
 * (from the biggest hands) – so nobody waits with nothing while others hold six.
 */
export function ausgleichen(stand, hier) {
  if (stand.phase !== "legen") return stand;
  const da = stand.spieler.map((s) => s.id).filter((id) => hier.includes(id));
  if (!da.length) return stand;
  const hand = Object.fromEntries(da.map((id) => [id, [...(stand.hand[id] ?? [])]]));
  const lose = Object.entries(stand.hand).filter(([id]) => !da.includes(id)).flatMap(([, xs]) => xs).filter((i) => !gelegt(stand, i));
  const groesse = (id) => hand[id].length;
  for (const i of lose) hand[[...da].sort((a, b) => groesse(a) - groesse(b) || a.localeCompare(b))[0]].push(i);
  for (;;) {
    const sortiert = [...da].sort((a, b) => groesse(a) - groesse(b) || a.localeCompare(b));
    const klein = sortiert[0], gross = sortiert.at(-1);
    if (groesse(gross) - groesse(klein) <= 1) break;
    hand[klein].push(hand[gross].pop());
  }
  const vorher = JSON.stringify(Object.entries(stand.hand).filter(([, xs]) => xs.length).sort());
  const nachher = JSON.stringify(Object.entries(hand).filter(([, xs]) => xs.length).sort());
  return vorher === nachher ? stand : plus(stand, { hand });
}

/** Same players, a new ring. */
export function nochmal(stand) {
  return plus(stand, {
    phase: "warten", los: false, seit: Date.now(), steine: [], hand: {}, kette: [], neu: [], fehler: 0, start: 0, dauer: 0, versuch: null,
    spieler: stand.spieler.map((s) => ({ ...s, punkte: 0 })),
  });
}

export const dauerText = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** k tiles in ring order: tile i = [A_i | B_(i+1)]. items: [{ a, b }]. */
export function ringAus(items, k, rnd = Math.random) {
  const ring = mischen(items, rnd).slice(0, Math.min(k, items.length));
  return ring.map((it, i) => ({ l: oneLine(it.a, 60), r: oneLine(ring[(i + 1) % ring.length].b, 60) }));
}

// ── The short summary for the teacher's room card ──────────────────────────────────────
export function kurzVon(stand) {
  return {
    v: stand.v, phase: stand.phase, los: stand.los, seit: stand.seit, gelegt: stand.kette.length, steine: stand.steine.length,
    fehler: stand.fehler, start: stand.start, dauer: stand.dauer, spieler: stand.spieler.map((s) => ({ id: s.id, name: s.name, punkte: s.punkte })),
  };
}
export function liesKurz(raw) {
  const b = liesBasis({ ...raw, rest: 0 }, PHASEN);
  if (!b) return null;
  return {
    ...b, gelegt: int(raw.gelegt, 0, STEINE_MAX, 0), steine: int(raw.steine, 0, STEINE_MAX, 0), fehler: int(raw.fehler, 0, 999, 0),
    start: Number.isFinite(raw.start) ? raw.start : 0, dauer: int(raw.dauer, 0, 24 * 3600_000, 0),
  };
}
