/* This course's exams for the exam engine (@icanspeak/learn: exam/registry.js, pruefungsplan.js,
 * components/ExamRail.astro, ExamDisclaimer.astro, ExamPractice.astro). English keeps its own
 * older exam engine in the app (src/lib/exam/pruefungEngine.js, renderHelpers.js, dtzTrainer.js).
 * Plain data (the one import is plain JS too): Node scripts (check-pruefungsplan.mjs) and browser
 * code both read it. The keys are documented in packages/learn/src/exam/course.js. */
import { enLabel } from "../lib/exam/enLabel.js";

// Display names of the exams behind the generic practice sets (moved unchanged from
// src/lib/exam/names.js). The slot ids stay goethe/telc (routes and storage keys); the exams
// they hold are Cambridge English and Trinity ISE (docs/content-plan.md §2).
export const EXAM_NAMES = { goethe: "Cambridge English", telc: "Trinity ISE" };

/** The exam's own name for one level, e.g. "B1 Preliminary", "ISE I". */
const LEVEL_NAMES = {
  goethe: { A2: "A2 Key", B1: "B1 Preliminary", B2: "B2 First", C1: "C1 Advanced" },
  telc: { A2: "ISE Foundation", B1: "ISE I", B2: "ISE II", C1: "ISE III" },
};

/** "Cambridge B1 Preliminary", "Trinity ISE I"; falls back to "<exam> <level>". */
export function examLabel(set) {
  const own = LEVEL_NAMES[set.exam]?.[set.level];
  if (!own) return `${EXAM_NAMES[set.exam] ?? set.exam} ${set.level}`;
  return set.exam === "goethe" ? `Cambridge ${own}` : `Trinity ${own}`;
}

/** The registry's part and set names come from German-named data: shown in English. */
export const label = enLabel;

/** The texts and slots of the exam registry (src/lib/exam/registry.js). */
export const registry = {
  a1: {
    title: "A1 English practice test",
    subtitle: "Listening · Reading · Writing",
    level: "A1",
    href: "/a1-test",
    overview: "/trinity",
    // No official exam behind this test (content-plan §2): 60 % is our own convention.
    passNote: "Our own guide: 60 % of the Listening and Reading points. This is not an official exam.",
    // The English A1 test has no speaking module in the registry.
    speaking: false,
  },
  set: {
    title: "IELTS Academic",
    subtitle: "Reading · Writing",
    level: "Band 5–7",
    href: "/ielts/practice-set",
    overview: "/ielts",
    // Deliberately no pass percentage: IELTS gives a band score per skill and every
    // institution sets its own requirement, so a line here would be invented.
    passNote: "No pass mark: IELTS gives each skill a band score from 0 to 9, and each university or employer sets the band it needs.",
    reading: "Reading · Passage",
  },
  lid: {
    title: "Life in the UK",
    subtitle: "Practice test",
    level: "Knowledge test",
    href: "/life-in-the-uk/test",
    overview: "/life-in-the-uk",
    passNote: (meta) => `Real test: pass with ${meta.passScore} of ${meta.totalQuestions} questions.`,
    federal: "UK-wide",
    // The count shown until the browser knows the nation is the first nation's (England), the
    // default the trainer itself falls back to. This part counts towards the score.
    land: "My part of the UK",
    landScored: true,
  },
  dtz: {
    title: "B1 skills mock",
    level: "B1",
    href: "/trinity/ise-1/practice-set",
    overview: "/trinity/ise-1",
    // Our own bands, kept from the trainer (src/lib/dtzTrainer.js stufeFor), not Trinity's.
    passNote: "Our own guide: listening and reading count together; 33 of 45 points is a solid B1 result.",
  },
};

/** ExamRail: every exam by the name a learner knows it by; the knowledge test apart. */
export const rail = {
  exams: [
    { name: "A1 practice test", href: "/a1-test", level: "A1" },
    { name: "Trinity ISE I", href: "/trinity/ise-1", level: "B1" },
    { name: "Trinity ISE", href: "/trinity", level: "A2–B2" },
    { name: "Cambridge English", href: "/cambridge", level: "A2–B2" },
    { name: "IELTS Academic", href: "/ielts", level: "Band 0–9" },
  ],
  lid: { name: "Life in the UK test", href: "/life-in-the-uk" },
};

/** ExamPractice: where the five practice tools lead. */
export const practice = {
  artikel: "/articles",
  grammatik: "/grammar",
  wortschatz: "/vocabulary",
  sprechen: "/speaking/set/a2-out-and-about",
  lesen: "/reading-writing",
};

/** ExamDisclaimer: the fallback text (the page shows exam.disclaimer from public/i18n). */
export const disclaimer =
  "Practice material written by icanspeak English in the style of the exam – not official exam material. We are not affiliated with Cambridge University Press & Assessment, the IELTS partners (British Council, IDP, Cambridge), Trinity College London or the UK Home Office.";

/** The exam plan (pruefungsplan.js): the pronunciation check's page, and the calendar UID's
 *  domain (English still writes the German fork's englishacademy.com; kept as it was). */
export const plan = { pronunciationCheck: "/pronunciation-check", uidDomain: "englishacademy.com" };
