// Moved to the shared engine: packages/classroom/src/unterricht/lernen.js (@icanspeak/classroom, docs/shared-engine/PLAN.md).
// This stub keeps the old import path working and applies the link factory to this course's
// section paths (plain JS, so the Node tests in tests/unterricht/ load it too).
import { SECTION_PATHS } from "../routes.js";
import { createLernenHrefs } from "@icanspeak/classroom/unterricht/lernen.js";
export * from "@icanspeak/classroom/unterricht/lernen.js";
export const { stundeHref } = createLernenHrefs(SECTION_PATHS);
