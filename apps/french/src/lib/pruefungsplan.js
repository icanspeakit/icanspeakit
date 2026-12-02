// The exam plan is the shared engine's factory: packages/learn/src/pruefungsplan.js
// (@icanspeak/learn, docs/shared-engine/PLAN.md), applied with this course's values.
// Node-safe (scripts/check-pruefungsplan.mjs imports this path).
import course from "../course/config.js";
import { plan } from "../course/exams.js";
import { createPruefungsplan } from "@icanspeak/learn/pruefungsplan.js";

export const { ITEMS_PER_DAY, buildPlan, planToIcs } = createPruefungsplan({
  ...plan,
  site: course.siteOrigin + course.basePath,
  prodName: course.name,
});
