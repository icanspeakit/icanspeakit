// The rules of the dice speaking game, pure functions (port of deutschacademy
// src/lib/wuerfelspiel/klasse.js, the game-state part; the breakout-room part comes with a later
// item). The board is a snake of FELDER fields: 0 = Start, FELDER - 1 = Finish; field k has
// task type (k - 1) % 6, so the six situations of a topic come in story order, three times over.
//
// State: { v, thema, spieler: [{ id, name, pos }], dran, sieger, karte }
//   v = version (grows with every change), dran = whose turn (index), sieger = winner index or
//   null, karte = the field whose card is open, or null.

export const FELDER = 22;
export const MAX_SPIELER = 5;

export function cleanName(raw) {
  return String(raw ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 14);
}

export function neuerStand(thema) {
  return { v: 0, thema, spieler: [], dran: 0, sieger: null, karte: null };
}

/** A saved state, checked; null if it is not one. `themen` = the topic ids of this course. */
export function liesStand(raw, themen) {
  if (!raw || typeof raw !== "object") return null;
  if (!themen.includes(raw.thema) || !Array.isArray(raw.spieler) || !raw.spieler.length || raw.spieler.length > MAX_SPIELER) return null;
  const spieler = [];
  for (const s of raw.spieler) {
    if (!s || typeof s.id !== "string" || s.id.length > 40) return null;
    const pos = Number(s.pos);
    if (!Number.isInteger(pos) || pos < 0 || pos >= FELDER) return null;
    spieler.push({ id: s.id, name: cleanName(s.name) || "?", pos });
  }
  const v = Number.isInteger(raw.v) && raw.v >= 0 ? raw.v : 0;
  const dran = Number.isInteger(raw.dran) && raw.dran >= 0 && raw.dran < spieler.length ? raw.dran : 0;
  const sieger = Number.isInteger(raw.sieger) && raw.sieger >= 0 && raw.sieger < spieler.length ? raw.sieger : null;
  const karte = Number.isInteger(raw.karte) && raw.karte > 0 && raw.karte < FELDER - 1 ? raw.karte : null;
  return { v, thema: raw.thema, spieler, dran, sieger, karte };
}

/** The roll of `n` by the player whose turn it is: the token moves, the card opens (or the goal). */
export function wurf(stand, n) {
  const i = stand.dran;
  const s = stand.spieler[i];
  if (!s || stand.sieger !== null || stand.karte !== null) return stand;
  const pos = Math.min(s.pos + n, FELDER - 1);
  const spieler = stand.spieler.map((x, j) => (j === i ? { ...x, pos } : x));
  const ziel = pos === FELDER - 1;
  return { ...stand, v: stand.v + 1, spieler, sieger: ziel ? i : null, karte: ziel ? null : pos };
}

/** The card is done: the next player's turn. */
export function weiter(stand) {
  const n = stand.spieler.length;
  if (!n) return stand;
  return { ...stand, v: stand.v + 1, karte: null, dran: (stand.dran + 1) % n };
}

/** Same players, everyone back at the start; the one after the winner begins. */
export function nochmal(stand) {
  const n = stand.spieler.length;
  return {
    ...stand,
    v: stand.v + 1,
    spieler: stand.spieler.map((s) => ({ ...s, pos: 0 })),
    dran: n ? ((stand.sieger ?? stand.dran) + 1) % n : 0,
    sieger: null,
    karte: null,
  };
}

/** Who plays the second role on a card: the next player (alone: nobody, null). */
export function partner(stand) {
  const n = stand.spieler.length;
  if (n < 2) return null;
  return stand.spieler[(stand.dran + 1) % n];
}

/**
 * A course's topics (src/data/wuerfelspiel.json), checked at build time: every topic has an id,
 * a title, a level, an emoji, both roles and exactly six fields, each with a title, an emoji,
 * both tasks and phrases for both roles. Returns a list of problems ([] = fine).
 */
export function pruefeThemen(themen) {
  const fehler = [];
  if (!Array.isArray(themen) || !themen.length) return ["topics: none"];
  const ids = new Set();
  const text = (x) => typeof x === "string" && x.trim() !== "";
  themen.forEach((t, i) => {
    const wo = `topics[${i}]${t?.id ? ` (${t.id})` : ""}`;
    if (!text(t?.id) || ids.has(t.id)) fehler.push(`${wo}: id missing or twice`);
    ids.add(t?.id);
    for (const k of ["title", "level", "emoji"]) if (!text(t?.[k])) fehler.push(`${wo}: ${k} missing`);
    if (!text(t?.roles?.a) || !text(t?.roles?.b)) fehler.push(`${wo}: roles.a / roles.b missing`);
    if (!Array.isArray(t?.fields) || t.fields.length !== 6) { fehler.push(`${wo}: needs exactly 6 fields`); return; }
    t.fields.forEach((f, j) => {
      const fw = `${wo}.fields[${j}]`;
      for (const k of ["id", "emoji", "title", "a", "b"]) if (!text(f?.[k])) fehler.push(`${fw}: ${k} missing`);
      for (const r of ["a", "b"]) {
        const p = f?.phrases?.[r];
        if (!Array.isArray(p) || !p.length || !p.every(text)) fehler.push(`${fw}: phrases.${r} missing`);
      }
    });
  });
  return fehler;
}
