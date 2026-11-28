// The 💡 Help line under a course-language line in the town game (lindenau), in the learner's own
// language. The header's language menu is the only control (src/lib/textHelp.js). The English
// meaning sits next to the course-language line in quests.js / action.js (`en:`); other languages come
// from the sidecar src/data/uebersetzungen/lindenau.json, keyed by the course-language line. A language
// with no entry falls back to the English.
import sidecar from "virtual:icanspeak/app/data/uebersetzungen/lindenau.json";
import { onLangChange } from "virtual:icanspeak/app/lib/i18n.js";
import { HELP_LANGS, helpLang } from "virtual:icanspeak/app/lib/textHelp.js";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** { text, lang, dir } for one course-language line; `en` is its English meaning from the source. */
export function glossOf(de, en, code = helpLang()) {
  const lang = code ?? "en";
  const own = lang === "en" ? en : sidecar.lines[de]?.[lang];
  if (!own) return { text: en, lang: "en", dir: "ltr" };
  return { text: own, lang, dir: HELP_LANGS.find((l) => l.code === lang)?.dir ?? "ltr" };
}

/** The hidden gloss paragraph. `attrs` is the caller's own marker (data-gloss, data-gloss="2"). */
export function glossP(de, en, attrs) {
  const g = glossOf(de, en);
  return `<p class="ld-gloss" lang="${g.lang}" dir="${g.dir}" ${attrs} data-gde="${esc(de)}" data-gen="${esc(en)}" hidden>${esc(g.text)}</p>`;
}

// A language switch while a gloss is on the screen repaints it.
if (typeof document !== "undefined") {
  onLangChange(() => {
    document.querySelectorAll(".ld-gloss[data-gde]").forEach((p) => {
      const g = glossOf(p.dataset.gde, p.dataset.gen);
      p.textContent = g.text; p.lang = g.lang; p.dir = g.dir;
    });
  });
}
