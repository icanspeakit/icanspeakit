// @ts-check
/* This course's links in the small shared components of @icanspeak/ui, @icanspeak/learn and
 * @icanspeak/classroom (KursTimeline, SprintTeaser, GrammatikStartTeaser, WortDesTagesCard,
 * DeckActions) that are not in the slug tables of src/course/routes.js. Paths without the base
 * path, as the components always wrote them. Privacy, progress and the quiz host come from
 * SECTION_PATHS (src/lib/routes.js). Plain data, no imports. */
export default {
  /** KursTimeline: a level's page is `${syllabus}/<level id>`. */
  syllabus: "/programa",
  /** SprintTeaser: the article/gender sprint game. */
  sprintGame: "/jogos/sprint-dos-generos",
  /** GrammatikStartTeaser: the free starter book's sheet (page + card id as the hash). */
  grammarStart: "/conhecimentos#grammatik-start",
  /** WortDesTagesCard: the word stories page. */
  wordStories: "/conhecimentos/historias-de-palavras",
  /** DeckActions: a set's printable sheet is `${vocabPrint}/<set id>` (the copy had the
   *  Spanish-looking /vocabulario/imprimir; kept as it was). */
  vocabPrint: "/vocabulario/imprimir",
};
