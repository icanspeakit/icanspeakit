// The English verb engine behind the conjugation trainer (/grammar/conjugation-trainer) and the
// conjugation table under verb flashcards. It is the `trainer` member of the course's conjugation
// plugin (src/course/conjugation.js); the trainer itself is language-neutral and lives in
// @icanspeak/learn/conjugation/* (port of deutschacademy's Konjugationstrainer).
//
// Plain JS, no Vite imports: the page's verbs.json endpoint, the browser and Node checks all run it.
//
// Input: lexicon verbs, packed by packVerb() as [lemma, he-form, past, participle, level, rank, gloss].
// Output (buildVerbs): one verb per lemma, with six forms per tense in the order of PERSONS
// (I, you, he/she/it, we, you, they). A form is { text, hi, x, alt }:
//   hi   [start, end] of the part a learner has to know (went, has, -ies) or null
//   x    the form does not follow the plain pattern (irregular)
//   alt  other spellings that also count (spelled/spelt, traveled/travelled, gotten)
// `tags[tense]` name the verb's pattern in that tense: the trainer's packs select on them.

export const PERSONS = ["I", "you", "he/she/it", "we", "you", "they"];
/** The rows a table shows: "you" once (singular and plural have the same form). */
export const GRID_ROWS = [0, 1, 2, 3, 5];
const PRONOUNS = [["I"], ["you"], ["he", "she", "it"], ["we"], ["you"], ["they"]];
const BE = ["am", "are", "is", "are", "are", "are"];
const WAS = ["was", "were", "was", "were", "were", "were"];
const HAVE = ["have", "have", "has", "have", "have", "have"];

export const TENSES = ["present", "past", "perfect", "continuous"];

// Verbs that are not used in the continuous ("I am knowing" is wrong): no continuous drill and
// no -ing row on their card.
const STATIVE = new Set([
  "be", "know", "like", "love", "hate", "dislike", "want", "need", "prefer", "believe", "understand",
  "remember", "forget", "mean", "own", "belong", "seem", "contain", "consist", "deserve", "matter",
  "recognise", "recognize", "suppose", "realise", "realize", "wish", "owe", "possess", "include",
  "involve", "hear", "doubt", "resemble", "mind", "agree", "disagree", "cost", "exist", "appear",
  "consist of", "depend", "depend on", "belong to", "astonish", "surprise", "impress", "satisfy",
  "concern", "lack", "suit", "fit", "equal", "weigh", "measure", "require",
]);
// "I rain" is no sentence: verbs with only an "it" subject are left out of the drills.
const IMPERSONAL = new Set(["rain", "snow", "hail", "drizzle", "thunder", "pour down"]);
// Two-syllable verbs stressed on the end double their consonant, and the past (an irregular one)
// does not show it: begin – beginning.
const DOUBLE_ING = new Set(["begin", "forget", "forbid", "upset", "babysit", "outrun", "overrun", "beset", "input", "output"]);
// Both spellings are standard English (British -t, American -ed): either one counts.
const BOTH = {
  spelt: "spelled", spelled: "spelt", learnt: "learned", learned: "learnt", dreamt: "dreamed", dreamed: "dreamt",
  burnt: "burned", burned: "burnt", smelt: "smelled", smelled: "smelt", spoilt: "spoiled", spoiled: "spoilt",
  spilt: "spilled", spilled: "spilt", leant: "leaned", leaned: "leant", leapt: "leaped", leaped: "leapt",
  knelt: "kneeled", kneeled: "knelt", dived: "dove", proved: "proven", proven: "proved",
};
// US English: have gotten (the participle of get and its phrasal verbs).
const GOTTEN = (p2, base) => (base === "get" || /^(for|be)get$/.test(base) ? p2.replace(/\bgot\b/, "gotten") : null);

// he/she/it: -es after s, sh, ch, x, z, o; consonant + y → -ies.
export const thirdPerson = (inf) =>
  /[^aeiou]y$/.test(inf) ? `${inf.slice(0, -1)}ies` : /(s|sh|ch|x|z|o)$/.test(inf) ? `${inf}es` : `${inf}s`;

/** The -ing form of a single verb. `past` (the lexicon's) tells whether the consonant doubles. */
export function ingForm(base, past = "") {
  if (base === "be") return "being";
  if (/ie$/.test(base)) return `${base.slice(0, -2)}ying`;
  if (/[^aeiouy]e$/.test(base) || /[^e]ue$/.test(base)) return `${base.slice(0, -1)}ing`;
  const last = base.slice(-1);
  if (past === `${base}${last}ed`) return `${base}${last}ing`;
  if (/c$/.test(base) && past === `${base}ked`) return `${base}king`;
  // One syllable, one short vowel, one consonant (stop, quit): "qu" counts as a consonant.
  const shape = base.replace(/^qu/, "q");
  if (DOUBLE_ING.has(base) || /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(shape)) return `${base}${last}ing`;
  return `${base}ing`;
}

/** What kind of past a verb has: one of the trainer's past/perfect pack tags. */
function pastKind(base, past, p2) {
  if (past === p2) {
    if (past === `${base}ed`) return "ed";
    if (/e$/.test(base) && past === `${base}d`) return "d";
    if (/[^aeiou]y$/.test(base) && past === `${base.slice(0, -1)}ied`) return "ied";
    if (past === `${base}${base.slice(-1)}ed` || past === `${base}ked`) return "double";
    return past === base ? "aaa" : "abb";
  }
  return p2 === base ? "aba" : "abc";
}
const presentKind = (base, he) => (base === "be" || base === "have" ? "irr" : he.endsWith("ies") && !base.endsWith("ies") ? "ies" : he === `${base}es` ? "es" : "s");
const ingKind = (base, ing) => (/ie$/.test(base) ? "ying" : ing === `${base}ing` ? "ing" : ing === `${base.slice(0, -1)}ing` ? "drop-e" : "double");

// The part of a form that is the learner's to know: from where it leaves the base to the end of
// the verb word (works → "s", studies → "ies", went → "went").
function mark(text, base, wordEnd = text.indexOf(" ") < 0 ? text.length : text.indexOf(" ")) {
  let i = 0;
  while (i < base.length && i < wordEnd && text[i] === base[i]) i++;
  if (i >= wordEnd) return null;
  return [i, wordEnd];
}

function form(text, { base, x = false, alt = [], at = 0 }) {
  const word = text.slice(at);
  const sp = word.indexOf(" ");
  const end = sp < 0 ? word.length : sp;
  // An irregular form is learnt whole (gone, went, has); a regular one only from its ending on.
  const hi = x ? [0, end] : mark(word, base, end);
  return { text, hi: hi ? [hi[0] + at, hi[1] + at] : null, x, alt: alt.filter((a) => a && a !== text) };
}

/** One lexicon word → the compact row the endpoint ships, or null if it has no forms. */
export function packVerb(w, rank, glossLangs = []) {
  if (w.pos !== "verb" || !Array.isArray(w.forms) || w.forms.length < 3) return null;
  const gloss = {};
  for (const l of glossLangs) if (typeof w[l] === "string" && w[l]) gloss[l] = w[l];
  return [w.lemma, w.forms[0], w.forms[1], w.forms[2], w.level, rank, gloss];
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Packed rows → the trainer's verbs. */
export function buildVerbs(rows) {
  const seen = new Set();
  const out = [];
  for (const [lemma, he, past, p2, level, rank, gloss] of rows) {
    if (seen.has(lemma) || IMPERSONAL.has(lemma)) continue;
    seen.add(lemma);
    out.push(buildVerb({ lemma, he, past, p2, level, rank, gloss }));
  }
  return out;
}

export function buildVerb({ lemma, he, past, p2, level = "B1", rank = 9999, gloss = {} }) {
  const [base, ...rest] = lemma.split(" ");
  const particle = rest.join(" ");
  const tail = particle ? ` ${particle}` : "";
  const word = (f) => f.split(" ")[0];
  const pastW = word(past);
  const p2W = word(p2);
  const altOf = (w) => {
    const list = [];
    if (BOTH[w]) list.push(BOTH[w]);
    // British -ll- (travelled, cancelled): the US single l counts too.
    const m = w.match(/^(.*[aeiou])ll(ed|ing)$/);
    if (m && base.endsWith("l") && !base.endsWith("ll")) list.push(`${m[1]}l${m[2]}`);
    return list;
  };
  const withTail = (list) => list.map((w) => `${w}${tail}`);
  const kindPast = pastKind(base, pastW, p2W);
  const irregularPast = ["aaa", "abb", "aba", "abc"].includes(kindPast);
  const ing = ingForm(base, pastW);

  const present = PERSONS.map((_, i) => {
    const text = base === "be" ? BE[i] + tail : i === 2 ? he : lemma;
    return form(text, { base, x: base === "be" || (i === 2 && base === "have") });
  });
  const pastForms = PERSONS.map((_, i) => {
    const w = base === "be" ? WAS[i] : pastW;
    return form(`${w}${tail}`, { base, x: irregularPast, alt: withTail(altOf(w)) });
  });
  const p2Alts = [...withTail(altOf(p2W)), GOTTEN(p2, base)].filter(Boolean);
  const perfect = PERSONS.map((_, i) => {
    const auxLen = HAVE[i].length + 1;
    return form(`${HAVE[i]} ${p2}`, { base, x: irregularPast, alt: p2Alts.map((a) => `${HAVE[i]} ${a}`), at: auxLen });
  });
  const stative = STATIVE.has(lemma) || STATIVE.has(base) && !particle;
  const continuous = stative ? null : PERSONS.map((_, i) => {
    const auxLen = BE[i].length + 1;
    return form(`${BE[i]} ${ing}${tail}`, { base, alt: withTail(altOf(ing)).map((a) => `${BE[i]} ${a}`), at: auxLen });
  });

  const phrasal = particle ? ["phrasal"] : [];
  const tags = {
    present: [presentKind(base, word(he)), ...phrasal],
    past: [kindPast, ...phrasal],
    perfect: [kindPast, ...phrasal],
    ...(continuous ? { continuous: [ingKind(base, ing), ...phrasal] } : {}),
  };
  return {
    id: slug(lemma), inf: lemma, base, particle, level, rank, gloss,
    past: pastW, p2: p2W, ing, kindPast,
    forms: { present, past: pastForms, perfect, continuous },
    tags,
  };
}

/** A verb's six forms in a tense, or null when the tense is not drilled for it. */
export const formsOf = (v, tense) => v.forms[tense] ?? null;

/** The persons that share one form, as one item: "I/you/we/they work" is asked once. */
export function slotsOf(v, tense) {
  const f = formsOf(v, tense);
  if (!f) return [];
  const groups = new Map();
  PERSONS.forEach((_, i) => {
    const key = f[i].text;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  });
  return [...groups.values()].map((persons) => ({
    slot: persons.includes(2) ? "3sg" : persons.includes(0) ? "1sg" : persons.join(""),
    persons,
    prons: [...new Set(persons.flatMap((i) => PRONOUNS[i]))],
  }));
}
// Which items come first among the never-asked ones: he/she/it carries the -s.
export const slotWeight = (slot) => (slot === "3sg" ? 0 : slot === "1sg" ? 20 : 30);

const norm = (s) => String(s ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[.!?]+$/, "").trim().replace(/\s+/g, " ");
const SUBJECTS = /^(i|you|he|she|it|we|they)\s+/;
const CONTRACTED = { "'m": "am", "'re": "are", "'ve": "have" };

/**
 * Judges a typed form. The pronoun may be typed or not ("has gone" or "she has gone"), and the
 * short forms count ("she's gone", "'m working", "they've seen").
 * @returns {{ ok: boolean, hint?: boolean }} hint: right, but spelled another standard way
 */
export function check(f, typed, { prons = [] } = {}) {
  let t = norm(typed);
  const m = t.match(/^(i|you|he|she|it|we|they)?\s*('m|'re|'s|'ve)\s+/);
  if (m) {
    const aux = m[2] === "'s" ? (/^has /.test(f.text) ? "has" : "is") : CONTRACTED[m[2]];
    t = `${aux} ${t.slice(m[0].length)}`;
  } else if (SUBJECTS.test(t)) {
    const who = t.match(SUBJECTS)[1];
    if (prons.map((p) => p.toLowerCase()).includes(who)) t = t.replace(SUBJECTS, "");
  }
  if (t === norm(f.text)) return { ok: true };
  if (f.alt.some((a) => t === norm(a))) return { ok: true, hint: true };
  return { ok: false };
}

/**
 * Why the form is what it is, as sentences: each an i18n key with its English text. `vars` are
 * English words (forms) that go into them unchanged.
 * @returns {{ parts: { key: string, text: string }[], vars: Record<string, string> }}
 */
export function why(v, person, tense) {
  const f = formsOf(v, tense)?.[person];
  if (!f) return { parts: [], vars: {} };
  const one = (key, text, vars = {}) => ({ parts: [{ key, text }], vars });
  if (tense === "present") {
    if (v.base === "be") return one("conj.why.be", "be is irregular: I am, he/she/it is, you/we/they are.");
    if (person !== 2) return one("conj.why.base", "I, you, we and they take the base form: {form}.", { form: f.text });
    if (v.base === "have") return one("conj.why.has", "have is irregular with he/she/it: {form}.", { form: f.text });
    const k = v.tags.present[0];
    if (k === "es") return one("conj.why.es", "he/she/it adds -es after s, sh, ch, x, z and o: {form}.", { form: f.text });
    if (k === "ies") return one("conj.why.ies", "Consonant + y: the y becomes -ies: {form}.", { form: f.text });
    return one("conj.why.s", "he/she/it adds -s: {form}.", { form: f.text });
  }
  if (tense === "past" || tense === "perfect") {
    const vars = { parts: `${v.base} – ${v.past} – ${v.p2}` };
    let rule;
    if (v.base === "be" && tense === "past") rule = { key: "conj.why.was", text: "be has two past forms: I/he/she/it was, you/we/they were." };
    else if (["aaa", "abb", "aba", "abc"].includes(v.kindPast)) rule = { key: "conj.why.irregular", text: "An irregular verb: learn its three forms together: {parts}." };
    else if (v.kindPast === "d") rule = { key: "conj.why.d", text: "The verb ends in -e, so it only adds -d: {parts}." };
    else if (v.kindPast === "ied") rule = { key: "conj.why.ied", text: "Consonant + y: the y becomes -ied: {parts}." };
    else if (v.kindPast === "double") rule = { key: "conj.why.double", text: "One short vowel + one consonant: the consonant doubles: {parts}." };
    else rule = { key: "conj.why.ed", text: "A regular verb: it adds -ed: {parts}." };
    const parts = tense === "perfect" ? [{ key: "conj.why.perfect", text: "have/has + past participle." }, rule] : [rule];
    return { parts, vars };
  }
  if (tense === "continuous") {
    const k = v.tags.continuous?.[0];
    const vars = { ing: v.ing };
    if (k === "drop-e") return one("conj.why.ingE", "The e falls away before -ing: {ing}.", vars);
    if (k === "double") return one("conj.why.ingDouble", "One short vowel + one consonant: it doubles before -ing: {ing}.", vars);
    if (k === "ying") return one("conj.why.ingIe", "-ie becomes -y before -ing: {ing}.", vars);
    return one("conj.why.ing", "am/is/are + verb + -ing: {ing}.", vars);
  }
  return { parts: [], vars: {} };
}

/** What the table under a verb flashcard shows, or null (not a verb, no forms). */
export function cardTable(card) {
  if (card?.pos !== "verb" || !Array.isArray(card.forms) || card.forms.length < 3) return null;
  const lemma = String(card.front ?? "").trim();
  if (!/^[a-z' -]+$/i.test(lemma)) return null;
  const v = buildVerb({ lemma, he: card.forms[0], past: card.forms[1], p2: card.forms[2] });
  return {
    id: v.id,
    tense: "present",
    rows: GRID_ROWS.map((i) => ({ pron: PERSONS[i], form: v.forms.present[i] })),
    more: [
      { tense: "past", pron: "he/she/it", form: v.forms.past[2] },
      { tense: "perfect", pron: "he/she/it", form: v.forms.perfect[2] },
      ...(v.forms.continuous ? [{ tense: "continuous", pron: "he/she/it", form: v.forms.continuous[2] }] : []),
    ],
  };
}

export const trainer = {
  lang: "en",
  speech: { lang: "en-GB", voice: /^en(-|_)GB/i, fallbackVoice: /^en(-|_)/i },
  keys: [],
  persons: PERSONS,
  gridRows: GRID_ROWS,
  tenses: TENSES,
  buildVerbs, formsOf, slotsOf, slotWeight, check, why, cardTable,
  /** The answer line: "she has gone". */
  answerText: (pron, f) => `${pron} ${f.text}`,
};
