// The packs of the il / lo / la / l' trainer ("By topic" and "By rule"), worked out at build time from
// the lexicon and src/data/artikel-packs.json. The engine is shared: packages/games/src/artikelPacks.js
// (@icanspeak/games, extract-games-articles); this file passes the course's data, texts and the
// Italian rules.
//
// Rule packs are patterns of the first word. Two kinds:
//   * gender rules (genus "m" or "f"): -zione and -sione → feminine, -ma from Greek → masculine,
//     -o → masculine, -a → feminine. A noun joins one only when its real GENDER matches (the
//     article may be il, lo or l': l'amica is feminine). The nouns that match the ending and
//     break the rule (la mano, il pianeta) are exceptions: what a rule pack must never teach, and
//     together the "Exceptions" pack (id "ausnahmen").
//   * sound rules (`starts`: a regex on the first word): l' before a vowel, lo before z-,
//     s+consonant, gn-, ps-. The article follows from the sound, not from the gender
//     (`onlyGenus: "m"` keeps feminine nouns out of the lo rule: la zia, la scuola).
//     They never produce exceptions.
//
// Also importable from plain `node`, like lexicon.js: scripts can print the stats.
import { withArticle } from "./articles.js";
import config from "../data/artikel-packs.json" with { type: "json" };
import { createArtikelPacks, headWord as head } from "@icanspeak/games/artikelPacks.js";

/** m or f, from the article (l' carries it in `genus`); null for il/la nouns that take both. */
export const genusOf = (n) => (n.genus === "m" || n.genus === "f" ? n.genus : n.gender === "la" ? "f" : n.gender === "il" || n.gender === "lo" ? "m" : null);
/** Does the noun follow this rule? Gender rules compare the gender, sound rules the article itself. */
export const ruleHolds = (rule, noun) => (rule.genus ? genusOf(noun) === rule.genus : rule.article === noun.gender);

export const { PACK_CONFIG, topicPackFor, headWord, ruleMatch, buildArtikelPacks, ruleExamples } = createArtikelPacks(config, {
  ruleMatch(noun, config) {
    // il CAP, la TARI: an acronym takes the article of the word behind it, not of its last letter.
    if (/^\p{Lu}{2,}/u.test(noun.lemma) || config.noRule?.includes(noun.lemma)) return null;
    const L = head(noun.lemma);
    for (const r of config.rules) {
      if (r.onlyGenus && genusOf(noun) !== r.onlyGenus) continue;
      if (r.starts) {
        const m = L.match(new RegExp(r.starts));
        if (m) return { rule: r, why: r.why ?? `${m[0]}-` };
        continue;
      }
      if (r.names?.includes(L)) return { rule: r, why: "-ma" };
      const suffix = r.suffixes?.find((x) => L.endsWith(x));
      if (suffix) return { rule: r, why: `-${suffix}` };
    }
    return null;
  },
  classify(n, m) {
    if (ruleHolds(m.rule, n)) return { holds: true };
    if (m.rule.starts) return { holds: false };
    return { holds: false, exception: { id: n.id, level: n.level, lemma: n.lemma, gender: n.gender, rule: m.rule.id, ruleArticle: m.rule.article, why: m.why } };
  },
  exceptions: {
    rule: "These words look as if a rule applies, and break it: il pianeta, il poeta, la mano, la foto. Learn them one by one.",
    ruleLeicht: "These words do not follow the rule. Learn each word with its article: il, lo, la or l'.",
  },
  example: (q) => withArticle(q.answer, q.lemma),
});
