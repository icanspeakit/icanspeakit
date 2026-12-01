// @ts-check
/* This course's part of the live quiz (@icanspeak/classroom/liveQuiz/*; keys documented in
 * packages/classroom/src/liveQuiz/course.js). Plain JS, no imports beyond defineLiveQuiz:
 * scripts/fetch-openmoji.mjs loads it through src/lib/liveQuiz/names.js. */
import { defineLiveQuiz } from "@icanspeak/classroom/liveQuiz/course.js";

export default defineLiveQuiz({
  lang: "it",
  createPath: "/insegnanti/quiz/crea",
  // Kept from the course this one was cloned from (Spanish articles); content fix for later.
  emptySetHint: "el / la",

  // Default nicknames: still the Spanish lists of the course this one was cloned from
  // ("Zorro valiente"), kept as they were; Italian lists are content work for later.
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

  // The verb tables (/grammatica/verbi): a form of each verb in the presente, imperfetto and
  // passato prossimo, the wrong options being the same verb's other forms and the form the
  // regular pattern would wrongly give (cerci, mangii, ha venuto).
  verbItems(v, { q, g, PERSONS, verbs, VERB_KEY }) {
    const { regularPraes, regularPraet, regularP2 } = verbs;
    const items = [];
    const praes = v.rows.map((r) => r.praes.f);
    const praet = v.rows.map((r) => r.praet.f);
    // The person whose form breaks the pattern (vengo, vieni), else lui/lei.
    const pi = v.rows.findIndex((r) => r.praes.x);
    const p = pi === -1 ? 2 : pi;
    items.push(q(`${PERSONS[p]} ___ (${v.inf}) · presente`, praes[p], [regularPraes(v.inf)[p], ...praes], g.name, `g:${VERB_KEY}#${v.id}-praes`));
    // Every verb has an imperfetto, even those without an imperative (potere, volere, dovere).
    items.push(q(`io ___ (${v.inf}) · imperfetto`, praet[0], [regularPraet(v.inf)[0], ...praet], g.name, `g:${VERB_KEY}#${v.id}-praet`));
    const perf = v.rows[2].perf.f;
    const withPart = (part) => perf.replace(v.p2, part);
    items.push(q(`lui/lei ___ (${v.inf}) · passato prossimo`, perf, [v.rows[5].perf.f, withPart(regularP2(v.inf)), withPart(v.plain), v.rows[0].perf.f], g.name, `g:${VERB_KEY}#${v.id}-perf`));
    return items;
  },

  // Nachschlagewerk lists (/grammatica/<ref>):
  //   starke-schwache-verben  past participle and io imperfect of each verb; wrong: the other
  //                           forms, the regular pattern (fato, facevo → fatavo)
  //   trennbare-verben        io present of the pronominal verb; wrong: no pronoun, another pronoun
  refRow(file, { inf, forms, sec, i, mcq, src }) {
    // The forms a learner guesses from the regular pattern: wrong for an irregular verb.
    const regularPart = (x) => x.replace(/are$/, "ato").replace(/ere$/, "uto").replace(/ire$/, "ito");
    const regularImpf = (x) => x.replace(/are$/, "avo").replace(/ere$/, "evo").replace(/ire$/, "ivo");
    if (file === "starke-schwache-verben") {
      // "vado · andato · andavo": io presente · participio passato · io imperfetto
      const [io, part, impf] = String(forms).split(" · ").map((f) => f.trim());
      if (!part || !impf) return null;
      return [
        mcq(`Lei ha ___ (${inf}) · passato prossimo`, part, [regularPart(inf), impf, io, inf], sec.name, src(sec, i, "perf")),
        mcq(`Io ___ (${inf}) · imperfetto`, impf, [regularImpf(inf), part, io, inf], sec.name, src(sec, i, "impf")),
      ];
    }
    if (file === "trennbare-verben") {
      // The io form with its pronoun; wrong: no pronoun, or the pronoun of another person.
      const io = String(forms).split(" · ")[0].trim();
      const m = io.match(/^(mi|me) (.+)$/);
      if (!m) return null;
      const bare = m[2];
      const wrong = m[1] === "mi" ? [bare, `si ${bare}`, `ti ${bare}`] : [bare, `se ${bare}`, `te ${bare}`];
      return [mcq(`Io ___ (${inf}) · presente`, io, wrong, sec.name, src(sec, i))];
    }
    return null;
  },
});
