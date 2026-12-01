/* This course's part of the progress engine (@icanspeak/learn/progress.js, versuche.js): which
 * exercise a URL is, from this course's slugs (moved unchanged from src/lib/versuche.js), and
 * how a saved "where I was" path is rewritten (null: kept as saved). Browser code only. */
import { itemKey, topicKeyFromSlug, workGroupKey } from "../lib/routes.js";
import { currentPath } from "../lib/paths.js";

/** Saved recents are kept as they are. */
export const recentPath = null;

/** Exam part labels of src/lib/exam/registry.js that the progress page translates (label → key). */
export const examLabelKeys = { "Questions on France": "lid.federalQuestions", "My region (extra)": "lid.sec.stateExtra" };

/**
 * The exercise a page is about, from its URL (docs/klassen-tier0-v1.md §6). Pages that
 * hold several exercises call setRef() when the learner switches. null = not logged.
 */
export function pageRef(path = currentPath()) {
  // The URL is the course's; a ref keeps its data id, which class tasks and progress key on.
  const s = path.replace(/\/+$/, "").split("/").filter(Boolean);
  const [a, b, c] = s;
  switch (a) {
    case undefined: case "pas-a-pas": return null;
    case "vocabulaire": return `w:${!b || b === "formules" ? "redemittel" : b}`;
    // A teacher's shared card set: the class task for it carries the same ref.
    case "jeu-de-cartes": {
      const t = new URLSearchParams(location.search).get("t");
      return t ? `vs:${t}` : null;
    }
    case "francais-au-travail": return b && c ? `w:berufe-${itemKey("/francais-au-travail", b)}-${workGroupKey(c)}` : null;
    case "ecoute": return b ? `h:${itemKey("/ecoute", b)}` : null;
    case "lecture": return b ? `l:${itemKey("/lecture", b)}` : null;
    case "lecture-ecriture": return "l:ls";
    case "culture":
      if (b === "codes-sociaux") return c ? `k:insider/${itemKey("/culture/codes-sociaux", c)}` : null;
      return b ? `k:${itemKey("/culture", b)}` : null;
    case "ecriture": return b ? `s:${itemKey("/ecriture", b)}` : null;
    case "expression-orale": return b ? `sp:${itemKey("/expression-orale", b)}` : null;
    case "expression-orale-b1-b2": return "sp:b1b2";
    case "prononciation": return "a:aussprache";
    case "residence-et-nationalite":
      if (b !== "tcf-irn" || !c) return null;
      return `x:dtz/${c === "serie-d-entrainement" ? "uebungssatz-1" : c}`;
    case "grammaire": return b === "quiz" ? "g:quiz" : b === "parcours" ? "g:lauf" : null;
    case "prepositions": return "g:praepositionen";
  }
  // Root-level grammar topics (/passe-compose-avoir, /pronoms-complements, …).
  const key = document.getElementById("vp-page")?.dataset.topicKey;
  return s.length === 1 ? `g:${key || topicKeyFromSlug(a)}` : null;
}
