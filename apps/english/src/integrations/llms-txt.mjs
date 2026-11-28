// @ts-check
/* /llms.txt (llmstxt.org): the shared engine's integration (packages/core/src/integrations/llms-txt.mjs);
 * this course's part is the list below: which pages belong in it and under which heading. Titles
 * and descriptions come from the built pages themselves. `/x/*` = every built page below /x as well.
 * Kept to the key pages (< 10 KB). */
import course from '../course/config.js';
import { absoluteUrl } from '../lib/paths.js';
import { entryLanguages } from '../lib/languages.js';
import { createLlmsTxt } from '@icanspeak/core/integrations/llms-txt.mjs';

/** Headings and the pages under them (site paths, without the base path). */
const SECTIONS = [
  ['Start here', ['/placement-test', '/step-by-step', '/exercises', '/progress']],
  ['Grammar and vocabulary', ['/grammar', '/vocabulary', '/present-continuous', '/pronunciation']],
  ['Skills', ['/skills', '/speaking', '/listening', '/reading', '/writing']],
  ['Exams', ['/exams', '/cambridge', '/cambridge/*', '/trinity', '/trinity/*', '/trinity/ise-1', '/trinity/ise-1/*', '/ielts', '/life-in-the-uk']],
  ['Everyday life, work and culture', ['/english-for-work', '/culture', '/knowledge/word-stories']],
  ['For teachers', ['/teachers', '/teachers/worksheets']],
  // The worksheets index only: the section already holds ~300 pages, far over the 10 KB budget.
  // Free downloads (PDFs): the knowledge page plus the per-language download pages of the `downloads` lane.
  // A path that is not built is skipped, so these cost nothing until the pages exist.
  ['Free downloads', ['/knowledge', ...entryLanguages().map((l) => `/${l.urlPrefix}/downloads`)]],
  // The entry pages with their own URL per language (./entry-pages.mjs): the home of each.
  // Derived from the registry, so a language added there is listed here with no change.
  ['In other languages', entryLanguages().map((l) => `/${l.urlPrefix}`)],
];

// Only "icanspeak English" is stripped from page titles here (a bare "icanspeak" suffix stays).
export default createLlmsTxt({ absoluteUrl, title: `icanspeak ${course.name}`, sections: SECTIONS, suffixes: [`icanspeak ${course.name}`] });
