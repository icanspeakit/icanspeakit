// The packs of the le / la trainer ("By topic" and "By rule"), worked out at build time from the
// lexicon and src/data/artikel-packs.json. The engine is shared: packages/games/src/artikelPacks.js
// (@icanspeak/games, extract-games-articles); this file passes the course's data, texts and the
// French rules.
//
// Rule packs are gender patterns: the ending of the noun's first word (-tion → la, -age → le). A
// noun joins one only when it matches the pattern AND its real gender is the pack's (an elided
// noun, l'école, counts by its genus and is asked with un / une: generoDrill.js). The ones that
// match and break the rule (la plage, le musée, l'eau) are returned as exceptions: they are what a
// rule pack must never teach, and together they make the "Exceptions" pack (id "ausnahmen").
//
// Also importable from plain `node`, like lexicon.js — scripts can print the stats.
import config from "../data/artikel-packs.json" with { type: "json" };
import { createArtikelPacks, headWord as head } from "@icanspeak/games/artikelPacks.js";
import { drillChoice, drillGenus } from "./generoDrill.js";

export const { PACK_CONFIG, topicPackFor, headWord, ruleMatch, buildArtikelPacks, ruleExamples } = createArtikelPacks(config, {
  ruleMatch(noun, config) {
    // la CAF, le RIB: an acronym takes the article of the word behind it, not of its last letters.
    if (/^\p{Lu}{2,}/u.test(noun.lemma) || config.noRule?.includes(noun.lemma)) return null;
    const L = head(noun.lemma);
    // le porte-monnaie, le rez-de-chaussée: a compound's gender comes from how it is built, not
    // from the ending of its last part.
    if (L.includes("-")) return null;
    for (const r of config.rules) {
      if (r.names?.includes(L)) return { rule: r, why: r.name };
      const suffix = r.suffixes?.find((x) => L.endsWith(x));
      if (suffix) return { rule: r, why: `-${suffix}` };
    }
    return null;
  },
  classify(n, m) {
    const ruleGenus = m.rule.article === "la" ? "f" : "m";
    if (ruleGenus === drillGenus(n)) return { holds: true };
    // What the learner is asked: le / la, or un / une for an elided noun (the rule then says
    // "usually une", "it takes un").
    const { answer, kind } = drillChoice(n) ?? { answer: n.gender, kind: "def" };
    const ruleArticle = kind === "indef" ? (ruleGenus === "f" ? "une" : "un") : m.rule.article;
    return { holds: false, exception: { id: n.id, level: n.level, lemma: n.lemma, gender: answer, rule: m.rule.id, ruleArticle, why: m.why } };
  },
  exceptions: {
    rule: "These words look as if a rule applies, and break it: la plage, le musée, le lycée, la peau, une eau (l'eau). Learn them one by one.",
    ruleLeicht: "These words do not follow the rule. Learn each word with le or la.",
  },
  example: (q) => q.change ?? `${q.answer} ${q.lemma}`,
});
