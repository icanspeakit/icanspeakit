/* The level ladder of a grammar topic: the same idea one level easier or harder.
 * Port of the data part of deutschacademy src/components/StufenLeiter.astro (port-stufenleiter,
 * upstream b2bb0573, 85fcc768, 9d7577b1, cb907501).
 *
 * The ladders are per course data: src/data/grammatik-stufen.json in the app (see the English
 * one for the format). A course without that file has no ladder, so no pill and no card.
 *
 *   { "ladders": [
 *       { "id": "past", "steps": ["praeteritum-sein-haben", "perfekt", { "topic": "x", "words": ["…"] }] },
 *       { "id": "pronouns", "reihe": true, "steps": [ … ] } ] }
 *
 * A step is a topic key (the key of src/lib/routes.js TOPIC_SLUGS, as in grammatik-verwandt.json).
 * Level, name and URL come from the course's published topics (catalog.js grammarTopics), so a
 * draft or a missing topic simply drops out of its ladder. Steps on one level share one rung;
 * `"reihe": true` makes every step its own rung in the listed order (topics on one level that
 * still build on each other). `"leiter": false` keeps a list in the file without showing it.
 *
 * Pure (no app imports): stufenLeiterCourse.js hands in the course's data.
 */
import { nachbarn, reverseLinks } from "./stufenNachbarn.js";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
/** At most LIMIT ways per direction; the rest wait behind "+N more". */
export const LIMIT = 3;

/** One track per ladder this topic is a step of. */
export function ladderTracks(key, ladders, topicByKey) {
  const tracks = [];
  for (const lad of ladders ?? []) {
    if (lad.leiter === false) continue;
    const steps = (lad.steps ?? [])
      .map((s) => (typeof s === "string" ? { topic: s } : s))
      .map((s) => {
        const t = topicByKey.get(s.topic);
        return t ? { ...t, words: s.words } : null;
      })
      .filter(Boolean);
    if (!steps.some((s) => s.key === key)) continue;
    if (lad.reihe) {
      const rungs = steps.map((s) => ({ level: s.level, topics: [s] }));
      if (rungs.length >= 2) tracks.push({ rungs, my: rungs.findIndex((r) => r.topics[0].key === key) });
      continue;
    }
    const byLevel = new Map();
    for (const s of steps) {
      const list = byLevel.get(s.level) ?? [];
      if (!list.some((t) => t.href === s.href)) list.push(s);
      byLevel.set(s.level, list);
    }
    const rungs = LEVELS.filter((l) => byLevel.has(l)).map((level) => ({ level, topics: byLevel.get(level) }));
    if (rungs.length < 2) continue;
    const mine = steps.find((s) => s.key === key);
    tracks.push({ rungs, my: rungs.findIndex((r) => r.level === mine.level) });
  }
  return tracks;
}

/** The ladder hops one rung down (-1) or up (1), the first LIMIT first, each part by level. */
export function hops(tracks, dir) {
  const out = [];
  for (const tr of tracks) {
    const r = tr.rungs[tr.my + dir];
    if (!r) continue;
    for (const t of r.topics) if (!out.some((x) => x.href === t.href)) out.push({ ...t, level: r.level });
  }
  const byLv = (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);
  return [...out.slice(0, LIMIT).sort(byLv), ...out.slice(LIMIT).sort(byLv)];
}

/**
 * What a topic page shows.
 * place "row": the pill's list. The ladder gives Easier / Harder; when it has fewer than three,
 *   the related topics (grammatik-verwandt.json) fill up by learning order (stufenNachbarn.js).
 * place "end": the card after the exercises, the ladder alone.
 * @returns {{ show: boolean, level?: string, here?: object, easier: object[], harder: object[] }}
 */
export function stufenView({ key, place, ladders, topics, verwandt, rank }) {
  const none = { show: false, easier: [], harder: [] };
  // A course without ladders shows nothing at all, not even the neighbours: the pill is the
  // ladder's, and the neighbours only fill it up.
  if (!ladders?.length) return none;
  const topicByKey = new Map(topics.map((t) => [t.key, t]));
  const me = topicByKey.get(key);
  const tracks = ladderTracks(key, ladders, topicByKey);
  const main = tracks[0];
  const easierL = main ? hops(tracks, -1) : [];
  const harderL = main ? hops(tracks, 1) : [];
  const myRung = main?.rungs[main.my];
  const level = myRung?.level ?? me?.level;
  const here = myRung?.topics.find((t) => t.key === key) ?? me;
  if (place === "end") return main ? { show: true, level, here, easier: easierL, harder: harderL } : none;
  if (!me || !level) return none;
  const near = nachbarn({
    id: key, href: me.href, level,
    easier: easierL, harder: harderL,
    verwandt: verwandt ?? {}, reverse: reverseLinks(verwandt ?? {}),
    topic: (k) => topicByKey.get(k) ?? null,
    rank,
  });
  const show = near.easier.length + near.harder.length > 0;
  return show ? { show, level, here, easier: near.easier, harder: near.harder } : none;
}

// A topic name as title + small line: "Contrast: although, despite, however" → "Contrast" /
// "although, despite, however". A "(A2)" in a name goes: the level stands in its own badge.
export const cleanName = (n = "") => String(n).replace(/\s*\((?:A1|A2|B1|B2|C1|C2)\)/g, "");
export const headName = (n) => cleanName(n).split(/:\s*/)[0];
const tailName = (n) => { const c = cleanName(n); const i = c.indexOf(":"); return i < 0 ? "" : c.slice(i + 1).trim(); };
/** The small line: the name's part after the colon, else the step's `words`. */
export const descName = (t) => tailName(t?.name) || (t?.words ?? []).join(", ");
