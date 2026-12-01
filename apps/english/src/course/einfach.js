// This course's part of the step-by-step path (/step-by-step) in @icanspeak/learn: einfach-content
// (the article rules of the path's tasks: `articles`), einfach-view (the default export: lang
// attributes, the voice, Bruno's lines, the spacing around a gap, the account link) and
// einfach-app (the placement jumps). Plain JS with no imports: the page, the check script (Node)
// and the browser all read it. Shape: packages/learn/src/einfachCourse.js and einfach-content.js.

/* English "article" tasks are a / an / some (content-plan §1.4): a lexicon noun's `gender`
   holds which one. What decides is the first *sound* (an hour, a university) and whether
   the noun can be counted — not a spelling rule, so the hint names the two questions to ask
   instead of the answer. Short and A1, like everything Bruno says. */
const ARTICLE_HINT = {
  some: "Can you count it? Does it start with a vowel sound?",
  an: "Say the word. Does it start with a vowel sound?",
};
const articleHint = (options) => (!options || options.includes("some") ? ARTICLE_HINT.some : ARTICLE_HINT.an);

export const articles = {
  /* Table exercises whose placeholder lists articles become article tasks (same screen,
     same helper). Each entry is the placeholder as written in the grammar topic files. */
  placeholders: ["a / an", "a / an / some"],
  hint: (noun, options) => articleHint(options),
  // "an apple" with "two apples" under it; "some water" has no plural to show.
  front: (w) => (w.gender ? `${w.gender} ${w.lemma}` : w.lemma),
  plural: (w) => (w.gender && w.gender !== "some" && w.plural && w.plural !== w.lemma ? `two ${w.plural}` : null),
  // The lexicon's example is English like the written hints: no lang of its own.
  hintLang: null,
  lexTask(w, task) {
    if (!w.gender) throw new Error(`${task.ref}: artikel task on a word without gender`);
    // English never took the path task's own "why" here (kept).
    return { answer: w.gender, hint: task.hint || articleHint(), why: `We say: ${w.gender} ${w.lemma}.` };
  },
  rowWhy: (answer, term) => `We say: ${answer} ${term}.`,
  // An article row counts toward "artikel" in progress.js, not toward its grammar topic (kept).
  rowTopic: "artikel",
};

/* Everything Bruno says, in one place. Short (≤ 8 words), A1 English, warm, never
   blaming. `text` is what the bubble shows; an optional `help` (a translation into the
   learner's language) is what a tap shows — none of the lines has one yet, so a tap does
   nothing. No line mentions missed days. */
export default {
  textLang: "en-GB",
  // Answer buttons, chips, the listening title and transcript, the solution: no lang attribute.
  chipLang: null,
  speechLang: "en-GB",
  bruno: {
    right: [{ text: "Great!" }, { text: "Exactly!" }, { text: "Woof! That's right!" }],
    wrong: [{ text: "Almost! Look again." }, { text: "No problem." }, { text: "We'll learn this together." }],
    first: { text: "Hi, I'm Bruno. Have you got two minutes?" },
    back: { text: "Nice to see you again!" },
    hello: [{ text: "A walk? English first!" }, { text: "Let's go!" }, { text: "I was waiting for you!" }],
    hintless: { text: "Look carefully. You can do it." },
    known: { text: "You know this one!" },
    skipped: { text: "No problem. Another time." },
    spoke: [{ text: "Nicely said!" }, { text: "Well done!" }],
  },
  /* "Yes" + ", a little." must not read "Yes , a little.": no space before punctuation. */
  noSpaceAfter: null,
  // English "articles" are a / an / some (content-plan §1.4); a grammar table row brings its own pair.
  articleOptions: ["a", "an", "some"],
  accountPath: "/konto",
  /** Right answers in the quick check → the unit to start at. The check only asks A1, so the
   *  ceiling is mid-A1: 5–6 right skips be, articles, plurals, possessives and the present
   *  simple; 3–4 skips the first three. */
  placement: { high: "a1-cafe", mid: "a1-familie" },
};
