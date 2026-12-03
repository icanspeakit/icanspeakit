// The partner and group worksheets (src/data/partneruebungen/*.json): the loader is shared,
// packages/core/src/partneruebungen/sheets.js (@icanspeak/core, docs/shared-engine/PLAN.md); it
// reads this course's sheets through a root-relative glob. The validator stays here
// (./schema.js, also used by the Node scripts) and is passed in.
//
//   allSheets()     every sheet, drafts included (their pages render with noindex)
//   publicSheets()  only those Edgar has checked (quelle.geprueft) — lists, PDFs, Mappe
//   sheetById(id)   one sheet, or null
//   groupTwin(id)   the ga-… sheet for a pa-… sheet (same slug), or null
//   pairTwin(id)    the pa-… sheet for a ga-… sheet, or null
//   sheetsForTopic(key)  the sheets that practise a grammar topic (grammatikThemen)
import { createSheets } from "@icanspeak/core/partneruebungen/sheets.js";
import { publicSpec, validateSheet } from "./schema.js";

export const { allSheets, publicSheets, sheetById, groupTwin, pairTwin, sheetsForTopic } = createSheets({ publicSpec, validateSheet });
