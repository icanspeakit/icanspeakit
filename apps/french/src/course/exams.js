/* This course's exams for the exam engine (@icanspeak/learn: exam/registry.js, exam/pruefungEngine.js,
 * dtzTrainer.js, pruefungsplan.js, components/ExamRail.astro, ExamDisclaimer.astro, ExamPractice.astro).
 * Plain data, no imports: Node scripts (check-pruefungsplan.mjs) and browser code both read it.
 * The keys are documented in packages/learn/src/exam/course.js. */

// Display names of the exams behind the generic practice sets (moved unchanged from
// src/lib/exam/names.js). The slot ids stay goethe/telc (routes and storage keys); the `goethe`
// slot holds the DELF (A1–B2) and the DALF (C1, C2), the `telc` slot holds practice by level for
// the TCF (docs/content-plan.md §2).
export const EXAM_NAMES = { goethe: "DELF", telc: "TCF" };

/** "DELF B1", "DALF C1", "TCF B1". The diploma changes its name at C1. */
export function examLabel(set) {
  if (set.exam === "goethe") return `${/^C/.test(set.level) ? "DALF" : "DELF"} ${set.level}`;
  return `${EXAM_NAMES[set.exam] ?? set.exam} ${set.level}`;
}

/** The texts and slots of the exam registry (src/lib/exam/registry.js). */
export const registry = {
  a1: {
    title: "DELF A1 practice test",
    subtitle: "Listening · Reading · Writing · Speaking",
    level: "A1",
    href: "/delf-dalf/a1",
    overview: "/delf-dalf",
    // In the style of the DELF A1 (content-plan §2), shorter than the real exam: 60 % is our own convention.
    passNote: "Our own guide: 60 % of the Listening and Reading points. The real DELF A1 has its own scoring rules.",
    speaking: true,
  },
  set: {
    title: "TEF reading and writing",
    subtitle: "Reading · Writing",
    level: "B1–C1",
    href: "/tef/serie-d-entrainement",
    overview: "/tef",
    // Deliberately no pass percentage: the TEF gives a score per test and every
    // institution sets its own requirement, so a line here would be invented.
    passNote: "No pass mark: the TEF gives a score per test and a CEFR level, and each institution decides what it asks for. Our set gives feedback, not a TEF score.",
    reading: "Reading · Task",
  },
  lid: {
    title: "Civic exam",
    subtitle: "Practice test",
    level: "Knowledge test",
    href: "/examen-civique/test",
    overview: "/examen-civique",
    passNote: (meta) => `Real exam (to verify): pass with ${meta.passScore} of ${meta.totalQuestions} questions.`,
    federal: "Questions on France",
    // An extra: the real exam has no part on one region, so it does not count towards the score.
    land: "My region (extra)",
    landScored: false,
  },
  dtz: {
    title: "TCF IRN practice mock (residence and nationality)",
    level: "A2–B1",
    href: "/residence-et-nationalite/tcf-irn/serie-d-entrainement",
    overview: "/residence-et-nationalite/tcf-irn",
    // Our own bands, kept from the trainer (dtzTrainer.js stufeFor), not a TCF score.
    passNote: "Our own guide, not a TCF score: listening and reading count together, and 33 of 45 points means you are well prepared.",
  },
};

/** ExamRail: every exam by the name a learner knows it by; the knowledge test apart. */
export const rail = {
  exams: [
    { name: "DELF A1", href: "/delf-dalf/a1", level: "A1" },
    { name: "DELF / DALF", href: "/delf-dalf", level: "A2–C1" },
    { name: "TCF IRN", href: "/residence-et-nationalite/tcf-irn", level: "A2–B1" },
    { name: "TEF", href: "/tef", level: "B1–C1" },
    { name: "TCF", href: "/tcf", level: "A2–C1" },
  ],
  // i18n: the name is translated with the UI language (exam.lid.name), as it was.
  lid: { name: "Civic exam", href: "/examen-civique", i18n: "exam.lid.name" },
};

/** ExamPractice: where the five practice tools lead. */
export const practice = {
  artikel: "/articles",
  grammatik: "/grammaire",
  wortschatz: "/vocabulaire",
  sprechen: "/expression-orale/serie/a2-en-ville",
  lesen: "/lecture-ecriture",
};

/** ExamDisclaimer: the fallback text (the page shows exam.disclaimer from public/i18n). */
export const disclaimer =
  "Practice material written by icanspeak French in the style of the exam – not official exam material. We are not affiliated with France Éducation international, CCI Paris Île-de-France, the French State or IRCC, the institutions behind the DELF, DALF, TCF, TEF and the civic exam.";

/** The exam plan (pruefungsplan.js): the pronunciation check's page. */
export const plan = { pronunciationCheck: "/verification-prononciation" };
