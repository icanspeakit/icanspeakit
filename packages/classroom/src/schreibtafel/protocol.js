// Schreibtafel (the writing board): the teacher gives a writing task, every phone writes, the
// teacher sees all texts on one board and corrects them. Like live practice
// (../liveUebung/protocol.js) it is a Realtime channel and nothing else: no table, no account,
// nothing stored on a server. Channel `st:<pin>`. Port of deutschacademy src/lib/schreibtafel/
// (9375227d … ffac0427). Per-course part: course.js next to this file.
//
// Pure module (no DOM, no Vite imports): Node can import it. Anyone who knows a PIN can write to
// the channel, so everything that comes in goes through a reader (readAufgabe, readRaum,
// readStand, readKorrektur) that checks shape, length and count. Text is rendered as text,
// never as HTML.
//
// Offsets of marks are UTF-16 indices (JS string positions) into the text of one version. A
// mark that does not fit that text is dropped, never shifted.
import { cleanName, makeId, makePin, PIN_RE, pinFromInput } from "../liveUebung/protocol.js";

export { cleanName, makeId, makePin, PIN_RE, pinFromInput };

export const channelName = (pin) => `st:${pin}`;

/** The four correction groups, the same as the writing page (the app's lib/schreibKorrektur.js).
 *  The keys are the old German ones: they are CSS classes and i18n keys (st.cat.*). */
export const CATS = ["grammatik", "ausdruck", "satzzeichen", "rechtschreibung"];
export const QUELLEN = ["lehrkraft", "lt", "ki"];

// Caps, derived from the Realtime limits (upstream docs/schreibtafel-v1.md).
// Supabase Free: 100 messages/s, 20 presence messages/s, 256 KB per broadcast, 200 clients.
// 30 phones sending a state of at most ~1.5 KB every 1.5 s are ~20 messages/s: far below.
export const TEXT_MAX = 600;
export const AUFGABE_MAX = 300;
export const HILFEN_MAX = 12;
export const HILFE_LEN = 40;
export const NOTIZ_MAX = 300;
export const LOB_MAX = 60;
export const MARKEN_MAX = 40;
export const FIX_MAX = 60;
export const HINWEIS_MAX = 140;
export const RUNDE_MAX = 99;
export const SEND_MS = 1500; // a phone's debounce while typing
// The photo of the book page (the teacher's "Foto vom Buch"): one JPEG as a data URL, sent as one
// broadcast. 256 KB per broadcast is the Realtime limit, so the photo is squeezed to stay far under.
export const BILD_MAX = 200000;
export const BILD_ID_RE = /^[a-z0-9]{1,8}$/;
const BILD_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

const oneLine = (s, max) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (n, lo, hi, dflt) => (Number.isInteger(n) && n >= lo && n <= hi ? n : dflt);

/** A text as typed: line breaks kept, control characters out, clipped (never mid surrogate pair). */
export function cleanText(raw, max = TEXT_MAX) {
  let s = typeof raw === "string" ? raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "") : "";
  if (s.length > max) {
    s = s.slice(0, max);
    if (/[\ud800-\udbff]$/.test(s)) s = s.slice(0, -1);
  }
  return s;
}

/** Short fingerprint of a text (FNV-1a): which text a correction belongs to. */
export function hashOf(text) {
  let h = 0x811c9dc5;
  const s = String(text ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

// ── The task and the room ────────────────────────────────────────────────────────────────

/**
 * einheit: "saetze" | "woerter" | null; min/max count in that unit.
 * frei: true = „Freies Schreiben“, no task; text is then an optional topic line (may be empty).
 */
export function readAufgabe(raw) {
  if (!raw || typeof raw !== "object") return null;
  const frei = raw.frei === true;
  const text = oneLine(raw.text, AUFGABE_MAX);
  if (!text && !frei) return null;
  const hilfen = (Array.isArray(raw.hilfen) ? raw.hilfen : []).map((h) => oneLine(h, HILFE_LEN)).filter(Boolean).slice(0, HILFEN_MAX);
  const einheit = raw.einheit === "saetze" || raw.einheit === "woerter" ? raw.einheit : null;
  const min = einheit ? int(raw.min, 1, 200, null) : null;
  let max = einheit ? int(raw.max, 1, 200, null) : null;
  if (min && max && max < min) max = null;
  return { frei, text, hilfen, einheit: min || max ? einheit : null, min, max };
}

/** What the teacher's tab announces (presence + "hallo"). */
export function readRaum(raw) {
  if (!raw || typeof raw !== "object") return null;
  const aufgabe = readAufgabe(raw.aufgabe);
  if (!aufgabe) return null;
  // selbst: how many times the teacher has started „Selbst korrigieren“ in this round. A phone
  // that sees a higher number than it last saw reopens its handed-in text with the checklist.
  // bild: fingerprint of the photo this round carries ("" = none). The photo itself is not in the
  // room (presence stays small): a phone that lacks it asks for it (event "bildfrage").
  const bild = typeof raw.bild === "string" && BILD_ID_RE.test(raw.bild) ? raw.bild : "";
  return { aufgabe, runde: int(raw.runde, 1, RUNDE_MAX, 1), offen: raw.offen !== false, selbst: int(raw.selbst, 0, 99, 0), bild, at: Number.isFinite(raw.at) ? raw.at : 0 };
}

/** The photo as it arrives: { id, data } with a JPEG data URL of limited size, or null. */
export function readBild(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.id !== "string" || !BILD_ID_RE.test(raw.id)) return null;
  if (typeof raw.data !== "string" || raw.data.length > BILD_MAX || !BILD_RE.test(raw.data)) return null;
  return { id: raw.id, data: raw.data };
}

/**
 * What changed between two versions of a text, word by word, for the board after a
 * self-correction: [{ text, art: "gleich" | "neu" | "weg" }]. Spaces of the new text are kept
 * as they are; removed words come right where they stood. Texts are short (TEXT_MAX), so a
 * plain LCS over the tokens is enough.
 */
export function wortDiff(alt, neu) {
  const tok = (s) => [...String(s ?? "").matchAll(/[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*|[^\s\p{L}\p{N}\p{M}]/gu)].map((m) => ({ t: m[0], von: m.index, bis: m.index + m[0].length }));
  const a = tok(alt), b = tok(neu);
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i].t === b[j].t ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  const push = (text, art) => { const last = out[out.length - 1]; if (last && last.art === art) last.text += text; else out.push({ text, art }); };
  let i = 0, j = 0, pos = 0;
  const gap = (upTo) => { if (upTo > pos) push(neu.slice(pos, upTo), "gleich"); pos = Math.max(pos, upTo); };
  while (i < n || j < m) {
    if (i < n && j < m && a[i].t === b[j].t) { gap(b[j].von); push(b[j].t, "gleich"); pos = b[j].bis; i++; j++; }
    // removed before added ("fangt" then "fängt"); the board spaces a removed word itself
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { gap(j < m ? b[j].von : neu.length); push(a[i].t, "weg"); i++; }
    else { gap(b[j].von); push(b[j].t, "neu"); pos = b[j].bis; j++; }
  }
  gap(neu.length);
  return out;
}

/** The newest teacher tab in a room's presence state, as a room, or null. */
export function raumOfPresence(state) {
  const hosts = (state?.host ?? []).map((h) => ({ at: h?.at ?? 0, tafel: h?.tafel === true, r: readRaum(h) })).filter((h) => h.r && h.tafel);
  return hosts.sort((a, b) => b.at - a.at)[0]?.r ?? null;
}

// ── What a phone sends ───────────────────────────────────────────────────────────────────

/** A phone's whole state. v: version counter (up by one per „Überarbeiten“). */
export function readStand(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.id !== "string" || !/^[\w-]{4,24}$/.test(raw.id)) return null;
  const name = cleanName(raw.name);
  if (!name) return null;
  const text = cleanText(raw.text);
  return {
    id: raw.id, name,
    runde: int(raw.runde, 1, RUNDE_MAX, 1),
    v: int(raw.v, 0, 50, 0),
    text, h: hashOf(text),
    ab: raw.ab === true,
    // id of the last correction this phone holds: the teacher resends when it differs.
    k: typeof raw.k === "string" && /^[a-z0-9]{1,8}$/.test(raw.k) ? raw.k : "",
  };
}

// ── Marks and corrections ────────────────────────────────────────────────────────────────

const isLow = (c) => c >= 0xdc00 && c <= 0xdfff;
/** An index that does not cut a surrogate pair in half. */
const cutOk = (text, i) => i <= 0 || i >= text.length || !isLow(text.charCodeAt(i));

/**
 * Marks that fit `text`: shape checked, inside the text, not empty, not cutting a character,
 * sorted, overlaps dropped (the earlier one wins). Never shifts anything.
 */
export function passendeMarken(raw, text) {
  const out = [];
  for (const m of (Array.isArray(raw) ? raw : []).slice(0, MARKEN_MAX)) {
    if (!m || typeof m !== "object") continue;
    const { von, bis } = m;
    if (!Number.isInteger(von) || !Number.isInteger(bis) || von < 0 || bis > text.length || bis <= von) continue;
    if (!cutOk(text, von) || !cutOk(text, bis)) continue;
    if (!CATS.includes(m.kat)) continue;
    const fix = typeof m.fix === "string" ? oneLine(m.fix, FIX_MAX) : "";
    const hinweis = oneLine(m.hinweis, HINWEIS_MAX);
    // g: one mistake in several separate parts („ich habe … gespielt“), the parts share it.
    const g = Number.isInteger(m.g) && m.g > 0 && m.g < 1000 ? m.g : 0;
    out.push({ von, bis, kat: m.kat, ...(fix ? { fix } : {}), ...(hinweis ? { hinweis } : {}), ...(g ? { g } : {}), quelle: QUELLEN.includes(m.quelle) ? m.quelle : "lehrkraft" });
  }
  out.sort((a, b) => a.von - b.von || a.bis - b.bis);
  const kept = [];
  for (const m of out) if (!kept.length || m.von >= kept[kept.length - 1].bis) kept.push(m);
  return kept;
}

/**
 * A correction from the teacher to one phone: { an, v, h, runde, marken, notiz, lob }.
 * h = hashOf(text) of the version it was written on: marks fit only that exact text.
 */
export function readKorrektur(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.an !== "string" || !/^[\w-]{4,24}$/.test(raw.an)) return null;
  if (typeof raw.h !== "string" || !/^[a-z0-9]{1,8}$/.test(raw.h)) return null;
  const marken = (Array.isArray(raw.marken) ? raw.marken : []).slice(0, MARKEN_MAX)
    .filter((m) => m && typeof m === "object" && Number.isInteger(m.von) && Number.isInteger(m.bis) && CATS.includes(m.kat));
  return {
    an: raw.an,
    v: int(raw.v, 0, 50, 0),
    h: raw.h,
    c: typeof raw.c === "string" && /^[a-z0-9]{1,8}$/.test(raw.c) ? raw.c : "",
    runde: int(raw.runde, 1, RUNDE_MAX, 1),
    marken: marken.map((m) => ({ von: m.von, bis: m.bis, kat: m.kat, fix: m.fix, hinweis: m.hinweis, g: m.g, quelle: m.quelle })),
    notiz: oneLine(raw.notiz, NOTIZ_MAX),
    lob: oneLine(raw.lob, LOB_MAX),
  };
}

/** Id of one correction (marks + note + praise): which one a phone holds. */
export function korrekturId(k) {
  return hashOf(JSON.stringify([k?.h, k?.marken ?? [], k?.notiz ?? "", k?.lob ?? ""]));
}

/**
 * Does a correction belong to this text? "passt": the marks apply (those that fit). "alt": it
 * was written on another text (an older version, or edited since): keep it apart, no marks.
 */
export function korrekturZuText(korr, text) {
  if (!korr) return { art: "keine", marken: [] };
  if (korr.h !== hashOf(text)) return { art: "alt", marken: [] };
  return { art: "passt", marken: passendeMarken(korr.marken, text) };
}

// ── Words and rendering ──────────────────────────────────────────────────────────────────

const wortRe = () => /[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*/gu;

/** All words of a text with their range. */
export function woerter(text) {
  return [...String(text ?? "").matchAll(wortRe())].map((m) => ({ von: m.index, bis: m.index + m[0].length }));
}

/** Tap on a position → the word there (or the one just before it), or null. */
export function wortGrenzen(text, index) {
  const ws = woerter(text);
  return ws.find((w) => index >= w.von && index < w.bis) ?? ws.find((w) => index === w.bis) ?? null;
}

/** A drag between two positions → from the first to the last word it touches, or null. */
export function bereichGrenzen(text, a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  const ws = woerter(text).filter((w) => w.bis > lo && w.von < Math.max(hi, lo + 1));
  return ws.length ? { von: ws[0].von, bis: ws[ws.length - 1].bis } : null;
}

/** Text + marks → [{ text, marke|null }] for rendering (textContent only). */
export function markenAnwenden(text, marken) {
  const ms = passendeMarken(marken, text);
  const out = [];
  let pos = 0;
  for (const m of ms) {
    if (m.von > pos) out.push({ text: text.slice(pos, m.von), marke: null });
    out.push({ text: text.slice(m.von, m.bis), marke: m });
    pos = m.bis;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), marke: null });
  return out;
}

/** The text with the teacher's forms put in: what „Überarbeiten“ can start from. */
export function mitKorrekturen(text, marken) {
  // A mistake in several parts carries its form once, on the first part.
  const done = new Set();
  return markenAnwenden(text, marken).map((s) => {
    const m = s.marke;
    if (!m?.fix || (m.g && done.has(m.g))) return s.text;
    if (m.g) done.add(m.g);
    return m.fix;
  }).join("");
}

/** Sentences or words of a text, for the counter next to the field. */
export function zaehle(text, einheit) {
  const s = String(text ?? "");
  if (einheit === "saetze") return (s.match(/[^.!?\n]*[\p{L}\p{N}][^.!?\n]*/gu) ?? []).length;
  return woerter(s).length;
}

// ── Class summary ────────────────────────────────────────────────────────────────────────

/**
 * „Häufige Fehler“: the marks of a round, without names. korrekturen: [{ text, marken }].
 * → { gesamt, nachKat: [{ kat, n }] (most first), paare: [{ falsch, richtig, kat, n }] (most first) }
 */
export function haeufigeFehler(korrekturen) {
  const kat = new Map();
  const paare = new Map();
  let gesamt = 0;
  for (const k of korrekturen ?? []) {
    const text = String(k?.text ?? "");
    const ms = passendeMarken(k?.marken, text);
    for (const m of ms) {
      if (m.g && ms.find((x) => x.g === m.g) !== m) continue; // a mistake in several parts counts once
      gesamt += 1;
      kat.set(m.kat, (kat.get(m.kat) ?? 0) + 1);
      const falsch = m.g ? ms.filter((x) => x.g === m.g).map((x) => text.slice(x.von, x.bis).trim()).join(" … ") : text.slice(m.von, m.bis).trim();
      const key = `${m.kat}|${falsch.toLowerCase()}|${(m.fix ?? "").toLowerCase()}`;
      const p = paare.get(key) ?? { falsch, richtig: m.fix ?? "", kat: m.kat, n: 0 };
      p.n += 1;
      paare.set(key, p);
    }
  }
  const byN = (a, b) => b.n - a.n || String(a.kat).localeCompare(String(b.kat)) || String(a.falsch).localeCompare(String(b.falsch));
  return {
    gesamt,
    nachKat: CATS.filter((c) => kat.has(c)).map((c) => ({ kat: c, n: kat.get(c) })).sort(byN),
    paare: [...paare.values()].sort(byN),
  };
}
