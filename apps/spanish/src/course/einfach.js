// This course's part of the step-by-step path (/paso-a-paso) in @icanspeak/learn: einfach-content
// (the article rules of the path's tasks: `articles`), einfach-view (the default export: lang
// attributes, the voice, Bruno's lines, the spacing around a gap, the account link) and
// einfach-app (the placement jumps). Plain JS with no imports: the page, the check script (Node)
// and the browser all read it. Shape: packages/learn/src/einfachCourse.js and einfach-content.js.

/* Spanish "article" tasks are el / la (content-plan §1.4): a lexicon noun's `gender` holds
   which one, and `genus: "f"` marks el agua, whose plural is las aguas. The default hint points
   at the ending, or at number when the options include a plural, without giving the answer.
   Path tasks should still write their own. Short and simple, like everything Bruno says. */
const ARTICLE_HINT = {
  ending: "Look at the last letter. -o is often el, -a is often la.",
  other: "The ending doesn't help here. Take a guess, then learn it.",
  number: "Is it one thing or more? Then look at the ending.",
};
const articleHint = (noun, options) =>
  options?.some((o) => /^(los|las|unos|unas)$/.test(o))
    ? ARTICLE_HINT.number
    : /[oa]$/.test(noun)
      ? ARTICLE_HINT.ending
      : ARTICLE_HINT.other;

/** The plural as the learner says it: los libros, las casas, los/las estudiantes, las aguas. */
const pluralWithArticle = (w) => {
  if (!w.plural || !w.gender) return null;
  const article = w.gender === "el/la" ? "los/las" : w.gender === "la" || w.genus === "f" ? "las" : "los";
  return `${article} ${w.plural}`;
};

export const articles = {
  /* Table exercises whose placeholder lists articles become article tasks (same screen,
     same helper). Each entry is the placeholder as written in the grammar topic files. */
  placeholders: ["el / la", "el / la / los / las", "un / una", "un / una / unos / unas"],
  hint: articleHint,
  // "la casa" with "las casas" under it, "el lunes" with "los lunes". A verb has neither,
  // and "las gafas" is a plural already, so it has no second line.
  front: (w) => (w.pluralOnly ? pluralWithArticle(w) : w.gender ? `${w.gender} ${w.lemma}` : w.lemma),
  plural: (w) => (w.pluralOnly ? null : pluralWithArticle(w)),
  hintLang: "es",
  lexTask(w, task) {
    // el/la estudiante takes both and las gafas has no singular, so there is nothing to ask.
    if ((w.gender !== "el" && w.gender !== "la") || w.pluralOnly) throw new Error(`${task.ref}: artikel task needs a singular noun with gender el or la`);
    return {
      answer: w.gender,
      hint: task.hint || articleHint(w.lemma),
      why:
        task.why ||
        (w.genus === "f"
          ? `We say: el ${w.lemma}. The word is feminine (las ${w.plural}), but it starts with a stressed a.`
          : `We say: ${w.gender} ${w.lemma}.`),
    };
  },
  rowWhy: (answer, term) => `We say: ${answer} ${term}.`,
};

/* Everything Bruno says, in one place. Short (≤ 8 words), warm, never blaming. No line
   mentions missed days. His reactions are simple Spanish, so the learner hears the language
   from the first round: `text` is what the bubble shows, `help` the English a tap shows, and
   the verdict under the task always says right or wrong in English without him. The lines a
   learner needs to understand (the first hello, a hint) are English. */
const es = (text, help) => ({ text, help, lang: "es" });

export default {
  textLang: "es",
  speechLang: "es-ES",
  bruno: {
    right: [es("¡Muy bien!", "Very good!"), es("¡Exacto!", "Exactly!"), es("¡Guau! ¡Correcto!", "Woof! That's right!")],
    wrong: [es("¡Casi! Mira otra vez.", "Almost! Look again."), es("No pasa nada.", "No problem."), es("Lo aprendemos juntos.", "We'll learn this together.")],
    first: { text: "¡Hola! I'm Bruno. Have you got two minutes?" },
    back: es("¡Qué bien verte otra vez!", "Nice to see you again!"),
    hello: [es("¿Un paseo? ¡Primero, español!", "A walk? Spanish first!"), es("¡Vamos!", "Let's go!"), es("¡Ya estás aquí!", "You're here!")],
    hintless: { text: "Look carefully. You can do it." },
    known: es("¡Esto ya lo sabes!", "You know this one!"),
    skipped: es("No pasa nada. Otro día.", "No problem. Another day."),
    spoke: [es("¡Bien dicho!", "Nicely said!"), es("¡Buen trabajo!", "Well done!")],
  },
  // The tag on a bubble while it shows its English help (a tap goes back to the course language).
  helpTag: "ES",
  /* "Sí" + ", un poco." must not read "Sí , un poco.", and "¿" + "vives?" must not read
     "¿ ___ vives?": no space before punctuation, none after an opening mark. */
  noSpaceAfter: /[¿¡]$/,
  // A lexicon noun asks el or la (content-plan §1.4); a grammar table row brings its own set.
  articleOptions: ["el", "la"],
  accountPath: "/cuenta",
  /** Right answers in the quick check → the unit to start at. The check only asks A1 (ser,
   *  estar, hay, el/la, the regular present, gustar), so the ceiling is mid-A1: 5–6 right skips
   *  greetings and pronouns, articles, ser/estar, adjectives, numbers, questions, the present and
   *  the key irregulars, and starts at the stem-changing verbs; 3–4 skips only pronouns and articles. */
  placement: { high: "a1-cafe", mid: "a1-who-where" },
};
