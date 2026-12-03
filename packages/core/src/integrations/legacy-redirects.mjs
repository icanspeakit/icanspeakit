// @ts-check
/* The old addresses of a course (the English-slug build before the switch to URLs in the
 * course language), as Astro `redirects` and as real 301s in a Cloudflare `_redirects` file.
 * Shared engine (docs/shared-engine/PLAN.md §2): the course applies createLegacyRedirects() in
 * its stub src/integrations/legacy-redirects.mjs; astro.config.mjs takes `astroRedirects()` for
 * its `redirects` and adds the integration. Optional: a course without such a list (English, whose
 * German→English layer lives in src/lib/routes.js and astro.config.mjs) simply has no stub.
 *
 * Without an adapter Astro writes `redirects` as small HTML pages with <meta http-equiv="refresh">:
 * they answer 200, so search engines treat them as soft redirects. Workers static assets read
 * `_redirects` at the root of the assets directory (scripts/cf-hoist-headers.mjs moves it there
 * from cf-dist/<base>/) and answer a real 301 before any file is looked up. Rule paths are public
 * URLs, so they carry the base path. Limits: 2,000 static and 100 dynamic rules, 1,000 characters
 * per line; both are checked here.
 *
 * Two list formats, as the courses have them:
 *   "split"  { patterns, redirects }: patterns are dynamic routes ([slug] → :slug) whose last
 *            segment did not change, redirects are single pages (French: legacy-redirects.json).
 *   "flat"   { from: to } (Spanish, Italian, Portuguese: src/data/legacy-redirects.json). ~1,700
 *            addresses would be 3,400 lines (with and without the trailing slash), over the
 *            static limit: where at least GROUP addresses share the same folder pair and the same
 *            last segment (/vocabulary/a1-01 -> /vocabulario/a1-01), they become one
 *            `:placeholder` rule. The explicit rules come first; Cloudflare uses the first match.
 *
 * Node-reachable (astro.config.mjs): no virtual modules here. */
import { readFileSync, existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GROUP = 20;
const colon = (p) => p.replace(/\[\.\.\.(\w+)\]/g, ':$1').replace(/\[(\w+)\]/g, ':$1');
const dir = (p) => p.slice(0, p.lastIndexOf('/'));
const last = (p) => p.slice(p.lastIndexOf('/') + 1);

/**
 * @param {object} options
 * @param {string} options.root  the app folder
 * @param {string} options.file  the list, relative to the app folder ("src/data/legacy-redirects.json")
 * @param {'split' | 'flat'} options.format
 * @param {(p: string) => string} options.withBase  the course's src/lib/paths.js helper
 */
export function createLegacyRedirects({ root, file, format, withBase }) {
  if (format !== 'split' && format !== 'flat') throw new Error(`legacy-redirects: unknown format "${format}"`);
  const abs = path.join(root, file);
  const label = file.split(path.sep).join('/');
  const read = (text) => JSON.parse(text);

  /** The list as Astro `redirects` entries (site paths, 301). */
  function astroRedirects() {
    const data = read(readFileSync(abs, 'utf8'));
    const map = format === 'split' ? { ...data.patterns, ...data.redirects } : data;
    return Object.fromEntries(Object.entries(map).map(([from, to]) => [from, { status: 301, destination: to }]));
  }

  /** @returns {{ lines: string[], statics: number, dynamics: number }} */
  function rules(data) {
    const lines = [];
    if (format === 'split') {
      const { patterns, redirects } = data;
      for (const [from, to] of Object.entries(redirects)) {
        lines.push(`${withBase(from)} ${withBase(to)} 301`, `${withBase(from)}/ ${withBase(to)} 301`);
      }
      for (const [from, to] of Object.entries(patterns)) lines.push(`${withBase(colon(from))} ${withBase(colon(to))} 301`);
      const statics = lines.filter((l) => !l.includes(':')).length;
      return { lines, statics, dynamics: lines.length - statics };
    }
    const map = data;
    const groups = new Map();
    for (const [from, to] of Object.entries(map)) {
      if (last(from) !== last(to) || !dir(from)) continue;
      const k = dir(from) + ' ' + dir(to);
      (groups.get(k) ?? groups.set(k, []).get(k)).push(from);
    }
    const collapsed = new Set();
    const patterns = [];
    for (const [k, list] of groups) {
      if (list.length < GROUP) continue;
      const [f, t] = k.split(' ');
      patterns.push([`${f}/:p`, `${t}/:p`]);
      for (const from of list) collapsed.add(from);
    }
    for (const [from, to] of Object.entries(map)) {
      if (collapsed.has(from)) continue;
      lines.push(`${withBase(from)} ${withBase(to)} 301`, `${withBase(from)}/ ${withBase(to)} 301`);
    }
    const statics = lines.length;
    for (const [from, to] of patterns) lines.push(`${withBase(from)} ${withBase(to)} 301`);
    return { lines, statics, dynamics: patterns.length };
  }

  /** @param {string} dist @param {{ info?: Function }} [logger] */
  async function writeLegacyRedirects(dist, logger = console) {
    const { lines, statics, dynamics } = rules(read(await readFile(abs, 'utf8')));
    if (statics > 2000 || dynamics > 100) throw new Error(`legacy-redirects: ${statics} static / ${dynamics} dynamic rules exceed the Cloudflare limits (2000 / 100)`);
    const out = path.join(dist, '_redirects');
    const before = existsSync(out) ? (await readFile(out, 'utf8')).trimEnd() + '\n\n' : '';
    await writeFile(out, before + `# Old English addresses (${label})\n` + lines.join('\n') + '\n');
    logger.info?.(`legacy-redirects: ${statics} static + ${dynamics} dynamic rules in _redirects`);
  }

  /** @returns {import('astro').AstroIntegration} */
  function legacyRedirects() {
    return {
      name: 'legacy-redirects',
      hooks: { 'astro:build:done': async ({ dir, logger }) => { await writeLegacyRedirects(fileURLToPath(dir), logger); } },
    };
  }

  return { astroRedirects, writeLegacyRedirects, legacyRedirects };
}
