// @ts-check
/* The per-course part of the writing board (schreibtafel/*, port of deutschacademy 9375227d …
 * ffac0427). Each course app has `src/course/schreibtafel.js`, a plain-JS module with no imports
 * beyond this file, default-exporting `defineSchreibtafel({ … })`. The engine (lehrkraft.js,
 * schueler.js, the two page components) reads it as `virtual:icanspeak/app/course/schreibtafel.js`.
 *
 * Keys:
 *   lang     the `lang` of the learners' texts, the tasks and the corrections ("es", "pt-PT" …)
 *   paths    without the base path:
 *     teacher  the teacher's board                       /profesores/pizarra-de-escritura
 *     phone    the phones' page (QR code, link, PIN page) /pizarra
 *   tasks    the ready tasks per level, in the course language: { A1: [...], A2: [...], B1: [...] },
 *            each { frei?: true, text, hilfen: string[], einheit: "saetze"|"woerter"|null, min?, max? }
 *            (the first entry of each level is the free-writing one: { frei: true, text: "" … })
 *   keys     the extra letters under the phone's field (["á", "é", …]); [] = none
 *   selbst   the self-correction checklist: [[key, English text], …]. The phone shows the UI
 *            language's `st.selbst.<key>` from the app's public/i18n/*.json, the English text
 *            is the fallback. Points about the course language's grammar.
 *   praise   the four praise buttons, in the course language: [[text, emoji], …]
 *   animals  the stand-in names (tiernamen.js): { list: [[name, gender, emoji] ×24],
 *            adjectives: [{ m, f } | { x } ×12], order: "adj-noun" | "noun-adj" }
 *   testClass  optional, dev only ("+ Test class (dev)" on localhost): { learners: [[name, text,
 *            handed in]…], typing: "a text one more learner types word by word" }
 */

/**
 * @typedef {{ frei?: boolean, text: string, hilfen: string[], einheit: "saetze" | "woerter" | null, min?: number, max?: number }} Task
 * @typedef {{
 *   lang: string,
 *   paths: { teacher: string, phone: string },
 *   tasks: Record<"A1"|"A2"|"B1", Task[]>,
 *   keys: string[],
 *   selbst: [string, string][],
 *   praise: [string, string][],
 *   animals: { list: [string, string, string][], adjectives: Record<string, string>[], order: "adj-noun" | "noun-adj" },
 *   testClass?: { learners: [string, string, boolean][], typing: string },
 * }} SchreibtafelCourse
 */

const isPath = (/** @type {unknown} */ v) => typeof v === "string" && v.startsWith("/") && !v.endsWith("/");

/** Checks a course's writing-board part. @param {any} c @returns {SchreibtafelCourse} */
export function defineSchreibtafel(c) {
  const problems = [];
  if (typeof c?.lang !== "string" || !c.lang) problems.push("lang");
  for (const k of ["teacher", "phone"]) if (!isPath(c?.paths?.[k])) problems.push(`paths.${k}`);
  for (const lv of ["A1", "A2", "B1"]) {
    const list = c?.tasks?.[lv];
    if (!Array.isArray(list) || !list.length || !list.every((t) => t && typeof t.text === "string" && Array.isArray(t.hilfen) && (t.frei || t.text))) problems.push(`tasks.${lv}`);
  }
  if (!Array.isArray(c?.keys) || !c.keys.every((k) => typeof k === "string")) problems.push("keys");
  if (!Array.isArray(c?.selbst) || !c.selbst.length || !c.selbst.every((s) => Array.isArray(s) && /^[a-z0-9]+$/.test(s[0]) && typeof s[1] === "string")) problems.push("selbst");
  if (!Array.isArray(c?.praise) || c.praise.length !== 4 || !c.praise.every((p) => Array.isArray(p) && p[0] && p[1])) problems.push("praise");
  const a = c?.animals;
  if (!Array.isArray(a?.list) || a.list.length !== 24 || !a.list.every((x) => Array.isArray(x) && x.length === 3 && !/\s/.test(x[0]))) problems.push("animals.list");
  if (!Array.isArray(a?.adjectives) || a.adjectives.length !== 12 || !a.adjectives.every((x) => x && Object.values(x).every((w) => typeof w === "string" && w && !/\s/.test(w)))) problems.push("animals.adjectives");
  if (a?.order !== "adj-noun" && a?.order !== "noun-adj") problems.push("animals.order");
  if (problems.length) throw new Error(`defineSchreibtafel: missing or wrong ${problems.join(", ")}`);
  return c;
}
