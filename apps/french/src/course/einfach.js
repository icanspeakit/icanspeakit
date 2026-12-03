// This course's part of the step-by-step path (/pas-a-pas) in @icanspeak/learn: einfach-content
// (the article rules of the path's tasks: `articles`), einfach-view (the default export: lang
// attributes, the voice, Bruno's lines, the spacing around a gap, the account link) and
// einfach-app (the placement jumps). Plain JS with no imports: the page, the check script (Node)
// and the browser all read it. Shape: packages/learn/src/einfachCourse.js and einfach-content.js.

/* French "article" tasks (content-plan §1.4, §5.9). The article can hide the gender: l'école
   gives nothing away, and les is the same for every noun. So a lexicon noun is asked
     - le / la   when its `gender` is le or la (le héros too: hAspire keeps the full article),
     - un / une  when it elides to l' (l'école → une école): `genus` holds the gender,
   and never when it is les (plural-only), or le/la (common gender).
   The default hint points at the ending when it is one of the reliable ones, or at number or
   the vowel when the options include des / l' / les, without giving the answer. Path tasks
   should still write their own. Short and simple, like everything Bruno says. */
const ARTICLE_HINT = {
  ending: "Look at the ending. It often tells you.",
  other: "The ending doesn't help here. Take a guess, then learn it.",
  number: "One thing or more? Then: le word or la word?",
  vowel: "One thing or more? A vowel at the start?",
  elided: "L' hides the gender. Un or une?",
};
/* Endings that are a good bet (with exceptions: la page, la plage, l'eau, la peau, le lycée).
   Only for the hint "look at the ending", never to decide anything. */
const TELLING_ENDING = /(tion|sion|té|ette|ure|ence|ance|ment|age|eau|isme)$/;
const articleHint = (noun, options) =>
  options?.includes("l'")
    ? ARTICLE_HINT.vowel
    : options?.some((o) => /^(les|des)$/.test(o))
      ? ARTICLE_HINT.number
      : TELLING_ENDING.test(noun)
        ? ARTICLE_HINT.ending
        : ARTICLE_HINT.other;

/** Article + noun as written: l'école with no space after l', une école, les amis. */
export const joinArticle = (article, noun) => (/'$/.test(article) ? `${article}${noun}` : `${article} ${noun}`);

/** The noun with its article as the learner says it: le livre, l'école, les lunettes. */
const frontWithArticle = (w) => {
  if (!w.gender) return w.lemma;
  if (w.gender === "les") return `les ${w.pluralOnly && w.plural ? w.plural : w.lemma}`;
  return joinArticle(w.gender, w.lemma);
};

/** The plural as the learner says it: always les (les livres, les écoles, les fils). */
const pluralWithArticle = (w) => (w.plural && w.gender ? `les ${w.plural}` : null);

export const articles = {
  /* Table exercises whose placeholder lists articles become article tasks (same screen,
     same helper). Each entry is the placeholder as written in the grammar topic files.
     "le / la / l' / les" has four, so a path task on it must bring three "options" itself. */
  placeholders: ["le / la", "le / la / l'", "le / la / l' / les", "un / une", "un / une / des"],
  hint: articleHint,
  // "la maison" with "les maisons" under it, "l'école" with "les écoles". A verb has
  // neither, and "les lunettes" is a plural already, so it has no second line.
  front: frontWithArticle,
  plural: (w) => (w.pluralOnly ? null : pluralWithArticle(w)),
  hintLang: "fr",
  lexTask(w, task) {
    // le/la journaliste takes both and les lunettes has no singular, so there is nothing to ask.
    if (w.pluralOnly || !["le", "la", "l'"].includes(w.gender)) {
      throw new Error(`${task.ref}: artikel task needs a singular noun with gender le, la or l'`);
    }
    if (w.gender === "l'") {
      // l' gives nothing away, so an elided noun is asked as un / une (content-plan §5.9).
      if (w.genus !== "m" && w.genus !== "f") throw new Error(`${task.ref}: artikel task on an l' noun needs genus m or f`);
      const answer = w.genus === "f" ? "une" : "un";
      return {
        answer,
        options: ["un", "une"],
        hint: task.hint || ARTICLE_HINT.elided,
        why: task.why || `We say: ${answer} ${w.lemma} (and l'${w.lemma}).`,
      };
    }
    return {
      answer: w.gender,
      options: ["le", "la"],
      hint: task.hint || articleHint(w.lemma),
      why: task.why || `We say: ${w.gender} ${w.lemma}.`,
    };
  },
  rowWhy: (answer, term) => `We say: ${joinArticle(answer, term)}.`,
};

/* Everything Bruno says, in one place. Short (≤ 8 words), warm, never blaming. No line
   mentions missed days. His reactions are simple French, so the learner hears the language
   from the first round: `text` is what the bubble shows, `help` the English a tap shows, and
   the verdict under the task always says right or wrong in English without him. The lines a
   learner needs to understand (the first hello, a hint) are English. He says tu, as a friend
   (and a dog) would. French puts a space before ! and ?: a no-break one (NB), so the mark
   never wraps onto a line of its own. */
const NB = " ";
const fr = (text, help) => ({ text, help, lang: "fr" });

export default {
  textLang: "fr",
  speechLang: "fr-FR",
  bruno: {
    right: [fr(`Très bien${NB}!`, "Very good!"), fr(`Exactement${NB}!`, "Exactly!"), fr(`Ouaf${NB}! C'est juste${NB}!`, "Woof! That's right!")],
    wrong: [fr(`Presque${NB}! Regarde encore.`, "Almost! Look again."), fr("Ce n'est pas grave.", "No problem."), fr("On apprend ensemble.", "We'll learn this together.")],
    first: { text: `Bonjour${NB}! I'm Bruno. Have you got two minutes?` },
    back: fr(`Content de te revoir${NB}!`, "Nice to see you again!"),
    hello: [fr(`Une promenade${NB}? D'abord, le français${NB}!`, "A walk? French first!"), fr(`On y va${NB}!`, "Let's go!"), fr(`Te voilà${NB}!`, "There you are!")],
    hintless: { text: "Look carefully. You can do it." },
    known: fr(`Ça, tu le sais déjà${NB}!`, "You know this one already!"),
    skipped: fr("Pas grave. Une autre fois.", "No problem. Another time."),
    spoke: [fr(`Bien dit${NB}!`, "Nicely said!"), fr(`Bon travail${NB}!`, "Good work!")],
  },
  helpTag: "FR",
  /* French spacing around the gap: no space before . or , ("___." / "___, s'il vous plaît"), a
     no-break space before ? ! ; : and », none after an apostrophe or «, so "J'" + "___" reads
     "J'___" and "Tu viens" + "?" never leaves the ? alone on the next line. */
  noSpaceAfter: /['’«]$/,
  spaceBefore: (after) => (/^[.,)]/.test(after) ? "" : /^[?!;:»]/.test(after) ? NB : " "),
  /* Article + noun as written: l'école with no space after l', une école. */
  articleGlue: (answer) => (/['’]$/.test(answer) ? "" : " "),
  articleSolution: (answer, noun) => (/['’]$/.test(answer) ? `${answer}${noun}` : `${answer} ${noun}`),
  /** A built sentence with its closing mark: "Tu viens ?" with a no-break space, "Je viens." without. */
  withEnd: (text, end) => (end ? text + (/^[?!;:]/.test(end) ? NB : "") + end : text),
  // French puts a space before ? ! ; : ("Tu viens ?"): the closing mark keeps the flex gap.
  lineEndClass: (end) => (/^[?!;:]/.test(end) ? " el-line-end--spaced" : ""),
  /* A lexicon noun asks le or la, or un or une when it elides to l' (content-plan §5.9); the
     resolver writes the set on the task, and a grammar table row brings its own. */
  articleOptions: ["le", "la"],
  accountPath: "/compte",
  /** Right answers in the quick check → the unit to start at. The check only asks A1
   *  (être/avoir, the -er present, le/la, ne … pas, est-ce que, adjective agreement), so the
   *  ceiling is mid-A1: 5–6 right skips pronouns, être/avoir, articles, agreement, numbers, the
   *  present, ne … pas and questions, and starts at il y a / c'est (a1-weg); 3–4 skips pronouns,
   *  être/avoir and articles and starts at agreement (a1-describe). */
  placement: { high: "a1-weg", mid: "a1-describe" },
};
