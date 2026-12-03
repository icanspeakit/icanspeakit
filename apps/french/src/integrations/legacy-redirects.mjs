// @ts-check
/* The addresses this course had before its URLs moved into French (legacy-redirects.json:
 * "patterns" for dynamic routes, "redirects" for single pages), as Astro `redirects`
 * (astroRedirects, astro.config.mjs) and as real 301s in dist/_redirects (the integration):
 * the shared engine's packages/core/src/integrations/legacy-redirects.mjs, format "split". */
import { fileURLToPath } from 'node:url';
import { withBase } from '../lib/paths.js';
import { createLegacyRedirects } from '@icanspeak/core/integrations/legacy-redirects.mjs';

export const { astroRedirects, writeLegacyRedirects, legacyRedirects } = createLegacyRedirects({
  root: fileURLToPath(new URL('../..', import.meta.url)),
  file: 'legacy-redirects.json',
  format: 'split',
  withBase,
});
export default legacyRedirects;
