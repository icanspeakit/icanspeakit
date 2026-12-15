// @ts-check
import { existsSync, readdirSync } from 'node:fs';
import { defineConfig } from 'astro/config';

// Unpublished pages: src/drafts/influence/*.astro is served at /influence/<name>/ by `astro dev` only.
// A build never gets these routes, so a deploy cannot publish them; the folder is gitignored because
// the GitHub repo is public. To publish one, move it to src/pages/influence/.
const drafts = {
  name: 'hub-drafts',
  hooks: {
    /** @param {any} o */
    'astro:config:setup': ({ command, injectRoute, config }) => {
      const dir = new URL('./src/drafts/influence/', config.root);
      if (command !== 'dev' || !existsSync(dir)) return;
      for (const f of readdirSync(dir).filter((f) => f.endsWith('.astro')))
        injectRoute({ pattern: `/influence/${f.slice(0, -6)}`, entrypoint: new URL(f, dir) });
    },
  },
};

// icanspeak.it/ — the umbrella page: pick a language course, or the linguistics section.
// Plain static build, served by the icanspeak-hub Worker (assets only, wrangler.jsonc).
// Every other path on icanspeak.it belongs to its own app and Worker route:
//   /english/*  apps/english      /linguistics/*  apps/linguistics
//   /espanol/*, /francais/*, /portugues/*, /italiano/*  later course apps
export default defineConfig({
  site: 'https://icanspeak.it',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [drafts],
  build: { format: 'directory' },
  // Dev only: on localhost:4320 the hub's /linguistics/ links jump to the linguistics dev server,
  // and the course links to the live courses (below)
  // (`pnpm --filter @icanspeak/linguistics dev`, pinned to port 4310). A path proxy can't work:
  // that dev page loads its modules from root paths (/src/…, /@vite/…) the hub would answer.
  vite: {
    // The minifier rewrites @media (max-width: …) to the range form (width<=…) for browsers it
    // assumes are new. Chrome before 104 and Safari before 16.4 drop those rules, so every
    // breakpoint was gone there (port of deutschacademy 946e9eda: replays, Chrome 103).
    build: { cssTarget: ['chrome90', 'safari15', 'firefox90', 'edge90'] },
    plugins: [{
      name: 'dev-linguistics-redirect',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = req.url ?? '';
          if (/^\/linguistics(\/|$)/.test(url)) {
            res.writeHead(302, { Location: `http://localhost:4310${url}` }).end();
            return;
          }
          // The course apps (/english, /espanol, /francais, /portugues, /italiano and their old
          // English names) are other Workers on icanspeak.it; their dev ports aren't pinned, so on
          // localhost:4320 the course links go to the live course instead of a bare 404.
          if (/^\/(english|espanol|francais|portugues|italiano|spanish|french|portuguese|italian)(\/|$)/.test(url)) {
            res.writeHead(302, { Location: `https://icanspeak.it${url}` }).end();
            return;
          }
          next();
        });
      },
    }],
  },
});
