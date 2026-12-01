// What the search lens in the nav can find, built once at build time and served as
// /suche.json (src/pages/suche.json.js). Moved to the shared engine:
// packages/learn/src/searchIndex.js (@icanspeak/learn, docs/shared-engine/PLAN.md), which
// describes the kinds of hit and the index's shape. This module hands it the course's data
// and modules, and its search data: the keywords per grammar topic, the page rows, the slugs
// and the verb columns (src/course/searchData.js).
import { createSearchIndex } from "@icanspeak/learn/searchIndex.js";
import * as searchData from "../course/searchData.js";
import { grammarCatalog } from "./grammarCatalog.js";
import { refPath, itemPath } from "./routes.js";
import { tools, exams } from "./catalog.js";
import { all, LEVELS } from "./lexicon.js";
import { lernsets, lernsetCards } from "./lernsets.js";
import kultur from "../data/kultur.json";
import kulturInsider from "../data/kultur-insider.json";
import { KULTUR_KEYWORDS } from "./kulturKeywords.js";
import { lernsetKeywords } from "./lernsetKeywords.js";
import redemittel from "../data/redemittel.json";
import seitenSuche from "../data/suche-seiten.json";
import zitate from "../data/zitate.json";
import { LIVE as RW_LIVE, eintraege as rwEintraege, hrefOf as rwHref } from "./redewendungenData.js";
import praepTrainer from "../data/praepositionen-trainer.json";
import conjugationTrainer from "../data/conjugation-trainer.json";
import { verbs as verbTables, verbHref } from "./verbtabellen.js";
import { fehlerPairs } from "./typischeFehler.js";
import { nachschlagenEntries } from "./nachschlagenIndex.js";
import { GAMES_HUB, GAME_TAGS, soloGames } from "./gamesCatalog.js";
import { publicSheets } from "./partneruebungen/index.js";
import { FORMAT_NAMES } from "./partneruebungen/schema.js";
import starkSchwach from "../data/nachschlagen/starke-schwache-verben.json";
import trennbar from "../data/nachschlagen/trennbare-verben.json";
import verbPraep from "../data/nachschlagen/verben-mit-praepositionen.json";

const workspaceMods = import.meta.glob("../data/grammatik/*.json", { eager: true });
const subtitles = Object.fromEntries(
  Object.values(workspaceMods).map((m) => m.default ?? m).map((w) => [w.slug ?? w.id, w.subtitle ?? ""]),
);

export const { WORD_COLUMNS, buildSearchIndex } = createSearchIndex({
  grammarCatalog, subtitles, refPath, itemPath, tools, exams, all, LEVELS, lernsets, lernsetCards,
  kultur, kulturInsider, KULTUR_KEYWORDS, lernsetKeywords, redemittel, seitenSuche, zitate,
  RW_LIVE, rwEintraege, rwHref, praepTrainer, conjugationTrainer, verbTables, verbHref, fehlerPairs,
  nachschlagenEntries, GAMES_HUB, GAME_TAGS, soloGames, publicSheets, FORMAT_NAMES,
  refLists: { "starke-schwache-verben": starkSchwach, "trennbare-verben": trennbar, "verben-mit-praepositionen": verbPraep },
  ...searchData,
});
