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
 * It also keeps the engine packages inside Vite's SSR bundle (they ship .astro and plain source,
 * nothing Node could load on its own). Nothing here runs at request time: each app's build
 * inlines the package code into its own dist/. */
import { fileURLToPath } from 'node:url';

export const VIRTUAL_COURSE = 'virtual:icanspeak/course';
const RESOLVED = '\0' + VIRTUAL_COURSE;

/**
 * @param {{ config?: string | URL }} [options] the course config module; default
 *   `<project root>/src/course/config.js`
 * @returns {import('astro').AstroIntegration}
 */
export default function icanspeakCourse(options = {}) {
  return {
    name: '@icanspeak/core',
    hooks: {
      'astro:config:setup': ({ config, updateConfig }) => {
        const target = options.config ?? new URL('./src/course/config.js', config.root);
        const file = (target instanceof URL || String(target).startsWith('file:') ? fileURLToPath(target) : String(target))
          .split('\\').join('/');
        updateConfig({
          vite: {
            ssr: { noExternal: [/^@icanspeak\//] },
            plugins: [{
              name: 'icanspeak-course-config',
              resolveId(id) {
                return id === VIRTUAL_COURSE ? RESOLVED : null;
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
