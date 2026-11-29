// The conjugation trainer's practice sets: every verb of a level, in one place only, in sets small
// enough to finish (port of deutschacademy src/lib/konjugationSets.js, 543c8b23). Pure (no JSON, no
// DOM), so Node loads it.
//
//   level   a level holds only its own verbs: A2 does not repeat A1.
//   pack    a verb can carry two tags (get up: "abc" + "phrasal"). It goes in the LAST pack of the
//           tense's list that fits: the list runs from simple to specific.
//   part    a pack with more than SET_SIZE verbs splits into even parts, most frequent verbs first.
export const SET_SIZE = 10;

/** The one pack of a tense this verb belongs to, or null (then it is only in "mixed"). */
export function homePack(verb, tense, tensePacks, formsOf) {
  const tags = verb.tags?.[tense];
  if (!formsOf(verb, tense) || !tags) return null;
  for (let i = tensePacks.length - 1; i >= 0; i--) if (tags.includes(tensePacks[i].tag)) return tensePacks[i];
  return null;
}

/** Sizes that differ by one at most: 58 → 10, 10, 10, 10, 9, 9. */
export function evenParts(list, size) {
  const parts = Math.ceil(list.length / size);
  const base = Math.floor(list.length / parts);
  const extra = list.length % parts;
  let at = 0;
  return Array.from({ length: parts }, (_, i) => {
    const n = base + (i < extra ? 1 : 0);
    const part = list.slice(at, at + n);
    at += n;
    return part;
  });
}

/**
 * One level in one tense, as groups in the order of the pack list; packs without verbs here are left out.
 * @returns {{ pack: any, sets: { pack: any, part: number, parts: number, verbs: any[] }[] }[]}
 */
export function setsFor(verbs, { level, tense, packs, formsOf, size = SET_SIZE }) {
  const tensePacks = packs.filter((p) => p.tense === tense && p.tag);
  const byPack = new Map(tensePacks.map((p) => [p.id, []]));
  for (const v of verbs) {
    if (v.level !== level) continue;
    const home = homePack(v, tense, tensePacks, formsOf);
    if (home) byPack.get(home.id).push(v);
  }
  return tensePacks.filter((p) => byPack.get(p.id).length).map((pack) => {
    const list = byPack.get(pack.id).sort((a, b) => a.rank - b.rank);
    const parts = evenParts(list, size);
    return { pack, sets: parts.map((part, i) => ({ pack, part: i + 1, parts: parts.length, verbs: part })) };
  });
}
