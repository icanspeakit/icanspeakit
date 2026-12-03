// Hamstis Nussnacht: the simulation. The engine is shared: packages/games/src/nussnacht/sim.js
// (@icanspeak/games, extract-games-articles); this file is the Italian part (the radar, the
// article buckets, the upgrades) and stays importable from plain node (scripts/nussnacht-sim-test.mjs).
import { createNussnachtSim } from "@icanspeak/games/nussnacht/sim.js";
import { UPGRADES, MAX_LV, SNACK } from "./upgrades.js";

export * from "@icanspeak/games/nussnacht/sim.js";

// Ending radar: last letters → article index (0 il, 1 lo, 2 la, 3 l'), by radar level. A word
// glows only when it ends that way *and* has that article (il libro and la casa glow, la mano does
// not at level 1), so the radar never teaches anything wrong. Level 3 adds the traps: -a with il,
// -o with la.
const RADAR = [
  [[/o$/, 0], [/a$/, 2]],
  [[/(zione|sione|tà|tù|gione)$/, 2], [/(ore|ale)$/, 0]],
  [[/a$/, 0], [/o$/, 2]],
];

// il, lo, la, l' for the creatures; i, gli, le too for the shots (7 buttons). il and la are the
// common cases; lo and l' come up less often (each about 1 in 6). A plural takes i, gli or le (w.pa).
export const createSim = createNussnachtSim({
  radar: RADAR, buckets: 4, arts: 7, fallbackAny: true,
  pickArt: (r) => (r < 0.34 ? 0 : r < 0.5 ? 1 : r < 0.84 ? 2 : 3),
  upgrades: { UPGRADES, MAX_LV, SNACK },
});
