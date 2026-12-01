// What build() (src/lib/stundenplan.js) needs besides the course plan: for every level its
// Wortliste and game, and for every block the topic pages each grammar line links to.
// Build time only (it reads the catalogs); the pages serialise the result for the browser,
// so the teacher's timetable and lesson pages build the very same Stunde.
import data from "virtual:icanspeak/app/data/kursinhalte.json";
import classroom from "virtual:icanspeak/app/course/classroom.js";
import { SECTION_PATHS } from "virtual:icanspeak/app/lib/routes.js";
import { grammarByKey } from "virtual:icanspeak/app/lib/grammarCatalog.js";
import { lexiconCounts } from "virtual:icanspeak/app/lib/catalog.js";
import { grammarKeys, cefrOf } from "./stundenplan.js";

const GAME_LEVELS = ["A1", "A2", "B1", "B2"]; // what the printable games accept (src/lib/spiele/common.js)

// The course's object-pronoun page is a page of its own, not in grammarCatalog ([id] route): the
// plan links it too. The videos of Stunde 1's Einstieg and the link names are the course's
// (`plan` in src/course/classroom.js).
const { objectPronouns: AKKUSATIV, videos: VIDEOS, wordsName, gameName } = classroom.plan;
const topicByKey = (k) => grammarByKey(k) ?? (k === AKKUSATIV.key ? AKKUSATIV : null);

export function planLevels() {
  return data.niveaus.map((l) => {
    const cefr = cefrOf(l.label);
    return {
      id: l.id,
      label: l.label,
      titel: l.titel,
      // The series this level goes with, by name only (kursinhalte.json: no levels, no lessons).
      books: data.lehrwerke[l.lehrwerke] ?? [],
      words: lexiconCounts[cefr]?.words ? { name: wordsName(cefr), href: `${SECTION_PATHS.vocabulary}/${cefr.toLowerCase()}` } : null,
      videos: VIDEOS[cefr] ?? [],
      game: GAME_LEVELS.includes(cefr) ? { name: gameName(cefr), href: `${classroom.paths.teacherGames}/bingo?level=${cefr}` } : null,
      blocks: l.bloecke.map((b) => ({
        ...b,
        grammar: b.grammatik.map((g) => grammarKeys(g, cefr, topicByKey).map((k) => {
          const t = topicByKey(k);
          return { name: t.name, href: t.href };
        })),
      })),
    };
  });
}

