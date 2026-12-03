/* This course's exams for the exam engine (@icanspeak/learn: exam/registry.js, exam/pruefungEngine.js,
 * dtzTrainer.js, pruefungsplan.js, components/ExamRail.astro, ExamDisclaimer.astro, ExamPractice.astro).
 * Plain data, no imports: Node scripts (check-pruefungsplan.mjs) and browser code both read it.
 * The keys are documented in packages/learn/src/exam/course.js. */

// Display names of the exams behind the generic practice sets (moved unchanged from
// src/lib/exam/names.js). The slot id stays goethe (routes and storage keys); the exams it holds
// are the CAPLE certificates, one per level (docs/content-plan.md §2). The telc slot (SIELE by
// band) was removed by `exams-caple`.
export const EXAM_NAMES = { goethe: "CAPLE" };

/** The CAPLE certificate of each CEFR level. */
export const CAPLE_BY_LEVEL = {
  A1: "ACESSO",
  A2: "CIPLE",
  B1: "DEPLE",
  B2: "DIPLE",
  C1: "DAPLE",
  C2: "DUPLE",
};

/** "CIPLE A2", "DEPLE B1": each CAPLE certificate is named after its level. */
export function examLabel(set) {
  const name = CAPLE_BY_LEVEL[set.level] ?? EXAM_NAMES[set.exam] ?? set.exam;
  return `${name} ${set.level}`;
}

/** The texts and slots of the exam registry (src/lib/exam/registry.js). */
export const registry = {
  a1: {
    title: "ACESSO A1 practice test",
    subtitle: "Listening · Reading · Writing · Speaking",
    level: "A1",
    href: "/caple/acesso-a1",
    overview: "/caple",
    // In the style of the ACESSO A1 (content-plan §2), shorter than the real exam: 60 % is our own convention.
    passNote: "Our own guide: 60 % of the Listening and Reading points. The real ACESSO A1 has its own scoring rules (to verify).",
    speaking: true,
  },
  set: {
    title: "Level check: reading and writing",
    subtitle: "Reading · Writing",
    level: "B1–C1",
    href: "/caple/level-check/practice-set",
    overview: "/caple/level-check",
    // Deliberately no pass percentage: this is our own check, not an exam, and every
    // institution sets its own requirement, so a line here would be invented.
    passNote: "No pass mark and no certificate: this is our own level check, and each institution decides what it asks for.",
    reading: "Reading · Task",
  },
  lid: {
    title: "Civics",
    subtitle: "Practice test",
    level: "Knowledge practice",
    href: "/civics/test",
    overview: "/civics",
    passNote: (meta) => `Our own benchmark: ${meta.passScore} of ${meta.totalQuestions} questions. Not an official test.`,
    federal: "Questions on Portugal",
    // An extra: it does not count towards the score.
    land: "My district or region (extra)",
    landScored: false,
  },
  dtz: {
    title: "CIPLE A2 mock for residence and nationality",
    level: "A2",
    href: "/nationality/ciple-a2/practice-set",
    overview: "/nationality/ciple-a2",
    // Our own bands, kept from the trainer (dtzTrainer.js stufeFor), not a CAPLE result.
    passNote: "Our own guide, not a CAPLE result: listening and reading count together, and 33 of 45 points means you are well prepared.",
  },
};

/** ExamRail: every exam by the name a learner knows it by; the knowledge module apart. The SIELE
 *  "by level" pages (telc slot) are not listed: `exams-caple` removes them. */
export const rail = {
  exams: [
    { name: "ACESSO A1", href: "/caple/acesso-a1", level: "A1" },
    { name: "CAPLE", href: "/caple", level: "A1–C2" },
    { name: "CIPLE A2 for residence and nationality", href: "/nationality/ciple-a2", level: "A2" },
    { name: "Level check", href: "/caple/level-check", level: "A1–C1" },
  ],
  lid: { name: "Civics", href: "/civics" },
};

/** ExamPractice: where the five practice tools lead. */
export const practice = {
  artikel: "/articles",
  grammatik: "/gramatica",
  wortschatz: "/vocabulario",
  sprechen: "/expressao-oral/serie/a2-out-and-about",
  lesen: "/leitura-e-escrita",
};

/** ExamDisclaimer: the fallback text (the page shows exam.disclaimer from public/i18n). */
export const disclaimer =
  "Practice material written by icanspeak Portuguese in the style of the exam – not official exam material. We are not affiliated with CAPLE, the University of Lisbon, the Camões institute or the Brazilian Ministry of Education (Celpe-Bras).";

/** The exam plan (pruefungsplan.js): the pronunciation check's page. */
export const plan = { pronunciationCheck: "/verificar-pronuncia" };
