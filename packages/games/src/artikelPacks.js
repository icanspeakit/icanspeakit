// The packs of the article trainer ("By topic" and "By rule"), worked out at build time from the
// lexicon and the course's src/data/artikel-packs.json. Moved from the five course apps
// (extract-games-articles): this is the shared part; each course's src/lib/artikelPacks.js calls
// createArtikelPacks(config, rules) with its data and, where its language needs it, its own rules.
//
// Topic packs group the lexicon's own unit topics. A noun can carry more than one topic; it
// belongs to the pack of its first, so every noun sits in exactly one pack and the packs of a
// level add up to the level.
//
// Rule packs are article patterns (the default, Spanish and Portuguese: the ending of the noun's
// first word, -ción → la; a word list, the -ma words from Greek; or the feminine nouns with a
// stressed a-, el agua). A noun joins one only when it matches the pattern AND it follows the
// rule (default: its real article is the pack's article). The ones that match and break the rule
// (el día, la mano) are returned as exceptions: they are what a rule pack must never teach, and
// together they make the "Exceptions" pack (id "ausnahmen").
//
// Plain JS without Vite imports: importable from plain `node`, like lexicon.js (scripts can print
// the stats).
const LEVELS = ["A1", "A2", "B1", "B2"];

/** The word that decides the article: la oferta de trabajo, el dolor de cabeza. */
export const headWord = (lemma) => lemma.split(" ")[0].toLowerCase();

/**
 * The default rule match (Spanish, Portuguese): `{ rule, why }` for the first rule the noun's form
 * points at, whatever its real article, or null. `why` names the matched pattern.
 */
function defaultRuleMatch(noun, config) {
  // el IVA, la ESO: an acronym takes the article of the word behind it, not of its last letter.
  if (/^\p{Lu}{2,}/u.test(noun.lemma) || config.noRule?.includes(noun.lemma)) return null;
  const L = headWord(noun.lemma);
  for (const r of config.rules) {
    if (r.genusF) {
      if (noun.genus === "f") return { rule: r, why: "stressed a-" };
      continue;
    }
    if (r.names?.includes(L)) return { rule: r, why: "-ma" };
    const suffix = r.suffixes?.find((x) => L.endsWith(x));
    if (suffix) return { rule: r, why: `-${suffix}` };
  }
  return null;
}

/** Default: the rule holds when the noun's article is the rule's; else an exception row. */
function defaultClassify(n, m) {
  if (m.rule.article === n.gender) return { holds: true };
  return { holds: false, exception: { id: n.id, level: n.level, lemma: n.lemma, gender: n.gender, rule: m.rule.id, ruleArticle: m.rule.article, why: m.why } };
}

/**
 * @typedef {object} ArtikelPackRules  the course's language rules (all optional; default = Spanish)
 * @property {(noun: any, config: any) => ({ rule: any, why: string } | null)} [ruleMatch]
 *           which rule a noun's form points at
 * @property {(lexNouns: any[]) => ((n: any) => any)} [prepare]  the noun as ruleMatch sees it inside
 *           buildArtikelPacks (English adds the female forms)
 * @property {(n: any, m: any) => ({ holds: boolean, exception?: any })} [classify]  does the noun follow
 *           the matched rule; if not, its exception row (none = no exception, Italian sound rules)
 * @property {{ rule: string, ruleLeicht: string }} exceptions  the text of the "Exceptions" pack
 * @property {(q: any) => string} [example]  a pool question as an intro-card example (default "el día")
 */

/**
 * @param {any} config  the course's src/data/artikel-packs.json
 * @param {ArtikelPackRules} rules
 */
export function createArtikelPacks(config, rules) {
  const ruleMatchOf = rules.ruleMatch ?? defaultRuleMatch;
  const classify = rules.classify ?? defaultClassify;
  const example = rules.example ?? ((q) => `${q.answer} ${q.lemma}`);

  const topicPackOf = new Map();
  for (const pack of config.topics) for (const t of pack.topics) topicPackOf.set(t, pack.id);

  /** The one topic pack a noun belongs to, or null if none of its topics is mapped. */
  function topicPackFor(noun) {
    for (const t of noun.topics ?? []) {
      const id = topicPackOf.get(t);
      if (id) return id;
    }
    return null;
  }

  /**
   * Which rule a noun's form points at, whatever its real article: `{ rule, why }`, or null
   * when no pattern applies. `why` names the matched pattern, for the exception list.
   */
  const ruleMatch = (noun) => ruleMatchOf(noun, config);

  /**
   * Every pack for every level, from the trainer's noun pool.
   * @param {Array} lexNouns  lexicon nouns with `gender` (A1–B2)
   */
  function buildArtikelPacks(lexNouns) {
    const view = rules.prepare ? rules.prepare(lexNouns) : (n) => n;
    const nounTopic = {};
    const nounRule = {};
    const exceptions = [];

    for (const n of lexNouns) {
      nounTopic[n.id] = topicPackFor(n);
      const m = ruleMatch(view(n));
      if (!m) continue;
      const c = classify(n, m);
      if (c.holds) nounRule[n.id] = m.rule.id;
      else if (c.exception) exceptions.push(c.exception);
    }

    const byLevel = {};
    for (const [i, level] of LEVELS.entries()) {
      const here = lexNouns.filter((n) => n.level === level);
      const topics = config.topics
        // `levels` renames a pack per level: the same lexicon topic holds other nouns at A2.
        .map((p) => ({ id: p.id, name: p.levels?.[level]?.name ?? p.name, icon: p.levels?.[level]?.icon ?? p.icon, ids: here.filter((n) => nounTopic[n.id] === p.id).map((n) => n.id) }))
        .filter((p) => p.ids.length >= config.minPack);
      // A rule is taught with every noun up to this level: a B1 learner still meets the A1 words.
      const upTo = new Set(LEVELS.slice(0, i + 1));
      const reach = lexNouns.filter((n) => upTo.has(n.level));
      const packs = config.rules
        .map((r) => ({
          id: r.id, article: r.article, name: r.name, rule: r.rule, ruleLeicht: r.ruleLeicht, min: r.min,
          ids: reach.filter((n) => nounRule[n.id] === r.id).map((n) => n.id),
        }))
        // `min` lets a small but useful rule through (a rule with few nouns).
        .filter((r) => r.ids.length >= (r.min ?? config.minPack));
      const exc = exceptions.filter((e) => upTo.has(e.level));
      if (exc.length >= 5) {
        packs.push({
          id: "ausnahmen", article: null, name: "Exceptions",
          rule: rules.exceptions.rule,
          ruleLeicht: rules.exceptions.ruleLeicht,
          ids: exc.map((e) => e.id),
        });
      }
      byLevel[level] = { topics, rules: packs };
    }

    return { byLevel, nounTopic, nounRule, exceptions };
  }

  /** Two or three real examples for a rule's intro card, from the nouns of its pack. */
  function ruleExamples(pack, pool, n = 3) {
    const byId = new Map(pool.map((q) => [q.id, q]));
    return pack.ids.slice(0, n).map((id) => byId.get(id)).filter(Boolean).map(example);
  }

  return { PACK_CONFIG: config, topicPackFor, headWord, ruleMatch, buildArtikelPacks, ruleExamples };
}
