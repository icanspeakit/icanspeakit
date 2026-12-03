/* This course's route helpers: the factory of the shared engine (@icanspeak/core/routes.js,
 * createRoutes) applied to the slug tables in src/course/routes.js. Change a slug there, nowhere
 * else. Plain JS with no Astro or Vite imports, so astro.config.mjs, the Node scripts and browser
 * modules keep importing the helpers from here under their old names. SECTION_PATHS holds the named
 * section paths (progress, account, quizHost, quizPlay, lesson, teachers …).
 *
 * Below the helpers: English's own way from the German URLs of the deutschacademy fork to today's
 * (the flat URL structure of 2026-09-24 and the English routes of 2026-11-02). The Romance courses
 * have no such layer; it joins the legacy-redirects plugin in `extract-integrations`. */
import tables from '../course/routes.js';
import { createRoutes } from '@icanspeak/core/routes.js';

const routes = createRoutes(tables);
export const {
  SECTION_PATHS, NOT_RESUMABLE,
  TOPIC_SLUGS, topicSlug, topicKeyFromSlug, topicPath, LIVE_JOIN_PATH,
  REF_SLUGS, refSlug, refPath,
  sheetSlug, sheetPath, tandemPath, sheetKeys,
  ITEM_SLUGS, WORK_GROUP_SLUGS, itemSlug, itemKey, itemPath,
  workPath, workGroupKey,
  EXAM_PATHS, examPath, examOfPath,
} = routes;
const { mapItem } = routes;

// ── The flat URL structure (2026-09-24) and the way from the old one to it ────────────────────
//
// Before: /uebungen/grammatik/artikel, /uebungen/hoeren/<id>, /pruefungen/telc …
// After:  /artikel, /hoeren/<id>, /telc …
//
// Grammar topics sit at the top level because every one of their names is unique and is
// what a learner would type. Everything with generic ids (Hören, Lesen, Kultur, Sprechen,
// Schreiben, the ~500 Wortschatz sets) keeps one level of section, so "/a1-supermarkt" can
// never collide with a topic added later. The hubs /uebungen and /pruefungen stay.
//
// One table, used twice: astro.config.mjs turns it into 301 redirects, and progress.js
// rewrites "where I was" entries saved in a browser before the move.

export const SECTIONS = [
  "wortschatz", "hoeren", "kultur", "lesen-schreiben", "lesen", "schreiben", "sprechen-b1b2", "sprechen",
  "aussprache-check", "aussprache", "fertigkeiten", "praepositionen",
];
export const EXAMS = ["telc", "goethe", "testdaf", "dtz", "leben-in-deutschland", "start-deutsch-1"];

/** An old path → its new path (unchanged when it was not moved). */
export function flattenPath(path) {
  if (typeof path !== "string") return path;
  let m;
  if ((m = path.match(/^\/uebungen\/grammatik\/(quiz|lauf)(\/.*)?$/))) return `/grammatik/${m[1]}${m[2] ?? ""}`;
  if ((m = path.match(/^\/uebungen\/grammatik\/(.+)$/))) return `/${m[1]}`;
  if (path === "/uebungen/grammatik") return "/grammatik";
  if (path === "/uebungen/artikel-trainer") return "/artikel";
  if ((m = path.match(/^\/uebungen\/([a-z0-9-]+)(\/.*)?$/)) && SECTIONS.includes(m[1])) return `/${m[1]}${m[2] ?? ""}`;
  if ((m = path.match(/^\/pruefungen\/([a-z0-9-]+)(\/.*)?$/)) && EXAMS.includes(m[1])) return `/${m[1]}${m[2] ?? ""}`;
  return path;
}

/**
 * The redirects, in the shape astro.config.mjs wants. Dynamic entries keep their params
 * (Astro and the Vercel adapter both support that for static output); the fixed ones
 * cover pages without an [id]. A #hash (e.g. #aktiv) survives a redirect in every browser.
 */
export function legacyRedirects() {
  const r = {
    "/uebungen/grammatik": "/grammatik",
    "/uebungen/grammatik/quiz": "/grammatik/quiz",
    "/uebungen/grammatik/lauf": "/grammatik/lauf",
    "/uebungen/grammatik/akkusativ": "/akkusativ",
    "/uebungen/grammatik/[id]": "/[id]",
    "/uebungen/wortschatz/[deck]": "/wortschatz/[deck]",
    "/uebungen/kultur/quiz": "/kultur/quiz",
    // The old DTZ trainer: its three pictures live in the Bildserien now, two of them here.
    "/uebungen/sprechen/dtz-bildbeschreibung": "/sprechen/set/a2-unterwegs",
    "/sprechen/dtz-bildbeschreibung": "/sprechen/set/a2-unterwegs",
    "/uebungen/sprechen/set/[id]": "/sprechen/set/[id]",
    "/uebungen/artikel-trainer": "/artikel",
  };
  for (const s of SECTIONS) r[`/uebungen/${s}`] = `/${s}`;
  for (const s of ["hoeren", "kultur", "lesen", "schreiben", "sprechen"]) r[`/uebungen/${s}/[id]`] = `/${s}/[id]`;
  for (const e of EXAMS) r[`/pruefungen/${e}`] = `/${e}`;
  r["/pruefungen/telc/sprachbausteine"] = "/telc/sprachbausteine";
  r["/pruefungen/testdaf/uebungssatz"] = "/testdaf/uebungssatz";
  r["/pruefungen/dtz/mock-test"] = "/dtz/mock-test";
  r["/pruefungen/dtz/uebungssatz"] = "/dtz/uebungssatz";
  r["/pruefungen/leben-in-deutschland/fakten"] = "/leben-in-deutschland/fakten";
  r["/pruefungen/leben-in-deutschland/test"] = "/leben-in-deutschland/test";
  // Straight to the English page, not through a second redirect.
  for (const k of Object.keys(r)) r[k] = englishPath(r[k]);
  return r;
}

// ── English routes (content-plan §6, `routes` run, 2026-11-02) ─────────────────────────────
//
// The German section and page names of the deutschacademy fork became English ones. One
// table of path prefixes, old → new:
//   - astro.config.mjs turns it into 301 redirects (every page under a renamed prefix, with
//     its [params]: englishRedirects() there),
//   - progress.js runs saved "where I was" paths through englishPath(),
//   - scripts/rename-routes.mjs used it once to move src/pages and rewrite the internal links.
// Only the URL changed. Data ids, file names under src/data, localStorage keys and the JSON
// endpoints' file names (woerter-a1.json …) stayed German, because code and saved progress
// key on them. The reference-table pairs here are the same as `refs` in src/course/routes.js.
export const ROUTE_RENAMES = [
  // Grammar
  ["/grammatik/lauf", "/grammar/path"],
  ["/grammatik/verben", "/grammar/verbs"],
  ["/grammatik/wortarten", "/grammar/parts-of-speech"],
  ["/grammatik/typische-fehler", "/grammar/common-mistakes"],
  ["/grammatik/starke-schwache-verben", "/grammar/irregular-verbs"],
  ["/grammatik/trennbare-verben", "/grammar/phrasal-verbs-list"],
  ["/grammatik/verben-mit-praepositionen", "/grammar/verbs-with-prepositions"],
  ["/grammatik", "/grammar"],
  ["/akkusativ", "/object-pronouns"],
  ["/praepositionen", "/prepositions"],
  // Vocabulary and skills
  ["/wortschatz/redemittel", "/vocabulary/phrases"],
  ["/wortschatz/drucken", "/vocabulary/print"],
  ["/wortschatz/glossen", "/vocabulary/glosses"],
  ["/wortschatz", "/vocabulary"],
  ["/hoeren", "/listening"],
  ["/lesen-schreiben", "/reading-writing"],
  ["/lesen", "/reading"],
  ["/schreiben", "/writing"],
  ["/sprechen-b1b2", "/speaking-b1-b2"],
  ["/sprechen", "/speaking"],
  ["/aussprache-check", "/pronunciation-check"],
  ["/aussprache", "/pronunciation"],
  ["/satzmelodie/pruefen", "/intonation/check"],
  ["/satzmelodie", "/intonation"],
  ["/zungenbrecher", "/tongue-twisters"],
  // Start, progress, course
  ["/einstufungstest", "/placement-test"],
  ["/einfach", "/step-by-step"],
  ["/fortschritt", "/progress"],
  ["/meine-fehler", "/my-mistakes"],
  ["/kursinhalte", "/syllabus"],
  ["/nachschlagewerk", "/reference"],
  ["/fertigkeiten", "/skills"],
  ["/uebungen", "/exercises"],
  ["/spiel", "/game"],
  ["/stunde", "/lesson"],
  ["/kartenset", "/card-set"],
  ["/umfrage", "/survey"],
  // Games
  ["/spiele/artikel-sprint", "/games/countable-sprint"],
  ["/spiele/buergeramt", "/games/front-desk"],
  ["/spiele/hochstapler", "/games/impostor"],
  ["/spiele/hoer-safari", "/games/listening-safari"],
  ["/spiele/knigge", "/games/manners"],
  ["/spiele/lindenau", "/games/brambleford"],
  ["/spiele/nussnacht", "/games/nut-night"],
  ["/spiele/quaki-springt", "/games/quaki-jumps"],
  ["/spiele/satzregen", "/games/sentence-rain"],
  ["/spiele", "/games"],
  // Exams
  ["/pruefungen/fallen", "/exams/traps"],
  ["/pruefungen", "/exams"],
  ["/pruefungsplan", "/exam-plan"],
  ["/goethe", "/cambridge"],
  ["/telc/sprachbausteine", "/cambridge/use-of-english"],
  ["/telc", "/trinity"],
  ["/dtz/uebungssatz", "/trinity/ise-1/practice-set"],
  ["/dtz", "/trinity/ise-1"],
  ["/testdaf/uebungssatz", "/ielts/practice-set"],
  ["/testdaf", "/ielts"],
  ["/start-deutsch-1", "/a1-test"],
  ["/leben-in-deutschland/fakten", "/life-in-the-uk/facts"],
  ["/leben-in-deutschland", "/life-in-the-uk"],
  // Culture and knowledge
  ["/kultur/fehler", "/culture/mistakes"],
  ["/kultur", "/culture"],
  ["/wissen/bildwoerterbuch", "/knowledge/picture-dictionary"],
  ["/wissen/dialekte", "/knowledge/accents"],
  ["/wissen/land-und-kultur", "/knowledge/country-and-culture"],
  ["/wissen/lernen", "/knowledge/learning"],
  ["/wissen/redewendungen", "/knowledge/idioms"],
  ["/wissen/sprachen", "/knowledge/languages"],
  ["/wissen/umgangssprache", "/knowledge/slang"],
  ["/wissen/wortfallen", "/knowledge/false-friends"],
  ["/wissen/wortgeschichte/pruefen", "/knowledge/word-stories/review"],
  ["/wissen/wortgeschichte/umstellen", "/knowledge/word-stories/weekly"],
  ["/wissen/wortgeschichte", "/knowledge/word-stories"],
  ["/wissen/zitate/karte", "/knowledge/quotes/card"],
  ["/wissen/zitate", "/knowledge/quotes"],
  ["/wissen", "/knowledge"],
  ["/entdecken/filme", "/explore/films"],
  ["/entdecken", "/explore"],
  // Teachers
  ["/lehrkraefte/arbeitsblaetter/grammatik", "/teachers/worksheets/grammar"],
  ["/lehrkraefte/arbeitsblaetter/wortschatz", "/teachers/worksheets/vocabulary"],
  ["/lehrkraefte/arbeitsblaetter/mappe", "/teachers/worksheets/folder"],
  ["/lehrkraefte/arbeitsblaetter", "/teachers/worksheets"],
  ["/lehrkraefte/karten/foto", "/teachers/cards/photo"],
  ["/lehrkraefte/karten/lernen", "/teachers/cards/learn"],
  ["/lehrkraefte/karten", "/teachers/cards"],
  ["/lehrkraefte/klassen/klasse", "/teachers/classes/class"],
  ["/lehrkraefte/klassen", "/teachers/classes"],
  ["/lehrkraefte/quiz-kapitel", "/teachers/quiz-chapters"],
  ["/lehrkraefte/quiz/erstellen", "/teachers/quiz/create"],
  ["/lehrkraefte/spiele/erklaeren", "/teachers/games/explain"],
  ["/lehrkraefte/spiele", "/teachers/games"],
  ["/lehrkraefte/stundenplan", "/teachers/timetable"],
  ["/lehrkraefte/tests/ergebnis", "/teachers/tests/result"],
  ["/lehrkraefte/umfragen/ergebnis", "/teachers/surveys/result"],
  ["/lehrkraefte/umfragen", "/teachers/surveys"],
  ["/lehrkraefte/unterricht", "/teachers/lesson"],
  ["/lehrkraefte", "/teachers"],
  // Work, about, legal
  ["/berufe", "/english-for-work"],
  ["/maskottchen", "/mascots"],
  ["/ueber-mich", "/about"],
  ["/beitreten", "/join"],
  ["/datenschutz", "/privacy"],
  ["/nutzungsbedingungen", "/terms"],
  ["/impressum", "/legal-notice"],
];

function renameOf(path, pairs) {
  for (const [from, to] of pairs) {
    if (path === from || ["/", "?", "#"].includes(path[from.length]) && path.startsWith(from)) {
      return to + path.slice(from.length);
    }
  }
  return null;
}
const BY_OLD = [...ROUTE_RENAMES].sort((a, b) => b[0].length - a[0].length);
const BY_NEW = ROUTE_RENAMES.map(([a, b]) => [b, a]).sort((a, b) => b[0].length - a[0].length);

/**
 * Any old (German) path → its English path: the older flat-URL moves (flattenPath), the
 * section renames and item slugs (/hoeren/a1-ansage-bahnhof → /listening/a1-station-announcement),
 * then a grammar topic at the top level (/praesens → /present-simple).
 * Paths that did not move come back unchanged.
 */
export function englishPath(path) {
  if (typeof path !== "string" || !path.startsWith("/")) return path;
  const p = flattenPath(path);
  const renamed = renameOf(p, BY_OLD);
  if (renamed) return mapItem(renamed, true);
  const m = p.match(/^\/([a-z0-9-]+)([?#].*)?$/);
  if (m && TOPIC_SLUGS[m[1]] && m[1] !== TOPIC_SLUGS[m[1]]) return `/${TOPIC_SLUGS[m[1]]}${m[2] ?? ""}`;
  return mapItem(p, true);
}

/**
 * An English path → the German path it replaced (for the redirects, and for the refs that
 * stayed German: versuche.js). Unchanged when nothing matched.
 */
export function germanPath(path) {
  const p = mapItem(path, false);
  return renameOf(p, BY_NEW) ?? p;
}
