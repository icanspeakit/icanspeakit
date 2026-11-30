// Hör-Safari levels: eight steps per board (level × card mode), each with a goal (so many
// right birds before the time runs out) and its own difficulty. The free 90-second round with
// the ranking stays as "Highscore" (game.js TUNING). The texts shown are hs.lv<n>.* in en.json;
// name and news here are the fallbacks.
//
// Progress is kept on this device under "da_hoerSafari_levels". The da_ prefix is on purpose:
// appState.js mirrors da_* keys in the Android app, and a later account sync hooks in there.
// Every access is wrapped: blocked storage must never stop the game.

// The words of a Niveau (A1, A2, B1; B1 takes B2 too). A Niveau with fewer than MIN_POOL words of
// its own is topped up from the Niveau below, so a round always has enough different pictures
// (a lexicon with few picturable nouns above A1, Portuguese so far). Used where
// features.safariTopUp is on (hoerSafari/game.js); the other courses take a Niveau's own words.
// The top-up is the last words of the level below in list order: fixed, so the daily round stays
// the same for everyone. The page counts with the same function.
const NIVEAUS = ["A1", "A2", "B1"];
export const MIN_POOL = 24;
export function wordsForLevel(all, level) {
  const own = (lv) => all.filter((w) => (lv === "B1" ? w.lv === "B1" || w.lv === "B2" : w.lv === lv));
  let pool = own(level);
  for (let i = NIVEAUS.indexOf(level) - 1; pool.length < MIN_POOL && i >= 0; i--) {
    const below = own(NIVEAUS[i]);
    pool = pool.concat(below.slice(Math.max(0, below.length - (MIN_POOL - pool.length))));
  }
  return pool;
}

/**
 * speed: bird speed factor · birds: how many fly at once · dives: seconds between divers
 * (0 = none) · divers: at most at once · dive: how fast a diver comes (× the Niveau's time)
 * · hint: seconds until the word shows · news: what is new here, for the level's start card.
 */
export const LEVELS = [
  { name: "First steps", goal: 6, time: 75, speed: 0.65, birds: 4, dives: 0, divers: 0, dive: 1, hint: 6,
    news: ["Slow birds, only four at a time", "No diving birds", "The word appears at the top after 6 seconds"] },
  { name: "More birds", goal: 7, time: 75, speed: 0.8, birds: 5, dives: 0, divers: 0, dive: 1, hint: 7,
    news: ["Five birds at a time", "A little faster"] },
  { name: "Look out, from above!", goal: 8, time: 75, speed: 0.9, birds: 5, dives: 11, divers: 1, dive: 1.15, hint: 8,
    news: ["Diving birds now: hit them fast or you lose a heart"] },
  { name: "Faster", goal: 8, time: 75, speed: 1.05, birds: 6, dives: 9, divers: 1, dive: 1.05, hint: 8,
    news: ["The birds fly faster", "Six at a time"] },
  { name: "Crowded skies", goal: 9, time: 75, speed: 1.15, birds: 7, dives: 8, divers: 1, dive: 1, hint: 9,
    news: ["Seven birds at a time", "Diving birds more often"] },
  { name: "No help", goal: 10, time: 75, speed: 1.25, birds: 7, dives: 7, divers: 2, dive: 0.95, hint: 12,
    news: ["The word only appears after 12 seconds", "Two diving birds at once are possible"] },
  { name: "Storm", goal: 10, time: 70, speed: 1.45, birds: 8, dives: 6, divers: 2, dive: 0.85, hint: 12,
    news: ["Very fast birds", "Only 70 seconds"] },
  { name: "Safari pro", goal: 12, time: 70, speed: 1.6, birds: 8, dives: 5, divers: 2, dive: 0.8, hint: 15,
    news: ["The last level: everything at once", "The word only appears after 15 seconds"] },
];

const KEY = "da_hoerSafari_levels";

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || "null");
    if (data && typeof data === "object") return data;
  } catch {
    /* fall through */
  }
  return {};
}

/** A board's progress: { open: highest playable level (1-based), stars: { [n]: 1–3 }, best: { [n]: points } }. */
export function levelProgress(board) {
  const p = read()[board] || {};
  return { open: Math.min(LEVELS.length, Math.max(1, p.open || 1)), stars: p.stars || {}, best: p.best || {} };
}

/** 3 stars without a mistake, 2 with up to two (wrong birds + hearts lost), else 1. */
export const starsFor = (mistakes) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

/** Saves a won level and opens the next. Returns what changed: { stars, better, opened }. */
export function saveLevel(board, n, { stars, score }) {
  const all = read();
  const p = levelProgress(board);
  const better = stars > (p.stars[n] || 0);
  if (better) p.stars[n] = stars;
  if (score > (p.best[n] || 0)) p.best[n] = score;
  const opened = n + 1 <= LEVELS.length && p.open < n + 1;
  if (opened) p.open = n + 1;
  all[board] = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage blocked: progress just is not kept */
  }
  return { stars, better, opened };
}
