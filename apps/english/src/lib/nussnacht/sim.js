// Hamstis Nussnacht: the simulation. The engine is shared: packages/games/src/nussnacht/sim.js
// (@icanspeak/games, extract-games-articles); this file is the English part (the radar, the
// article buckets, the upgrades) and stays importable from plain node (scripts/nussnacht-sim-test.mjs).
import { createNussnachtSim } from "@icanspeak/games/nussnacht/sim.js";
import { UPGRADES, MAX_LV, SNACK } from "./upgrades.js";

export * from "@icanspeak/games/nussnacht/sim.js";

// First-sound radar: first letter → article index, by radar level. A word glows only when it
// starts that way *and* has that article (an apple glows, some orange juice does not), so the
// radar never teaches anything wrong. Level 3 adds h and u, where the letter does not tell the
// sound: those words glow in whichever of a / an they take (an hour, a hotel, an uncle).
const RADAR = [
  [[/^[aeio]/, 1]],
  [[/^[bcdfgjklmnpqrstvwxyz]/, 0]],
  [[/^[hu]/, 0], [/^[hu]/, 1]],
];

// a, an, some: three buttons, all from the start. A plural takes some; compounds (two-word
// nouns) only from the level itself.
export const createSim = createNussnachtSim({
  radar: RADAR, buckets: 3, arts: 3, compoundsLevelOnly: true, pluralArt: () => 2,
  upgrades: { UPGRADES, MAX_LV, SNACK },
});
