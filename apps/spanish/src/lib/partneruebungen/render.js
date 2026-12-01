// Moved to the shared engine: packages/classroom/src/partneruebungen/render.js (@icanspeak/classroom, docs/shared-engine/PLAN.md).
// This stub keeps the old import path working: it applies the engine's factory to this course's
// part (src/course/worksheets.js). Plain relative imports, so the Node scripts load it too.
import ws from "../../course/worksheets.js";
import { createRender } from "@icanspeak/classroom/partneruebungen/render.js";
import * as schema from "./schema.js";
import { DIFFS, zimmerSvg } from "../arbeitsblatt/zimmerSzene.js";

export const { fmt, unmark, skills, topStrip, isLater, hasLater, ownTogetherPage, freeTitle, renderBody, renderKey, renderSheet } =
  createRender(ws.partner, { schema, zimmer: { DIFFS, zimmerSvg } });
