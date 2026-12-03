/* This course's part of the progress engine (@icanspeak/learn/progress.js, versuche.js): which
 * exercise a URL is, from this course's slugs (moved unchanged from src/lib/versuche.js), and
 * how a saved "where I was" path is rewritten (null: kept as saved). Browser code only. */
import { itemKey, topicKeyFromSlug, workGroupKey } from "../lib/routes.js";
import { currentPath } from "../lib/paths.js";

/** Saved recents are kept as they are. */
export const recentPath = null;

/** Exam part labels of src/lib/exam/registry.js that the progress page translates (label → key). */
export const examLabelKeys = { "Questions on Spain": "lid.federalQuestions", "My comunidad (extra)": "lid.sec.stateExtra" };

/**
 * The exercise a page is about, from its URL (docs/klassen-tier0-v1.md §6). Pages that
 * hold several exercises call setRef() when the learner switches. null = not logged.
 */
export function pageRef(path = currentPath()) {
  // The URL is the course's; a ref keeps its data id, which class tasks and progress key on.
  const s = path.replace(/\/+$/, "").split("/").filter(Boolean);
  const [a, b, c] = s;
  switch (a) {
    case undefined: case "paso-a-paso": return null;
    case "vocabulario": return `w:${!b || b === "frases" ? "redemittel" : b}`;
    // A teacher's shared card set: the class task for it carries the same ref.
    case "juego-de-tarjetas": {
      const t = new URLSearchParams(location.search).get("t");
      return t ? `vs:${t}` : null;
    }
    case "espanol-para-el-trabajo": return b && c ? `w:berufe-${itemKey("/espanol-para-el-trabajo", b)}-${workGroupKey(c)}` : null;
    case "comprension-auditiva": return b ? `h:${itemKey("/comprension-auditiva", b)}` : null;
    case "comprension-lectora": return b ? `l:${itemKey("/comprension-lectora", b)}` : null;
    case "lectura-y-escritura": return "l:ls";
    case "cultura":
      if (b === "por-dentro") return c ? `k:insider/${itemKey("/cultura/por-dentro", c)}` : null;
      return b ? `k:${itemKey("/cultura", b)}` : null;
    case "expresion-escrita": return b ? `s:${itemKey("/expresion-escrita", b)}` : null;
    case "expresion-oral": return b ? `sp:${itemKey("/expresion-oral", b)}` : null;
    case "expresion-oral-b1-b2": return "sp:b1b2";
    case "pronunciacion": return "a:aussprache";
    case "nacionalidad":
      if (b !== "dele-a2" || !c) return null;
      return `x:dtz/${c === "practica" ? "uebungssatz-1" : c}`;
    case "gramatica": return b === "cuestionario" ? "g:quiz" : b === "ruta" ? "g:lauf" : null;
    case "preposiciones": return "g:praepositionen";
  }
  // Root-level grammar topics (/preterito-perfecto, /pronombres-de-objeto, …).
  const key = document.getElementById("vp-page")?.dataset.topicKey;
  return s.length === 1 ? `g:${key || topicKeyFromSlug(a)}` : null;
}
