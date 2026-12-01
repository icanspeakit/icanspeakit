// The packs of the el / la trainer ("By topic" and "By rule"), worked out at build time from the
// lexicon and src/data/artikel-packs.json. The engine is shared: packages/games/src/artikelPacks.js
// (@icanspeak/games, extract-games-articles); Spanish uses its default rules (-ción → la, -aje → el,
// the -ma words from Greek, el + stressed a-). This file passes the course's data and texts.
//
// Also importable from plain `node`, like lexicon.js — scripts can print the stats.
import config from "../data/artikel-packs.json" with { type: "json" };
import { createArtikelPacks } from "@icanspeak/games/artikelPacks.js";

export const { PACK_CONFIG, topicPackFor, headWord, ruleMatch, buildArtikelPacks, ruleExamples } = createArtikelPacks(config, {
  exceptions: {
    rule: "These words look as if a rule applies, and break it: el día, el mapa, la mano, la foto. Learn them one by one.",
    ruleLeicht: "These words do not follow the rule. Learn each word with el or la.",
  },
});
