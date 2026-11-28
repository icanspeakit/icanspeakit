// Moved to the shared engine: packages/classroom/src/unterricht/speichern.js (@icanspeak/classroom, docs/shared-engine/PLAN.md).
// This stub keeps the old import path working and applies the link factory to this course's
// section paths (plain JS, so the Node tests in tests/unterricht/ load it too).
import { SECTION_PATHS } from "../routes.js";
import { createSpeichernHrefs } from "@icanspeak/classroom/unterricht/speichern.js";
export * from "@icanspeak/classroom/unterricht/speichern.js";
export const { planHref, sessionHref } = createSpeichernHrefs(SECTION_PATHS);
