// @ts-check
/* Every URL that is derived from a data id: the route helpers of the shared engine
 * (docs/shared-engine/PLAN.md §2), as one factory over a course's slug tables.
 *
 * Each course keeps its tables in `src/course/routes.js` (plain data, no imports); its
 * `src/lib/routes.js` is a stub that applies createRoutes() to them and re-exports the helpers
 * under the names the pages, components and Node scripts always imported. Plain JS with no Vite
 * or Astro imports, so astro.config.mjs and the scripts can reach it.
 *
 * The keys in the data (topic keys, item ids, exam registry ids, work sector/group ids) stayed
 * German (or Spanish, for the business units), because code and saved progress key on them; only
 * the URL is the course's. Unknown keys and slugs pass through unchanged everywhere. */

/**
 * The named section paths: the course's slug for each page the engine links to by role, without
 * the base path. All required; `check-engine` checks that each one has a page in src/pages.
 * @typedef {object} SectionPaths
 * @property {string} exercises      the exercise hub ("/ejercicios")
 * @property {string} exams          the exam hub
 * @property {string} progress       the progress page (also the onboarding hints' target, touchpoints.js)
 * @property {string} grammar        the grammar hub
 * @property {string} vocabulary     the flashcards / vocabulary page (also a touchpoints.js target)
 * @property {string} knowledge      the knowledge hub
 * @property {string} skills         the skills hub
 * @property {string} games          the games hub
 * @property {string} account        the learner's account page
 * @property {string} placementTest  the placement test
 * @property {string} mistakes       "my mistakes"
 * @property {string} stepByStep     the step-by-step path
 * @property {string} join           joining a class with a code
 * @property {string} quizPlay       where a student plays a live quiz (German /spiel)
 * @property {string} lesson         where a student follows a lesson (German /stunde)
 * @property {string} survey         where a student answers a survey (German /umfrage)
 * @property {string} liveJoin       where a student types the PIN of a live practice round
 * @property {string} teachers       the teachers' hub
 * @property {string} quizHost       where a teacher hosts a live quiz
 * @property {string} teacherLesson  the teacher's lesson mode (German /lehrkraefte/unterricht)
 * @property {string} timetable      the teacher's timetable
 * @property {string} privacy        the privacy page
 * @property {string} terms          the terms page
 * @property {string} legal          the legal notice (imprint)
 */

/**
 * A course's slug tables (src/course/routes.js).
 * @typedef {object} RouteTables
 * @property {SectionPaths} sections                  named section paths
 * @property {string[]} notResumable                  hubs and overviews: places you pass through, not places you resume
 * @property {Record<string,string>} topics           grammar topic key → slug; a topic lives at /<slug>
 * @property {string} refBase                         where the reference tables live ("/gramatica")
 * @property {Record<string,string>} refs             reference table file name → slug
 * @property {string} sheetBase                       teachers' worksheets ("/profesores/fichas"): <base>/<grammarSheets>/<slug>, <base>/tandem/<slug>
 * @property {string} grammarSheets                   the grammar-worksheet folder under sheetBase ("gramatica")
 * @property {Record<string,string>} sheets           extra worksheet keys → slug (verbtabellen, typische-fehler)
 * @property {string} refSheetPrefix                  slug prefix of a reference table's worksheet ("referencia-")
 * @property {Record<string,Record<string,string>>} items  section path → item id → slug
 * @property {{ section: string, groups: Record<string,string>,
 *              special?: { sector: string, base: string, mapGroups?: boolean } }} work
 *   the work-vocabulary section (one of `items`) and its word-group slugs; `special` is the one
 *   sector with its own page (the driving-test vocabulary), whose group segment is mapped through
 *   `groups` only where `mapGroups` is set
 * @property {{ base: string, slugs: Record<string,string>, words: string } | null} [business]
 *   the business-language units (null where the course has none); `words` is the word-list segment
 * @property {Record<string,string>} exams            exam registry id → overview path
 */

const invert = (/** @type {Record<string,string>} */ o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));

const SECTION_KEYS = /** @type {const} */ ([
  'exercises', 'exams', 'progress', 'grammar', 'vocabulary', 'knowledge', 'skills', 'games', 'account',
  'placementTest', 'mistakes', 'stepByStep', 'join', 'quizPlay', 'lesson', 'survey', 'liveJoin', 'teachers',
  'quizHost', 'teacherLesson', 'timetable', 'privacy', 'terms', 'legal',
]);
export { SECTION_KEYS };

const isPath = (/** @type {unknown} */ v) => typeof v === 'string' && v.startsWith('/') && (v === '/' || !v.endsWith('/'));

/**
 * Checks the shape of a course's slug tables. Throws on a missing or malformed key, so a broken
 * table stops the build instead of rendering broken links.
 * @param {RouteTables} t
 */
export function checkRouteTables(t) {
  const problems = [];
  for (const key of SECTION_KEYS) if (!isPath(t?.sections?.[key])) problems.push(`sections.${key}: missing or not a /path`);
  for (const key of Object.keys(t?.sections ?? {})) if (!SECTION_KEYS.includes(/** @type {any} */ (key))) problems.push(`sections.${key}: unknown key`);
  if (!Array.isArray(t?.notResumable)) problems.push('notResumable: missing');
  for (const key of ['topics', 'refs', 'sheets', 'items', 'exams']) {
    if (!t?.[key] || typeof t[key] !== 'object') problems.push(`${key}: missing`);
  }
  for (const key of ['refBase', 'sheetBase']) if (!isPath(t?.[key])) problems.push(`${key}: missing or not a /path`);
  for (const key of ['grammarSheets', 'refSheetPrefix']) if (typeof t?.[key] !== 'string' || !t[key]) problems.push(`${key}: missing`);
  if (!t?.work || !t.items?.[t.work.section]) problems.push('work.section: missing or not a key of items');
  if (!t?.work?.groups) problems.push('work.groups: missing');
  if (t?.work?.special && (!t.work.special.sector || !isPath(t.work.special.base))) problems.push('work.special: needs sector and a /path base');
  if (t?.business && (!isPath(t.business.base) || !t.business.slugs || !t.business.words)) problems.push('business: needs base, slugs and words');
  if (problems.length) throw new Error(`course routes invalid:\n  ${problems.join('\n  ')}`);
}

/**
 * The route helpers over one course's slug tables.
 * @param {RouteTables} t
 */
export function createRoutes(t) {
  checkRouteTables(t);
  const SECTION_PATHS = Object.freeze({ ...t.sections });

  /** Pages that are hubs or overviews — places you pass through, not places you resume. */
  const NOT_RESUMABLE = new Set(t.notResumable);

  // Grammar topics live at the top level (/<slug>). The key (the workspace's `slug ?? id`, what
  // progress, lehrplan and verwandt use) stays; topicPath(key) is the one way from a key to its URL.
  const TOPIC_SLUGS = t.topics;
  const TOPIC_KEYS = invert(TOPIC_SLUGS);
  /** A grammar topic's URL slug from its key. Unknown keys pass through. */
  const topicSlug = (/** @type {string} */ key) => TOPIC_SLUGS[key] ?? key;
  /** A grammar topic's key from its URL slug. Unknown slugs pass through. */
  const topicKeyFromSlug = (/** @type {string} */ slug) => TOPIC_KEYS[slug] ?? slug;
  /** The page of a grammar topic. */
  const topicPath = (/** @type {string} */ key) => `/${topicSlug(key)}`;
  /** The page where a student types the PIN of a live practice round. */
  const LIVE_JOIN_PATH = SECTION_PATHS.liveJoin;

  // The reference tables under <refBase>/<ref> (src/data/nachschlagen/<file>.json).
  const REF_SLUGS = t.refs;
  /** A reference table's URL slug from its file name. */
  const refSlug = (/** @type {string} */ file) => REF_SLUGS[file] ?? file;
  /** The page of a reference table. */
  const refPath = (/** @type {string} */ file) => `${t.refBase}/${refSlug(file)}`;

  // Teachers' worksheets and tandem sheets per topic: keyed like the topic (plus the reference
  // sheets nachschlagen-<file>, verbtabellen, typische-fehler).
  const SHEET_SLUGS = t.sheets;
  /** A worksheet's URL slug from its key. */
  const sheetSlug = (/** @type {string} */ key) =>
    String(key).startsWith('nachschlagen-') ? `${t.refSheetPrefix}${refSlug(String(key).slice('nachschlagen-'.length))}`
      : SHEET_SLUGS[key] ?? topicSlug(key);
  /** The worksheet page of a topic key. */
  const sheetPath = (/** @type {string} */ key) => `${t.sheetBase}/${t.grammarSheets}/${sheetSlug(key)}`;
  /** The tandem (pair work) sheet of a topic key. */
  const tandemPath = (/** @type {string} */ key) => `${t.sheetBase}/tandem/${sheetSlug(key)}`;
  /** Every worksheet key whose URL differs from the key (for redirects). */
  const sheetKeys = () => [
    ...Object.keys(TOPIC_SLUGS), ...Object.keys(SHEET_SLUGS), ...Object.keys(REF_SLUGS).map((f) => `nachschlagen-${f}`),
  ].filter((k) => sheetSlug(k) !== k);

  // Item pages under a section, keyed by the section's path, then by the item's id, which stays
  // the key in the data, in progress and in class-task refs (h:<id>, l:<id>, k:<id> …).
  const ITEM_SLUGS = t.items;
  const WORK_GROUP_SLUGS = t.work.groups;
  const ITEM_KEYS = Object.fromEntries(Object.entries(ITEM_SLUGS).map(([s, m]) => [s, invert(m)]));
  const WORK_GROUP_KEYS = invert(WORK_GROUP_SLUGS);
  const ITEM_SECTIONS = Object.keys(ITEM_SLUGS).sort((a, b) => b.length - a.length);
  const WORK = t.work.section;

  /** An item's URL slug in a section (a section path, e.g. "/comprension-auditiva"). Unknown ids pass through. */
  const itemSlug = (/** @type {string} */ section, /** @type {string} */ id) => ITEM_SLUGS[section]?.[id] ?? id;
  /** An item's id from its URL slug. Unknown slugs pass through. */
  const itemKey = (/** @type {string} */ section, /** @type {string} */ slug) => ITEM_KEYS[section]?.[slug] ?? slug;
  /** The page of an item. */
  const itemPath = (/** @type {string} */ section, /** @type {string} */ id) => `${section}/${itemSlug(section, id)}`;

  const business = t.business ?? null;
  const BUSINESS_SLUGS = business?.slugs;
  /** A business-language unit's page. */
  const businessPath = (/** @type {string} */ unit) => `${business?.base}/${BUSINESS_SLUGS?.[unit] ?? unit}`;

  const special = t.work.special ?? null;
  /** A work sector, or one word group of it. */
  const workPath = (/** @type {string} */ sector, /** @type {string} */ group) => {
    if (special && sector === special.sector) {
      return `${special.base}${group ? `/${special.mapGroups ? WORK_GROUP_SLUGS[group] ?? group : group}` : ''}`;
    }
    if (business && sector === 'business') return group ? `${businessPath(group)}/${business.words}` : business.base;
    return `${WORK}/${itemSlug(WORK, sector)}${group ? `/${WORK_GROUP_SLUGS[group] ?? group}` : ''}`;
  };
  /** A work group's id from its URL slug. */
  const workGroupKey = (/** @type {string} */ slug) => WORK_GROUP_KEYS[slug] ?? slug;

  /** "<section>/<id>/x" ⇄ "<section>/<slug>/x" for every item section (and the work groups). */
  function mapItem(/** @type {string} */ path, /** @type {boolean} */ toSlug) {
    for (const section of ITEM_SECTIONS) {
      if (!path.startsWith(section + '/')) continue;
      const [seg, ...rest] = path.slice(section.length + 1).split('/');
      const [id, tail = ''] = seg.split(/(?=[?#])/);
      const table = toSlug ? ITEM_SLUGS[section] : ITEM_KEYS[section];
      if (!table[id]) continue;
      let more = rest;
      if (section === WORK && rest.length) {
        const [g, ...r2] = rest;
        const [gid, gtail = ''] = g.split(/(?=[?#])/);
        more = [((toSlug ? WORK_GROUP_SLUGS : WORK_GROUP_KEYS)[gid] ?? gid) + gtail, ...r2];
      }
      return [section, table[id] + tail, ...more].join('/');
    }
    return path;
  }

  // The exam families: registry ids (localStorage keys, set.exam) stayed; their pages moved.
  const EXAM_PATHS = t.exams;
  /** The overview page of an exam family (registry id → path). */
  const examPath = (/** @type {string} */ exam) => EXAM_PATHS[exam] ?? `/${exam}`;
  /** The exam family (registry id) a path belongs to, or null. Longest path first. */
  function examOfPath(/** @type {string} */ path) {
    const hit = Object.entries(EXAM_PATHS).sort((a, b) => b[1].length - a[1].length)
      .find(([, p]) => path === p || path.startsWith(p + '/'));
    return hit ? hit[0] : null;
  }

  return {
    SECTION_PATHS, NOT_RESUMABLE,
    TOPIC_SLUGS, topicSlug, topicKeyFromSlug, topicPath, LIVE_JOIN_PATH,
    REF_SLUGS, refSlug, refPath,
    SHEET_SLUGS, sheetSlug, sheetPath, tandemPath, sheetKeys,
    ITEM_SLUGS, WORK_GROUP_SLUGS, ITEM_SECTIONS, itemSlug, itemKey, itemPath, mapItem,
    BUSINESS_SLUGS, businessPath, workPath, workGroupKey,
    EXAM_PATHS, examPath, examOfPath,
  };
}
