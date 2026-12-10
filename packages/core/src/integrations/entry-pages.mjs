// @ts-check
/* Entry pages with their own URL per language (SPRACHEN-REICHWEITE-TIERED-PROMPT.md, Tier 5).
 * Shared engine (docs/shared-engine/PLAN.md §2): the course applies createEntryPages() in its stub
 * src/integrations/entry-pages.mjs, which keeps the old exports (default, buildEntryPages,
 * translateHtml) for astro.config.mjs, base-language and scripts/build-entry-pages.mjs.
 *
 * The site switches languages in the browser on the base-language URL, so Google only ever sees
 * that language. For the entry pages listed in the course's src/data/entry-pages.json this step
 * writes a copy per language with a URL of its own, /de/, /pt/preise …, rendered in that
 * language at build time: every [data-i18n], [data-i18n-html] and [data-i18n-attr] filled from
 * public/i18n/<code>.json exactly as src/lib/i18n.js would do it in the browser, <html lang>
 * and dir, <title>, description, Open Graph, canonical, and an intro written for that audience
 * on the home page. No second component tree: the copies are made from the HTML the build just
 * produced, so they can never drift from it.
 *
 * Both sides get <link rel="alternate" hreflang> for all languages plus x-default (the base
 * language); the sitemap reads them from the HTML (./sitemap.mjs), so this step runs before it.
 * A visit to a copy sets da_lang, so the rest of the site continues in that language; choosing
 * another language on a page that has these links goes to the sibling URL (setLang in
 * src/lib/i18n.js). `<meta name="google" content="notranslate">` stays.
 *
 * Per course (src/course/config.js):
 *   entryPages.ogLocale  og:locale per entry language (else its hreflang)
 *   entryPages.h1Langs   the lang="…" attributes dropped from an H1 that gets its own text
 *   features.entrySwitcher  the build-time language switcher (nav.ep-langs) on every version
 *   features.entrySlashFree hreflang URLs without a trailing slash (the canonical's form)
 *   features.entryLd        the JSON-LD of a copy is localised (localizeLd below)
 *
 * Node-reachable (astro.config.mjs, scripts/build-entry-pages.mjs): no virtual modules here. */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escAttr = (s) => escText(s).replace(/"/g, '&quot;');
const decode = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const interpolate = (str, vars) => (vars ? str.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : str);
const attrOf = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decode(m[1]) : null;
};
function setAttr(tag, name, value) {
  const re = new RegExp(`(\\s${name}=")[^"]*(")`);
  if (re.test(tag)) return tag.replace(re, `$1${escAttr(value)}$2`);
  return tag.replace(/\s*\/?>$/, (end) => ` ${name}="${escAttr(value)}"${end}`);
}
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

/** Index just past the closing tag of the element whose opening tag ends at `from`. */
function closeOf(html, name, from) {
  const re = new RegExp(`<(/?)${name}\\b[^>]*>`, 'gi');
  re.lastIndex = from;
  let depth = 1;
  for (let m; (m = re.exec(html)); ) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return { start: m.index, end: m.index + m[0].length };
  }
  return null;
}

/** The [data-i18n…] pass of src/lib/i18n.js, on an HTML string. */
export function translateHtml(html, dict) {
  // Script and style bodies are set aside first: they may contain markup in strings.
  const stash = [];
  html = html.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi, (all, open, _n, body, close) => {
    stash.push(body);
    return `${open}\u0000${stash.length - 1}\u0000${close}`;
  });
  let globals = {};
  try { globals = JSON.parse(attrOf(html.match(/<html\b[^>]*>/i)?.[0] ?? '', 'data-i18n-globals') || '{}'); } catch {}

  // One forward pass, writing into `out`: an element whose content is replaced is skipped
  // whole (any data-i18n inside it would be overwritten by its parent anyway), so the work
  // is linear in the page size even on the large data pages.
  const out = [];
  let pos = 0;
  const openRe = /<([a-zA-Z][\w-]*)(\s[^>]*)?>/g;
  for (let m; (m = openRe.exec(html)); ) {
    if (!/\sdata-i18n(-html|-attr)?="/.test(m[0])) continue;
    const name = m[1].toLowerCase();
    let tag = m[0];
    const start = m.index;
    const tagEnd = start + m[0].length;
    const vars = (() => { const v = attrOf(tag, 'data-i18n-vars'); try { return v ? { ...globals, ...JSON.parse(v) } : globals; } catch { return globals; } })();
    const attrSpec = attrOf(tag, 'data-i18n-attr');
    if (attrSpec) {
      for (const pair of attrSpec.split(';')) {
        const [attr, key] = pair.split(':').map((s) => s.trim());
        if (attr && key && dict[key] != null) tag = setAttr(tag, attr, interpolate(dict[key], globals));
      }
    }
    const textKey = attrOf(tag, 'data-i18n');
    const htmlKey = attrOf(tag, 'data-i18n-html');
    const key = textKey ?? htmlKey;
    let inner = null;
    if (key && dict[key] != null && !VOID.has(name)) inner = textKey ? escText(interpolate(dict[key], vars)) : interpolate(dict[key], vars);
    out.push(html.slice(pos, start), tag);
    pos = tagEnd;
    if (inner == null) continue;
    const close = closeOf(html, name, tagEnd);
    if (!close) continue;
    out.push(inner);
    pos = close.start;
    openRe.lastIndex = close.start;
  }
  out.push(html.slice(pos));
  html = out.join('');
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => stash[Number(i)]);
}

const setMeta = (html, re, value) => html.replace(re, (tag) => tag.replace(/content="[^"]*"/, `content="${escAttr(value)}"`));
const withAlternates = (html, alt) => html.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '').replace('</head>', `${alt}</head>`);
const withSwitcher = (html, nav) => (html.includes('class="ep-langs"') ? html : html.replace(/<body\b[^>]*>/i, (tag) => tag + nav));
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function introHtml(intro, l) {
  const links = intro.links.map(([label, href]) => `<li><a href="${escAttr(href)}" rel="noopener" target="_blank">${escText(label)}</a></li>`).join('');
  return `<section class="ep-intro" lang="${l.hreflang}" aria-labelledby="ep-intro-h">`
    + `<style>.ep-intro{max-width:760px;margin:24px auto;padding:20px 20px 16px;border:1px solid var(--border,#e7e9ee);border-radius:16px;background:var(--surface-card,#fff);color:var(--ink,#1a2230)}.ep-intro h2{margin:0 0 10px;font-size:1.25rem}.ep-intro p{margin:0 0 10px;line-height:1.55}.ep-intro ul{margin:0;padding-left:18px}.ep-intro li{margin:4px 0}.ep-intro a{color:var(--brand-blue-dark,#0f766e)}@media (max-width:600px){.ep-intro{margin:16px;padding:16px}}</style>`
    + `<h2 id="ep-intro-h">${escText(intro.heading)}</h2>`
    + intro.paragraphs.map((p) => `<p>${escText(p)}</p>`).join('')
    + `<ul>${links}</ul></section>`;
}

const stripTags = (s) => decode(String(s).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/**
 * @param {object} deps
 * @param {string} deps.root  the app folder (src/data/entry-pages.json and public/i18n/ are read from it)
 * @param {import('../course.js').CourseConfig} deps.course
 * @param {string} deps.BASE  the base interface language (src/lib/languages.js)
 * @param {() => any[]} deps.entryLanguages
 * @param {() => any[]} [deps.downloadLanguages]  entryLanguages plus the entry-only ones (registry `entryOnly`)
 * @param {(code: string) => any} deps.languageOf
 * @param {(p: string) => string} deps.absoluteUrl
 * @param {(html: string) => string} deps.rebaseHtml
 */
export function createEntryPages({ root: ROOT, course, BASE, entryLanguages, downloadLanguages, languageOf, absoluteUrl, rebaseHtml }) {
  const features = course.features ?? {};
  const OG_LOCALE = course.entryPages?.ogLocale ?? {};
  const H1_LANG = new RegExp(`\\slang="(?:${(course.entryPages?.h1Langs ?? [BASE]).map(reEsc).join('|')})"`);
  const TITLE_SUFFIX = new RegExp(`\\s+[–|-]\\s+${reEsc(`icanspeak ${course.name}`)}$`);

  /* The base-language URL of a page and its copy in one language. With entrySlashFree: no
   * trailing slash, the form Layout.astro puts in <link rel="canonical"> and the sitemap lists,
   * so a page's canonical and its hreflang entries are the same URL; without it, the home keeps
   * its trailing slash. Under the base path (src/lib/paths.js); `site` stays in the signatures
   * for scripts/build-entry-pages.mjs, the base decides. */
  const form = features.entrySlashFree ? (u) => u.replace(/\/$/, '') : (u) => u;
  const baseUrl = (_site, page) => form(absoluteUrl(page.src));
  const langUrl = (_site, page, l) => form(absoluteUrl(`/${l.urlPrefix}/${page.slug}`));

  function alternatesHtml(site, page, langs) {
    const base = baseUrl(site, page);
    return [`<link rel="alternate" hreflang="${BASE}" href="${base}">`,
      ...langs.map((l) => `<link rel="alternate" hreflang="${l.hreflang}" href="${langUrl(site, page, l)}">`),
      `<link rel="alternate" hreflang="x-default" href="${base}">`].join('');
  }

  /* The language switcher of an entry page (features.entrySwitcher): one link per version of
   * the page (the base language and each entry language), rendered at build time so it works
   * without JS and does not depend on the header picker (which only lists languages past
   * GATES.ui). The current one is marked. */
  function switcherHtml(site, page, langs, current) {
    const items = [
      { code: BASE, hreflang: BASE, native: languageOf(BASE)?.native ?? BASE, href: baseUrl(site, page) },
      ...langs.map((l) => ({ code: l.code, hreflang: l.hreflang, native: l.native, href: langUrl(site, page, l) })),
    ];
    const links = items.map((i) => `<a href="${escAttr(i.href)}" lang="${escAttr(i.hreflang)}" hreflang="${escAttr(i.hreflang)}"${i.code === current ? ' aria-current="true"' : ''}>${escText(i.native)}</a>`).join('');
    return `<nav class="ep-langs" aria-label="Language · Sprache">`
      + `<style>.ep-langs{display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;padding:8px 16px;font-size:.9rem;background:var(--surface-card,#fff);border-bottom:1px solid var(--border,#e7e9ee)}.ep-langs a{color:var(--brand-blue-dark,#0f766e);text-decoration:none}.ep-langs a[aria-current="true"]{font-weight:700;text-decoration:underline}</style>`
      + links + `</nav>`;
  }
  const switched = (html, site, page, langs, current) =>
    (features.entrySwitcher ? withSwitcher(html, switcherHtml(site, page, langs, current)) : html);

  /* The structured data of a copy, in its language (features.entryLd). translateHtml leaves
   * <script> bodies alone, so the JSON-LD would still be the base page's: the page node gets the
   * copy's URL, language, title and description, and an FAQPage is rebuilt from the copy's own
   * visible questions and answers ([data-faq-q] / [data-faq-a], already translated), so the
   * markup never claims an answer the reader cannot see. Nodes that describe other things (the
   * PDFs, the breadcrumb, the organisation) are left as they are. */
  function localizeLd(html, { lang, href, title, description }) {
    return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (all, open, body, close) => {
      let data;
      try { data = JSON.parse(body); } catch { return all; }
      const nodes = Array.isArray(data['@graph']) ? data['@graph'] : [data];
      const qs = [...html.matchAll(/<[^>]*\sdata-faq-q[\s>][^>]*>([\s\S]*?)<\/[a-z0-9]+>/gi)].map((m) => stripTags(m[1]));
      const as = [...html.matchAll(/<[^>]*\sdata-faq-a[\s>][^>]*>([\s\S]*?)<\/[a-z0-9]+>/gi)].map((m) => stripTags(m[1]));
      for (const n of nodes) {
        const type = [n['@type']].flat();
        if (type.includes('FAQPage') && qs.length && qs.length === as.length) {
          n.mainEntity = qs.map((q, i) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: as[i] } }));
          n.inLanguage = lang;
        }
        if (type.some((t) => ['CollectionPage', 'WebPage', 'FAQPage'].includes(t))) {
          n.inLanguage = lang;
          if (n.url) n.url = href;
          if (title && n.name) n.name = title.replace(TITLE_SUFFIX, '');
          if (description && n.description) n.description = description;
        }
      }
      return open + JSON.stringify(data).replace(/</g, '\\u003c') + close;
    });
  }

  /** Writes the language copies of the entry pages into `root` (the built site).
   *  @param {string} root @param {URL | undefined} site @param {any} [logger] */
  async function buildEntryPages(root, site, logger = console) {
    const cfg = JSON.parse(await readFile(path.join(ROOT, 'src', 'data', 'entry-pages.json'), 'utf8'));
    const uiLangs = entryLanguages().filter((l) => l.surfaces.ui && cfg.langs?.[l.code]);
    // Entry-only languages: only the pages their config lists (cfg.langs[code].pages), a partial dictionary.
    const onlyLangs = (downloadLanguages?.() ?? []).filter((l) => l.entryOnly && cfg.langs?.[l.code]?.pages?.length);
    const langs = [...uiLangs, ...onlyLangs];
    // Only the base language so far: no copies to write, and no hreflang alternates to add.
    if (!langs.length) return 0;
    const langsOf = (page) => langs.filter((l) => !l.entryOnly || cfg.langs[l.code].pages.includes(page.src));
    const baseDict = JSON.parse(await readFile(path.join(ROOT, 'public', 'i18n', `${BASE}.json`), 'utf8'));
    const dicts = Object.fromEntries(await Promise.all(langs.map(async (l) => [l.code, { ...baseDict, ...JSON.parse(await readFile(path.join(ROOT, 'public', 'i18n', ...(l.entryOnly ? ['entry'] : []), `${l.code}.json`), 'utf8')) }])));
    const fileOf = (p) => path.join(root, p === '/' ? 'index.html' : path.join(p.replace(/^\//, ''), 'index.html'));
    let written = 0;
    for (const page of cfg.pages) {
      const src = fileOf(page.src);
      if (!existsSync(src)) { logger.warn?.(`entry-pages: ${page.src} not built, skipped`); continue; }
      const original = await readFile(src, 'utf8');
      const pageLangs = langsOf(page);
      const alt = alternatesHtml(site, page, pageLangs);
      await writeFile(src, withAlternates(switched(original, site, page, pageLangs, BASE), alt));
      for (const l of pageLangs) {
        const own = cfg.langs[l.code];
        const [title, description, h1] = own.meta[page.src] ?? [];
        let html = translateHtml(original, dicts[l.code]);
        const href = langUrl(site, page, l);
        html = html
          .replace(/<html\b[^>]*>/i, (tag) => setAttr(setAttr(setAttr(tag, 'lang', l.hreflang), 'dir', l.dir), 'data-entry-lang', l.code))
          .replace(/<head>/i, `<head><script>try{localStorage.setItem("da_lang",${JSON.stringify(l.code)})}catch(e){}</script>`)
          .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${href}">`);
        html = setMeta(html, /<meta property="og:url"[^>]*>/, href);
        html = setMeta(html, /<meta property="og:locale"[^>]*>/, OG_LOCALE[l.code] ?? l.hreflang);
        if (title) {
          html = html.replace(/<title>[^<]*<\/title>/, `<title>${escText(title)}</title>`);
          html = setMeta(html, /<meta property="og:title"[^>]*>/, title);
          html = setMeta(html, /<meta name="twitter:title"[^>]*>/, title);
        }
        if (description) {
          html = setMeta(html, /<meta name="description"[^>]*>/, description);
          html = setMeta(html, /<meta property="og:description"[^>]*>/, description);
          html = setMeta(html, /<meta name="twitter:description"[^>]*>/, description);
        }
        if (features.entryLd) html = localizeLd(html, { lang: l.hreflang, href, title, description });
        // An H1 that is data rather than a dictionary key (a deck title) gets its own line.
        if (h1) html = html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/, (tag) => tag.replace(H1_LANG, '').replace(/>[\s\S]*<\/h1>$/, `>${escText(h1)}</h1>`));
        // The home page: an intro for this audience, after the hero.
        if (page.src === '/' && own.intro) {
          const hero = html.match(/<section class="fr-page fr-page--home"[^>]*>/);
          const close = hero ? closeOf(html, 'section', (hero.index ?? 0) + hero[0].length) : null;
          if (close) html = html.slice(0, close.end) + introHtml(own.intro, l) + html.slice(close.end);
          else logger.warn?.('entry-pages: home hero not found, intro skipped');
        }
        html = rebaseHtml(withAlternates(switched(html, site, page, pageLangs, l.code), alt));
        const out = fileOf(`/${l.urlPrefix}${page.slug ? `/${page.slug}` : ''}`);
        await mkdir(path.dirname(out), { recursive: true });
        await writeFile(out, html);
        written++;
      }
    }
    logger.info?.(`entry-pages: ${written} pages in ${langs.map((l) => l.urlPrefix).join(', ')}`);
    return written;
  }

  /** @returns {import('astro').AstroIntegration} */
  function entryPages() {
    /** @type {URL | undefined} */
    let site;
    return {
      name: 'entry-pages',
      hooks: {
        'astro:config:done': ({ config }) => { site = config.site ? new URL(config.site) : undefined; },
        'astro:build:done': async ({ dir, logger }) => {
          if (!site) return;
          await buildEntryPages(fileURLToPath(dir), site, logger);
        },
      },
    };
  }

  return { buildEntryPages, entryPages };
}
