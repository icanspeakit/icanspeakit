/* This course's route helpers: the factory of the shared engine (@icanspeak/core/routes.js,
 * createRoutes) applied to the slug tables in src/course/routes.js. Change a slug there, nowhere
 * else. Plain JS with no Astro or Vite imports, so astro.config.mjs, the Node scripts and browser
 * modules keep importing the helpers from here under their old names. SECTION_PATHS holds the named
 * section paths (progress, account, quizHost, quizPlay, lesson, teachers …). */
import tables from '../course/routes.js';
import { createRoutes } from '@icanspeak/core/routes.js';

export const {
  SECTION_PATHS, NOT_RESUMABLE,
  TOPIC_SLUGS, topicSlug, topicKeyFromSlug, topicPath, LIVE_JOIN_PATH,
  REF_SLUGS, refSlug, refPath,
  sheetSlug, sheetPath, tandemPath, sheetKeys,
  ITEM_SLUGS, WORK_GROUP_SLUGS, itemSlug, itemKey, itemPath,
  BUSINESS_SLUGS, businessPath, workPath, workGroupKey,
  EXAM_PATHS, examPath, examOfPath,
} = createRoutes(tables);
