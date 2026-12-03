// Moved to the shared engine: packages/learn/src/satzmelodieData.js (@icanspeak/learn,
// docs/shared-engine/PLAN.md), a factory applied here to this course's lines (scripts/check-satzmelodie.mjs
// and scripts/generate-satzmelodie-audio.mjs load this file in plain Node).
import data from "../data/satzmelodie.json" with { type: "json" };
import { satzSlug } from "./audioSlug.js";
import { createSatzmelodieData } from "@icanspeak/learn/satzmelodieData.js";

/** The marks of a line type. French has no opening marks; the mark stands right behind the last word in the data (the lines are voiced and scored word by word). */
const marks = { aussage: ["", "."], echo: ["", "?"], ausruf: ["", "!"] };

export const { AUDIO_DIR, MARKS, baseAs, familyLines, stressText, ruleText, audioKey, allLines } = createSatzmelodieData({ data, satzSlug, marks });

export default data;
