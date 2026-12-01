// The pages the nav search has no data source for, read from the last build into
// src/data/suche-seiten.json. Moved to the shared engine: packages/learn/src/sucheSeiten.mjs
// (@icanspeak/learn, docs/shared-engine/PLAN.md), which describes what it reads and skips.
//
//   pnpm build && node scripts/build-suche-seiten.mjs   (then build again to ship the result)
import { buildSucheSeiten } from "@icanspeak/learn/sucheSeiten.mjs";
import course from "../src/course/config.js";
import { entryLanguages } from "../src/lib/languages.js";
import { sucheSeitenSkip } from "../src/course/search.js";

buildSucheSeiten({ root: new URL("../", import.meta.url), course, entryLanguages: entryLanguages(), skip: sucheSeitenSkip });
