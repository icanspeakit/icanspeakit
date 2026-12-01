// The links of the classroom tools (klassen*, klassentest/*, umfrage/*, unterricht/*) that one
// course kept without its base path: `legacy.noBaseLinks` in src/course/classroom.js (English,
// documented in packages/classroom/src/course.js). Every other course goes through withBase.
import { withBase, BASE_PATH } from "virtual:icanspeak/app/lib/paths.js";
import classroom from "virtual:icanspeak/app/course/classroom.js";

/** True where the course keeps its earlier links without the base path (fix = drop the switch). */
export const NO_BASE = !!classroom.legacy.noBaseLinks;

/** withBase(path), or the path as it is under legacy.noBaseLinks. @template T @param {T} path @returns {T} */
export const link = (path) => (NO_BASE ? path : withBase(path));

/** The legacy sign-in link: <base>/anmelden, `next` = the path without the base. */
export const legacySignIn = (/** @type {string} */ next) => `${BASE_PATH}/anmelden?next=${encodeURIComponent(next)}`;
