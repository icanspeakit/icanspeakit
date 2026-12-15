// @ts-check
/* /llms.txt (llmstxt.org): the shared engine's integration (packages/core/src/integrations/llms-txt.mjs);
 * this course's part is the list below: which pages belong in it and under which heading. Titles
 * and descriptions come from the built pages themselves. `/x/*` = every built page below /x as well.
 * Kept to the key pages (< 10 KB). */
import course from '../course/config.js';
import { absoluteUrl } from '../lib/paths.js';
import { downloadLanguages } from '../lib/languages.js';
import { createLlmsTxt } from '@icanspeak/core/integrations/llms-txt.mjs';

/** Headings and the pages under them (site paths, without /espanol). */
const SECTIONS = [
  ['Start here', ['/prueba-de-nivel', '/paso-a-paso', '/ejercicios', '/progreso']],
  ['Exams', ['/examenes', '/dele', '/dele/*', '/siele', '/siele/*', '/examenes/dele-o-siele', '/ccse', '/ccse/*', '/nacionalidad', '/nacionalidad/*']],
  // Free downloads (PDFs); a path that is not built is skipped.
  ['Free downloads', ['/conocimientos', ...downloadLanguages().map((l) => `/${l.urlPrefix}/conocimientos`)]],
  ['Grammar and vocabulary', ['/gramatica', '/gramatica/conjugacion', '/vocabulario', '/pronunciacion']],
  ['Skills', ['/habilidades', '/expresion-oral', '/comprension-auditiva', '/comprension-lectora', '/expresion-escrita']],
  ['Life and work in Spain', ['/espanol-para-el-trabajo', '/espanol-de-negocios', '/vocabulario-dgt', '/cultura', '/conocimientos/historias-de-palabras']],
  ['For teachers', ['/profesores', '/profesores/fichas']],
  // The entry pages with their own URL per language (./entry-pages.mjs): the home of each.
  ['In other languages', ['/de', '/fr', '/pt', '/it']],
];

export default createLlmsTxt({ absoluteUrl, title: `icanspeak ${course.name}`, sections: SECTIONS });
