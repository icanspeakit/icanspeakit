// @ts-check
/* /llms.txt (llmstxt.org): a short Markdown index of the site for AI assistants, written after
 * the build from the HTML that was actually produced — like /sitemap.xml (./sitemap.mjs).
 * Shared engine (docs/shared-engine/PLAN.md §2): the course's stub src/integrations/llms-txt.mjs
 * holds its section list (course data: site paths under its own slugs) and applies createLlmsTxt().
 *
 * The section list only says which pages belong in it and under which heading; every title and
 * description comes from that page's own <title> and <meta name="description">, so the file
 * can never describe a page differently from the page itself. A path that was not built, or
 * that is noindex (a draft), is left out without a word. `/x/*` = every built page below /x as
 * well, so a new exam practice set appears on the next build with no change.
 * Kept to the key pages (the format asks for an index, not the whole site: < 10 KB).
 *
 * Website build only — the Android app build (PUBLIC_TARGET=app) does not add this.
 * Node-reachable (astro.config.mjs): no virtual modules here. */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlFiles, toPathname, NOINDEX, REFRESH } from './sitemap.mjs';

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&#x27;': "'" };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39|#x27);/g, (m) => ENTITIES[m] ?? m).trim();
const TITLE = /<title>([^<]*)<\/title>/i;
const DESC = /<meta\s[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i;
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @param {object} options
 * @param {(p: string) => string} options.absoluteUrl  the course's src/lib/paths.js helper
 * @param {string} options.title  the file's heading ("icanspeak French")
 * @param {Array<[string, string[]]>} options.sections  headings and the site paths under them
 * @param {string[]} [options.suffixes]  title suffixes stripped from page titles; default
 *   [title, "icanspeak"]
 */
export function createLlmsTxt({ absoluteUrl, title: siteTitle, sections, suffixes = [siteTitle, 'icanspeak'] }) {
  const SUFFIX = new RegExp(`\\s+[–|-]\\s+(${suffixes.map(reEsc).join('|')})$`);

  /** @returns {import('astro').AstroIntegration} */
  return function llmsTxt() {
    /** @type {URL | undefined} */
    let site;
    return {
      name: 'icanspeak-llms-txt',
      hooks: {
        'astro:config:done': ({ config }) => {
          site = config.site ? new URL(config.site) : undefined;
        },
        'astro:build:done': async ({ dir, logger }) => {
          if (!site) return;
          const root = fileURLToPath(dir);
          /** @type {Map<string, { title: string, description: string }>} */
          const pages = new Map();
          for (const file of await htmlFiles(root)) {
            const pathname = toPathname(path.relative(root, file));
            const html = await readFile(file, 'utf8');
            const head = html.slice(0, html.indexOf('</head>') + 1 || 20000);
            if (NOINDEX.test(head) || REFRESH.test(head)) continue;
            const title = decode(head.match(TITLE)?.[1] ?? '').replace(SUFFIX, '');
            if (title) pages.set(pathname, { title, description: decode(head.match(DESC)?.[1] ?? '') });
          }
          const home = pages.get('/');
          if (!home) return;

          // One plain line per page: the description's first sentence, at most 150 characters.
          const plain = (d) => {
            const first = d.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? d;
            if (first.length <= 150) return first;
            return `${first.slice(0, 149).replace(/\s+\S*$/, '')}…`;
          };
          const line = (p) => {
            const page = pages.get(p);
            if (!page) return null;
            const url = absoluteUrl(p);
            const d = plain(page.description);
            return `- [${page.title}](${url})${d ? `: ${d}` : ''}`;
          };
          const built = [];
          for (const [heading, list] of sections) {
            const paths = list.flatMap((p) =>
              p.endsWith('/*')
                ? [...pages.keys()].filter((k) => k.startsWith(p.slice(0, -1))).sort()
                : [p]
            );
            const lines = [...new Set(paths)].map(line).filter(Boolean);
            if (lines.length) built.push({ heading, lines });
          }
          const render = () => `# ${siteTitle}\n\n> ${home.description}\n` + built.map((s) => `\n## ${s.heading}\n\n${s.lines.join('\n')}\n`).join('');
          let out = render();
          // Over the budget: the least useful entries are the last ones, so drop from the end.
          while (Buffer.byteLength(out) > 10 * 1024 && built.length) {
            const last = built[built.length - 1];
            last.lines.pop();
            if (!last.lines.length) built.pop();
            out = render();
          }
          await writeFile(path.join(root, 'llms.txt'), out);
          const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
          logger.info(`llms.txt: ${out.split('\n- [').length - 1} pages, ${kb} KB`);
          if (Buffer.byteLength(out) > 10 * 1024) logger.warn('llms.txt is over 10 KB — trim the sections in src/integrations/llms-txt.mjs');
        },
      },
    };
  };
}
