// This course's part of the step-by-step path (/passo-a-passo) in @icanspeak/learn: einfach-content
// (the article rules of the path's tasks: `articles`), einfach-view (the default export: lang
// attributes, the voice, Bruno's lines, the spacing around a gap, the account link) and
// einfach-app (the placement jumps). Plain JS with no imports: the page, the check script (Node)
// and the browser all read it. Shape: packages/learn/src/einfachCourse.js and einfach-content.js.

/* Portuguese "article" tasks are o / a: a lexicon noun's `gender` holds which one (the Spanish
   el / la still work until vocab-a1 has converted the lexicons). The default hint points
   at the ending, or at number when the options include a plural, without giving the answer.
   Path tasks should still write their own. Short and simple, like everything Bruno says. */
const ARTICLE_HINT = {
  ending: "Look at the last letter. -o is often o, -a is often a.",
  other: "The ending doesn't help here. Take a guess, then learn it.",
  number: "Is it one thing or more? Then look at the ending.",
};
const articleHint = (noun, options) =>
  options?.some((o) => /^(os|as|uns|umas|los|las|unos|unas)$/.test(o))
    ? ARTICLE_HINT.number
    : /[oa]$/.test(noun)
      ? ARTICLE_HINT.ending
      : ARTICLE_HINT.other;

const MASC = new Set(["o", "el"]);
const FEM = new Set(["a", "la"]);
/** The plural as the learner says it: os livros, as casas, os/as estudantes (Spanish el/la still work). */
const pluralWithArticle = (w) => {
  if (!w.plural || !w.gender) return null;
  const es = w.gender.startsWith("el") || w.gender === "la";
  const article = w.gender.includes("/")
    ? es ? "los/las" : "os/as"
    : FEM.has(w.gender) || w.genus === "f" ? (es ? "las" : "as") : es ? "los" : "os";
  return `${article} ${w.plural}`;
};

export const articles = {
  /* Table exercises whose placeholder lists articles become article tasks (same screen,
     same helper). Each entry is the placeholder as written in the grammar topic files.
     The Portuguese placeholders came with grammar-a1 (2026-11-12); the Spanish ones go when
     beginner-path-ui rewrites the article screen for o / a. */
  placeholders: [
    "o / a", "o / a / os / as", "um / uma", "um / uma / uns / umas",
    "el / la", "el / la / los / las", "un / una", "un / una / unos / unas",
  ],
  hint: articleHint,
  // "a casa" with "as casas" under it. A verb has neither, and "os óculos" is a plural
  // already, so it has no second line.
  front: (w) => (w.pluralOnly ? pluralWithArticle(w) : w.gender ? `${w.gender} ${w.lemma}` : w.lemma),
  plural: (w) => (w.pluralOnly ? null : pluralWithArticle(w)),
  hintLang: "pt-PT",
  lexTask(w, task) {
    // o/a estudante takes both and a plural-only noun has no singular, so there is nothing to ask.
    if ((!MASC.has(w.gender) && !FEM.has(w.gender)) || w.pluralOnly) throw new Error(`${task.ref}: artikel task needs a singular noun with gender o or a`);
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
   mentions missed days. His reactions are simple Portuguese, so the learner hears the language
   from the first round: `text` is what the bubble shows, `help` the English a tap shows, and
   the verdict under the task always says right or wrong in English without him. The lines a
   learner needs to understand (the first hello, a hint) are English. */
const pt = (text, help) => ({ text, help, lang: "pt-PT" });

export default {
  textLang: "pt-PT",
  speechLang: "pt-PT",
  bruno: {
    right: [pt("Muito bem!", "Very good!"), pt("Exato!", "Exactly!"), pt("Au, au! Certo!", "Woof! That's right!")],
    wrong: [pt("Quase! Olha outra vez.", "Almost! Look again."), pt("Não faz mal.", "No problem."), pt("Aprendemos isto juntos.", "We'll learn this together.")],
    first: { text: "Olá! I'm Bruno. Have you got two minutes?" },
    back: pt("Que bom ver-te outra vez!", "Nice to see you again!"),
    hello: [pt("Um passeio? Primeiro, português!", "A walk? Portuguese first!"), pt("Vamos!", "Let's go!"), pt("Já estás aqui!", "You're here!")],
    hintless: { text: "Look carefully. You can do it." },
    known: pt("Isto já sabes!", "You know this one!"),
    skipped: pt("Não faz mal. Fica para outro dia.", "No problem. Another day."),
    spoke: [pt("Bem dito!", "Nicely said!"), pt("Bom trabalho!", "Well done!")],
  },
  // The tag on a bubble while it shows its English help (a tap goes back to Portuguese). The old
  // copy said "ES" here, a leftover of the Spanish clone.
  helpTag: "PT",
  /* "Sim" + ", um pouco." must not read "Sim , um pouco.": no space before punctuation (and,
     as in the Spanish original, none after an opening ¿ or ¡). */
  noSpaceAfter: /[¿¡]$/,
  // A lexicon noun asks o or a; a grammar table row brings its own set.
  articleOptions: ["o", "a"],
  accountPath: "/conta",
  /** Right answers in the quick check → the unit to start at (unit ids of einfach-pfad.json):
   *  5–6 right start at a1-cafe, 3–4 right skip only the first two units. */
  placement: { high: "a1-cafe", mid: "a1-who-where" },
};
