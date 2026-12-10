// @ts-check
/* Entry pages with their own URL per language: the shared engine's integration
 * (packages/core/src/integrations/entry-pages.mjs) applied to this course. Which pages and
 * languages: src/data/entry-pages.json; og:locale, H1 handling and the switches (entrySwitcher,
 * entrySlashFree, entryLd): src/course/config.js. The old exports stay here for astro.config.mjs,
 * base-language and scripts/build-entry-pages.mjs. */
import { fileURLToPath } from 'node:url';
import course from '../course/config.js';
import { entryLanguages, downloadLanguages, languageOf, BASE } from '../lib/languages.js';
import { absoluteUrl, rebaseHtml } from '../lib/paths.js';
import { createEntryPages } from '@icanspeak/core/integrations/entry-pages.mjs';

export { translateHtml } from '@icanspeak/core/integrations/entry-pages.mjs';
export const { buildEntryPages, entryPages } = createEntryPages({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  course, BASE, entryLanguages, downloadLanguages, languageOf, absoluteUrl, rebaseHtml,
});
export default entryPages;
