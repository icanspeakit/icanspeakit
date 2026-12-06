// @ts-check
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import icanspeakCourse from '@icanspeak/core/integration';
import postcssRTLCSS from 'postcss-rtlcss';
import {
  legacyRedirects, ROUTE_RENAMES, germanPath, topicSlug, refSlug, sheetKeys, sheetPath, tandemPath,
  ITEM_SLUGS, itemPath, workPath,
} from './src/lib/routes.js';
import sitemap from './src/integrations/sitemap.mjs';
import baseLanguage from './src/integrations/base-language.mjs';
import entryPages from './src/integrations/entry-pages.mjs';
import llmsTxt from './src/integrations/llms-txt.mjs';
import { SITE_ORIGIN, BASE_PATH } from './src/lib/paths.js';
import injectedPages from './src/course/pages.js';

const r301 = (destination) => ({ status: 301, destination });

/* Grammar topics: the old top-level /<German key> and /grammatik/<key>, plus the guessed
 * /grammar/<slug>, all land on /<English slug>. Keys are the workspaces' `slug ?? id`. */
function grammarTopicRedirects() {
  const dir = new URL('./src/data/grammatik/', import.meta.url);
  const keys = readdirSync(dir).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
    .map((w) => w.slug ?? w.id);
  // Pages and reference tables under /grammar win over a guessed topic address.
  const taken = new Set([
    ...readdirSync(new URL('./src/data/nachschlagen/', import.meta.url)).flatMap((f) => [f.replace(/\.json$/, ''), refSlug(f.replace(/\.json$/, ''))]),
    ...readdirSync(new URL('./src/pages/grammar/', import.meta.url)).map((f) => f.replace(/\.astro$/, '')),
  ]);
  const out = {};
  for (const key of keys) {
    const to = `/${topicSlug(key)}`;
    if (key !== topicSlug(key)) out[`/${key}`] = r301(to);
    if (!taken.has(key)) out[`/grammatik/${key}`] = r301(to);
    if (!taken.has(topicSlug(key))) out[`/grammar/${topicSlug(key)}`] = r301(to);
  }
  return out;
}

/* German → English routes (content-plan §6, src/lib/routes.js): every page under a renamed
 * path, with its [params], redirects from the old address; plus every pair of the table
 * itself (old hubs and subpaths without a page file of their own). JSON endpoints are left
 * out: only the site's own scripts fetch them, and those use the new paths. */
function englishRedirects() {
  const pagesDir = fileURLToPath(new URL('./src/pages/', import.meta.url));
  const routes = [];
  const walk = (dir, base) => {
    for (const f of readdirSync(dir)) {
      const p = `${dir}/${f}`;
      if (statSync(p).isDirectory()) walk(p, `${base}/${f}`);
      else if (f.endsWith('.astro')) routes.push(`${base}/${f.replace(/\.astro$/, '')}`.replace(/\/index$/, '') || '/');
    }
  };
  walk(pagesDir.replace(/[\\/]$/, ''), '');
  // The pages the engine injects (src/course/pages.js) have no file but keep their old address too.
  routes.push(...injectedPages.map(({ pattern }) => pattern));
  const out = {};
  for (const [from, to] of ROUTE_RENAMES) out[from] = r301(to);
  for (const route of routes) {
    const old = germanPath(route);
    if (old !== route) out[old] = r301(route);
  }
  // Worksheets and tandem sheets by their old (key) address, in the German and the English
  // folder. Only for keys whose sheet is built: a topic whose exercises are all paid (src/paid/)
  // or that has no data file (/object-pronouns is a page of its own) has no worksheet page.
  const grammarDir = new URL('./src/data/grammatik/', import.meta.url);
  const freeKeys = new Set(readdirSync(grammarDir).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(new URL(f, grammarDir), 'utf8')))
    .filter((t) => (t.exercises ?? []).some((ex) => !ex.paid))
    .map((t) => t.slug ?? t.id));
  const hasSheet = (key) => key.startsWith('nachschlagen-') || key === 'verbtabellen' || key === 'typische-fehler' || freeKeys.has(key);
  for (const key of sheetKeys().filter(hasSheet)) {
    out[`/lehrkraefte/arbeitsblaetter/grammatik/${key}`] = r301(sheetPath(key));
    out[`/teachers/worksheets/grammar/${key}`] = r301(sheetPath(key));
    out[`/lehrkraefte/arbeitsblaetter/tandem/${key}`] = r301(tandemPath(key));
    out[`/teachers/worksheets/tandem/${key}`] = r301(tandemPath(key));
  }
  // Old hubs whose English counterpart has no page of its own land on the nearest page that exists.
  const HUB_FALLBACK = {
    '/spiele': '/game', '/wissen/zitate/karte': '/knowledge/quotes',
    '/lehrkraefte/arbeitsblaetter/grammatik': '/teachers/worksheets', '/lehrkraefte/arbeitsblaetter/wortschatz': '/teachers/worksheets',
    '/lehrkraefte/quiz-kapitel': '/teachers/quiz',
    '/wortschatz/redemittel': '/vocabulary', '/wortschatz/drucken': '/vocabulary', '/wortschatz/glossen': '/vocabulary',
  };
  for (const [from, to] of Object.entries(HUB_FALLBACK)) out[from] = r301(to);
  // Item pages by their German id (§1.3), under the German and the English section path.
  for (const [section, ids] of Object.entries(ITEM_SLUGS)) {
    if (section === '/english-for-work') continue;
    for (const id of Object.keys(ids)) {
      const to = itemPath(section, id);
      out[germanPath(to)] = r301(to);
      out[`${section}/${id}`] = r301(to);
    }
  }
  // English for work: sectors and their word groups (with the print page), from src/data/berufe.
  const berufeDir = new URL('./src/data/berufe/', import.meta.url);
  for (const f of readdirSync(berufeDir).filter((f) => f.endsWith('.json'))) {
    const sector = f.replace(/\.json$/, '');
    const groups = JSON.parse(readFileSync(new URL(f, berufeDir), 'utf8')).groups ?? [];
    for (const base of ['/berufe', '/english-for-work']) {
      out[`${base}/${sector}`] = r301(workPath(sector));
      for (const g of groups) {
        out[`${base}/${sector}/${g.id}`] = r301(workPath(sector, g.id));
        out[`${base}/${sector}/${g.id}/drucken`] = r301(`${workPath(sector, g.id)}/print`);
      }
    }
  }
  // The print page of a work deck: …/drucken → …/print, under the old and the new folder.
  out['/berufe/[beruf]/[gruppe]/drucken'] = r301('/english-for-work/[beruf]/[gruppe]/print');
  out['/english-for-work/[beruf]/[gruppe]/drucken'] = r301('/english-for-work/[beruf]/[gruppe]/print');
  return out;
}

/* The live address: https://icanspeak.it/english/ (src/lib/paths.js owns both values; the
 * domain root is a separate site). Canonical URLs, og:url, hreflang, /sitemap.xml and llms.txt
 * are built from them. Redirect sources stay site paths; Astro writes the stubs under the base,
 * and the destinations are moved under it by the base-path pass (src/middleware.js,
 * src/integrations/base-language.mjs), checked by `pnpm check:base`. */
/* Account, sign-in, purchase and merch routes of englishacademy that are not part of this
 * build (no backend yet, src/lib/backend.js): every old link lands on /account instead of 404. */
const ACCOUNT_REDIRECTS = Object.fromEntries(
  ['/anmelden', '/konto', '/konto-loeschen', '/passwort-neu', '/preise', '/kuendigen', '/widerrufen', '/widerruf',
   '/mein-zugang', '/einladung', '/merch', '/live-fragestunde', '/newsletter-bestaetigt', '/kaufen/start', '/kaufen/danke',
   '/lehrkraefte/karten/drucken', '/teachers/cards/print']
    .map((from) => [from, { status: 302, destination: '/account' }]),
);

/* Modules of the German fork that the English course dropped (docs/content-plan.md §4, removed
 * by the `cleanup` run): every old address lands on the nearest hub instead of a 404. */
const DROPPED = {
  '/exams': [
    '/fuehrerschein',
    ...['ablauf', 'fahrspiel', 'simulation', 'ueben', 'umschreiben', 'wortschatz'].map((p) => `/fuehrerschein/${p}`),
    ...['vorfahrt', 'verkehrszeichen', 'ampel-polizei', 'geschwindigkeit', 'abstand-ueberholen', 'fussgaenger-rad-bus',
      'autobahn', 'halten-parken', 'alkohol-drogen-handy', 'unfall-erste-hilfe', 'licht-wetter-reifen', 'probezeit-punkte',
      'technik-umwelt'].map((id) => `/fuehrerschein/regeln/${id}`),
    ...['auto', 'strasse', 'anweisungen', 'pruefung'].map((g) => `/fuehrerschein/wortschatz/${g}`),
  ],
  // The dropped driving games land on the games hub.
  '/games': ['/games/stadtfahrt', '/games/vorfahrt', '/spiele/stadtfahrt', '/spiele/vorfahrt'],
  '/culture': ['/politik', '/steueroasen'],
  '/grammar': ['/grammar/deklination', '/grammatik/deklination'],
  // The German word stories that had a public page when they were removed (content-plan §5.11).
  // When an English story takes one of these slugs (restaurant, note …), delete it here.
  '/knowledge/word-stories': ['aergern', 'apfel', 'apotheke', 'arbeit', 'billig', 'blau', 'braun', 'brief', 'flasche',
    'glueck', 'heissen', 'herbst', 'jacke', 'kalender', 'kohle', 'konzert', 'lesen', 'malen', 'monat', 'nase', 'note',
    'panne', 'pfand', 'pinsel', 'reis', 'restaurant', 'sekunde', 'uhr', 'wasser'].map((s) => `/knowledge/word-stories/${s}`),
};
const DROPPED_REDIRECTS = Object.fromEntries(
  Object.entries(DROPPED).flatMap(([to, froms]) => froms.map((from) => [from, r301(to)])),
);

export default defineConfig({
  site: SITE_ORIGIN,
  base: BASE_PATH,
  // Static stays the default: every one of the ~670 content pages is still prerendered
  // to HTML at build time and served from the CDN with no server involved. The adapter
  // does not change that — it only makes it *possible* for an individual route to opt
  // out with `export const prerender = false`, which the handful of auth routes do and
  // nothing else should. If the prerendered page count ever drops after a change here,
  // the change is wrong: the build will still succeed and the site will still work, it
  // will just be rendering on demand what it used to serve from the edge.
  output: 'static',
  // No adapter: a plain static build (dist/) that any static host serves. Add an adapter
  // (Cloudflare, Vercel, Netlify, Node) only when the first on-demand route arrives.

  // React is available for islands; the site itself is vanilla .astro plus the JS modules in
  // src/lib/ — the zero-JS default on content pages is deliberate.
  // icanspeakCourse: the shared engine (packages/core): virtual:icanspeak/course = src/course/config.js.
  integrations: [icanspeakCourse(), react(),baseLanguage(), entryPages(), sitemap(), llmsTxt()],

  // /dashboard and /fortschritt were two pages answering the same question under two
  // names. They are now one page at /fortschritt; this keeps old links, bookmarks and
  // anything already shared working instead of 404ing.
  redirects: {
    '/dashboard': '/progress',
    // /v2 tested practising inside the dashboard (the focus layout). Retired with the
    // inline exercises — see FORTSCHRITT-KARTE-PROMPT.md.
    '/v2': '/progress',
    // /start was a draft of a tidied-up homepage (EXPERIMENTE.md, Archiv); the course home replaced it.
    '/start': r301('/'),
    '/start-neu': r301('/'),
    // The easy-mode prototype became „Einfach lernen" (EINFACH-LERNEN-TIERED-PROMPT.md,
    // Tier 0). A real 301 keeps the #/… screen: browsers carry the fragment across it.
    '/leicht': { status: 301, destination: '/step-by-step' },
    // The films of how it all works were a dock-only page first; now they sit under Explore.
    '/intern/filme': { status: 301, destination: '/explore/films' },
    // The German routes of the fork → the English ones (src/lib/routes.js, ROUTE_RENAMES).
    ...englishRedirects(),
    // The flat URLs (/uebungen/grammatik/artikel → /artikel, /pruefungen/telc → /telc …):
    // every old address keeps working as a 301. The table lives in src/lib/routes.js.
    // /aussprache used to redirect to the scored check; it is the Aussprache page itself now,
    // and the check is at /aussprache-check.
    ...legacyRedirects(),
    // A grammar topic lives at /<slug>, but /grammar/<slug> is the address people guess;
    // the German keys (/praesens, /grammatik/praesens) were the addresses until 2026-11-02.
    // Every one that isn't also a page under /grammar redirects instead of 404ing.
    ...grammarTopicRedirects(),
    ...ACCOUNT_REDIRECTS,
    ...DROPPED_REDIRECTS,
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
