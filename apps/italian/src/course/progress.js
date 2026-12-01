/* This course's part of the progress engine (@icanspeak/learn/progress.js, versuche.js): which
 * exercise a URL is, from this course's slugs (moved unchanged from src/lib/versuche.js), and
 * how a saved "where I was" path is rewritten (null: kept as saved). Browser code only. */
import { itemKey, topicKeyFromSlug, workGroupKey } from "../lib/routes.js";
import { currentPath } from "../lib/paths.js";

/** Saved recents are kept as they are. */
export const recentPath = null;

/** Exam part labels of src/lib/exam/registry.js that the progress page translates (label → key). */
export const examLabelKeys = { "Questions on Italy": "lid.federalQuestions", "My region (extra)": "lid.sec.stateExtra" };

/**
 * The exercise a page is about, from its URL (docs/klassen-tier0-v1.md §6). Pages that
 * hold several exercises call setRef() when the learner switches. null = not logged.
 */
export function pageRef(path = currentPath()) {
  // The URL is the course's; a ref keeps its data id, which class tasks and progress key on.
  const s = path.replace(/\/+$/, "").split("/").filter(Boolean);
  const [a, b, c] = s;
  switch (a) {
    case undefined: case "passo-passo": return null;
    case "vocabolario": return `w:${!b || b === "espressioni" ? "redemittel" : b}`;
    // A teacher's shared card set: the class task for it carries the same ref.
    case "set-di-carte": {
      const t = new URLSearchParams(location.search).get("t");
      return t ? `vs:${t}` : null;
    }
    case "italiano-per-il-lavoro": return b && c ? `w:berufe-${itemKey("/italiano-per-il-lavoro", b)}-${workGroupKey(c)}` : null;
    case "ascolto": return b ? `h:${itemKey("/ascolto", b)}` : null;
    case "lettura": return b ? `l:${itemKey("/lettura", b)}` : null;
    case "lettura-e-scrittura": return "l:ls";
    case "cultura":
      if (b === "dietro-le-quinte") return c ? `k:insider/${itemKey("/cultura/dietro-le-quinte", c)}` : null;
      return b ? `k:${itemKey("/cultura", b)}` : null;
    case "scrittura": return b ? `s:${itemKey("/scrittura", b)}` : null;
    case "parlato": return b ? `sp:${itemKey("/parlato", b)}` : null;
    case "parlato-b1-b2": return "sp:b1b2";
    case "pronuncia": return "a:aussprache";
    case "cittadinanza":
      // The B1 mock (/cittadinanza/prova-b1/…); the refs keep their data ids.
      if (b !== "prova-b1" || !c) return null;
      return `x:dtz/${c === "esercitazione" ? "uebungssatz-1" : c === "simulazione" ? "mock-test" : c}`;
    case "grammatica": return b === "quiz" ? "g:quiz" : b === "percorso" ? "g:lauf" : null;
    case "preposizioni": return "g:praepositionen";
  }
  // Root-level grammar topics (/present-perfect, /pronomi-complemento, …).
  const key = document.getElementById("vp-page")?.dataset.topicKey;
  return s.length === 1 ? `g:${key || topicKeyFromSlug(a)}` : null;
}
