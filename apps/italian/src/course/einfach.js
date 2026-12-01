// This course's part of the step-by-step path (/passo-passo) in @icanspeak/learn: einfach-content
// (the article rules of the path's tasks: `articles`), einfach-view (the default export: lang
// attributes, the voice, Bruno's lines, the spacing around a gap, the account link) and
// einfach-app (the placement jumps). Plain JS with no imports: the page, the check script (Node)
// and the browser all read it. Shape: packages/learn/src/einfachCourse.js and einfach-content.js.

/* Italian "article" tasks (content-plan §1.4): a lexicon noun's `gender` holds the singular
   definite article (il / lo / la / l'); `genus` m/f is required with l' (the article hides the
   gender). The default hint points at the sound or ending, or at number when the options
   include a plural, without giving the answer. Path tasks should still write their own.
   Short and simple, like everything Bruno says. */
const ARTICLE_HINT = {
  ending: "Look at the last letter. -o is often il, -a is often la.",
  other: "The ending doesn't help here. Take a guess, then learn it.",
  number: "Is it one thing or more? Then look at the ending.",
  sound: "Say it aloud. Listen to the first sound of the word.",
};
const ART_SINGULAR = ["il", "lo", "la", "l'"];
/* lo / gli stand before s + consonant, z, gn, ps, pn, x, y; l' before a vowel. */
const LO_START = /^(s[^aeiouàèéìòù\s]|z|gn|ps|pn|x|y)/i;
const VOWEL_START = /^[aeiouàèéìòùh]/i;
const articleHint = (noun, options) =>
  options?.some((o) => /^(i|gli|le)$/.test(o))
    ? ARTICLE_HINT.number
    : LO_START.test(noun) || VOWEL_START.test(noun)
      ? ARTICLE_HINT.sound
      : /[oa]$/.test(noun)
        ? ARTICLE_HINT.ending
        : ARTICLE_HINT.other;
/* The (at most three) choices for a lexicon noun: the answer plus its likely rivals. */
const articleChoices = (noun) =>
  VOWEL_START.test(noun) ? ["l'", "il", "la"] : LO_START.test(noun) ? ["il", "lo", "la"] : ["il", "la"];
/** "l'" + "amico" → "l'amico"; every other article takes a space. */
const withArticle = (art, noun) => (art.endsWith("'") ? art + noun : `${art} ${noun}`);

/** The plural article for a singular one: il → i, lo and masculine l' → gli, la and feminine l' → le. */
const pluralArticleOf = (w) => {
  if (w.pluralGender === "f") return "le";
  const g = w.gender;
  if (g === "il") return "i";
  if (g === "lo") return "gli";
  if (g === "la") return "le";
  if (g === "l'") return w.genus === "f" ? "le" : "gli";
  if (g === "il/la") return "i/le";
  if (g === "lo/la") return "gli/le";
  return null;
};
/** The plural as the learner says it: i libri, le case, gli studenti, le uova. */
const pluralWithArticle = (w) => {
  const article = w.plural && w.gender ? pluralArticleOf(w) : null;
  return article ? `${article} ${w.plural}` : null;
};

export const articles = {
  /* Table exercises whose placeholder lists articles become article tasks (same screen,
     same helper). Each entry is the placeholder as written in the grammar topic files. */
  placeholders: ["il / la", "il / lo / la", "il / lo / la / l'", "un / uno / una / un'", "un / una", "i / le", "i / gli / le", "gli / le"],
  hint: articleHint,
  // "la casa" with "le case" under it, "l'amico" with "gli amici". A verb has neither,
  // and "gli occhiali" is a plural already, so it has no second line.
  front: (w) => (w.pluralOnly ? pluralWithArticle(w) : ART_SINGULAR.includes(w.gender) ? withArticle(w.gender, w.lemma) : w.lemma),
  plural: (w) => (w.pluralOnly ? null : pluralWithArticle(w)),
  hintLang: "it",
  lexTask(w, task) {
    // il/la collega takes both and gli occhiali has no singular, so there is nothing to ask.
    if (!ART_SINGULAR.includes(w.gender) || w.pluralOnly) throw new Error(`${task.ref}: artikel task needs a singular noun with gender il, lo, la or l'`);
    if (w.gender === "l'" && w.genus !== "m" && w.genus !== "f") throw new Error(`${task.ref}: gender l' needs genus m or f`);
    const plural = pluralWithArticle(w);
    return {
      answer: w.gender,
      options: task.options || articleChoices(w.lemma),
      hint: task.hint || articleHint(w.lemma),
      why: task.why || `We say: ${withArticle(w.gender, w.lemma)}.${plural ? ` The plural is ${plural}.` : ""}`,
    };
  },
  // l'amico, un'amica: no space after the apostrophe.
  rowWhy: (answer, term) => `We say: ${answer}${/'$/.test(answer) ? "" : " "}${term}.`,
};

/* Everything Bruno says, in one place. Short (≤ 8 words), warm, never blaming. No line
   mentions missed days. His reactions are simple standard Italian (tu form), so the learner
   hears the language from the first round: `text` is what the bubble shows, `help` the English
   a tap shows, and the verdict under the task always says right or wrong in English without
   him. The lines a learner needs to understand (the first hello, a hint) are English. */
const it = (text, help) => ({ text, help, lang: "it" });

export default {
  textLang: "it",
  speechLang: "it-IT",
  bruno: {
    right: [it("Bravo!", "Well done!"), it("Esatto!", "Exactly!"), it("Bau! Giusto!", "Woof! That's right!")],
    wrong: [it("Quasi! Guarda ancora.", "Almost! Look again."), it("Non fa niente.", "Never mind."), it("Lo impariamo insieme.", "We'll learn this together.")],
    first: { text: "Ciao! I'm Bruno. Have you got two minutes?" },
    back: it("Che bello rivederti!", "Nice to see you again!"),
    hello: [it("Una passeggiata? Prima, l'italiano!", "A walk? Italian first!"), it("Andiamo!", "Let's go!"), it("Eccoti!", "There you are!")],
    hintless: { text: "Look carefully. You can do it." },
    known: it("Questo lo sai già!", "You know this one!"),
    skipped: it("Non fa niente. Un altro giorno.", "Never mind. Another day."),
    spoke: [it("Ben detto!", "Nicely said!"), it("Bel lavoro!", "Well done!")],
  },
  // The tag on a bubble while it shows its English help (a tap goes back to Italian). The old
  // copy said "ES" here, a leftover of the Spanish clone.
  helpTag: "IT",
  /* "Sì" + ", un po'." must not read "Sì , un po'.", and "dov'" + "è" must not read "dov' è":
     no space before punctuation, none after an apostrophe (elision: l', dov', un', c'). */
  noSpaceAfter: /['’]$/,
  /* "l'" + "amico" reads "l'amico", every other article takes a space. */
  articleGlue: (answer) => (/^l'/.test(answer) ? "" : " "),
  // A lexicon noun brings its own choices (il / lo / la / l', content-plan §1.4); so does a grammar table row.
  articleOptions: ["il", "la"],
  accountPath: "/account",
  /** Right answers in the quick check → the unit to start at. The check only asks A1 (essere,
   *  c'è / ci sono, il/la, the regular present, piacere), so the ceiling is mid-A1: 5–6 right
   *  skips the first units (greetings, pronouns, articles, essere, adjectives, numbers,
   *  questions) and starts at `a1-cafe`; 3–4 skips only the first two. */
  placement: { high: "a1-cafe", mid: "a1-who-where" },
};
