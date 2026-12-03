// Moved to the shared engine: packages/classroom/src/partneruebungen/schema.js (@icanspeak/classroom, docs/shared-engine/PLAN.md).
// This stub keeps the old import path working: it applies the engine's factory to this course's
// part (src/course/worksheets.js). Plain relative imports, so the Node scripts load it too.
import ws from "../../course/worksheets.js";
import { createSchema } from "@icanspeak/classroom/partneruebungen/schema.js";

export const { FORMATS, FORMAT_NAMES, STEP_TYPES, LEVELS, tileOrder, itemsByLetter, validateSheet, publicSpec } = createSchema(ws.partner);
