// @ts-check
/* /llms.txt (llmstxt.org): the shared engine's integration (packages/core/src/integrations/llms-txt.mjs);
 * this course's part is the list below: which pages belong in it and under which heading. Titles
 * and descriptions come from the built pages themselves. `/x/*` = every built page below /x as well.
 * Kept to the key pages (< 10 KB). */
import course from '../course/config.js';
import { absoluteUrl } from '../lib/paths.js';
import { downloadLanguages } from '../lib/languages.js';
import { createLlmsTxt } from '@icanspeak/core/integrations/llms-txt.mjs';

/** Headings and the pages under them (site paths, without /italiano). */
const SECTIONS = [
  ['Start here', ['/test-di-livello', '/passo-passo', '/esercizi', '/progressi']],
  ['Exams', ['/esami', '/cils', '/cils/*', '/plida', '/plida/*', '/esami/quale-esame', '/certit', '/certit/*', '/cultura-civica', '/cultura-civica/*', '/cittadinanza', '/cittadinanza/*']],
  // Free downloads (PDFs); a path that is not built is skipped.
  ['Free downloads', ['/conoscenze', ...downloadLanguages().map((l) => `/${l.urlPrefix}/conoscenze`)]],
  ['Grammar and vocabulary', ['/grammatica', '/grammatica/coniugazione', '/vocabolario', '/pronuncia']],
  ['Skills', ['/competenze', '/parlato', '/ascolto', '/lettura', '/scrittura']],
  ['Life and work in Italy', ['/italiano-per-il-lavoro', '/italiano-commerciale', '/vocabolario-patente', '/cultura', '/conoscenze/storie-di-parole']],
  ['For teachers', ['/insegnanti']],
  // The entry pages with their own URL per language (./entry-pages.mjs): the home of each.
  ['In other languages', ['/de', '/fr', '/pt', '/es']],
];

export default createLlmsTxt({ absoluteUrl, title: `icanspeak ${course.name}`, sections: SECTIONS });
