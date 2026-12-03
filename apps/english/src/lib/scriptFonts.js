// Fonts for the scripts a Latin font does not cover, loaded only once a language that needs one
// is chosen: the shared engine's (@icanspeak/core/scriptFonts.js) applied to this course's
// registry and paths. Layout.astro reads FACES / fontFaceCss at build time for the first-paint
// script, the client modules call loadScriptFont().
import { createScriptFonts } from "@icanspeak/core/scriptFonts.js";
import { languageOf } from "./languages.js";
import { withBase } from "./paths.js";

export const { SCRIPT_FAMILY, FACES, fontFaceCss, loadScriptFont } = createScriptFonts({ languageOf, withBase });
