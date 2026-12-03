// Hamstis Nussnacht: the simulation. The engine is shared: packages/games/src/nussnacht/sim.js
// (@icanspeak/games, extract-games-articles); this file is the Spanish part (the radar, the
// article buckets, the upgrades) and stays importable from plain node (scripts/nussnacht-sim-test.mjs).
import { createNussnachtSim } from "@icanspeak/games/nussnacht/sim.js";
import { UPGRADES, MAX_LV, SNACK } from "./upgrades.js";

export * from "@icanspeak/games/nussnacht/sim.js";

// Ending radar: last letters → article index, by radar level. A word glows only when it ends that
// way *and* has that article (el libro and la casa glow, la flor does not at the -or level), so
// the radar never teaches anything wrong. Level 3 adds the traps: -a with el, -o with la.
const RADAR = [
  [[/o$/, 0], [/a$/, 1]],
  [[/(ción|sión|dad|tad|tud|umbre)$/, 1], [/(aje|or)$/, 0]],
  [[/a$/, 0], [/o$/, 1]],
];

// el, la for the creatures; los, las too for the shots (4 buttons). A plural takes los or las,
// from the noun's gender (w.pa).
export const createSim = createNussnachtSim({ radar: RADAR, buckets: 2, arts: 4, upgrades: { UPGRADES, MAX_LV, SNACK } });
