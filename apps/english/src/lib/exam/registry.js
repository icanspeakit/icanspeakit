// The exam registry is the shared engine's factory: packages/learn/src/exam/registry.js
// (@icanspeak/learn, docs/shared-engine/PLAN.md). This file passes it the course's data
// and texts (src/course/exams.js) and keeps the old exports.
import sd1 from "../../data/pruefungen/start-deutsch-1/uebungssatz-1.json";
import tdaf from "../../data/pruefungen/testdaf/uebungssatz-1.json";
import lid from "../../data/leben-in-deutschland.json";
import dtz1 from "../../data/pruefungen/dtz/uebungssatz-1.json";
import { qidsOfPart } from "../dtzTrainer.js";
// Ids only, written by scripts/check-pruefungen.mjs: the full sets stay out of this bundle.
import saetzeIndex from "../../data/pruefungen/saetze-index.json";
import * as exams from "../../course/exams.js";
import { examPath } from "../routes.js";
import { createExamRegistry } from "@icanspeak/learn/exam/registry.js";

export const { examRegistry, lidLandIds, lidDefaultLandIds, examById, scoredIdsOf } = createExamRegistry({
  data: { sd1, tdaf, lid, dtz1, saetzeIndex },
  qidsOfPart,
  examLabel: exams.examLabel,
  examPath,
  texts: exams.registry,
  label: exams.label,
});
