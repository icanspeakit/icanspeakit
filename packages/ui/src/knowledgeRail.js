// @ts-check
/* The knowledge side rail's data (components/KnowledgeRail.astro): its sections, built from a
 * course's Library menu (navWissenMenu in src/lib/catalog.js) and its culture data, and which
 * pages carry it. Plain JS without imports, so it runs in Node too (port of deutschacademy
 * WissenRail.astro, 8318acd1 273a8cec ccc28d47 bb846608). */

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** "A2–B1" or "A1/A2" → every level the range spans; "B1" → ["B1"]. */
export function levelSpan(/** @type {unknown} */ level) {
  const m = String(level ?? '').match(/[ABC][12]/g) ?? [];
  if (m.length < 2) return m;
  const a = LEVELS.indexOf(m[0]), b = LEVELS.indexOf(m[m.length - 1]);
  return a < 0 || b < a ? m : LEVELS.slice(a, b + 1);
}

/** A path without its fragment, query and trailing slash. */
export const norm = (/** @type {string} */ h) => String(h).replace(/[#?].*$/, '').replace(/\/+$/, '') || '/';

/**
 * The rail's sections: the menu's columns, three of them with a by-level list.
 * @param {{ menu: any, kultur: any, kulturInsider: any, downloads: any,
 *           itemPath: (base: string, id: string) => string, kulturPath?: string, insiderPath?: string }} o
 */
export function knowledgeSections({ menu, kultur, kulturInsider, downloads, itemPath, kulturPath, insiderPath }) {
  const columns = /** @type {any[]} */ (menu?.columns ?? []);
  const col = (/** @type {string} */ id) => columns.find((c) => c.id === id);
  const kBase = kulturPath ?? col('kulturwissen')?.href;
  const booksPage = col('buecher')?.href;
  /** @type {Record<string, { rows: any[], keepItems: boolean }>} */
  const byLevel = {};
  // `secondary`: a site about another country than its insider topics lists them last, as a menu item.
  if (insiderPath && kulturInsider?.topics && !kulturInsider.secondary) {
    byLevel.landeskunde = { keepItems: true, rows: kulturInsider.topics.map((/** @type {any} */ t) => ({ href: itemPath(insiderPath, t.id), title: t.title, lv: levelSpan(t.level) })) };
  }
  if (kBase && kultur?.topics) {
    byLevel.kulturwissen = { keepItems: false, rows: kultur.topics.map((/** @type {any} */ t) => ({ href: itemPath(kBase, t.id), title: t.title, lv: levelSpan(t.level) })) };
  }
  if (booksPage && downloads?.files) {
    byLevel.buecher = { keepItems: false, rows: downloads.files.map((/** @type {any} */ f) => ({ href: `${booksPage}#${f.id}`, title: f.title, lv: levelSpan(f.level), badge: f.level })) };
  }
  return columns.map((c) => {
    const b = byLevel[c.id];
    const items = c.items ?? [];
    return b && b.rows.length ? { ...c, items: b.keepItems ? items : [], byLevel: b.rows } : { ...c, items };
  });
}

/**
 * Whether a page carries the rail: the knowledge hub and everything under it, the culture
 * section and everything under it, and every page the Library menu links to (its reference
 * pages, the citizenship-test facts …).
 * @param {string} path the site path (no base, no language prefix)
 * @param {{ menu: any, prefixes: (string | undefined)[] }} o
 */
export function isKnowledgePage(path, { menu, prefixes }) {
  const p = norm(path);
  if (p === '/') return false;
  for (const pre of prefixes) {
    if (!pre) continue;
    const n = norm(pre);
    if (n !== '/' && (p === n || p.startsWith(n + '/'))) return true;
  }
  for (const c of menu?.columns ?? []) {
    const hrefs = [c.href, c.primary?.href, ...(c.items ?? []).map((/** @type {any} */ r) => r.href)];
    for (const h of hrefs) if (h && !/#/.test(h) && norm(h) === p) return true;
  }
  return false;
}
