// The packs of the a / an / some trainer ("By topic" and "By rule"), worked out at build time from
// the lexicon and src/data/artikel-packs.json. The engine is shared: packages/games/src/artikelPacks.js
// (@icanspeak/games, extract-games-articles); this file passes the course's data, texts and the
// English rules.
//
// Rule packs are article patterns — English: vowel letter → an, consonant letter → a,
// uncountable → some (the German data had -ung → die, -chen → das; the suffix code stays).
// A noun joins one only when it matches the pattern AND its real article is the pack's
// article. The ones that match and break the rule (a university, an hour) are returned as
// exceptions: they are what a rule pack must never teach, and together they make the
// "Exceptions" pack (id "ausnahmen").
//
// Also importable from plain `node`, like lexicon.js — scripts can print the stats.
import config from "../data/artikel-packs.json" with { type: "json" };
import { createArtikelPacks } from "@icanspeak/games/artikelPacks.js";
import { verbs } from "./lexicon.js";

let infinitives = null;
const isInfinitive = (lemma) => {
  infinitives ??= new Set(verbs().map((v) => v.lemma.toLowerCase()));
  return infinitives.has(lemma.toLowerCase());
};

export const { PACK_CONFIG, topicPackFor, ruleMatch, buildArtikelPacks, ruleExamples } = createArtikelPacks(config, {
  ruleMatch(noun, config) {
    const L = noun.lemma;
    for (const r of config.rules) {
      // English (a / an / some): `uncountable` takes the "some" nouns; `countableOnly` rules
      // skip them; `prefixes` match the first letter(s), so "university" matches the vowel rule
      // and breaks it (a university), "hour" the consonant rule (an hour): the exceptions.
      if (r.uncountable) {
        if (noun.gender === "some") return { rule: r, why: noun.pluralOnly ? "always plural" : "uncountable" };
        continue;
      }
      if (r.countableOnly && noun.gender === "some") continue;
      const prefix = r.prefixes?.find((p) => L.toLowerCase().startsWith(p));
      if (prefix) return { rule: r, why: `starts with ${prefix}` };
      if (r.names?.includes(L)) return { rule: r, why: "Name" };
      if (r.notSuffixes?.some((s) => L.endsWith(s))) continue;
      const suffix = r.suffixes?.find((s) => L.endsWith(s));
      if (suffix) {
        // -chen is a diminutive only after a consonant other than s: Brötchen, Mädchen —
        // not Kuchen, Knochen, Groschen, which merely end in the same letters.
        if (r.diminutiveCheck && suffix === "chen" && !/[^aeiouäöüs]chen$/.test(L)) continue;
        return { rule: r, why: `-${suffix}` };
      }
      if (r.infinitives && isInfinitive(L)) return { rule: r, why: "Verb als Nomen" };
      // "der Lehrer": a person on -er, recognisable because the lexicon has "die Lehrerin".
      if (r.maleEr && L.endsWith("er") && noun._femaleForms?.has(L + "in")) return { rule: r, why: "Mann auf -er" };
    }
    return null;
  },
  prepare(lexNouns) {
    const femaleForms = new Set(lexNouns.filter((n) => n.gender === "die").map((n) => n.lemma));
    return (n) => ({ ...n, _femaleForms: femaleForms });
  },
  classify(n, m) {
    if (m.rule.article === n.gender) return { holds: true };
    return { holds: false, exception: { id: n.id, level: n.level, lemma: n.lemma, gender: n.gender, rule: m.rule.id, why: m.why } };
  },
  exceptions: {
    rule: "These words look as if a rule applies – and break it: a university, a European, an hour. Learn them one by one.",
    ruleLeicht: "These words do not follow the rule. Learn each word with a or an.",
  },
});
