// Moved to the shared engine: packages/learn/src/einfach-content.js (@icanspeak/learn, docs/shared-engine/PLAN.md).
// This stub keeps the old import path working and binds the resolver to this course's article
// rules (`articles` in src/course/einfach.js). Node-safe: scripts/check-einfach-pfad.mjs reads it too.
import { createEinfachContent } from "@icanspeak/learn/einfach-content.js";
import { articles } from "../course/einfach.js";

export const { checksum, lookup, resolveTask, taskRefs, resolvePath, checkUnits } = createEinfachContent(articles);
export { joinArticle } from "../course/einfach.js";
