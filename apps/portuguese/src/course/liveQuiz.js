// @ts-check
/* This course's part of the live quiz (@icanspeak/classroom/liveQuiz/*; keys documented in
 * packages/classroom/src/liveQuiz/course.js). Plain JS, no imports beyond defineLiveQuiz:
 * scripts/fetch-openmoji.mjs loads it through src/lib/liveQuiz/names.js. */
import { defineLiveQuiz } from "@icanspeak/classroom/liveQuiz/course.js";

export default defineLiveQuiz({
  lang: "pt-PT",
  createPath: "/professores/quiz/criar",
  // Kept from the course this one was cloned from (Spanish articles); content fix for later.
  emptySetHint: "el / la",

  // Default nicknames: still the Spanish lists of the course this one was cloned from
  // ("Zorro valiente"), kept as they were; Portuguese lists are content work for later.
  names: {
    order: "noun-adj",
    adjectives: [
      "valiente", "fuerte", "feliz", "alegre", "amable", "genial", "veloz", "capaz",
      "libre", "audaz", "tenaz", "noble", "elegante", "brillante", "sonriente",
    ],
    animals: [
      ["Zorro", "🦊"], ["Oso", "🐻"], ["Lobo", "🐺"], ["Águila", "🦅"], ["León", "🦁"],
      ["Tigre", "🐯"], ["Delfín", "🐬"], ["Nutria", "🦦"], ["Erizo", "🦔"], ["Perro", "🐕"],
      ["Hámster", "🐹"], ["Pingüino", "🐧"], ["Panda", "🐼"], ["Castor", "🦫"], ["Koala", "🐨"],
      ["Rana", "🐸"], ["Conejo", "🐰"], ["Mono", "🐵"], ["Loro", "🦜"],
      ["Búho", "🦉"], ["Gato", "🐱"], ["Abeja", "🐝"], ["Jirafa", "🦒"], ["Foca", "🦭"],
      ["Ratón", "🐭"], ["Pato", "🦆"],
      ["Caballo", "🐴"], ["Unicornio", "🦄"], ["Ciervo", "🦌"], ["Cebra", "🦓"], ["Canguro", "🦘"],
      ["Oveja", "🐑"], ["Pollito", "🐥"],
    ],
  },

  // The verb tables: still the prompts of the course this one was cloned from ("yo ___ ·
  // indefinido", "él/ella ___ · pretérito perfecto"), kept as they were; content fix for later.
  verbItems(v, { q, g, PERSONS, verbs, VERB_KEY }) {
    const { regularPraes, regularPraet, regularP2 } = verbs;
    const items = [];
    const praes = v.rows.map((r) => r.praes.f);
    const praet = v.rows.map((r) => r.praet.f);
    // The person whose form breaks the pattern, else the third person singular.
    const pi = v.rows.findIndex((r) => r.praes.x);
    const p = pi === -1 ? 2 : pi;
    items.push(q(`${PERSONS[p]} ___ (${v.inf}) · presente`, praes[p], [regularPraes(v.inf)[p], ...praes], g.name, `g:${VERB_KEY}#${v.id}-praes`));
    // A verb with gaps in its table is not asked in the past.
    if (!v.defective) items.push(q(`yo ___ (${v.inf}) · indefinido`, praet[0], [regularPraet(v.inf)[0], ...praet], g.name, `g:${VERB_KEY}#${v.id}-praet`));
    const perf = v.rows[2].perf.f;
    const withPart = (part) => perf.replace(v.p2, part);
    items.push(q(`él/ella ___ (${v.inf}) · pretérito perfecto`, perf, [v.rows[5].perf.f, withPart(regularP2(v.inf)), withPart(v.plain), v.rows[0].perf.f], g.name, `g:${VERB_KEY}#${v.id}-perf`));
    return items;
  },

  // Nachschlagewerk lists (/gramatica/<ref>):
  //   starke-schwache-verben  ele perfeito and participle of each verb; wrong: the other
  //                           forms, the regular pattern (teu, fazido)
  //   trennbare-verben        eu present of the pronominal verb with its enclitic pronoun;
  //                           wrong: no pronoun, another pronoun, proclisis (me levanto)
  refRow(file, { inf, forms, sec, i, mcq, src }) {
    // The form a learner guesses from the regular pattern: wrong for an irregular verb.
    const regularEl = (x) => x.replace(/ar$/, "ou").replace(/er$/, "eu").replace(/(ir|ír)$/, "iu");
    const regularPart = (x) => x.replace(/ar$/, "ado").replace(/(er|ir|ír)$/, "ido");
    if (file === "starke-schwache-verben") {
      // "tenho · teve · tido": eu presente · ele perfeito simples · particípio
      const [yo, past, p2] = String(forms).split(" · ").map((f) => f.trim());
      if (!past || !p2) return null;
      return [
        mcq(`Ontem ela ___ (${inf}) · perfeito`, past, [regularEl(inf), yo, p2, inf], sec.name, src(sec, i, "praet")),
        mcq(`Ela já tinha ___ (${inf}) · particípio`, p2, [regularPart(inf), past, inf, yo], sec.name, src(sec, i, "perf")),
      ];
    }
    if (file === "trennbare-verben") {
      // The eu form with its enclitic pronoun; wrong: no pronoun, another person's pronoun, proclisis.
      const yo = String(forms).split(" · ")[0].trim();
      if (!yo.endsWith("-me")) return null;
      const bare = yo.slice(0, -3);
      return [mcq(`Eu ___ (${inf}) · presente`, yo, [bare, `${bare}-se`, `${bare}-te`, `me ${bare}`], sec.name, src(sec, i))];
    }
    return null;
  },
});
