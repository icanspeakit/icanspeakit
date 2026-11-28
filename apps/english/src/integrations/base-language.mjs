// @ts-check
/* Renders every built page in the base language (public/i18n/<BASE>.json into the data-i18n
 * elements, <html lang>, the legal pages): the shared engine's integration
 * (packages/core/src/integrations/base-language.mjs) applied to this course. Runs before
 * entry-pages and the sitemap. */
import { fileURLToPath } from 'node:url';
import { BASE } from '../lib/languages.js';
import { rebaseHtml, absoluteUrl, SITE_ORIGIN } from '../lib/paths.js';
import { createBaseLanguage } from '@icanspeak/core/integrations/base-language.mjs';

export { legalToBase } from '@icanspeak/core/integrations/base-language.mjs';
export const { renderBaseLanguage, baseLanguage } = createBaseLanguage({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  BASE, rebaseHtml, absoluteUrl, SITE_ORIGIN,
});
export default baseLanguage;
