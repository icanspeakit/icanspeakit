// Draw and guess (port of deutschacademy src/lib/zeichnenRaten/protocol.js, "Zeichnen und Raten"):
// one learner draws a word, the drawing shows live on the projector and on every other phone,
// the others guess. A Supabase Realtime channel and nothing else: no table, no account, nothing
// stored on a server. Channel `zr:<course>:<pin>` (the course code keeps the five courses apart
// on one Supabase project).
//
// Pure module (no DOM). Anyone who knows a PIN can write to the channel, so everything that comes
// in goes through a reader that checks shape, range, length and count. Names and guesses are only
// ever set as text, never as HTML. Strokes from anyone but the current drawer are dropped by the
// receiver (`absenderOk`). Field names stay as upstream (German), so the two stay comparable.
import { cleanName, makeId, makePin } from "@icanspeak/core/live/protocol.js";

export { cleanName, makeId, makePin };

export const PIN_RE = /^[1-9]\d{5}$/;
/** The PIN from a typed code or a pasted link. */
export function pinFromInput(raw) {
  const m = String(raw ?? "").replace(/\s+/g, "").match(/[1-9]\d{5}/);
  return m ? m[0] : "";
}
export const channelName = (course, pin) => `zr:${course}:${pin}`;

// ── Caps, derived from the Realtime limits ──────────────────────────────────────────────
// Supabase Free: 100 messages/s, 20 presence messages/s, 256 KB per broadcast, 200 clients.
export const BOARD_W = 1000;
export const BOARD_H = 750; // fixed 4:3, every screen shows the same picture
export const COLORS = 4; // index into the pen colours (brett.js)
export const WIDTHS = 2;
export const POINTS_PER_STROKE = 600; // 300 points (x,y)
export const STROKES_MAX = 120; // per drawing
export const POINTS_MAX = 6000; // numbers in all strokes of one drawing: ~ 30 KB as JSON
export const BATCH_POINTS = 60; // numbers per `striche` message (30 points)
export const SEND_MS = 90; // the drawer's batch interval
export const MIN_DIST = 4; // board units: points closer than this are dropped before sending
export const CHUNK_STROKES = 12; // strokes per `bild` chunk when the drawing is resent
export const GUESS_MAX = 40;
export const GUESS_GAP_MS = 1000; // one guess per second per phone
export const GUESSES_PER_ROUND = 25;
export const ROUND_MAX = 99;
export const ROUNDS_MAX = 20;
export const PLAYERS_MAX = 40;

export const MODES = ["tippen", "rufen"];
export const PHASEN = ["lobby", "wahl", "zeichnen", "aufloesung", "ende"];

const int = (n, lo, hi, dflt) => (Number.isInteger(n) && n >= lo && n <= hi ? n : dflt);
const oneLine = (s, max) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
const cleanId = (s) => (typeof s === "string" && /^[A-Za-z0-9_-]{3,20}$/.test(s) ? s : null);
/** An article as it travels: a short word of letters ("el", "la", "l'"), or "". */
export const cleanArtikel = (s) => (typeof s === "string" && /^[\p{L}'’]{1,4}$/u.test(s) ? s : "");

// ── The room ─────────────────────────────────────────────────────────────────────────────

/**
 * What the teacher's tab announces (presence + "hallo").
 * laenge: how many letters the word has, hinweis: "" | first letter | + the article (only what
 * is allowed to be shown). The word itself is never in the room state.
 */
export function readRaum(raw) {
  if (!raw || typeof raw !== "object") return null;
  const phase = PHASEN.includes(raw.phase) ? raw.phase : null;
  if (!phase) return null;
  const hinweis = raw.hinweis && typeof raw.hinweis === "object" ? raw.hinweis : {};
  return {
    modus: MODES.includes(raw.modus) ? raw.modus : "tippen",
    runde: int(raw.runde, 0, ROUND_MAX, 0),
    runden: int(raw.runden, 1, ROUNDS_MAX, 5),
    phase,
    zeichner: cleanId(raw.zeichner),
    zeichnerName: cleanName(raw.zeichnerName),
    // time left in ms at the moment of sending (each screen counts down from when it received
    // it, so clocks that differ do not matter), zeit = the round's whole length in seconds
    rest: int(raw.rest, 0, 600000, 0),
    zeit: int(raw.zeit, 0, 600, 0),
    pause: raw.pause === true,
    // blanks for the guessers: lengths of the words ("4" or "3 5"), at most 3 words
    laenge: (Array.isArray(raw.laenge) ? raw.laenge : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 40).slice(0, 3),
    hinweis: {
      buchstabe: typeof hinweis.buchstabe === "string" && [...hinweis.buchstabe].length === 1 ? hinweis.buchstabe : "",
      artikel: cleanArtikel(hinweis.artikel),
    },
    gerade: int(raw.gerade, 0, PLAYERS_MAX, 0), // how many have it
    von: int(raw.von, 0, PLAYERS_MAX, 0),
    namenZeigen: raw.namenZeigen !== false,
    at: Number.isFinite(raw.at) ? raw.at : 0,
  };
}

/** Eraser: { s } removes one whole stroke. */
export function readWeg(raw) {
  const s = cleanId(raw?.s);
  return s ? { s } : null;
}

/** Who sent a drawing message. Only the drawer of this round (or the teacher's tab: "host") counts. */
export function absenderOk(raum, von) {
  return !!raum && typeof von === "string" && (von === raum.zeichner || von === "host");
}

/** The newest teacher tab in a room's presence state, as a room, or null. */
export function raumOfPresence(state) {
  const hosts = (state?.host ?? []).map((h) => ({ at: h?.at ?? 0, zr: h?.zr === true, r: readRaum(h) })).filter((h) => h.r && h.zr);
  return hosts.sort((a, b) => b.at - a.at)[0]?.r ?? null;
}

// ── Strokes ──────────────────────────────────────────────────────────────────────────────

/** Clamp a point list to the board: integers 0..1000 / 0..750, pairs only, capped. */
export function cleanPoints(raw, max = POINTS_PER_STROKE) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (let i = 0; i + 1 < raw.length && out.length < max; i += 2) {
    const x = raw[i], y = raw[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    out.push(Math.max(0, Math.min(BOARD_W, Math.round(x))), Math.max(0, Math.min(BOARD_H, Math.round(y))));
  }
  return out;
}

/** Thin a stream of points: drop those closer than MIN_DIST to the last kept one. */
export function thin(points, last = null, minDist = MIN_DIST) {
  const out = [];
  let lx = last ? last[0] : null, ly = last ? last[1] : null;
  for (let i = 0; i + 1 < points.length; i += 2) {
    const x = points[i], y = points[i + 1];
    if (lx !== null && (x - lx) ** 2 + (y - ly) ** 2 < minDist * minDist) continue;
    out.push(x, y);
    lx = x; ly = y;
  }
  return out;
}

/**
 * One stroke message: { s, f, w, p: [x,y,…], e }. s = stroke id (string), f colour index,
 * w width index, e = the stroke has ended. Returns null for anything malformed.
 */
export function readStrich(raw) {
  if (!raw || typeof raw !== "object") return null;
  const s = cleanId(raw.s);
  if (!s) return null;
  const p = cleanPoints(raw.p, BATCH_POINTS * 2);
  if (!p.length && raw.e !== true) return null;
  return { s, f: int(raw.f, 0, COLORS - 1, 0), w: int(raw.w, 0, WIDTHS - 1, 0), p, e: raw.e === true };
}

/** A drawing is a list of strokes { s, f, w, p, e }. */
export const leeresBild = () => ({ striche: [], punkte: 0 });

/**
 * Put one stroke message into a drawing. Same stroke id → points are appended. Caps: points per
 * stroke, strokes and points per drawing. Returns true if something changed.
 */
export function strichAnwenden(bild, m) {
  if (!m) return false;
  let st = bild.striche.find((x) => x.s === m.s);
  if (!st) {
    if (bild.striche.length >= STROKES_MAX) return false;
    st = { s: m.s, f: m.f, w: m.w, p: [], e: false };
    bild.striche.push(st);
  }
  if (st.e && !m.p.length) return false;
  const room = Math.min(POINTS_PER_STROKE - st.p.length, POINTS_MAX - bild.punkte);
  const add = m.p.slice(0, Math.max(0, room));
  if (add.length) { st.p.push(...add); bild.punkte += add.length; }
  if (m.e) st.e = true;
  return add.length > 0 || m.e;
}

export function rueckgaengig(bild) {
  const st = bild.striche.pop();
  if (!st) return false;
  bild.punkte -= st.p.length;
  return true;
}

export function leeren(bild) {
  const had = bild.striche.length > 0;
  bild.striche = [];
  bild.punkte = 0;
  return had;
}

/** The eraser removes whole strokes by id. */
export function strichEntfernen(bild, id) {
  const i = bild.striche.findIndex((x) => x.s === id);
  if (i < 0) return false;
  bild.punkte -= bild.striche[i].p.length;
  bild.striche.splice(i, 1);
  return true;
}

/**
 * The whole drawing as chunks for a late joiner: [{ i, n, runde, striche: [...] }]. Each chunk
 * holds at most CHUNK_STROKES strokes (and stays far below 256 KB).
 */
export function bildInStuecke(bild, runde) {
  const n = Math.max(1, Math.ceil(bild.striche.length / CHUNK_STROKES));
  return Array.from({ length: n }, (_, i) => ({
    i, n, runde,
    striche: bild.striche.slice(i * CHUNK_STROKES, (i + 1) * CHUNK_STROKES).map((s) => ({ s: s.s, f: s.f, w: s.w, p: s.p, e: s.e })),
  }));
}

/** A chunk of the whole drawing: { i, n, runde, striche: [stroke…] } or null. */
export function readBildStueck(raw) {
  if (!raw || typeof raw !== "object") return null;
  const n = int(raw.n, 1, Math.ceil(STROKES_MAX / CHUNK_STROKES), null);
  const i = int(raw.i, 0, 50, null);
  if (n === null || i === null || i >= n) return null;
  const striche = [];
  for (const s of (Array.isArray(raw.striche) ? raw.striche : []).slice(0, CHUNK_STROKES)) {
    const id = cleanId(s?.s);
    if (!id) continue;
    striche.push({ s: id, f: int(s.f, 0, COLORS - 1, 0), w: int(s.w, 0, WIDTHS - 1, 0), p: cleanPoints(s.p), e: s.e === true });
  }
  return { i, n, runde: int(raw.runde, 0, ROUND_MAX, 0), striche };
}

/**
 * Collects the chunks of one resend. add() returns true once all n pieces are in; then `bild()`
 * is the rebuilt drawing (caps apply as for live strokes).
 */
export function stueckeSammler() {
  let n = 0, runde = -1;
  let teile = new Map();
  return {
    add(stk) {
      if (!stk) return false;
      if (stk.runde !== runde || stk.n !== n) { teile = new Map(); n = stk.n; runde = stk.runde; }
      teile.set(stk.i, stk.striche);
      return teile.size === n;
    },
    bild() {
      const b = leeresBild();
      for (let i = 0; i < n; i++) for (const s of teile.get(i) ?? []) strichAnwenden(b, { ...s, e: s.e });
      return b;
    },
  };
}

// ── Guesses (phone → teacher) ────────────────────────────────────────────────────────────

/** { id, name, runde, text } → clean, or null. */
export function readTipp(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = cleanId(raw.id);
  const name = cleanName(raw.name);
  const text = oneLine(raw.text, GUESS_MAX);
  if (!id || !name || !text) return null;
  return { id, name, runde: int(raw.runde, 0, ROUND_MAX, 0), text };
}

/** A phone's article answer after "right, but the wrong article": { id, runde, artikel }. */
export function readArtikelAntwort(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = cleanId(raw.id);
  const artikel = cleanArtikel(raw.artikel);
  if (!id || !artikel) return null;
  return { id, runde: int(raw.runde, 0, ROUND_MAX, 0), artikel };
}

/** Phone → teacher: the word choice or "pass" (drawer only). */
export function readWahl(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return { id, runde: int(raw.runde, 0, ROUND_MAX, 0), wahl: int(raw.wahl, 0, 2, -1), weiter: raw.weiter === true };
}

/** The teacher → one phone: result of a guess. { an, runde, art, punkte?, gesamt?, wort? }. */
export const ANTWORTEN = ["richtig_mit_artikel", "richtig", "falscher_artikel", "fast", "falsch", "schon"];
export function readAntwort(raw) {
  if (!raw || typeof raw !== "object") return null;
  const an = cleanId(raw.an);
  if (!an || !ANTWORTEN.includes(raw.art)) return null;
  return { an, runde: int(raw.runde, 0, ROUND_MAX, 0), art: raw.art, punkte: int(raw.punkte, 0, 9999, 0), gesamt: int(raw.gesamt, 0, 99999, 0), wort: oneLine(raw.wort, 60) };
}

/**
 * Who knows the word: the teacher's tab sends it to the drawer only (event `wort`, addressed
 * `an`), and the drawer sends nothing back. Other phones ignore it (a broadcast channel cannot
 * hide it from someone who reads the network tab). `en`: an English gloss for the drawer.
 */
export function readWoerter(raw) {
  if (!raw || typeof raw !== "object") return null;
  const an = cleanId(raw.an);
  if (!an) return null;
  const optionen = (Array.isArray(raw.optionen) ? raw.optionen : []).slice(0, 3).map((o) => ({
    wort: oneLine(o?.wort, 40), artikel: cleanArtikel(o?.artikel), en: oneLine(o?.en, 60),
  })).filter((o) => o.wort);
  const g = raw.gewaehlt && typeof raw.gewaehlt === "object" ? { wort: oneLine(raw.gewaehlt.wort, 40), artikel: cleanArtikel(raw.gewaehlt.artikel) } : null;
  return { an, runde: int(raw.runde, 0, ROUND_MAX, 0), optionen, gewaehlt: g && g.wort ? g : null };
}

/** Public scoreboard rows from the teacher: [{ id, name, punkte, hat }] (no guesses, no word). */
export function readStand(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rows = (Array.isArray(raw.rows) ? raw.rows : []).slice(0, PLAYERS_MAX).map((r) => ({
    id: cleanId(r?.id), name: cleanName(r?.name), punkte: int(r?.punkte, 0, 99999, 0), hat: r?.hat === true,
  })).filter((r) => r.id && r.name);
  return { runde: int(raw.runde, 0, ROUND_MAX, 0), rows };
}

/** The solution after a round: word with article and plural, shown to everyone. */
export function readAufloesung(raw) {
  if (!raw || typeof raw !== "object") return null;
  const wort = oneLine(raw.wort, 40);
  if (!wort) return null;
  return {
    runde: int(raw.runde, 0, ROUND_MAX, 0), wort, artikel: cleanArtikel(raw.artikel),
    plural: oneLine(raw.plural, 40),
    geloest: (Array.isArray(raw.geloest) ? raw.geloest : []).slice(0, PLAYERS_MAX).map((n) => cleanName(n)).filter(Boolean),
  };
}

/** Phone's own rate limit: true if it may send a guess now. */
export function darfTippen(state, now = Date.now()) {
  if ((state.n ?? 0) >= GUESSES_PER_ROUND) return false;
  return now - (state.last ?? 0) >= GUESS_GAP_MS;
}

/** The blanks as the projector shows them: "_ _ _ _" per word, words apart. */
export function luecken(laenge, buchstabe = "") {
  return (laenge ?? []).map((n, i) => {
    const cells = Array.from({ length: n }, () => "_");
    if (buchstabe && i === 0) cells[0] = buchstabe;
    return cells.join(" ");
  }).join("   ");
}
