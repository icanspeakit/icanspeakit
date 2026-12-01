// Group poster (Gruppenplakat): small groups make a poster together, each group on its own phones
// (for tasks like "Design your perfect language course. Make a poster and present it."). Every
// group has its own QR code. Like the writing board it is Supabase Realtime and nothing else: no
// table, no account. The teacher's tab keeps the posters (in memory and in its localStorage), so
// phones that reload or come late get the poster from there. Port of deutschacademy
// src/lib/plakat/protocol.js (03ee0271, 721faeea, da422281). Per-course part: course.js.
//
// Channels: the class `pk:<pin>` (only the teacher's presence: for the live PIN page and the
// group picker) and one per group `pk:<pin>:<g>` (the poster's elements).
//
// Group events: el { el } (new or changed element) · weg { id } · leeren {} (teacher)
//               frage { id } (a newcomer asks) · bild { an, teil, von, els, weg } (the poster, in parts)
//               meta { meta } (teacher: title, template, lock)
//
// Pure module (no DOM, no Vite imports): Node can import it. Anyone who knows a PIN can write to
// the channel, so everything that comes in goes through a reader (shape, range, length, count).
import { makeId, makePin, PIN_RE, pinFromInput } from "../liveUebung/protocol.js";

export { makeId, makePin, PIN_RE, pinFromInput };

export const PREFIX = "pk";
export const klassenKanal = (pin) => `${PREFIX}:${pin}`;
export const gruppenKanal = (pin, g) => `${PREFIX}:${pin}:${g}`;
export const GRUPPEN_EVENTS = ["el", "weg", "leeren", "frage", "bild", "meta"];

// ── Caps ────────────────────────────────────────────────────────────────────────────────
// Supabase Free: 256 KB per broadcast. A finished stroke is one message (not streamed), so a
// class of 30 drawing at once stays far below the message rate.
export const W = 1130;
export const H = 1600; // portrait like a poster on the wall, A format (√2)
export const FARBEN = ["#1f2a44", "#2563eb", "#dc2626", "#16a34a", "#d97706"];
/** i18n keys of the colours (pk.color.*), for the phone's buttons. */
export const FARBEN_KEYS = ["black", "blue", "red", "green", "orange"];
export const BREITEN = [7, 16, 34];
export const GROESSEN = [30, 46, 72]; // text sizes in poster units
export const ZETTEL = "#fff1bf";
export const PUNKTE_MAX = 1600; // numbers per stroke (800 points)
export const ELEMENTE_MAX = 900; // per poster
export const TEXT_MAX = 200;
export const TITEL_MAX = 60;
export const AUFGABE_MAX = 400;
export const GRUPPEN_MIN = 1;
export const GRUPPEN_MAX = 8;
export const STUECK_BYTES = 60_000; // per `bild` part

export const VORLAGEN = ["leer", "woche", "mindmap"];
/** The template names on the teacher's page (English, like the other teacher tools). */
export const VORLAGEN_NAMEN = { leer: "Blank", woche: "Week plan", mindmap: "Mind map" };

const int = (n, lo, hi, dflt) => (Number.isInteger(n) && n >= lo && n <= hi ? n : dflt);
const num = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 10) / 10 : null);
const oneLine = (s, max) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Text keeps line breaks (at most 6 lines), trims each line. */
export const cleanText = (s) =>
  typeof s === "string"
    ? s.replace(/\r/g, "").split("\n").map((l) => l.replace(/[\t ]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().split("\n").slice(0, 6).join("\n").slice(0, TEXT_MAX)
    : "";
export const cleanId = (s) => (typeof s === "string" && /^[A-Za-z0-9_-]{3,40}$/.test(s) ? s : null);
export const neueId = (vor = "e") => vor + makeId().replace(/[^A-Za-z0-9]/g, "").slice(0, 12) + Math.random().toString(36).slice(2, 6);

// ── Elements ────────────────────────────────────────────────────────────────────────────

/**
 * A stroke { id, t: "s", f, w, p: [x, y, …], a } or a text { id, t: "t", x, y, f, g, z, text, v, a }.
 * v = version of a text (moved or edited: higher v wins), a = who made it (phone id or "lehrkraft").
 * null if it is not one.
 */
export function readEl(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  const a = cleanId(raw.a) ?? "?";
  const f = int(raw.f, 0, FARBEN.length - 1, 0);
  if (raw.t === "s") {
    if (!Array.isArray(raw.p) || raw.p.length < 2 || raw.p.length > PUNKTE_MAX || raw.p.length % 2) return null;
    const p = [];
    for (let i = 0; i < raw.p.length; i += 2) {
      const x = num(raw.p[i]), y = num(raw.p[i + 1]);
      if (x === null || y === null) return null;
      p.push(Math.max(-50, Math.min(W + 50, x)), Math.max(-50, Math.min(H + 50, y)));
    }
    return { id, t: "s", f, w: int(raw.w, 0, BREITEN.length - 1, 0), p, a };
  }
  if (raw.t === "t") {
    const text = cleanText(raw.text);
    const x = num(raw.x), y = num(raw.y);
    if (!text || x === null || y === null) return null;
    return {
      id, t: "t", f, a, text,
      x: Math.max(0, Math.min(W - 20, x)), y: Math.max(0, Math.min(H - 20, y)),
      g: int(raw.g, 0, GROESSEN.length - 1, 1),
      z: raw.z === true,
      v: int(raw.v, 0, Number.MAX_SAFE_INTEGER, 0),
    };
  }
  return null;
}

/** An empty poster: elements in drawing order, ids that were removed (so a late copy cannot bring them back). */
export const leeresPlakat = () => ({ els: new Map(), weg: new Set() });

/** Puts an element in (new, or a newer version of a text). true if the poster changed. */
export function anwenden(plakat, el) {
  if (!el || plakat.weg.has(el.id)) return false;
  const alt = plakat.els.get(el.id);
  if (alt) {
    if (alt.t !== el.t || el.t === "s") return false;
    if (alt.v > el.v || (alt.v === el.v && JSON.stringify(alt) >= JSON.stringify(el))) return false;
  } else if (plakat.els.size >= ELEMENTE_MAX) return false;
  plakat.els.set(el.id, el);
  return true;
}

/** Takes an element out for good. true if it was there. */
export function entfernen(plakat, id) {
  if (!cleanId(id)) return false;
  plakat.weg.add(id);
  return plakat.els.delete(id);
}

/** Everything off the poster. */
export function leeren(plakat) {
  for (const id of plakat.els.keys()) plakat.weg.add(id);
  const war = plakat.els.size > 0;
  plakat.els.clear();
  return war;
}

/** The poster as plain data (localStorage, `bild`). */
export const alsDaten = (plakat) => ({ els: [...plakat.els.values()], weg: [...plakat.weg] });

/** Back from plain data; anything broken is dropped. */
export function ausDaten(raw) {
  const plakat = leeresPlakat();
  mischeEin(plakat, raw);
  return plakat;
}

/** Merges a copy (a `bild` part, stored data) into the poster. true if anything changed. */
export function mischeEin(plakat, raw) {
  let neu = false;
  const weg = Array.isArray(raw?.weg) ? raw.weg : [];
  for (const id of weg.slice(0, ELEMENTE_MAX * 4)) if (cleanId(id) && !plakat.weg.has(id)) { plakat.weg.add(id); if (plakat.els.delete(id)) neu = true; }
  const els = Array.isArray(raw?.els) ? raw.els : [];
  for (const e of els.slice(0, ELEMENTE_MAX)) if (anwenden(plakat, readEl(e))) neu = true;
  return neu;
}

/** The poster cut into `bild` parts that each fit one broadcast. Always at least one part. */
export function inStuecke(plakat, max = STUECK_BYTES) {
  const stuecke = [];
  let els = [], groesse = 0;
  const weg = [...plakat.weg].slice(-ELEMENTE_MAX * 2);
  let wegGroesse = JSON.stringify(weg).length;
  for (const el of plakat.els.values()) {
    const n = JSON.stringify(el).length + 1;
    if (els.length && groesse + n + wegGroesse > max) { stuecke.push({ els, weg: stuecke.length ? [] : weg }); els = []; groesse = 0; wegGroesse = 0; }
    els.push(el);
    groesse += n;
  }
  stuecke.push({ els, weg: stuecke.length ? [] : weg });
  return stuecke.map((s, i) => ({ ...s, teil: i + 1, von: stuecke.length }));
}

/** A `bild` part from the network: { an, teil, von, els, weg } or null. */
export function readBild(raw) {
  if (!raw || typeof raw !== "object") return null;
  const von = int(raw.von, 1, 50, 0), teil = int(raw.teil, 1, 50, 0);
  if (!von || !teil || teil > von || !Array.isArray(raw.els)) return null;
  return { an: cleanId(raw.an), teil, von, els: raw.els, weg: Array.isArray(raw.weg) ? raw.weg : [] };
}

// ── The teacher's settings ──────────────────────────────────────────────────────────────

/** What the teacher announces: { gruppen, vorlage, titel, aufgabe, sperre }. */
export function readMeta(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    gruppen: int(r.gruppen, GRUPPEN_MIN, GRUPPEN_MAX, 4),
    vorlage: VORLAGEN.includes(r.vorlage) ? r.vorlage : "leer",
    titel: oneLine(r.titel, TITEL_MAX),
    aufgabe: typeof r.aufgabe === "string" ? r.aufgabe.replace(/\r/g, "").trim().slice(0, AUFGABE_MAX) : "",
    sperre: r.sperre === true,
  };
}

/** The teacher's presence entry in a channel's presenceState(), or null. */
export function lehrkraftIn(state) {
  for (const p of Object.values(state ?? {}).flat()) if (p && typeof p === "object" && p.rolle === "l") return p;
  return null;
}

/** How many phones are in a group channel's presence list. */
export const handysIn = (liste) => new Set((liste ?? []).filter((p) => p?.rolle === "s" && cleanId(p.id)).map((p) => p.id)).size;

/**
 * Who answers a newcomer's `frage` when the teacher is not there: the present phone with the
 * lowest id that is not the one asking.
 */
export function antwortetHandy(liste, frager) {
  const ids = [...new Set((liste ?? []).filter((p) => p?.rolle === "s" && cleanId(p.id) && p.id !== frager).map((p) => p.id))].sort();
  return ids[0] ?? null;
}

/** Keeps every second point that is at least `min` away from the last kept one (the last point always stays). */
export function ausduennen(p, min = 3) {
  if (p.length <= 4) return p.slice();
  const out = [p[0], p[1]];
  for (let i = 2; i < p.length - 2; i += 2) {
    if (Math.hypot(p[i] - out[out.length - 2], p[i + 1] - out[out.length - 1]) >= min) out.push(p[i], p[i + 1]);
  }
  out.push(p[p.length - 2], p[p.length - 1]);
  if (out.length <= PUNKTE_MAX) return out;
  return ausduennen(out, min * 2);
}
