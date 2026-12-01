// Moved to the shared engine: packages/classroom/src/arbeitsblatt/zimmerSzene.js (@icanspeak/classroom, docs/shared-engine/PLAN.md).
// This stub keeps the old import path working: it applies the engine's factory to this course's
// part (src/course/worksheets.js). Plain relative imports, so the Node scripts load it too.
import ws from "../../course/worksheets.js";
import { createZimmer } from "@icanspeak/classroom/arbeitsblatt/zimmerSzene.js";

export { MOVES } from "@icanspeak/classroom/arbeitsblatt/zimmerSzene.js";
export const { DIFFS, zimmerSvg } = createZimmer(ws.room);
