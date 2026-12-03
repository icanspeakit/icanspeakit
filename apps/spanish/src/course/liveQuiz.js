// @ts-check
/* This course's part of the live quiz (@icanspeak/classroom/liveQuiz/*; keys documented in
 * packages/classroom/src/liveQuiz/course.js). Plain JS, no imports beyond defineLiveQuiz:
 * scripts/fetch-openmoji.mjs loads it through src/lib/liveQuiz/names.js. */
import { defineLiveQuiz } from "@icanspeak/classroom/liveQuiz/course.js";

export default defineLiveQuiz({
  lang: "es",
  createPath: "/profesores/cuestionario/crear",
  emptySetHint: "el / la",

  // Default nicknames: an animal and a friendly Spanish adjective ("Zorro valiente", "Búho
  // feliz", "Abeja amable"). Only adjectives with one form for el and la, so *zorro* and
  // *abeja* both agree.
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

  // The verb tables (/gramatica/verbos): a form of each verb in the presente, indefinido and
  // perfecto, the wrong options being the same verb's other forms and the form the regular
  // pattern would wrongly give (teno, hací, ha hacido).
  verbItems(v, { q, g, PERSONS, verbs, VERB_KEY }) {
    const { regularPraes, regularPraet, regularP2 } = verbs;
    const items = [];
    const praes = v.rows.map((r) => r.praes.f);
    const praet = v.rows.map((r) => r.praet.f);
    // The person whose form breaks the pattern (tengo, tienes), else él/ella.
    const pi = v.rows.findIndex((r) => r.praes.x);
    const p = pi === -1 ? 2 : pi;
    items.push(q(`${PERSONS[p]} ___ (${v.inf}) · presente`, praes[p], [regularPraes(v.inf)[p], ...praes], g.name, `g:${VERB_KEY}#${v.id}-praes`));
    // A verb with gaps in its table (haber, soler) hardly uses the indefinido: not asked.
    if (!v.defective) items.push(q(`yo ___ (${v.inf}) · indefinido`, praet[0], [regularPraet(v.inf)[0], ...praet], g.name, `g:${VERB_KEY}#${v.id}-praet`));
    const perf = v.rows[2].perf.f;
    const withPart = (part) => perf.replace(v.p2, part);
    items.push(q(`él/ella ___ (${v.inf}) · pretérito perfecto`, perf, [v.rows[5].perf.f, withPart(regularP2(v.inf)), withPart(v.plain), v.rows[0].perf.f], g.name, `g:${VERB_KEY}#${v.id}-perf`));
    return items;
  },

  // Nachschlagewerk lists (/gramatica/<ref>):
  //   starke-schwache-verben  él indefinido and participle of each verb; wrong: the other
  //                           forms, the regular pattern (tenió, hacido)
  //   trennbare-verben        yo present of the pronominal verb; wrong: no pronoun, another pronoun
  refRow(file, { inf, forms, sec, i, mcq, src }) {
    // The form a learner guesses from the regular pattern: wrong for an irregular verb.
    const regularEl = (x) => x.replace(/ar$/, "ó").replace(/(er|ir|ír)$/, "ió");
    const regularPart = (x) => x.replace(/ar$/, "ado").replace(/(er|ir|ír)$/, "ido");
    if (file === "starke-schwache-verben") {
      // "tengo · tuvo · tenido": yo presente · él indefinido · participio
      const [yo, past, p2] = String(forms).split(" · ").map((f) => f.trim());
      if (!past || !p2) return null;
      return [
        mcq(`Ayer ella ___ (${inf}) · indefinido`, past, [regularEl(inf), yo, p2, inf], sec.name, src(sec, i, "praet")),
        mcq(`Ella ha ___ (${inf}) · perfecto`, p2, [regularPart(inf), past, inf, yo], sec.name, src(sec, i, "perf")),
      ];
    }
    if (file === "trennbare-verben") {
      // The yo form with its pronoun; wrong: no pronoun, or the pronoun of another person.
      const yo = String(forms).split(" · ")[0].trim();
      if (!yo.startsWith("me ")) return null;
      const bare = yo.slice(3);
      return [mcq(`Yo ___ (${inf}) · presente`, yo, [bare, `se ${bare}`, `te ${bare}`], sec.name, src(sec, i))];
    }
    return null;
  },
});
