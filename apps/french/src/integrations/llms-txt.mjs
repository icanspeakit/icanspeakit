// @ts-check
/* /llms.txt (llmstxt.org): the shared engine's integration (packages/core/src/integrations/llms-txt.mjs);
 * this course's part is the list below: which pages belong in it and under which heading. Titles
 * and descriptions come from the built pages themselves. `/x/*` = every built page below /x as well.
 * Kept to the key pages (< 10 KB). */
import course from '../course/config.js';
import { absoluteUrl } from '../lib/paths.js';
import { entryLanguages, downloadLanguages } from '../lib/languages.js';
import { createLlmsTxt } from '@icanspeak/core/integrations/llms-txt.mjs';

/** Headings and the pages under them (site paths, without /francais). */
const SECTIONS = [
  ['Start here', ['/test-de-niveau', '/pas-a-pas', '/exercices', '/progression']],
  ['Exams', ['/examens', '/delf-dalf', '/delf-dalf/*', '/tcf', '/tcf/*', '/tef', '/tef/*', '/examens/delf-tcf-ou-tef', '/examen-civique', '/examen-civique/*', '/residence-et-nationalite', '/residence-et-nationalite/*']],
  // Free downloads (PDFs): the savoirs page plus the per-language download pages. A path that is
  // not built is skipped, so these cost nothing until the pages exist.
  ['Free downloads', ['/savoirs', ...downloadLanguages().map((l) => `/${l.urlPrefix}/downloads`)]],
  ['Grammar and vocabulary', ['/grammaire', '/grammaire/conjugaison', '/vocabulaire', '/prononciation']],
  ['Skills', ['/competences', '/expression-orale', '/ecoute', '/lecture', '/ecriture']],
  ['Life and work in France', ['/francais-au-travail', '/francais-des-affaires', '/vocabulaire-code-de-la-route', '/culture', '/savoirs/histoires-de-mots']],
  // The worksheets index only: the section holds hundreds of pages, far over the 10 KB budget.
  ['For teachers', ['/enseignants']],
  // The entry pages with their own URL per language (./entry-pages.mjs): the home of each.
  ['In other languages', entryLanguages().map((l) => `/${l.urlPrefix}`)],
];

export default createLlmsTxt({ absoluteUrl, title: `icanspeak ${course.name}`, sections: SECTIONS });
