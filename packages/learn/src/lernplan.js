// The weekly plan (port of deutschacademy src/lib/lernplan.js, upstream 2026-11-15). When a lesson
// of the guided run (grammarRun.js) is finished, the learner lands on the progress page
// (?geschafft=1): the lesson just done, the week with the lessons they planned and the ones they
// did, and the next lesson (components/Wochenplan.astro). A habit needs a rhythm the learner
// chose, so they pick one: 1, 3 or 5 lessons a week, one a day or two a day.
//
// Only this browser (localStorage), like the run's place itself (da-grammatik-lauf-2). The keys
// keep the fork's names, like every other key the courses store. Pure helpers below the storage
// ones, so the week can be tested without a browser.

const K_RHYTHMUS = "da-lernplan-rhythmus";
const K_LOG = "da-lernplan-log";
const K_NAECHSTE = "da-lernplan-naechste";
const K_ZULETZT = "da-lernplan-zuletzt";
const K_TAGE = "da-lernplan-tage";

/** perWeek: lessons a week; tage: which weekdays (0 = Monday) carry them, and how many each. */
export const RHYTHMEN = [
  { k: "1w", perWeek: 1, tage: [0, 0, 1, 0, 0, 0, 0] },
  { k: "3w", perWeek: 3, tage: [1, 0, 1, 0, 1, 0, 0] },
  { k: "5w", perWeek: 5, tage: [1, 1, 1, 1, 1, 0, 0] },
  { k: "1d", perWeek: 7, tage: [1, 1, 1, 1, 1, 1, 1] },
  { k: "2d", perWeek: 14, tage: [2, 2, 2, 2, 2, 2, 2] },
];
export const STANDARD = "3w";

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

/** The chosen rhythm, with the learner's own days if they moved some (tap a day in the week). */
export function getRhythmus() {
  const k = get(K_RHYTHMUS);
  const base = RHYTHMEN.find((r) => r.k === k) ?? RHYTHMEN.find((r) => r.k === STANDARD);
  let eigene = null;
  try { eigene = JSON.parse(get(K_TAGE) ?? "null"); } catch {}
  if (!gueltigeTage(eigene)) return base;
  return { k: base.k, perWeek: eigene.reduce((a, b) => a + b, 0), tage: eigene };
}
/** A rhythm chip: its default days again. */
export function setRhythmus(k) {
  if (!RHYTHMEN.some((r) => r.k === k)) return;
  set(K_RHYTHMUS, k);
  try { localStorage.removeItem(K_TAGE); } catch {}
}
/** A tap on a weekday: learning day on or off (two lessons on "twice a day"). */
export function tagUmschalten(i) {
  const r = getRhythmus();
  const neu = umschalten(r.tage, i, r.k === "2d" ? 2 : 1);
  if (neu) set(K_TAGE, JSON.stringify(neu));
}

/** The lessons finished, newest last: [{ d: "2026-11-15", t: "Nouns" }]. */
export function getLog() {
  try {
    const a = JSON.parse(get(K_LOG) ?? "[]");
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

/** A lesson of the run is done (its last exercise passed); keeps the last 120. */
export function lektionGeschafft(titel, heute = new Date()) {
  const log = getLog();
  log.push({ d: tagKey(heute), t: String(titel ?? "") });
  set(K_LOG, JSON.stringify(log.slice(-120)));
}

/** What comes next in the run, for the plan's "Up next" and the nav's next step (nextStep.js).
 *  `extra.path` is the run's own path without the base, so the nav can link back to it. */
export function setNaechste(titel, level, extra = {}) {
  set(K_NAECHSTE, JSON.stringify({ ...extra, t: String(titel ?? ""), level: level ?? "" }));
}
export function getNaechste() {
  try { return JSON.parse(get(K_NAECHSTE) ?? "null"); } catch { return null; }
}

/** The lesson just finished, for the "Lesson done" card the run sends the learner to. */
export function setZuletzt(z) {
  set(K_ZULETZT, JSON.stringify(z));
}
export function getZuletzt() {
  try { return JSON.parse(get(K_ZULETZT) ?? "null"); } catch { return null; }
}

/* ------------------------------------------------------------------- pure ---- */

/** Local calendar day as YYYY-MM-DD (not UTC: a lesson at 23:30 counts for that evening). */
export function tagKey(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Monday of the week that holds `d`, at local midnight. */
export function wochenStart(d) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

/**
 * The week of `heute` for a rhythm and a log.
 * → { tage: [{ key, wochentag, geplant, geschafft, heute, vorbei }], geplant, geschafft, offenHeute }
 *   offenHeute: lessons still planned for today (0 when done or a free day).
 */
export function woche(rhythmus, log, heute = new Date()) {
  const start = wochenStart(heute);
  const heuteKey = tagKey(heute);
  const proTag = new Map();
  for (const e of log) proTag.set(e.d, (proTag.get(e.d) ?? 0) + 1);
  const tage = rhythmus.tage.map((geplant, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = tagKey(d);
    return { key, wochentag: i, geplant, geschafft: proTag.get(key) ?? 0, heute: key === heuteKey, vorbei: key < heuteKey };
  });
  const geschafft = tage.reduce((s, t) => s + t.geschafft, 0);
  const h = tage.find((t) => t.heute);
  return { tage, geplant: rhythmus.perWeek, geschafft, offenHeute: h ? Math.max(0, h.geplant - h.geschafft) : 0 };
}

const gueltigeTage = (a) => Array.isArray(a) && a.length === 7 && a.every((n) => Number.isInteger(n) && n >= 0 && n <= 2) && a.some((n) => n > 0);

/** Day i on or off; null if that would leave no learning day at all. */
export function umschalten(tage, i, menge = 1) {
  const neu = [...tage];
  neu[i] = neu[i] > 0 ? 0 : menge;
  return neu.some((n) => n > 0) ? neu : null;
}
