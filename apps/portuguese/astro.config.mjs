// @ts-check
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import icanspeakCourse from '@icanspeak/core/integration';
import postcssRTLCSS from 'postcss-rtlcss';
import { topicSlug, refSlug } from './src/lib/routes.js';
import sitemap from './src/integrations/sitemap.mjs';
import baseLanguage from './src/integrations/base-language.mjs';
import entryPages from './src/integrations/entry-pages.mjs';
import llmsTxt from './src/integrations/llms-txt.mjs';
import legacyRedirectsIntegration, { astroRedirects as legacyRedirects } from './src/integrations/legacy-redirects.mjs';
import { SITE_ORIGIN, BASE_PATH } from './src/lib/paths.js';
import { VARIETY } from './src/course/config.js';
import brazilVariety from './src/integrations/brazil-variety.mjs';

// pt-BR: the Brazilian site at /portugues-brasil/ from the same code (src/course/config.js,
// apps/portuguese-brasil). Its own output folder, so the two builds never overwrite each other.
const BRAZIL = VARIETY === 'pt-BR';

const r301 = (destination) => ({ status: 301, destination });

/* 2026-11-15: every address moved into Portuguese (/grammar -> /gramatica, /listening -> /compreensao-oral ...). src/data/legacy-redirects.json
 * maps each address of the English-slug build to its new one (generated once from that build's
 * output; see docs/slug-map.md). Site paths, like every other redirect here. Astro writes them as
 * meta-refresh stubs (`legacyRedirects()` = astroRedirects of src/integrations/legacy-redirects.mjs);
 * the same module's integration adds real 301s as dist/_redirects. */

/* A grammar topic lives at /<slug>, but /gramatica/<slug> is the address people guess. Pages and
 * reference tables under /gramatica win over a guessed topic address. Keys are the workspaces'
 * `slug ?? id`. Apart from the legacy map above this is the only redirect: no topic address was
 * ever public under an earlier address (docs/content-plan.md §7, §8). */
function grammarTopicRedirects() {
  const dir = new URL('./src/data/grammatik/', import.meta.url);
  const keys = readdirSync(dir).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
    .map((w) => w.slug ?? w.id);
  const taken = new Set([
    ...readdirSync(new URL('./src/data/nachschlagen/', import.meta.url)).flatMap((f) => [f.replace(/\.json$/, ''), refSlug(f.replace(/\.json$/, ''))]),
    ...readdirSync(new URL('./src/pages/gramatica/', import.meta.url)).map((f) => f.replace(/\.astro$/, '')),
  ]);
  const out = {};
  for (const key of keys) {
    if (!taken.has(topicSlug(key))) out[`/gramatica/${topicSlug(key)}`] = r301(`/${topicSlug(key)}`);
  }
  return out;
}

/* The live address: https://icanspeak.it/portugues/ (src/lib/paths.js owns both values; the
 * domain root is a separate site). Canonical URLs, og:url, hreflang, /sitemap.xml and
 * llms.txt are built from them. Redirect sources and destinations stay site paths: Astro
 * writes the stubs under the base, and the destinations are moved under it by the base-path
 * pass (src/middleware.js, src/integrations/base-language.mjs), checked by `pnpm check:base`. */
export default defineConfig({
  site: SITE_ORIGIN,
  base: BASE_PATH,
  outDir: BRAZIL ? './dist-brasil' : './dist',
  // Static stays the default: every one of the ~670 content pages is still prerendered
  // to HTML at build time and served from the CDN with no server involved. The adapter
  // does not change that — it only makes it *possible* for an individual route to opt
  // out with `export const prerender = false`, which the handful of auth routes do and
  // nothing else should. If the prerendered page count ever drops after a change here,
  // the change is wrong: the build will still succeed and the site will still work, it
  // will just be rendering on demand what it used to serve from the edge.
  output: 'static',
  // No adapter: a plain static build (dist/), deployed as a Cloudflare Worker with static
  // assets only (README.md). Add an adapter only when the first on-demand route arrives.

  // React is available for islands; the site itself is vanilla .astro plus the JS modules in
  // src/lib/ — the zero-JS default on content pages is deliberate.
  // icanspeakCourse: the shared engine (packages/core): virtual:icanspeak/course = src/course/config.js.
  integrations: [icanspeakCourse(), react(),baseLanguage(), entryPages(), sitemap(), llmsTxt(), legacyRedirectsIntegration(), brazilVariety({ enabled: BRAZIL })],

  redirects: {
    ...legacyRedirects(),
    ...grammarTopicRedirects(),
    // /comecar was a draft of a tidied-up homepage (EXPERIMENTE.md, Archiv); the course home replaced it.
    '/comecar': r301('/'),
  },
  server: {
    // Listen on every interface, not just 127.0.0.1, so the dev server is reachable
    // from a phone on the same Wi-Fi — and from a tunnel — without passing --host
    // every time.
    host: true,
    // Dev-server requests carry the tunnel's hostname, which Astro rejects by default
    // as a DNS-rebinding guard. This only affects `astro dev`; the built site is
    // unaffected.
    allowedHosts: true,
  },
  vite: {
    // The variety for page and browser code (src/course/config.js reads it).
    define: { __PT_VARIETY__: JSON.stringify(VARIETY) },
    // Its own dependency cache, so both varieties can run a dev server side by side.
    ...(BRAZIL ? { cacheDir: 'node_modules/.vite-brasil' } : {}),
    // Dev only: the course lives under its base (/francais, /espanol …) and the domain root
    // is the separate hub site, so localhost:<port>/ was a bare 404. Send it to the course.
    plugins: [{
      name: 'root-to-base',
      apply: 'serve',
      configureServer(server) {
        // Returned function = runs after Vite and Astro have added their middlewares; then
        // it goes to the front, or their base handler answers "/" with a 404 first.
        return () => {
          server.middlewares.stack.unshift({
            route: '',
            handle(req, res, next) {
              // originalUrl: Vite strips the base from req.url, so /francais/ arrives as "/".
              const url = req.originalUrl ?? req.url;
              if (url === '/' || url?.startsWith('/?')) {
                res.writeHead(302, { Location: `${BASE_PATH}/` });
                res.end();
                return;
              }
              next();
            },
          });
        };
      },
    }],
    // The minifier rewrites @media (max-width: …) to the range form (width<=…) for browsers it
    // assumes are new. Chrome before 104 and Safari before 16.4 drop those rules, so every
    // breakpoint was gone there (port of deutschacademy 946e9eda: replays, Chrome 103).
    build: { cssTarget: ['chrome90', 'safari15', 'firefox90', 'edge90'] },
    // A Gradle build drops ~6,600 copies of the site into android/app/build; watching
    // them floods the dev server until module loads time out.
    server: {
      watch: { ignored: ['**/android/**', '**/ios/**', '**/dist/**', '**/dist-app/**', '**/.t/**'] },
    },
    css: {
      // Arabic is the only RTL language we ship (see LANGUAGES in src/lib/i18n.js), and
      // the stylesheets are written left-to-right: ~340 physical direction declarations
      // against ~18 logical ones. Converting them all by hand would be an enormous diff
      // and a trap — a `left: 50%` paired with `translateX(-50%)`, or the
      // `border-left: 11px solid` of a CSS triangle, must not flip naively, and a regex
      // cannot tell those apart. postcss-rtlcss reads each declaration in context and
      // appends a [dir="rtl"] rule wherever one is needed, for both src/styles/*.css and
      // the scoped <style> blocks in .astro files.
      //
      // One stylesheet serves both directions, so switching language needs no reload and
      // no second CSS file — which matters because setLang() flips documentElement.dir
      // live, and the pre-paint script in Layout.astro has already set it before the
      // first frame.
      //
      // Declared here rather than in a postcss.config.mjs: Astro's Vite root does not
      // pick that file up, and a config that silently does nothing is worse than none.
      postcss: {
        plugins: [
          postcssRTLCSS({
            // "override" on purpose. In "combined" mode the plugin also prefixes the LTR
            // rules with [dir="ltr"], which would blank the styling of any page that does
            // not carry a dir attribute. "override" leaves every existing rule
            // byte-identical and only adds RTL rules after it, so de/en/tr/uk cannot
            // regress: the worst case is an Arabic rule that loses on specificity, not a
            // page with no CSS.
            mode: 'override',
            // Mirror the keyframes of slide-in animations (nav drawer, picker panels)
            // instead of leaving them entering from the wrong edge.
            processKeyFrames: true,
            // Flip asymmetric shorthands with calc() rather than dropping them.
            useCalc: true,
            // Background images and icons here are direction-neutral; rewriting url()
            // would only look for -rtl files that do not exist.
            processUrls: false,
          }),
        ],
      },
    },
  },
});
