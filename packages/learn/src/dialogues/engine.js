// Dialogues (port of deutschacademy /dialoge, prototype 2026-11-30 … 12-01): a dialogue built
// from data, never by an AI at run time. Pure and Node-safe; the page is
// components/Dialogues.astro, the class test dialogues/classTest.js.
//
// Data (a course's src/data/dialogues.json, see its `_note`): topics, each with roles (id A–D,
// role name, gender g "f"/"m", a pool of names that fit the gender) and up to four levels
// (A1–B2), each with its own `slots`, `kombis` and `zeilen` (lines):
//   s       the speaker (role id)
//   t       the text, or a list of variants (one is drawn)
//   tMehr   the text with three or more speakers ("we" instead of "I")
//   ab/bis  the line only from / up to this many speakers
// In a text: {slot} = the first value of the shuffled pool, {slot#2} = the second (always a
// different one), {kombi.x} = from one drawn combination (prices that add up), {name.A} = the
// name role A has right now, [word] = the gap in the Gaps mode (only the first one per line).
//
// The dice are seeded (mulberry32): the same seed in the link gives everyone the same dialogue,
// which is what the share link and the class test rely on.

export const LEVELS = ["A1", "A2", "B1", "B2"];
export const MODES = ["read", "role", "gaps", "order"];
export const COLOURS = ["#0f8b8d", "#d9692a", "#7a5cc7", "#c2417a"];
/** Marks the gap word inside a built line: `\u0000word\u0000`. */
export const GAP = "\u0000";

/** A seeded random number generator in [0, 1). */
export function dice(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A shuffled copy (Fisher–Yates with the given dice). */
export function shuffle(arr, r) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const levelsOf = (topic) => LEVELS.filter((l) => topic.niveaus?.[l]);
export const maxSpeakersOf = (topic) => Math.min(4, topic.maxSprecher ?? topic.rollen.length);

/** The line's text without the gap marks. */
export const plain = (t) => t.replace(/\u0000/g, "");

/**
 * The dialogue for one topic, level, number of speakers and seed.
 * @returns {{ cast: Array<{ id: string, rolle: string, g: string, name: string, colour: string }>,
 *             lines: Array<{ s: string, text: string, gap: string | null }>, r: () => number }}
 */
export function build(topic, level, n, seed) {
  const stage = topic.niveaus[level];
  const r = dice(seed);
  const used = new Set();
  const cast = topic.rollen.slice(0, n).map((base, i) => {
    const role = { ...base, ...(stage.rollen?.[base.id] ?? {}) };
    const free = role.namen.filter((x) => !used.has(x));
    const name = shuffle(free.length ? free : role.namen, r)[0];
    used.add(name);
    return { ...role, name, colour: COLOURS[i] };
  });
  // every pool shuffled once: {x} = 1st value, {x#2} = 2nd (always a different one)
  const pools = {};
  for (const [k, v] of Object.entries(stage.slots ?? {})) pools[k] = shuffle(v, r);
  const combo = stage.kombis?.length ? stage.kombis[Math.floor(r() * stage.kombis.length)] : {};
  const fill = (s) =>
    s.replace(/\{name\.(\w)\}/g, (_, id) => cast.find((b) => b.id === id)?.name ?? "")
      .replace(/\{kombi\.(\w+)\}/g, (_, k) => combo[k] ?? "")
      .replace(/\{(\w+)(?:#(\d))?\}/g, (_, k, nr) => pools[k]?.[(Number(nr) || 1) - 1] ?? "");
  const lines = stage.zeilen
    .filter((z) => (z.ab ?? 2) <= n && n <= (z.bis ?? 4) && cast.some((b) => b.id === z.s))
    .map((z) => {
      const source = n >= 3 && z.tMehr ? z.tMehr : z.t;
      const variants = Array.isArray(source) ? source : [source];
      const raw = fill(variants[Math.floor(r() * variants.length)]);
      const m = raw.match(/\[([^\]]+)\]/);
      // only the first [word] of a line is a gap; the others are plain text
      let firstGone = false;
      const text = raw.replace(/\[([^\]]+)\]/g, (_, w) => (firstGone ? w : ((firstGone = true), `${GAP}${w}${GAP}`)));
      return { s: z.s, text, gap: m ? m[1] : null };
    });
  return { cast, lines, r };
}

/** Three choices per gap line (the right word and two other gap words of the dialogue). */
export function gapChoices(lines, r) {
  const words = [...new Set(lines.map((z) => z.gap).filter(Boolean))];
  return lines.map((z) => {
    if (!z.gap) return [];
    const others = shuffle(words.filter((w) => w.toLowerCase() !== z.gap.toLowerCase()), r).slice(0, 2);
    return shuffle([z.gap, ...others], r);
  });
}

/** Problems in a dialogue data file (used by tests and a quick check): [] = fine. */
export function checkData(data) {
  const problems = [];
  for (const t of data?.themen ?? []) {
    const ids = new Set(t.rollen.map((r) => r.id));
    for (const level of levelsOf(t)) {
      const stage = t.niveaus[level];
      for (const z of stage.zeilen) {
        if (!ids.has(z.s)) problems.push(`${t.id} ${level}: unknown speaker ${z.s}`);
        const texts = [z.t, z.tMehr].flat().filter(Boolean);
        for (const s of texts) {
          for (const [, k] of s.matchAll(/\{(\w+)(?:#\d)?\}/g)) if (!stage.slots?.[k]) problems.push(`${t.id} ${level}: no slot "${k}" in "${s}"`);
          for (const [, k] of s.matchAll(/\{kombi\.(\w+)\}/g)) if (!stage.kombis?.every((c) => k in c)) problems.push(`${t.id} ${level}: kombi.${k} missing`);
        }
      }
      for (let n = 2; n <= maxSpeakersOf(t); n++) {
        const { lines } = build(t, level, n, 1);
        if (lines.filter((l) => l.gap).length < 3) problems.push(`${t.id} ${level} n=${n}: fewer than 3 gaps`);
      }
    }
  }
  return problems;
}
