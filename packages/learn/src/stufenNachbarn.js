/* Which topics the "Level" list (StufenLeiter.astro, place "row") offers beside the current one.
 * Port of deutschacademy src/lib/stufenNachbarn.js (port-stufenleiter).
 *
 * The rule (upstream, 2026-11-20): every topic on a course with level ladders offers two to four
 * neighbours, never none and never more than four. The first ones come from the ladder (a harder
 * or easier version of the same grammar); what is missing up to MIN is filled from the topics next
 * to it (grammatik-verwandt.json): the topics this one is hand-picked to go with, then the ones
 * that name it in their own list. Nearby levels win: a neighbour more than two levels away only
 * comes in when nothing closer is left, and is flagged `far`. Neighbours have no group of their
 * own: each lands in "Easier" or "Harder" by `rank` (level, then the order of the guided run).
 *
 * Pure: no imports. The page hands in the data.
 */
export const MAX = 4;
export const MIN = 3;
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const lv = (l) => LEVELS.indexOf(l);

/** verwandt: { key: [key, …] } → { key: [keys that list it] } in the order they are met. */
export function reverseLinks(verwandt) {
  const rev = {};
  for (const [id, list] of Object.entries(verwandt ?? {})) {
    for (const r of list) (rev[r] ??= []).push(id);
  }
  return rev;
}

/**
 * @param {object} p
 * @param {string} p.id            this topic's key
 * @param {string} p.href          this topic's page (topicPath(key))
 * @param {string} p.level         this topic's level
 * @param {object[]} p.easier      ladder hops one rung down: { key, href, name, level, words? }
 * @param {object[]} p.harder      ladder hops one rung up
 * @param {Record<string,string[]>} p.verwandt
 * @param {Record<string,string[]>} p.reverse    reverseLinks(verwandt)
 * @param {(key:string)=>({key,href,name,level}|null)} p.topic   a published topic by key
 * @param {((t:{key,level})=>number)|null} p.rank   position in the learning order
 * @returns {{ easier: object[], harder: object[] }}
 */
export function nachbarn({ id, href, level, easier, harder, verwandt, reverse, topic, rank = null }) {
  const seen = new Set([href]);
  const take = (list, n) => {
    const out = [];
    for (const x of list) {
      if (out.length >= n || seen.has(x.href)) continue;
      seen.add(x.href);
      out.push(x);
    }
    return out;
  };
  // Ladder first: up to two each way, then whatever ladder hops are left.
  const e = take(easier, 2);
  const h = take(harder, 2);
  const rest = take([...easier, ...harder], MAX - e.length - h.length);
  for (const x of rest) (easier.includes(x) ? e : h).push(x);

  const nearby = [];
  if (MAX - e.length - h.length > 0) {
    const own = (verwandt[id] ?? []).map(topic).filter(Boolean);
    const back = (reverse[id] ?? []).map(topic).filter(Boolean);
    // Mutual links first (both topics point at each other: the surest pairs), then the rest.
    const mutual = (t) => (verwandt[t.key] ?? []).includes(id) && (verwandt[id] ?? []).includes(t.key);
    const merged = [...own, ...back].filter((t, i, a) => a.findIndex((x) => x.href === t.href) === i);
    // Within each group the closer level wins (a stable sort keeps the hand-picked order).
    const dist = (t) => (lv(level) < 0 || lv(t.level) < 0 ? 0 : Math.abs(lv(t.level) - lv(level)));
    const byDist = (a, b) => dist(a) - dist(b);
    const cands = [...merged.filter(mutual).sort(byDist), ...merged.filter((t) => !mutual(t)).sort(byDist)];
    const near = (t) => lv(level) < 0 || lv(t.level) < 0 || Math.abs(lv(t.level) - lv(level)) <= 2;
    const want = () => e.length + h.length + nearby.length < MIN;
    for (const t of cands.filter(near)) if (want() && !seen.has(t.href)) { seen.add(t.href); nearby.push(t); }
    // Far ones only to reach the minimum: three neighbours are enough, four need to be close.
    for (const t of cands.filter((t) => !near(t))) {
      if (!want() || seen.has(t.href)) continue;
      seen.add(t.href); nearby.push({ ...t, far: true });
    }
  }
  const mine = rank ? rank({ key: id, level }) : lv(level) * 1000;
  const rk = (t) => (rank ? rank(t) : lv(t.level) * 1000);
  for (const t of nearby) (rk(t) < mine ? e : h).push(t);
  const byRank = (a, b) => rk(a) - rk(b);
  return { easier: e.sort(byRank), harder: h.sort(byRank) };
}
