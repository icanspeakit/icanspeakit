// @ts-check
/* This course's links in the small shared components of @icanspeak/ui, @icanspeak/learn and
 * @icanspeak/classroom (KursTimeline, SprintTeaser, GrammatikStartTeaser, WortDesTagesCard,
 * DeckActions) that are not in the slug tables of src/course/routes.js. Paths without the base
 * path, as the components always wrote them. Privacy, progress and the quiz host come from
 * SECTION_PATHS (src/lib/routes.js). Plain data, no imports. */
export default {
  /** KursTimeline: a level's page is `${syllabus}/<level id>`. */
  syllabus: "/syllabus",
  /** SprintTeaser: the countable/uncountable sprint game. */
  sprintGame: "/games/countable-sprint",
  /** GrammatikStartTeaser: the free starter book's sheet (page + card id as the hash). */
  grammarStart: "/knowledge#grammatik-start",
  /** WortDesTagesCard: the word stories page. */
  wordStories: "/knowledge/word-stories",
  /** DeckActions: a set's printable sheet is `${vocabPrint}/<set id>`. */
  vocabPrint: "/vocabulary/print",
};
