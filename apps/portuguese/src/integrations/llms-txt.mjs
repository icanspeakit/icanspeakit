// @ts-check
/* /llms.txt (llmstxt.org): the shared engine's integration (packages/core/src/integrations/llms-txt.mjs);
 * this course's part is the list below: which pages belong in it and under which heading. Titles
 * and descriptions come from the built pages themselves. `/x/*` = every built page below /x as well.
 * Kept to the key pages (< 10 KB). */
import course from '../course/config.js';
import { absoluteUrl } from '../lib/paths.js';
import { downloadLanguages } from '../lib/languages.js';
import { createLlmsTxt } from '@icanspeak/core/integrations/llms-txt.mjs';

/** Headings and the pages under them (site paths, without /portugues). */
const SECTIONS = [
  ['Start here', ['/teste-de-nivel', '/passo-a-passo', '/exercicios', '/progresso']],
  ['Exams', ['/exames', '/caple', '/caple/*','/exames/ciple-deple-celpe-bras', '/civics', '/civics/*', '/nationality', '/nationality/*']],
  // Free downloads (PDFs); a path that is not built is skipped.
  ['Free downloads', ['/conhecimentos', ...downloadLanguages().map((l) => `/${l.urlPrefix}/conhecimentos`)]],
  ['Grammar and vocabulary', ['/gramatica', '/gramatica/conjugacao', '/vocabulario', '/pronuncia']],
  ['Skills', ['/competencias', '/expressao-oral', '/compreensao-oral', '/leitura', '/escrita']],
  ['Life and work in Portugal', ['/portuguese-for-work', '/business-portuguese', '/imt-vocabulary', '/cultura', '/conhecimentos/historias-de-palavras']],
  ['For teachers', ['/professores']],
  // The entry pages with their own URL per language (./entry-pages.mjs): the home of each.
  ['In other languages', ['/de', '/fr', '/pt', '/it']],
];

export default createLlmsTxt({ absoluteUrl, title: `icanspeak ${course.name}`, sections: SECTIONS });
