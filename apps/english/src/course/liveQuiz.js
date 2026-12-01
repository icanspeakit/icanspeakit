// @ts-check
/* This course's part of the live quiz (@icanspeak/classroom/liveQuiz/*; keys documented in
 * packages/classroom/src/liveQuiz/course.js). Plain JS, no imports beyond defineLiveQuiz:
 * scripts/fetch-openmoji.mjs loads it through src/lib/liveQuiz/names.js. */
import { defineLiveQuiz } from "@icanspeak/classroom/liveQuiz/course.js";

export default defineLiveQuiz({
  lang: "en",
  createPath: "/teachers/quiz/create",
  emptySetHint: "a/an/some",
  // The Wortfallen titles strip the German articles of the fork (kept as they were).
  wortfallenArticle: /^(der|die|das) /,
  // English's live quiz links as they were (latent base-path bugs; see legacy.noBaseLinks in
  // packages/classroom/src/liveQuiz/course.js). Fix = drop the switch.
  legacy: { noBaseLinks: true },

  // Default nicknames: a friendly English adjective and an animal ("Brave Fox", "Clever Owl",
  // "Busy Bee").
  names: {
    order: "adj-noun",
    adjectives: [
      "brave", "clever", "smart", "quick", "strong", "happy", "wise", "bold",
      "funny", "proud", "gentle", "noble", "cool", "lucky", "kind", "busy", "jolly",
    ],
    animals: [
      ["Fox", "🦊"], ["Bear", "🐻"], ["Wolf", "🐺"], ["Eagle", "🦅"], ["Lion", "🦁"],
      ["Tiger", "🐯"], ["Dolphin", "🐬"], ["Otter", "🦦"], ["Hedgehog", "🦔"], ["Dog", "🐕"],
      ["Hamster", "🐹"], ["Penguin", "🐧"], ["Panda", "🐼"], ["Beaver", "🦫"], ["Koala", "🐨"],
      ["Frog", "🐸"], ["Rabbit", "🐰"], ["Monkey", "🐵"], ["Parrot", "🦜"],
      ["Owl", "🦉"], ["Cat", "🐱"], ["Bee", "🐝"], ["Giraffe", "🦒"], ["Seal", "🦭"],
      ["Mouse", "🐭"], ["Duck", "🦆"],
      ["Horse", "🐴"], ["Unicorn", "🦄"], ["Deer", "🦌"], ["Zebra", "🦓"], ["Kangaroo", "🦘"],
      ["Sheep", "🐑"], ["Chick", "🐥"],
    ],
  },

  // The verb tables (/grammar/verbs): present simple, past simple and present perfect, the
  // wrong options being the same verb's other forms and the form the regular pattern would
  // wrongly give (he haves, I goed).
  verbItems(v, { q, g, PERSONS, verbs, VERB_KEY }) {
    const { regularPraes, regularPraet, regularP2 } = verbs;
    const items = [];
    // A phrasal verb's regular pattern is its verb's, with the particle after it.
    const [base, ...rest] = v.inf.split(" ");
    const particle = v.group === "trennbar" ? rest.join(" ") : "";
    const verb = particle ? base : v.inf;
    const sep = (f) => (particle ? `${f} ${particle}` : f);
    const praes = v.rows.map((r) => r.praes.f);
    const praet = v.rows.map((r) => r.praet.f);
    // The person whose form breaks the pattern (I am, he has), else he/she/it.
    const pi = v.rows.findIndex((r) => r.praes.x);
    const p = pi === -1 ? 2 : pi;
    items.push(q(`${PERSONS[p]} ___ (${v.inf}) · present simple`, praes[p], [sep(regularPraes(verb)[p]), ...praes], g.name, `g:${VERB_KEY}#${v.id}-praes`));
    items.push(q(`I ___ (${v.inf}) · past simple`, praet[0], [sep(regularPraet(verb)[0]), v.p2, ...praet], g.name, `g:${VERB_KEY}#${v.id}-praet`));
    const regP2 = sep(regularP2(verb));
    items.push(q(`he ___ (${v.inf}) · present perfect`, `has ${v.p2}`, [`have ${v.p2}`, `has ${regP2}`, `has ${praet[2]}`, `has ${v.inf}`], g.name, `g:${VERB_KEY}#${v.id}-perf`));
    return items;
  },

  // Nachschlagewerk lists (/grammar/<ref>):
  //   starke-schwache-verben  past simple and past participle of each verb; wrong: the other
  //                           forms, the regular pattern (goed, writed)
  //   trennbare-verben        the past participle of the phrasal verb; wrong: the past
  //                           simple, the regular -ed, the base form
  refRow(file, { inf, forms, sec, i, mcq, src, verbs }) {
    const { regularPraet, regularP2 } = verbs;
    if (file === "starke-schwache-verben") {
      // "goes · went · gone": he/she/it · past simple · past participle
      const [he, past, p2] = String(forms).split(" · ").map((f) => f.trim());
      if (!past || !p2) return null;
      const ed = regularPraet(inf)[0];
      return [
        mcq(`Yesterday she ___ (${inf}) · past simple`, past, [ed, he, p2, inf], sec.name, src(sec, i, "praet")),
        mcq(`She has ___ (${inf}) · present perfect`, p2, [past, ed, inf, he], sec.name, src(sec, i, "perf")),
      ];
    }
    if (file === "trennbare-verben") {
      // The past participle; wrong: the past simple, the regular -ed, the base form.
      const p2 = String(forms).split(" · ").pop().trim();
      const past = String(forms).split(" · ")[0].trim();
      const [verb, ...rest] = inf.split(" ");
      const particle = rest.join(" ");
      if (!particle) return null;
      return [mcq(`She has ___ (${inf}) · present perfect`, p2, [past, `${regularP2(verb)} ${particle}`, inf], sec.name, src(sec, i))];
    }
    return null;
  },

  // The preposition in an example sentence. Kept exactly as English had it: in a template
  // literal "\p" is a plain "p", so the class is "not p, {, L or }" rather than "not a letter".
  // eslint-disable-next-line no-useless-escape
  prepRegex: (prep) => new RegExp(`(^|[^\p{L}])${prep}(?![\p{L}])`, "iu"),
});
