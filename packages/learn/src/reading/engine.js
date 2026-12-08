// Reading analysis (port of deutschacademy /textanalyse, prototype 2026-12-01): reading texts
// with questions that can only be answered from the text, plus the step "Where does it say so?"
// (after the answer, tap the sentence that shows it). Pure and Node-safe; the page is
// components/ReadingAnalysis.astro, the class test dialogues/classTest.js (channel ta:<PIN>).
//
// Data (a course's src/data/reading-analysis.json, see its `_note`). The keys are the upstream
// ones, so future upstream data maps 1:1:
//   niveaus   the levels in order (A1–C1)
//   bereiche  [{ id, name }]: the groups of the topic chooser (name = fallback; the UI text is
//             the i18n key ta.area.<id>)
//   themen    [{ id, titel, emoji, bereich, niveaus: { <level>: stage } }]
// A stage: { textsorte, titel, absaetze: [{ kopf?, s: [sentences] }], fragen, rf?, dialog?, ueben? }
//   absaetze  sentences one by one, so one can be tapped; kopf = speaker (dialog) or heading
//   dialog    true: the paragraphs are speech bubbles (kopf = speaker, first speaker left)
//   ueben     { href, text }: link to practise the same situation (e.g. /dialogues?topic=cafe)
//   rf        2 = only True/False; otherwise True/False from A1–A2, plus "Not in the text" from B1
// Questions, easy → hard (the check wants this order):
//   { typ: "rf", aussage, loesung: "r" | "f" | "n" }   statement (n = not in the text, B1+)
//   { typ: "mc", frage, optionen, loesung }            choice (loesung = one option's wording)
//   { typ: "offen", frage, passt, muster }             own answer: passt = possibilities, each a
//                                                      list of word starts that must all occur
// Each may have beleg (part of one sentence, or a list) = the evidence, and erklaerung.
// No beleg = a question about the whole text, or "not in the text".

export const LEVELS = ["A1", "A2", "B1", "B2", "C1"];
/** Words per minute by level, for the reading-time estimate. */
export const SPEED = { A1: 50, A2: 70, B1: 90, B2: 110, C1: 130 };
export const LETTERS = "abcdefgh";

/** Lower case, no accents, ß → ss: for comparing free answers. */
export const norm = (s) => String(s ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "");

export const sentencesOf = (stage) => stage.absaetze.flatMap((a) => a.s);
export const questionText = (f) => (f.typ === "rf" ? f.aussage : f.frage);

/** The ids of the True/False options for this stage: ["r","f"] or ["r","f","n"]. */
export function tfIds(stage, level) {
  const two = stage.rf === 2 || (!stage.rf && (level === "A1" || level === "A2"));
  return two ? ["r", "f"] : ["r", "f", "n"];
}

/** Indexes of the sentences that hold the question's evidence. */
export function evidenceOf(stage, f) {
  const parts = [f.beleg ?? []].flat();
  return sentencesOf(stage).map((s, i) => (parts.some((b) => s.includes(b)) ? i : -1)).filter((i) => i >= 0);
}

export const openFits = (f, text) => f.passt.some((all) => all.every((w) => norm(text).includes(norm(w))));
export const isRight = (f, answer) => (f.typ === "offen" ? openFits(f, answer) : answer === f.loesung);
/** Does this answer ask for the evidence step? Not for "not in the text" and not without beleg. */
export const wantsEvidence = (f, answer, evidenceOn) => !!evidenceOn && !!f.beleg && !(f.typ === "rf" && answer === "n");

export function wordCount(stage) {
  return sentencesOf(stage).join(" ").split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
}
export const readingMinutes = (stage, level) => Math.max(1, Math.round(wordCount(stage) / (SPEED[level] ?? 90)));

/** Fisher–Yates with Math.random (the choice order is not shared, the text is). */
export function shuffled(a, rnd = Math.random) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/**
 * Checks a course's data (port of upstream scripts/check-textanalyse.mjs): every beleg in exactly
 * one sentence, every mc solution an option, every model answer passes its own check, "n" only
 * from B1 and without beleg, questions in the order rf → mc → offen, known levels and areas.
 * @returns {string[]} problems (empty = fine)
 */
export function checkData(data) {
  const bad = [];
  const levels = data.niveaus ?? LEVELS;
  const areas = new Set((data.bereiche ?? []).map((b) => b.id));
  const ids = new Set();
  for (const topic of data.themen ?? []) {
    if (ids.has(topic.id)) bad.push(`${topic.id}: id twice`);
    ids.add(topic.id);
    if (areas.size && !areas.has(topic.bereich)) bad.push(`${topic.id}: unknown bereich ${topic.bereich}`);
    for (const [level, st] of Object.entries(topic.niveaus ?? {})) {
      const at = `${topic.id}/${level}`;
      if (!levels.includes(level)) bad.push(`${at}: unknown level`);
      const sentences = sentencesOf(st);
      if (!st.fragen?.length) bad.push(`${at}: no questions`);
      (st.fragen ?? []).forEach((f, i) => {
        const q = `${at} question ${i + 1}`;
        for (const b of [f.beleg ?? []].flat()) {
          const hits = sentences.filter((s) => s.includes(b)).length;
          if (hits !== 1) bad.push(`${q}: beleg "${b}" is in ${hits} sentences`);
        }
        if (f.typ === "rf" && !["r", "f", "n"].includes(f.loesung)) bad.push(`${q}: loesung ${f.loesung}`);
        if (f.typ === "rf" && f.loesung === "n" && !tfIds(st, level).includes("n")) bad.push(`${q}: "not in the text" only from B1`);
        if (f.typ === "rf" && f.loesung === "n" && f.beleg) bad.push(`${q}: "not in the text" has no beleg`);
        if (f.typ === "mc" && !f.optionen?.includes(f.loesung)) bad.push(`${q}: solution is not an option`);
        if (f.typ === "offen" && !openFits(f, f.muster)) bad.push(`${q}: model answer fails its own check`);
        if (!["rf", "mc", "offen"].includes(f.typ)) bad.push(`${q}: unknown typ ${f.typ}`);
      });
      const order = (st.fragen ?? []).map((f) => ["rf", "mc", "offen"].indexOf(f.typ));
      if (order.some((x, i) => i && x < order[i - 1])) bad.push(`${at}: order is not rf → mc → offen`);
    }
  }
  return bad;
}
