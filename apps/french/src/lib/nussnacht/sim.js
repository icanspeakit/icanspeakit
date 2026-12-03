// Hamstis Nussnacht: the simulation. The engine is shared: packages/games/src/nussnacht/sim.js
// (@icanspeak/games, extract-games-articles); this file is the French part (the radar, the
// article buckets, the upgrades) and stays importable from plain node (scripts/nussnacht-sim-test.mjs).
import { createNussnachtSim } from "@icanspeak/games/nussnacht/sim.js";
import { UPGRADES, MAX_LV, SNACK } from "./upgrades.js";

export * from "@icanspeak/games/nussnacht/sim.js";

// Ending radar: last letters → article index (0 le, 1 la), by radar level, after the rule packs
// (artikel-packs.json). A word glows only when it ends that way *and* has that article (la nation
// and le fromage glow, la plage does not at the -age level), so the radar never teaches anything
// wrong. Level 3 adds the traps: la plage, la page, le musée, le côté, la peau, le silence, le camion.
const RADAR = [
  [[/(tion|sion)$/, 1], [/(age|ment)$/, 0]],
  [[/(té|ette|ure|ence|ance|ée|ie)$/, 1], [/(eau|isme|oir|ier|et)$/, 0]],
  [[/(age|eau)$/, 1], [/(ée|té|ence|ion|ie)$/, 0]],
];

// le / la only for the creatures: the un / une rows (nouns that elide to l') come as L' popper
// creatures (plIdx), which take un or une (w.pa). Four buttons for the shots.
export const createSim = createNussnachtSim({ radar: RADAR, buckets: 2, arts: 4, upgrades: { UPGRADES, MAX_LV, SNACK } });
