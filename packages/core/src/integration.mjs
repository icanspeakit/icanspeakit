// @ts-check
/* The Astro integration every course app adds in astro.config.mjs (docs/shared-engine/PLAN.md §2):
 *
 *   import icanspeakCourse from '@icanspeak/core/integration';
 *   integrations: [icanspeakCourse(), …]
 *
 * It registers the virtual module `virtual:icanspeak/course`, whose default export is the app's
 * own course config (`<app>/src/course/config.js`, or the file given as `config`). Browser
 * modules and .astro components of the engine may import it; modules that a Node script
 * reaches (scripts/*.mjs, astro.config.mjs) must not, because plain Node has no Vite to resolve
 * it: they are factories applied by a stub in the app instead. `node scripts/check-engine.mjs`
 * guards that rule.
 *
 * It also resolves `virtual:icanspeak/app/<path>` to `<app>/src/<path>`: engine modules that still
 * need a module the app keeps (a config stub such as lib/paths.js or lib/i18n.js, app data, a
 * course module not extracted yet) import it that way and get each course's own file. Same rule
 * as above: Vite only, so check-engine fails if a Node-reachable module does it. Such an import
 * becomes a package import once the app module itself moves.
 *
 * It also injects the pages the engine owns (extract-pages-eval, PLAN.md §6): when the app has
 * `src/course/pages.js` (or the file given as `pages`), each `{ pattern, entrypoint }` of its
 * default export becomes a route via Astro's injectRoute, at the course's own localised path, with
 * no file in src/pages. A pattern that also has a file in src/pages is a mistake (Astro would warn
 * about a route collision); keep one or the other.
 *
 * It also keeps the engine packages inside Vite's SSR bundle (they ship .astro and plain source,
 * nothing Node could load on its own). Nothing here runs at request time: each app's build
 * inlines the package code into its own dist/. */
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VIRTUAL_COURSE = 'virtual:icanspeak/course';
export const VIRTUAL_APP = 'virtual:icanspeak/app/';
const RESOLVED = '\0' + VIRTUAL_COURSE;

/**
 * @param {{ config?: string | URL, pages?: string | URL }} [options] `config`: the course config
 *   module, default `<project root>/src/course/config.js`; `pages`: the injected-pages table,
 *   default `<project root>/src/course/pages.js` (optional file)
 * @returns {import('astro').AstroIntegration}
 */
export default function icanspeakCourse(options = {}) {
  return {
    name: '@icanspeak/core',
    hooks: {
      'astro:config:setup': async ({ config, updateConfig, injectRoute }) => {
        const pagesFile = options.pages ?? new URL('./src/course/pages.js', config.root);
        const pagesPath = pagesFile instanceof URL || String(pagesFile).startsWith('file:') ? fileURLToPath(pagesFile) : String(pagesFile);
        if (existsSync(pagesPath)) {
          const { default: pages } = await import(pathToFileURL(pagesPath).href);
          for (const { pattern, entrypoint } of pages) injectRoute({ pattern, entrypoint });
        }
        const target = options.config ?? new URL('./src/course/config.js', config.root);
        const file = (target instanceof URL || String(target).startsWith('file:') ? fileURLToPath(target) : String(target))
          .split('\\').join('/');
        const appSrc = fileURLToPath(new URL('./src/', config.root)).split('\\').join('/');
        updateConfig({
          vite: {
            ssr: { noExternal: [/^@icanspeak\//] },
            plugins: [{
              name: 'icanspeak-course-config',
              enforce: 'pre',
              resolveId(id) {
                if (id === VIRTUAL_COURSE) return RESOLVED;
                if (id.startsWith(VIRTUAL_APP)) return appSrc + id.slice(VIRTUAL_APP.length);
                return null;
              },
              load(id) {
                if (id !== RESOLVED) return null;
                return `export { default } from ${JSON.stringify(file)};\n`;
              },
            }],
          },
        });
      },
    },
  };
}
