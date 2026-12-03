// Moved to the shared engine: packages/core/src/seo/title.js (@icanspeak/core, docs/shared-engine/PLAN.md),
// applied to this course's config (BRAND = "icanspeak " + config name). Keeps the old import path.
import course from "../../course/config.js";
import { createSeoTitle } from "@icanspeak/core/seo/title.js";

export const { BRAND, MAX_TITLE, fitTitle } = createSeoTitle(course);
