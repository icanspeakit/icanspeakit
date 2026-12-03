// @ts-check
/* The addresses of the English-slug build before the URLs moved into the course language
 * (src/data/legacy-redirects.json, { from: to }), as Astro `redirects` (astroRedirects,
 * astro.config.mjs) and as real 301s in dist/_redirects (the integration; large folder groups
 * collapse into :placeholder rules): the shared engine's
 * packages/core/src/integrations/legacy-redirects.mjs, format "flat". */
import { fileURLToPath } from 'node:url';
import { withBase } from '../lib/paths.js';
import { createLegacyRedirects } from '@icanspeak/core/integrations/legacy-redirects.mjs';

export const { astroRedirects, writeLegacyRedirects, legacyRedirects } = createLegacyRedirects({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  file: 'src/data/legacy-redirects.json',
  format: 'flat',
  withBase,
});
export default legacyRedirects;
