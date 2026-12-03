/* This course's exams for the exam engine (@icanspeak/learn: exam/registry.js, exam/pruefungEngine.js,
 * dtzTrainer.js, pruefungsplan.js, components/ExamRail.astro, ExamDisclaimer.astro, ExamPractice.astro).
 * Plain data, no imports: Node scripts (check-pruefungsplan.mjs) and browser code both read it.
 * The keys are documented in packages/learn/src/exam/course.js. */

// Display names of the exams behind the generic practice sets (moved unchanged from
// src/lib/exam/names.js). The slot ids stay goethe/telc (routes and storage keys); the exams
// they hold are CILS (goethe slot) and CELI (telc slot) by level (docs/content-plan.md §2).
export const EXAM_NAMES = { goethe: "CILS", telc: "CELI", certit: "CERT.IT" };

// CELI numbering by CEFR level: Impatto = A1, CELI 1 = A2, CELI 2 = B1, CELI 3 = B2, CELI 4 = C1,
// CELI 5 = C2 (to verify on the official CVCL pages).
const CELI_NUMBER = { A2: "CELI 1", B1: "CELI 2", B2: "CELI 3", C1: "CELI 4", C2: "CELI 5" };

/** "CILS B1", "CELI 2 (B1)". Each CILS certificate is named after its level, each CELI after its number. */
export function examLabel(set) {
  if (set.exam === "telc" && CELI_NUMBER[set.level]) return CELI_NUMBER[set.level] + " (" + set.level + ")";
  return (EXAM_NAMES[set.exam] ?? set.exam) + " " + set.level;
}

/** The texts and slots of the exam registry (src/lib/exam/registry.js). */
export const registry = {
  a1: {
    title: "Italian A1 practice test",
    subtitle: "Listening · Reading · Writing · Speaking",
    level: "A1",
    href: "/cils/a1",
    overview: "/cils",
    // In the style of the A1 exams of CILS, CELI, PLIDA and CERT.IT (content-plan §2), shorter than a real exam: 60 % is our own convention.
    passNote: "Our own guide: 60 % of the Listening and Reading points. The real A1 exams have their own scoring rules (to verify).",
    speaking: true,
  },
  set: {
    title: "PLIDA B1 reading and writing",
    subtitle: "Reading · Writing",
    level: "B1",
    href: "/plida/esercitazione",
    overview: "/plida",
    // Deliberately no pass percentage: the PLIDA marks each skill by its own rules (to verify on plida.it),
    // so a line here would be invented.
    passNote: "No pass mark: how the PLIDA marks each skill and what counts as a pass is to verify on plida.it. The rating here is our own guide.",
    reading: "Reading · Task",
  },
  lid: {
    title: "Civic knowledge test",
    subtitle: "Practice test",
    level: "Knowledge test",
    href: "/cultura-civica/test",
    overview: "/cultura-civica",
    passNote: (meta) => `Our own practice target: ${meta.passScore} of ${meta.totalQuestions} questions. Not an official pass mark.`,
    federal: "Questions on Italy",
    // An extra: it does not count towards the score.
    land: "My region (extra)",
    landScored: false,
  },
  dtz: {
    title: "B1 mock for citizenship",
    level: "A2",
    href: "/cittadinanza/prova-b1/esercitazione",
    overview: "/cittadinanza/prova-b1",
    // Our own bands, kept from the trainer (dtzTrainer.js stufeFor), not an exam score.
    passNote: "Our own guide, not an exam score: listening and reading count together, and 33 of 45 points means you are well prepared.",
  },
};

/** ExamRail: every exam by the name a learner knows it by; the knowledge test apart. */
export const rail = {
  exams: [
    { name: "Italian A1", href: "/cils/a1", level: "A1" },
    { name: "CILS", href: "/cils", level: "A1–C2" },
    { name: "CELI", href: "/celi", level: "A2–B1" },
    { name: "PLIDA", href: "/plida", level: "A1–C2" },
    { name: "Citizenship B1 mock", href: "/cittadinanza/prova-b1", level: "B1" },
  ],
  lid: { name: "Civic knowledge", href: "/cultura-civica" },
};

/** ExamPractice: where the five practice tools lead. */
export const practice = {
  artikel: "/articles",
  grammatik: "/grammatica",
  wortschatz: "/vocabolario",
  sprechen: "/parlato/serie/a2-out-and-about",
  lesen: "/lettura-e-scrittura",
};

/** ExamDisclaimer: the fallback text (the page shows exam.disclaimer from public/i18n). */
export const disclaimer =
  "Practice material written by icanspeak Italian in the style of the exams – not official exam material. We are not affiliated with the Università per Stranieri di Siena, the Università per Stranieri di Perugia, the Società Dante Alighieri, the Università Roma Tre or any other body behind CILS, CELI, PLIDA and CERT.IT.";

/** The exam plan (pruefungsplan.js): the pronunciation check's page. */
export const plan = { pronunciationCheck: "/verifica-pronuncia" };
