/* This course's exams for the exam engine (@icanspeak/learn: exam/registry.js, exam/pruefungEngine.js,
 * dtzTrainer.js, pruefungsplan.js, components/ExamRail.astro, ExamDisclaimer.astro, ExamPractice.astro).
 * Plain data, no imports: Node scripts (check-pruefungsplan.mjs) and browser code both read it.
 * The keys are documented in packages/learn/src/exam/course.js. */

// Display names of the exams behind the generic practice sets (moved unchanged from
// src/lib/exam/names.js). The slot ids stay goethe/telc (routes and storage keys); the exams
// they hold are the DELE and practice for the SIELE by level (docs/content-plan.md §2).
export const EXAM_NAMES = { goethe: "DELE", telc: "SIELE" };

/** "DELE B1", "SIELE B1". Each DELE diploma is named after its level. */
export function examLabel(set) {
  return `${EXAM_NAMES[set.exam] ?? set.exam} ${set.level}`;
}

/** The texts and slots of the exam registry (src/lib/exam/registry.js). */
export const registry = {
  a1: {
    title: "DELE A1 practice test",
    subtitle: "Listening · Reading · Writing · Speaking",
    level: "A1",
    href: "/dele/a1",
    overview: "/dele",
    // In the style of the DELE A1 (content-plan §2), shorter than the real exam: 60 % is our own convention.
    passNote: "Our own guide: 60 % of the Listening and Reading points. The real DELE A1 has its own scoring rules.",
    speaking: true,
  },
  set: {
    title: "SIELE reading and writing",
    subtitle: "Reading · Writing",
    level: "B1–C1",
    href: "/siele/practica",
    overview: "/siele",
    // Deliberately no pass percentage: the SIELE gives a score per test and every
    // institution sets its own requirement, so a line here would be invented.
    passNote: "No pass mark: each SIELE test gets a score from 0 to 250 and a CEFR level, and each institution decides what it asks for.",
    reading: "Reading · Task",
  },
  lid: {
    title: "CCSE",
    subtitle: "Practice test",
    level: "Knowledge test",
    href: "/ccse/prueba",
    overview: "/ccse",
    passNote: (meta) => `Real test: pass with ${meta.passScore} of ${meta.totalQuestions} questions.`,
    federal: "Questions on Spain",
    // An extra: the real test has no part on one comunidad, so it does not count towards the score.
    land: "My comunidad (extra)",
    landScored: false,
  },
  dtz: {
    title: "DELE A2 mock for nationality",
    level: "A2",
    href: "/nacionalidad/dele-a2/practica",
    overview: "/nacionalidad/dele-a2",
    // Our own bands, kept from the trainer (dtzTrainer.js stufeFor), not a DELE score.
    passNote: "Our own guide, not a DELE score: listening and reading count together, and 33 of 45 points means you are well prepared.",
  },
};

/** ExamRail: every exam by the name a learner knows it by; the knowledge test apart. */
export const rail = {
  exams: [
    { name: "DELE A1", href: "/dele/a1", level: "A1" },
    { name: "DELE", href: "/dele", level: "A1–C2" },
    { name: "DELE A2 for nationality", href: "/nacionalidad/dele-a2", level: "A2" },
    { name: "SIELE", href: "/siele", level: "A1–C1" },
    { name: "SIELE by level", href: "/siele/niveles", level: "A2–C1" },
  ],
  lid: { name: "CCSE", href: "/ccse" },
};

/** ExamPractice: where the five practice tools lead. */
export const practice = {
  artikel: "/articulos",
  grammatik: "/gramatica",
  wortschatz: "/vocabulario",
  sprechen: "/expresion-oral/serie/a2-por-ahi",
  lesen: "/lectura-y-escritura",
};

/** ExamDisclaimer: the fallback text (the page shows exam.disclaimer from public/i18n). */
export const disclaimer =
  "Practice material written by icanspeak Spanish in the style of the exam – not official exam material. We are not affiliated with the Instituto Cervantes or with the other institutions behind the DELE, the SIELE and the CCSE.";

/** The exam plan (pruefungsplan.js): the pronunciation check's page. */
export const plan = { pronunciationCheck: "/comprobar-pronunciacion" };
