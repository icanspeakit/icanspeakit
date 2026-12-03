// @ts-check
/* The one place that knows where this course lives: the path helpers of the shared engine
 * (@icanspeak/core/paths.js: withBase, stripBase, currentPath, absoluteUrl, langPath, rebaseHtml)
 * applied to src/course/config.js (siteOrigin, basePath, uiBaseLang). Change the base there, and
 * nowhere else; astro.config.mjs reads it from this file. Plain JS with no Astro or Vite imports,
 * so astro.config.mjs, the build integrations, Node scripts and browser modules can all import it.
 * `pnpm check:base` (scripts/check-base.mjs) fails the build output on any root-absolute URL
 * outside the base. */
import course from '../course/config.js';
import { createPaths } from '@icanspeak/core/paths.js';

export const { SITE_ORIGIN, BASE_PATH, isRootPath, withBase, stripBase, currentPath, absoluteUrl, langPath, rebaseHtml } =
  createPaths(course);
