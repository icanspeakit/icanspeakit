// The course's part of the exam family: src/course/exams.js in each app (plain data; Node scripts
// and browser code both import it, the engine as `virtual:icanspeak/app/course/exams.js` or through
// the app stubs). Documentation only: the keys, and who reads them.
//
// @typedef {object} ExamsCourse
// @property {Record<string,string>} EXAM_NAMES   the exam behind each generic slot (goethe, telc …);
//                                  read through src/lib/exam/names.js and exam/saetze.js
// @property {(set: {exam: string, level: string}) => string} examLabel
//                                  a practice set's exam name ("DELE B1", "DALF C1", "CELI 2 (B1)")
// @property {(s: string) => string} [label]
//                                  registry: part and set names from German-named data → shown text
//                                  (English: enLabel); default: unchanged
// @property {object} registry      exam/registry.js (createExamRegistry): the texts and slots of the
//                                  four fixed trainers
//   a1:  { title, subtitle, level, href, overview, passNote, speaking }   speaking: list the
//        Speaking module (false in English)
//   set: { title, subtitle, level, href, overview, passNote, reading }    reading: the label before
//        the task number ("Reading · Task")
//   lid: { title, subtitle, level, href, overview, passNote(meta), federal, land, landScored }
//        landScored: the regional part counts towards the score (English) or is an extra
//   dtz: { title, level, href, overview, passNote }   href is also where dtzTrainer.js files a mistake
// @property {{ exams: {name: string, href: string, level: string}[], lid: {name: string, href: string, i18n?: string} }} rail
//                                  components/ExamRail.astro; the way up is sections.exams; lid.i18n: the
//                                  knowledge test's name gets that data-i18n key (French)
// @property {Record<"artikel"|"grammatik"|"wortschatz"|"sprechen"|"lesen", string>} practice
//                                  components/ExamPractice.astro: where the five tools lead
// @property {string} disclaimer    components/ExamDisclaimer.astro: the fallback text (exam.disclaimer
//                                  in public/i18n is what the page shows)
// @property {{ pronunciationCheck: string, uidDomain?: string }} plan
//                                  pruefungsplan.js (createPruefungsplan): the pronunciation check's
//                                  page; the .ics UID domain (default icanspeak.it). The calendar's
//                                  site is siteOrigin + basePath, its PRODID names course.name.
//
// The exam content language (pruefungEngine.js, renderHelpers.js, dtzTrainer.js) is
// course.brand.pillLang; the mistakes link is sections.mistakes. English keeps its own older
// pruefungEngine.js, renderHelpers.js, dtzTrainer.js and exam CSS in the app.
export {};
