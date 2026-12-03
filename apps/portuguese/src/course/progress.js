/* This course's part of the progress engine (@icanspeak/learn/progress.js, versuche.js): which
 * exercise a URL is, from this course's slugs (moved unchanged from src/lib/versuche.js), and
 * how a saved "where I was" path is rewritten (null: kept as saved). Browser code only. */
import { itemKey, topicKeyFromSlug, workGroupKey } from "../lib/routes.js";
import { currentPath } from "../lib/paths.js";

/** Saved recents are kept as they are. */
export const recentPath = null;

/** Exam part labels of src/lib/exam/registry.js that the progress page translates (label → key). */
export const examLabelKeys = { "Questions on Portugal": "lid.federalQuestions", "My district or region (extra)": "lid.sec.stateExtra" };

/**
 * The exercise a page is about, from its URL (docs/klassen-tier0-v1.md §6). Pages that
 * hold several exercises call setRef() when the learner switches. null = not logged.
 */
export function pageRef(path = currentPath()) {
  // The URL is the course's; a ref keeps its data id, which class tasks and progress key on.
  const s = path.replace(/\/+$/, "").split("/").filter(Boolean);
  const [a, b, c] = s;
  switch (a) {
    case undefined: case "passo-a-passo": return null;
    case "vocabulario": return `w:${!b || b === "expressoes" ? "redemittel" : b}`;
    // A teacher's shared card set: the class task for it carries the same ref.
    case "conjunto-de-cartoes": {
      const t = new URLSearchParams(location.search).get("t");
      return t ? `vs:${t}` : null;
    }
    case "portuguese-for-work": return b && c ? `w:berufe-${itemKey("/portuguese-for-work", b)}-${workGroupKey(c)}` : null;
    case "compreensao-oral": return b ? `h:${itemKey("/compreensao-oral", b)}` : null;
    case "leitura": return b ? `l:${itemKey("/leitura", b)}` : null;
    case "leitura-e-escrita": return "l:ls";
    case "cultura":
      if (b === "por-dentro") return c ? `k:insider/${itemKey("/cultura/por-dentro", c)}` : null;
      return b ? `k:${itemKey("/cultura", b)}` : null;
    case "escrita": return b ? `s:${itemKey("/escrita", b)}` : null;
    case "expressao-oral": return b ? `sp:${itemKey("/expressao-oral", b)}` : null;
    case "expressao-oral-b1-b2": return "sp:b1b2";
    case "pronuncia": return "a:aussprache";
    case "nationality":
      if (b !== "ciple-a2" || !c) return null;
      return `x:dtz/${c === "practice-set" ? "uebungssatz-1" : c}`;
    case "gramatica": return b === "quiz" ? "g:quiz" : b === "percurso" ? "g:lauf" : null;
    case "preposicoes": return "g:praepositionen";
  }
  // Root-level grammar topics (/perfeito-simples, /pronomes-complemento, …).
  const key = document.getElementById("vp-page")?.dataset.topicKey;
  return s.length === 1 ? `g:${key || topicKeyFromSlug(a)}` : null;
}
