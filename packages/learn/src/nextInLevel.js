// "Straight into learning": a level tile (Vocabulary A1, Grammar B1) or a skill row (Listening)
// in the phone menu opens the first thing there that is not finished yet, instead of a list to
// choose from. Switching happens on the page itself: the word-sets panel, the topic links,
// "All listening texts".
//
// The server renders a plain link to the first one, so the menu works before this has run. The
// link carries what it can lead to in data-next (NavDrawer.astro):
//   { "sets": "A1" }                          the level's word sets, /lernset-woerter.json
//   { "topics": [[href, key, tasks], …] }     grammar topics with their number of tasks
//   { "items": [[href, level], …] }           exercises of one skill, easiest level first
// hrefs are without the base path.
//
// Finished means the same as elsewhere: a set when every word in it has been known once (the
// "12/25" in the word-sets panel), a topic when its tasks are answered (the topic rail's ring),
// a skill exercise once it has been worked on (progress.js `practised`). With everything
// finished the link stays on the first one.
import { getProgress } from "./progress.js";
import { getPlacementLevel } from "./nextStep.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { CARD_PATHS } from "./cardsCourse.js";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const WORD = "wortschatz:";

/** The first set of `level` with a word not known yet, or null. `sets` as in /lernset-woerter.json. */
export function nextSet(sets, level, known) {
  return Object.keys(sets).find((id) => sets[id].level === level && sets[id].words.some((w) => !known.has(w))) ?? null;
}

/** The first topic with open tasks, or null. */
export function nextTopic(rows, done) {
  return rows.find(([, key, tasks]) => tasks && (done[key]?.done ?? 0) < tasks)?.[0] ?? null;
}

/** The first exercise not worked on yet, from the learner's level upwards, then the easier ones. */
export function nextItem(rows, practised, level) {
  const from = Math.max(0, LEVELS.indexOf(level));
  const open = rows.filter(([href]) => !practised[href]);
  return (open.find(([, lv]) => LEVELS.indexOf(lv) >= from) ?? open[0])?.[0] ?? null;
}

let setWords = null;
const loadSets = () => (setWords ??= fetch(withBase("/lernset-woerter.json"))
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .catch(() => { setWords = null; return {}; }));

/** Points every [data-next] link under `root` at what is next. Safe to call again and again. */
export function pointToNext(root) {
  const links = [...root.querySelectorAll("a[data-next]")].map((a) => ({ a, next: JSON.parse(a.dataset.next) }));
  const progress = getProgress();
  const go = (a, href) => { if (href) a.href = withBase(href); };
  for (const { a, next } of links) {
    if (next.topics) go(a, nextTopic(next.topics, progress.topics ?? {}));
    if (next.items) go(a, nextItem(next.items, progress.practised ?? {}, getPlacementLevel()));
  }
  // Nothing learnt yet: the first set is right, and the word list is not downloaded.
  const known = new Set((progress.vocabMastered ?? []).filter((k) => k.startsWith(WORD)).map((k) => k.slice(WORD.length)));
  if (!known.size) return Promise.resolve();
  return loadSets().then((sets) => {
    for (const { a, next } of links) {
      const id = next.sets && nextSet(sets, next.sets, known);
      if (id) go(a, `${CARD_PATHS.vocabulary}/${id}`);
    }
  });
}

/** For the menu: `refresh()` when it opens. A tap that beats the word list waits for it, at most a second. */
export function mountNextLinks(root) {
  let pending = null;
  root.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[data-next]");
    if (!a || !pending || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    Promise.race([pending, new Promise((r) => setTimeout(r, 1000))]).then(() => location.assign(a.href));
  });
  return {
    refresh() {
      const run = pointToNext(root).catch(() => {}).then(() => { if (pending === run) pending = null; });
      pending = run;
    },
  };
}
