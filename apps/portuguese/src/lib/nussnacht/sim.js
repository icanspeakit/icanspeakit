// Hamstis Nussnacht: the simulation. The engine is shared: packages/games/src/nussnacht/sim.js
// (@icanspeak/games, extract-games-articles); this file is the Portuguese part (the radar, the
// article buckets, the upgrades) and stays importable from plain node (scripts/nussnacht-sim-test.mjs).
import { createNussnachtSim } from "@icanspeak/games/nussnacht/sim.js";
import { UPGRADES, MAX_LV, SNACK } from "./upgrades.js";

export * from "@icanspeak/games/nussnacht/sim.js";

// Ending radar: last letters → article index, by radar level. A word glows only when it ends that
// way *and* has that article (o livro and a casa glow, a flor does not at the -or level), so
// the radar never teaches anything wrong. Level 2 takes the endings with a clear rule: -ção,
// -são, -dade, -tude, -gem, -ise (a) and -or, -ume and an -ão that is not -ção/-são (o pão,
// o avião; o coração does not glow there, it is a trap). Level 3 adds the traps: -a with o
// (o mapa, o dia, o problema), -o and -ão with a (a foto, a mão), -or with a (a cor, a dor,
// a flor), -ção with o (o coração). Compounds (o guarda-chuva) never glow: their first part is
// a verb, and the ending says nothing.
const RADAR = [
  [[/[^ã]o$/, 0], [/a$/, 1]], // -ão is its own ending (level 2)
  [[/(ção|são|dade|tude|gem|ise)$/, 1], [/(or|ume|[^çs]ão)$/, 0]],
  [[/a$/, 0], [/o$/, 1], [/ão$/, 1], [/or$/, 1], [/ção$/, 0]],
];

// o, a for the creatures; os, as too for the shots. Compounds from the level below count too
// (in Portuguese they all join at B1 for now).
export const createSim = createNussnachtSim({ radar: RADAR, buckets: 2, arts: 4, radarSkipCompounds: true, upgrades: { UPGRADES, MAX_LV, SNACK } });
