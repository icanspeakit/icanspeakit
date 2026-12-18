// The pages the nav search has no data source for, read from the last build into
// src/data/suche-seiten.json. Moved to the shared engine: packages/learn/src/sucheSeiten.mjs
// (@icanspeak/learn, docs/shared-engine/PLAN.md), which describes what it reads and skips.
//
//   pnpm build && node scripts/build-suche-seiten.mjs   (then build again to ship the result)
import { appImport, appImportPkg, appUrl } from "./lib/app.mjs";
const { buildSucheSeiten } = await appImportPkg("@icanspeak/learn/sucheSeiten.mjs");
const { default: course } = await appImport("src/course/config.js");
const { entryLanguages } = await appImport("src/lib/languages.js");
const { sucheSeitenSkip } = await appImport("src/course/search.js");

buildSucheSeiten({ root: appUrl(""), course, entryLanguages: entryLanguages(), skip: sucheSeitenSkip });
