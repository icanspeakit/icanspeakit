/* One description of every exam trainer on the site: its parts, how many scored items
 * each part holds, and where its answers live.
 *
 * Until now each trainer page built that list inline, in its own module script, which is
 * fine while a page only has to know about itself. A cross-exam "Mein Fortschritt" view
 * cannot work that way — it would have to re-derive six pages' section lists — so the
 * counts move here, derived from the same JSON the trainers load. The trainers keep
 * owning how a part is *rendered*; this file owns what a part *is*.
 *
 * Two storage shapes exist and both are read as-is rather than migrated:
 *   store "exam" → "da-exam-v1:<key>", { answers: { id: {given, correct} } }
 *                  (exam/state.js — the A1 practice test, the reading/writing set, the knowledge test)
 *   store "dtz"  → "da-dtz-v1:<key>",  same answers plus a schreiben object
 *                  (dtzTrainer.js — the mock in the course's dtz slot)
 * The ids (start-deutsch-1, testdaf, leben-in-deutschland, dtz) are storage keys from the
 * German course and stay; only the texts are the course's (src/course/exams.js `registry`).
 *
 * A module is `scored: false` when a human marks it (a form, a free text). It still
 * carries ids so "done" survives a reload, but it stays out of every point total.
 *
 * A factory: each app's src/lib/exam/registry.js imports its JSON and applies it, so the data
 * stays the course's and this file needs no Vite import.
 */

/**
 * @param {{
 *   data: { sd1: any, tdaf: any, lid: any, dtz1: any, saetzeIndex: any[] },
 *   qidsOfPart: (part: any) => string[],
 *   examLabel: (set: any) => string,
 *   examPath: (exam: string) => string,
 *   texts: any,                     // src/course/exams.js `registry`
 *   label?: (s: string) => string,  // src/course/exams.js `label` (English: German data words → English)
 * }} options
 */
export function createExamRegistry({ data, qidsOfPart, examLabel, examPath, texts, label = (s) => s }) {
  const { sd1, tdaf, lid, dtz1, saetzeIndex } = data;
  const { a1, set: tset, lid: tlid, dtz } = texts;
  const idsOf = (part) => part.items.map((i) => i.id);

  /* The knowledge test numbers its national questions positionally, exactly as its test
     page does; the regional questions depend on the region the learner picked, which only
     the browser knows — hence `idsFrom`, resolved client-side. */
  const lidFederalIds = lid.questions.map((_, i) => "bund-" + (i + 1));

  const examRegistry = [
    {
      id: "start-deutsch-1",
      title: a1.title,
      subtitle: a1.subtitle,
      level: a1.level,
      href: a1.href,
      overview: a1.overview,
      store: { kind: "exam", key: "start-deutsch-1" },
      passNote: a1.passNote,
      passPct: 60,
      modules: [
        { key: "hoeren1", label: "Listening · Part 1", ids: idsOf(sd1.hoeren.teil1) },
        { key: "hoeren2", label: "Listening · Part 2", ids: idsOf(sd1.hoeren.teil2) },
        { key: "hoeren3", label: "Listening · Part 3", ids: idsOf(sd1.hoeren.teil3) },
        { key: "lesen1", label: "Reading · Part 1", ids: idsOf(sd1.lesen.teil1) },
        { key: "lesen2", label: "Reading · Part 2", ids: idsOf(sd1.lesen.teil2) },
        { key: "lesen3", label: "Reading · Part 3", ids: idsOf(sd1.lesen.teil3) },
        { key: "schreiben", label: "Writing", ids: ["s-formular", "s-nachricht"], scored: false },
        ...(a1.speaking ? [{ key: "sprechen", label: "Speaking", ids: sd1.sprechen.tasks.map((t) => t.id), scored: false }] : []),
      ],
    },
    {
      id: "testdaf",
      title: tset.title,
      subtitle: tset.subtitle,
      level: tset.level,
      href: tset.href,
      overview: tset.overview,
      store: { kind: "exam", key: "testdaf" },
      passNote: tset.passNote,
      passPct: null,
      modules: [
        { key: "lesen1", label: `${tset.reading} 1`, ids: idsOf(tdaf.leseverstehen.aufgabe1) },
        { key: "lesen2", label: `${tset.reading} 2`, ids: idsOf(tdaf.leseverstehen.aufgabe2) },
        { key: "lesen3", label: `${tset.reading} 3`, ids: idsOf(tdaf.leseverstehen.aufgabe3) },
        { key: "schreiben", label: "Writing", ids: ["tdaf-schreiben"], scored: false },
      ],
    },
    {
      id: "leben-in-deutschland",
      title: tlid.title,
      subtitle: tlid.subtitle,
      level: tlid.level,
      href: tlid.href,
      overview: tlid.overview,
      store: { kind: "exam", key: "leben-in-deutschland" },
      passNote: tlid.passNote(lid.meta),
      passVars: { n: lid.meta.passScore, total: lid.meta.totalQuestions },
      passPct: Math.round((lid.meta.passScore / lid.meta.totalQuestions) * 100),
      modules: [
        { key: "bund", label: tlid.federal, ids: lidFederalIds },
        // The ids depend on the region stored in "da-lid-land"; only the browser knows which one,
        // so the client resolves this. `landScored: false`: an extra outside the score.
        tlid.landScored
          ? { key: "land", label: tlid.land, idsFrom: "lid-land" }
          : { key: "land", label: tlid.land, idsFrom: "lid-land", scored: false },
      ],
    },
    {
      id: "dtz",
      title: dtz.title,
      subtitle: label(dtz1.label),
      level: dtz.level,
      href: dtz.href,
      overview: dtz.overview,
      store: { kind: "dtz", key: dtz1.id },
      passNote: dtz.passNote,
      passPct: Math.round((33 / 45) * 100),
      modules: [
        ...dtz1.parts.map((part, i) => ({
          key: "teil-" + (i + 1),
          // part.label stays "Hören · Teil 1" in the data because dtzTrainer.js parses it.
          label: part.label.replace("Hören", "Listening").replace("Lesen", "Reading").replace("Teil", "Part"),
          ids: qidsOfPart(part),
        })),
        // The DTZ trainer keeps its writing task outside `answers`, in its own
        // { task, text, selfRate } object, so "done" is the self-rating being set
        // rather than an id being present. `doneFrom` tells the client that.
        { key: "schreiben", label: "Writing", ids: [], scored: false, doneFrom: "dtz-schreiben" },
      ],
    },
    // The Übungssätze on the generic engine (src/data/pruefungen/saetze/): one entry per file.
    ...saetzeIndex.map((set) => ({
      id: set.id,
      title: examLabel(set),
      subtitle: label(set.title),
      level: set.level,
      href: `${examPath(set.exam)}/${set.slug}`,
      overview: examPath(set.exam),
      store: { kind: "exam", key: set.id },
      passNote: set.scoring?.note ?? "",
      passPct: set.scoring?.passPct ?? 60,
      modules: set.modules.flatMap((m) =>
        m.parts.map((p) => ({ key: `${m.key}-${p.teil}`, label: `${label(m.name)} · Part ${p.teil}`, ids: p.ids, scored: p.scored })),
      ),
    })),
  ];

  /** The question ids for one region, in the trainer's own numbering. */
  function lidLandIds(landId) {
    const land = lid.bundeslaender.find((l) => l.id === landId) ?? lid.bundeslaender[0];
    return land.stateQuestions.map((_, i) => "land-" + land.id + "-" + (i + 1));
  }

  /** The first region is the trainer's fallback, so it is what the registry counts until
   *  the browser says otherwise. */
  const lidDefaultLandIds = lidLandIds(lid.bundeslaender[0].id);

  function examById(id) {
    return examRegistry.find((e) => e.id === id) ?? null;
  }

  return { examRegistry, lidLandIds, lidDefaultLandIds, examById, scoredIdsOf };
}

/** Scored ids only — what a points total is allowed to be built from. */
export function scoredIdsOf(exam, resolve = () => []) {
  return exam.modules
    .filter((m) => m.scored !== false)
    .flatMap((m) => (m.idsFrom ? resolve(m.idsFrom) : m.ids));
}
