// Breakout rooms for a class: how the teacher's page puts people into rooms (port of the room
// helpers in deutschacademy src/lib/wuerfelspiel/klasse.js, which the breakout games share
// upstream; the dice game itself is not here). Pure, no DOM. The texts come back as i18n keys
// with English fallbacks: the caller passes them through `t`.
import { makePin } from "@icanspeak/core/live/protocol.js";

export { makePin };
export const PIN_RE = /^[1-9][0-9]{5}$/;
export const MAX_RAEUME = 20;
export const MIN_GRUPPE = 2;
export const MAX_GRUPPE = 8;

/** People per room from an assignment: [count of room 1, …]. */
export function belegung(zuteilung, n) {
  const c = Array.from({ length: n }, () => 0);
  for (const r of Object.values(zuteilung)) if (r >= 1 && r <= n) c[r - 1] += 1;
  return c;
}

/** Where a newcomer goes: the room with the fewest people (tie: lowest number, or random with `rnd`). */
export function kleinsterRaum(zuteilung, n, rnd = null) {
  const c = belegung(zuteilung, n);
  const min = Math.min(...c);
  const kandidaten = c.map((x, i) => (x === min ? i + 1 : 0)).filter(Boolean);
  return rnd ? kandidaten[Math.floor(rnd() * kandidaten.length)] : kandidaten[0];
}

/** A room number from untrusted input, or null. */
export function raumNr(raw, n = MAX_RAEUME) {
  const r = Number(raw);
  return Number.isInteger(r) && r >= 1 && r <= n ? r : null;
}

/**
 * A courtesy wait before a room starts: it may start when it has its full size, or after
 * WARTEZEIT with at least two; one person alone always waits. "Start now" (from two) ends the
 * wait early. Once it runs (los), it runs. `grund` = [i18n key, English, vars] or absent.
 */
export const WARTEZEIT = 60_000;
export function startStatus(stand, groesse = 4, jetzt = Date.now()) {
  const n = stand?.spieler.length ?? 0;
  if (stand?.los) return { bereit: true, n, rest: 0 };
  const g = Math.max(MIN_GRUPPE, Math.min(MAX_GRUPPE, groesse | 0 || 4));
  const rest = Math.max(0, WARTEZEIT - (jetzt - (stand?.seit ?? jetzt)));
  if (n < 2) return { bereit: false, n, g, rest, grund: ["bo.why.alone", "Nobody plays alone: waiting for the group."] };
  if (n >= g || rest === 0) return { bereit: true, n, g, rest: 0 };
  return { bereit: false, n, g, rest, grund: ["bo.why.wait", "Waiting for players: {n} of {g} here", { n, g }] };
}

/**
 * Where a newcomer goes when the rooms grow on their own: rooms fill up to `groesse`; after that
 * latecomers join the existing rooms (one more than groesse); once there are `mindest`
 * latecomers too many (groesse − 1, at least 2), a new room opens and they move into it.
 * With 4 per room: 12 → 4/4/4, 13 → 5/4/4, 14 → 5/5/4, 15 → 4/4/4/3.
 * Returns { raeume, map, umzuege }. ankunft: { id: time } (the newcomer must be in it).
 */
export function regelPlatz({ map, raeume, groesse, ankunft }, id, rnd = Math.random) {
  const g = Math.max(MIN_GRUPPE, Math.min(MAX_GRUPPE, groesse | 0 || 4));
  const mindest = Math.max(2, g - 1);
  const obergrenze = g + 1;
  const m = { ...map };
  let r = Math.max(1, raeume | 0);
  const c = belegung(m, r);
  const platz = Math.min(...c) < obergrenze;
  if (platz) m[id] = kleinsterRaum(m, r, rnd);
  const zuViel = belegung(m, r).reduce((a, n) => a + Math.max(0, n - g), 0) + (platz ? 0 : 1);
  if (r >= MAX_RAEUME || (platz && zuViel < mindest)) return { raeume: r, map: m, umzuege: [] };
  const neu = r + 1;
  const raus = [];
  for (let k = 1; k <= r; k++) {
    const drin = Object.keys(m).filter((x) => m[x] === k).sort((a, b) => (ankunft[b] ?? 0) - (ankunft[a] ?? 0));
    raus.push(...drin.slice(0, Math.max(0, drin.length - g)));
  }
  if (!platz) raus.push(id);
  for (const x of raus) m[x] = neu;
  return { raeume: neu, map: m, umzuege: raus.filter((x) => x !== id && map[x]).map((x) => [x, neu]) };
}

/** The rule in words for the teacher, as [i18n key, English, vars]. */
export function regelText(groesse) {
  const g = Math.max(MIN_GRUPPE, Math.min(MAX_GRUPPE, groesse | 0 || 4));
  return ["bo.rule.rooms", "Rooms fill up to {g}. Latecomers first join an existing room (then {g1}); once there are {m} latecomers, a new room opens and they play there together.", { g, g1: g + 1, m: Math.max(2, g - 1) }];
}

/**
 * "Learners per room" changed: the people of the rooms that have not started are split again
 * into rooms of about that size – never anyone alone. Running rooms stay (unless over-full).
 * Returns { raeume, map, umzuege }. offen: room numbers that have not started.
 */
export function neuAufteilen({ map, raeume, groesse, ankunft = {} }, offen) {
  const g = Math.max(MIN_GRUPPE, Math.min(MAX_GRUPPE, groesse | 0 || 4));
  const frueh = (a, b) => (ankunft[a] ?? 0) - (ankunft[b] ?? 0) || a.localeCompare(b);
  const leute = Object.keys(map).filter((id) => offen.includes(map[id]));
  for (let r = 1; r <= raeume; r++) {
    if (offen.includes(r)) continue;
    const drin = Object.keys(map).filter((id) => map[id] === r).sort(frueh);
    if (drin.length > g + 1) leute.push(...drin.slice(g));
  }
  leute.sort(frueh);
  if (!leute.length) return { raeume, map: { ...map }, umzuege: [] };
  let k = Math.max(1, Math.round(leute.length / g));
  while (k > 1 && Math.floor(leute.length / k) < 2) k -= 1;
  const ziele = [...offen].sort((a, b) => a - b).slice(0, k);
  let r = raeume;
  while (ziele.length < k && r < MAX_RAEUME) ziele.push(++r);
  const m = { ...map };
  leute.forEach((id, i) => { m[id] = ziele[i % ziele.length]; });
  while (r > 1 && !Object.values(m).includes(r)) r -= 1;
  const umzuege = leute.filter((id) => m[id] !== map[id]).map((id) => [id, m[id]]);
  return { raeume: r, map: m, umzuege };
}
