// @ts-check
/* /sitemap.xml from the built HTML: the shared engine's integration
 * (packages/core/src/integrations/sitemap.mjs) applied to this course's paths. The old exports stay
 * here for astro.config.mjs, llms-txt and scripts/build-entry-pages.mjs. */
import { absoluteUrl } from '../lib/paths.js';
import { createSitemap } from '@icanspeak/core/integrations/sitemap.mjs';

export { htmlFiles, toPathname, NOINDEX, REFRESH } from '@icanspeak/core/integrations/sitemap.mjs';
export const { writeSitemap, sitemap } = createSitemap({ absoluteUrl });
export default sitemap;
