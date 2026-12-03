// @ts-check
/* This course's part of the progress page's shell (@icanspeak/ui components/LearnShell.astro):
 * the sections and their rows — labels, the exam rows, hrefs, leads (course content, moved verbatim
 * from the course's LearnShell.astro). The engine passes the values it computes from the course's
 * data (grammar portions, word cards, the civics test …) and renders what this returns. The
 * German fallbacks are the dictionary keys' defaults; the build renders each key's text. */

/** @param {Record<string, any>} ctx */
export function learnShellSections(ctx) {
  const { portions, allGrammarTasks, firstPortion, allGrammarItems, wortschatz, grammarAt, ARTIKEL_NOUNS, ARTIKEL_SESSION, doneOf, ausspracheWordCount, lid, sprechen, readingQuestionCount, kultur } = ctx;
  return [
  {
    id: "weg",
    label: "Dein Weg",
    badge: "Kurs",
    icon: "sparkle",
    kind: "kurs",
    blurb: `Dein aktueller Kurs — nach Reihenfolge sortiert, nicht nach Stufe. Erst die Grammatik, dann der Wortschatz, dann der komplette Probelauf. Die Grammatik kommt in ${portions.length} Portionen von je 10 bis 30 Aufgaben; du siehst immer die, die dran ist.`,
    blurbVars: { n: portions.length },
    focus: [`Grammatik von A1 bis B2 — ${portions.length} Portionen, ${allGrammarTasks} Aufgaben`, "Redemittel für den Alltag", "Ein kompletter DTZ-Übungssatz"],
    focusVars: [{ n: portions.length, t: allGrammarTasks }],
    items: [
      { id: "start", label: "Start", labelKey: "fortschritt.item.start.label", icon: "sparkle", href: "/esercizi", level: "A1–B1", levelSource: "—", eyebrow: "Übersicht", eyebrowKey: "fortschritt.meta.overview", lead: "Dein Einstieg: wo du stehst, was als Nächstes ansteht und wie viel bis zur Prüfung fehlt.", leadKey: "fortschritt.item.start.lead", meta: "Übersicht", metaKey: "fortschritt.meta.overview", practice: "picker" },
      // Not the whole grammar catalogue any more: the portion the learner is on.
      // The row, its bar and its count all speak about that one sitting, and
      // repaint() moves them to the next as soon as this one is finished. The
      // full figure still stands in the section's blurb, where it is context
      // rather than a target.
      { id: "grammatik-basis", label: firstPortion.label, icon: "book", href: firstPortion.href, level: firstPortion.level, levelSource: "data", eyebrow: `Modul 1 · Portion 1 von ${portions.length}`, lead: `Portion 1 von ${portions.length} aus ${allGrammarItems.length} Grammatikthemen von A1 bis B2 — Regelkarte und Übungen, ${firstPortion.tasks} Aufgaben in einem Durchgang.`, tasks: firstPortion.tasks, done: 0, minutes: firstPortion.minutes, practice: "picker" },
      { id: "wortschatz-kurs", label: "Wortschatz-Karten", labelKey: "fortschritt.item.wortschatz-kurs.label", icon: "folder", href: "/vocabolario", level: "A1–B1", levelSource: "abgeleitet", eyebrow: "Modul 2", eyebrowKey: "fortschritt.eyebrow.module", eyebrowVars: { n: 2 }, lead: "Redemittel für Amt, Wohnungssuche und Alltag — als Karteikarten zum Umdrehen.", leadKey: "fortschritt.item.wortschatz-kurs.lead", tasks: wortschatz.length, done: 0, minutes: 15, practice: "cards" },
      { id: "probelauf", label: "Prüfungssimulation", labelKey: "fortschritt.item.probelauf.label", icon: "document", href: "/cittadinanza/prova-b1/esercitazione", level: "A2", levelSource: "abgeleitet", eyebrow: "Modul 3", eyebrowKey: "fortschritt.eyebrow.module", eyebrowVars: { n: 3 }, lead: "A complete practice test in the real exam format, with every task scored.", leadKey: "fortschritt.item.probelauf.lead", tasks: 45, done: 0, minutes: 54, practice: "dtz" },
      { id: "ergebnis", label: "Ergebnis", labelKey: "fortschritt.item.ergebnis.label", icon: "graduation-cap", href: "/cittadinanza/prova-b1", level: "A2", levelSource: "—", eyebrow: "Abschluss", eyebrowKey: "fortschritt.eyebrow.final", lead: "Deine Auswertung nach Stufe — live aus dem, was du auf dieser Seite geübt hast.", leadKey: "fortschritt.item.ergebnis.lead", meta: "Am Ende", metaKey: "fortschritt.meta.atEnd", practice: "result" },
    ],
  },
  {
    id: "a1",
    label: "Stufe A1",
    badge: "A1",
    icon: "book",
    kind: "stufe",
    blurb: "Der Anfang: die Artikel der häufigsten Nomen und der Akkusativ. Wer diese Stufe sicher hat, kann einfache Sätze bilden, die stimmen.",
    focus: ["Artikel: der, die, das", "Akkusativ nach Verben", "Grundwortschatz"],
    items: [
      ...grammarAt("A1"),
      { id: "artikel-trainer", label: "der/die/das-Trainer", labelKey: "tool.artikel.title", icon: "target", href: "/articles", level: "A1", levelSource: "abgeleitet", eyebrow: "Übung · A1", eyebrowKey: "fortschritt.eyebrow.exercise", eyebrowVars: { level: "A1" }, lead: `Artikel gezielt trainieren — ${ARTIKEL_NOUNS} Nomen aus dem Lexikon, Fokus- oder Testmodus, mit sofortigem Feedback nach jeder Antwort.`, leadKey: "fortschritt.item.artikel-trainer.lead", leadVars: { n: ARTIKEL_NOUNS }, tasks: ARTIKEL_SESSION, done: doneOf("artikel-trainer"), minutes: 8, practice: "trainer" },
    ],
  },
  {
    id: "a2",
    label: "Stufe A2",
    badge: "A2",
    icon: "book",
    kind: "stufe",
    blurb: "Der Sprung in den Alltag: Dativ und trennbare Verben. Ab hier lassen sich Sätze bauen, die mehr können als „Ich habe einen Hund.“",
    focus: ["Dativ nach Verben und Präpositionen", "Trennbare Verben im Satz", "Alltagssituationen"],
    items: grammarAt("A2"),
  },
  {
    id: "b1",
    label: "Stufe B1",
    badge: "B1",
    icon: "book-open",
    kind: "stufe",
    blurb: "Das DTZ-Niveau: längere Nebensätze, feste Präpositionen und die Feinheiten der Deklination. Der Block, der für die Prüfung am meisten zählt.",
    focus: ["Nebensätze: als oder wenn, indirekte Fragen", "Verben mit festen Präpositionen", "Adjektiv- und n-Deklination"],
    items: [
      ...grammarAt("B1"),
    ],
  },
  {
    id: "b2",
    label: "Stufe B2",
    badge: "B2",
    icon: "graduation-cap",
    kind: "stufe",
    blurb: "Nach dem DTZ: Passiv mit Modalverben, Konjunktiv II und die Feinheiten, an denen man Fortgeschrittene hört. Für alle, die weitermachen oder aufs Studium zielen.",
    focus: ["Passiv und Partizipien als Adjektiv", "Konjunktiv II: höflich und hypothetisch", "Feste Wendungen, Negation, Fokuspartikeln"],
    items: grammarAt("B2"),
  },
  {
    id: "alle",
    label: "Stufenübergreifend",
    badge: "A1–B1",
    icon: "folder",
    // Not "stufe": it sat in the rail as a fifth level chip reading "A1–B1" beside A1, A2,
    // B1 and B2, and called itself "Alle Stufen" — a name that promises the whole catalogue
    // and opens two tools. Its own kind, so the rail gives it an icon instead of a level
    // chip and every label below says what it is: the shelf for the exercises no single
    // level owns, because their content genuinely runs across all of them. Deleting the
    // section instead would leave Wortschatz & Redemittel and das Aussprache-Training with
    // nowhere to live, since neither can honestly be filed under one level.
    kind: "uebergreifend",
    blurb: "Übungen, deren Inhalt echt über mehrere Stufen läuft — die Karteikarten reichen von „Wie geht's dir?“ bis „Ich bin der Meinung, dass …“.",
    focus: ["Redemittel A1 bis B1", "Aussprache im Langsam-Modus"],
    items: [
      { id: "wortschatz", label: "Wortschatz & Redemittel", labelKey: "tool.wortschatz.title", icon: "folder", href: "/vocabolario", level: "A1–B1", levelSource: "abgeleitet", eyebrow: "Übung · A1–B1", eyebrowKey: "fortschritt.eyebrow.exercise", eyebrowVars: { level: "A1–B1" }, lead: `${wortschatz.length} Karteikarten, von „Wie geht's dir?“ (A1) bis „Ich bin der Meinung, dass …“ (B1).`, leadKey: "fortschritt.item.wortschatz.lead", leadVars: { n: wortschatz.length }, tasks: wortschatz.length, done: 0, minutes: 15, practice: "cards" },
      { id: "aussprache", label: "Aussprache-Training", labelKey: "tool.aussprache.title", icon: "volume", href: "/pronuncia", level: "A1–B1", levelSource: "abgeleitet", eyebrow: "Übung · A1–B1", eyebrowKey: "fortschritt.eyebrow.exercise", eyebrowVars: { level: "A1–B1" }, lead: `Alle ${ausspracheWordCount} Wörter aus Wortschatz und Artikel-Trainer anhören und im Langsam-Modus nachsprechen.`, leadKey: "fortschritt.item.aussprache.lead", leadVars: { n: ausspracheWordCount }, tasks: ausspracheWordCount, done: 0, minutes: 12, practice: "audio" },
    ],
  },
  {
    id: "pruefungen",
    label: "Prüfungen",
    badge: "Ziel",
    // "Ziel" is how the section argues about itself; on a 42px chip the learner needs to
    // know which part of the site it opens.
    icon: "landmark",
    kind: "ziel",
    blurb: "Prüfungen sind keine Stufe, sondern ein Ziel — deshalb eine eigene Gruppe, sortiert nach Einstiegsniveau statt nach Fortschritt. Dazu die DTZ-Prüfungsteile zum Üben.",
    focus: ["Format und Dauer", "Was zum Bestehen reicht", "DTZ üben: Lesen, Bildbeschreibung, Landeskunde"],
    items: [
      { id: "dtz", label: "B1 mock for citizenship", labelKey: "fortschritt.item.dtz.label", icon: "document", href: "/cittadinanza/prova-b1", level: "B1", levelSource: "data", eyebrow: "Prüfung", eyebrowKey: "exam.badge", lead: "A full B1 mock for the language proof of a citizenship application: reading, listening, writing and speaking.", leadKey: "fortschritt.item.dtz.lead", tasks: 45, done: 0, minutes: 54, practice: "dtz" },
      { id: "lid", label: "Civic knowledge test", labelKey: "exam.lid.name", icon: "map-pin", href: "/cultura-civica", level: "no CEFR level", levelSource: "data", eyebrow: "Prüfung", eyebrowKey: "exam.badge", lead: `Practice questions on Italy's Constitution, institutions, rights and duties, health, school, work and daily life, plus optional extra questions on ${lid.bundeslaender.length} regions. A knowledge test, not a language exam.`, leadKey: "fortschritt.item.lid.lead", leadVars: { n: lid.bundeslaender.length }, tasks: lid.questions.length, done: 0, minutes: 45, practice: "choice" },
      { id: "telc", label: "Language use", labelKey: "fortschritt.item.telc.label", icon: "document", href: "/cils/uso-della-lingua", level: "B2–C1", levelSource: "data", eyebrow: "Prüfung", eyebrowKey: "exam.badge", lead: "Strutture di comunicazione — grammar and vocabulary in context: gap tasks at B2 and C1.", leadKey: "fortschritt.item.telc.lead", tasks: 20, done: 0, minutes: 20, practice: "bausteine" },
      { id: "goethe", label: "CILS", labelKey: "fortschritt.item.goethe.label", icon: "landmark", href: "/cils", level: "A1–C2", levelSource: "data", eyebrow: "Prüfung", eyebrowKey: "exam.badge", lead: "CILS runs from A1 to C2 — here are all topics, sorted by level.", leadKey: "fortschritt.item.goethe.lead", meta: "A1–C2", practice: "picker" },
      { id: "testdaf", label: "PLIDA", labelKey: "fortschritt.item.testdaf.label", icon: "graduation-cap", href: "/plida", level: "A1–C2", levelSource: "data", eyebrow: "Prüfung", eyebrowKey: "exam.badge", lead: "PLIDA certifies every level from A1 to C2 — here are the topics by level.", leadKey: "fortschritt.item.testdaf.lead", meta: "A1–C2", practice: "picker" },

      /* DTZ skill practice, moved here out of Stufe B1. These are exam formats —
         Bildbeschreibung with real examiner questions, the Leseverstehen simulation,
         the discussion topics — not B1 grammar. They sat in B1 only because B1 is the
         DTZ level, which made the biggest group three entries bigger still and put
         exam rehearsal in the middle of a grammar syllabus. This group is explicitly
         "ein Ziel, keine Stufe", which is exactly what they are. */
      { id: "sprechen", label: "Sprechen: Bildbeschreibung", labelKey: "fortschritt.item.sprechen.label", icon: "mic", href: "/parlato", level: "A2/B1", levelSource: "abgeleitet", eyebrow: "Übung · B1", eyebrowKey: "fortschritt.eyebrow.exercise", eyebrowVars: { level: "B1" }, lead: "Picture description with exam-style questions and a 90-second timer — the same task type as in a speaking test.", leadKey: "fortschritt.item.sprechen.lead", tasks: sprechen.length, done: 0, minutes: 15, practice: "speak" },
      { id: "lesen", label: "Lesen & Schreiben", labelKey: "fortschritt.item.lesen.label", icon: "pencil", href: "/lettura-e-scrittura", level: "A2/B1", levelSource: "abgeleitet", eyebrow: "Übung · B1", eyebrowKey: "fortschritt.eyebrow.exercise", eyebrowVars: { level: "B1" }, lead: `An exam-style reading test with ${readingQuestionCount} tasks in four parts, plus writing tasks.`, leadKey: "fortschritt.item.lesen.lead", leadVars: { n: readingQuestionCount }, tasks: readingQuestionCount, done: 0, minutes: 25, practice: "choice" },
      { id: "kultur", label: "Kulturwissen", labelKey: "tool.kultur.title", icon: "map-pin", href: "/cultura", level: "B1", levelSource: "abgeleitet", eyebrow: "Übung · B1", eyebrowKey: "fortschritt.eyebrow.exercise", eyebrowVars: { level: "B1" }, lead: "Diskussionsthemen aus echten Unterrichtsgesprächen — mit Pro- und Kontra-Argumenten zum Nachsprechen.", leadKey: "fortschritt.item.kultur.lead", tasks: kultur.topics.length, done: 0, minutes: 10, practice: "read" },
    ],
  },
  ];
}
