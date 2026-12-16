// @ts-check
import { defineConfig } from 'astro/config';

// icanspeak.it/intern: Edgar's ops board. Static build, served by the icanspeak-admin Worker,
// whose worker/index.js answers the live data under /intern/api/*.
// Cloudflare Access (Zero Trust) guards icanspeak.it/intern* (see README.md). The API also checks
// the Access token itself, so the data stays closed without it; the static pages (no data in them)
// are only private once the Access rule exists, so set it up before the first deploy.
export default defineConfig({
  site: 'https://icanspeak.it',
  base: '/intern',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
