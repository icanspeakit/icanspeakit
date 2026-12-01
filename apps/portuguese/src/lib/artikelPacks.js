// The packs of the o / a trainer ("By topic" and "By rule"), worked out at build time from the
// lexicon and src/data/artikel-packs.json. The engine is shared: packages/games/src/artikelPacks.js
// (@icanspeak/games, extract-games-articles); Portuguese uses its default rules (the ending of the
// first word, -ção → a, -gem → a; the -ma words from Greek). This file passes the course's data
// and texts.
//
// Also importable from plain `node`, like lexicon.js — scripts can print the stats.
import config from "../data/artikel-packs.json" with { type: "json" };
import { createArtikelPacks } from "@icanspeak/games/artikelPacks.js";

export const { PACK_CONFIG, topicPackFor, headWord, ruleMatch, buildArtikelPacks, ruleExamples } = createArtikelPacks(config, {
  exceptions: {
    rule: "These words look as if a rule applies, and break it: o dia, o mapa, a mão, a foto. Learn them one by one.",
    ruleLeicht: "These words do not follow the rule. Learn each word with o or a.",
  },
});
