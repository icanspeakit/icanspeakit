// Breakout-room games (port of deutschacademy src/lib/breakout/raum.js): the shared rules of one
// room – the players, who leads the room, which state is newer. One leader per room writes the
// state, every state has a version, the newest wins. The game decides everything else
// (erklaeren.js, domino.js). Pure, no DOM. Field names stay as upstream (German), so the two stay
// comparable.
import { cleanName } from "@icanspeak/core/live/protocol.js";

export { cleanName };
export const SPIELER_MAX = 12;
export const WEG_MS = 8_000; // someone gone this long loses their turn / their tiles

export const int = (n, lo, hi, dflt) => (Number.isInteger(n) && n >= lo && n <= hi ? n : dflt);
export const oneLine = (s, max) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
export const cleanId = (s) => (typeof s === "string" && s.length >= 3 && s.length <= 40 && /^[A-Za-z0-9_-]+$/.test(s) ? s : null);
export const plus = (s, teil) => ({ ...s, ...teil, v: s.v + 1 });

/** The fields every room state has. */
export function basisStand(jetzt = Date.now()) {
  return { v: 0, seit: jetzt, los: false, phase: "warten", spieler: [], rest: 0 };
}

/** The common fields of a state from the network; null if it is not one. extra(s) reads a player's own fields. */
export function liesBasis(raw, phasen, extra = () => ({})) {
  if (!raw || typeof raw !== "object" || !Number.isInteger(raw.v) || raw.v < 0) return null;
  if (!phasen.includes(raw.phase) || !Array.isArray(raw.spieler) || raw.spieler.length > SPIELER_MAX * 3) return null;
  const spieler = [];
  for (const s of raw.spieler) {
    const id = cleanId(s?.id);
    if (!id || spieler.some((x) => x.id === id)) return null;
    spieler.push({ id, name: cleanName(s.name) || "?", punkte: int(s.punkte, 0, 99999, 0), ...extra(s) });
  }
  return {
    v: raw.v,
    seit: Number.isFinite(raw.seit) ? raw.seit : 0,
    los: raw.los === true,
    phase: raw.phase,
    spieler,
    rest: int(raw.rest, 0, 600_000, 0),
  };
}

/** The newer of two states: higher version; on a tie the one with more players, then a stable order. */
export function neuerer(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (b.v !== a.v) return b.v > a.v ? b : a;
  if (b.spieler.length !== a.spieler.length) return b.spieler.length > a.spieler.length ? b : a;
  return JSON.stringify(b) > JSON.stringify(a) ? b : a;
}

/** Who writes the room's state: `vorrang` while present, else the present player with the lowest id. */
export function fuehrer(stand, hier, vorrang = null) {
  if (vorrang && hier.includes(vorrang)) return vorrang;
  const imSpiel = (stand?.spieler ?? []).map((s) => s.id).filter((id) => hier.includes(id)).sort();
  return imSpiel[0] ?? [...hier].sort()[0] ?? null;
}

/** People present who are not in the game yet join (in the order they came). neu(p) = a new player's own fields. */
export function nimmAuf(stand, anwesend, neu = () => ({})) {
  const dazu = anwesend
    .filter((p) => cleanId(p.id) && !stand.spieler.some((s) => s.id === p.id))
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || a.id.localeCompare(b.id));
  if (!dazu.length) return stand;
  return plus(stand, { spieler: [...stand.spieler, ...dazu.map((p) => ({ id: p.id, name: cleanName(p.name) || "?", punkte: 0, ...neu(stand) }))] });
}

/** Renamed players take their new name. Same object if nothing changed. */
export function namenAktualisieren(stand, anwesend) {
  let geaendert = false;
  const spieler = stand.spieler.map((s) => {
    const name = cleanName(anwesend.find((x) => x.id === s.id)?.name);
    if (name && name !== s.name) { geaendert = true; return { ...s, name }; }
    return s;
  });
  return geaendert ? plus(stand, { spieler }) : stand;
}

/** A player left the room (the teacher moved them): out of the list. */
export function entferne(stand, id) {
  if (!stand.spieler.some((s) => s.id === id)) return stand;
  return plus(stand, { spieler: stand.spieler.filter((s) => s.id !== id) });
}

/** Ranking: most points first, then by name. */
export const rangliste = (stand) => [...(stand?.spieler ?? [])].sort((a, b) => b.punkte - a.punkte || a.name.localeCompare(b.name));

/**
 * Whose turn is next: among those present, the one who had fewest turns (`z`); on a tie the one
 * after `zuletzt` in the list. null when everyone present had `proPerson` turns.
 */
export function naechsterDran(stand, hier, proPerson, zuletzt) {
  const da = stand.spieler.filter((s) => hier.includes(s.id) && (s.z ?? 0) < proPerson);
  if (!da.length) return null;
  const min = Math.min(...da.map((s) => s.z ?? 0));
  const kand = da.filter((s) => (s.z ?? 0) === min);
  const n = stand.spieler.length;
  const ab = stand.spieler.findIndex((s) => s.id === zuletzt);
  for (let k = 1; k <= n; k++) {
    const s = stand.spieler[(ab + k + n) % n];
    if (kand.includes(s)) return s.id;
  }
  return kand[0].id;
}

/** Fisher–Yates on a copy. */
export function mischen(xs, rnd = Math.random) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
