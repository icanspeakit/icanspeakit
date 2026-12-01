// @ts-check
/* This course's part of the live quiz (@icanspeak/classroom/liveQuiz/*; keys documented in
 * packages/classroom/src/liveQuiz/course.js). Plain JS, no imports beyond defineLiveQuiz:
 * scripts/fetch-openmoji.mjs loads it through src/lib/liveQuiz/names.js. */
import { defineLiveQuiz } from "@icanspeak/classroom/liveQuiz/course.js";

export default defineLiveQuiz({
  lang: "fr",
  createPath: "/enseignants/quiz/creer",
  emptySetHint: "le / la",
  // The Wortfallen titles strip "el / la" as in the course this one was cloned from (kept).
  wortfallenArticle: /^(el|la) /,
  // The drawer's quiz button: hidden on the English paths (as before; the French quiz pages
  // are /enseignants/quiz and /jeu). Fix = drop this line.
  legacy: { navQuizPaths: ["/teachers/quiz", "/game"] },

  // Default nicknames: an animal and a friendly French adjective ("Renard rapide", "Hibou
  // sage", "Abeille aimable"). Only adjectives with one form for masculine and feminine
  // (content-plan §5.10), so *renard* and *abeille* both agree.
  names: {
    order: "noun-adj",
    adjectives: [
      "rapide", "calme", "drôle", "sage", "brave", "aimable", "agile", "habile",
      "libre", "magique", "sympa", "fidèle", "tranquille", "solide", "célèbre",
    ],
    animals: [
      ["Renard", "🦊"], ["Ours", "🐻"], ["Loup", "🐺"], ["Aigle", "🦅"], ["Lion", "🦁"],
      ["Tigre", "🐯"], ["Dauphin", "🐬"], ["Loutre", "🦦"], ["Hérisson", "🦔"], ["Chien", "🐕"],
      ["Hamster", "🐹"], ["Pingouin", "🐧"], ["Panda", "🐼"], ["Castor", "🦫"], ["Koala", "🐨"],
      ["Grenouille", "🐸"], ["Lapin", "🐰"], ["Singe", "🐵"], ["Perroquet", "🦜"],
      ["Hibou", "🦉"], ["Chat", "🐱"], ["Abeille", "🐝"], ["Girafe", "🦒"], ["Phoque", "🦭"],
      ["Souris", "🐭"], ["Canard", "🦆"],
      ["Cheval", "🐴"], ["Licorne", "🦄"], ["Cerf", "🦌"], ["Zèbre", "🦓"], ["Kangourou", "🦘"],
      ["Mouton", "🐑"], ["Poussin", "🐥"],
    ],
  },

  // The verb tables (/grammaire/verbes): a form of each verb in the présent, futur simple and
  // passé composé, the wrong options being the same verb's other forms, the other auxiliary
  // and the form the regular pattern would wrongly give (venissons, venirai, a prendu).
  verbItems(v, { q, g, PERSONS, verbs, VERB_KEY }) {
    const { regularPraes, regularFut, regularP2 } = verbs;
    const items = [];
    const praes = v.rows.map((r) => r.praes.f);
    const fut = v.rows.map((r) => r.fut.f);
    // The person whose form breaks the pattern (prennent, viens), else il/elle. The je row is
    // asked as "je/j'" so elision doesn't give the answer away.
    const pi = v.rows.findIndex((r) => r.praes.x);
    const p = pi === -1 ? 2 : pi;
    const who = (i) => (i === 0 ? "je/j'" : PERSONS[i]);
    items.push(q(`${who(p)} ___ (${v.inf}) · présent`, praes[p], [regularPraes(v.inf)[p], ...praes], g.name, `g:${VERB_KEY}#${v.id}-praes`));
    // A verb with gaps in its table (falloir, pleuvoir) is asked in the il form only.
    const fp = v.defective ? 2 : 3;
    items.push(q(`${who(fp)} ___ (${v.inf}) · futur simple`, fut[fp], [regularFut(v.inf)[fp], v.rows[fp].cond.f, praes[fp], ...fut], g.name, `g:${VERB_KEY}#${v.id}-fut`));
    // The passé composé: the right auxiliary and participle (est allé(e), not a allé).
    const perf = v.rows[2].perf.f;
    const withPart = (part) => perf.replace(v.p2, part);
    const otherAux = v.auxName === "être" ? perf.replace(/^(s'|se )?est /, "a ") : perf.replace(/^a /, "est ");
    items.push(q(`il/elle ___ (${v.inf}) · passé composé`, perf, [otherAux, withPart(regularP2(v.inf)), v.rows[5].perf.f, v.rows[0].perf.f], g.name, `g:${VERB_KEY}#${v.id}-perf`));
    return items;
  },

  // Nachschlagewerk lists (/grammaire/<ref>):
  //   starke-schwache-verben  il passé composé and participle of each verb; wrong: the other
  //                           forms, the regular pattern (prendu), the other auxiliary
  //   trennbare-verben        je present of the pronominal verb; wrong: no pronoun, another pronoun
  refRow(file, { inf, forms, sec, i, mcq, src }) {
    // The participle a learner guesses from the regular pattern: wrong for an irregular verb
    // (prendre → prendu, mettre → mettu). Equal to the right form for a regular one; mcq() drops it then.
    const regularPart = (x) => x.replace(/oir$/, "u").replace(/re$/, "u").replace(/ir$/, "i").replace(/er$/, "é");
    // The same participle with the other auxiliary: "est arrivé" ↔ "a arrivé".
    const otherAux = (pc) => (pc.startsWith("est ") ? `a ${pc.slice(4)}` : pc.startsWith("a ") ? `est ${pc.slice(2)}` : "");
    if (file === "starke-schwache-verben") {
      // "prends · a pris · pris": je présent · il passé composé · participe passé
      const [je, past, p2] = String(forms).split(" · ").map((f) => f.trim());
      if (!past || !p2) return null;
      const aux = past.startsWith("est ") ? "est" : "a";
      return [
        mcq(`Hier, il ___ (${inf}) · passé composé`, past, [otherAux(past), `${aux} ${regularPart(inf)}`, je, p2], sec.name, src(sec, i, "praet")),
        mcq(`${inf} → participe passé ___`, p2, [regularPart(inf), je, inf, past], sec.name, src(sec, i, "perf")),
      ];
    }
    if (file === "trennbare-verben") {
      // The je form with its pronoun; wrong: no pronoun, or the pronoun of another person
      // (elided before a vowel: m'habille → s'habille, t'habille).
      const je = String(forms).split(" · ")[0].trim();
      const elided = je.startsWith("m'");
      if (!elided && !je.startsWith("me ")) return null;
      const bare = elided ? je.slice(2) : je.slice(3);
      const pron = (p) => (elided ? `${p}'${bare}` : `${p}e ${bare}`);
      return [mcq(`Je ___ (${inf}) · présent`, je, [bare, pron("s"), pron("t")], sec.name, src(sec, i))];
    }
    return null;
  },
});
