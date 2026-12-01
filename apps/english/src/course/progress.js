/* This course's part of the progress engine (@icanspeak/learn/progress.js, versuche.js): which
 * exercise a URL is, from this course's slugs (moved unchanged from src/lib/versuche.js), and
 * how a saved "where I was" path is rewritten (English: entries saved before the flat URLs
 * point at the new address, moved unchanged from src/lib/progress.js). Browser code only. */
import { germanPath, englishPath } from "../lib/routes.js";
import { currentPath } from "../lib/paths.js";

/** Saved before the flat URLs: point old entries at the new address. */
export const recentPath = englishPath;

/** Exam part labels of src/lib/exam/registry.js that the progress page translates (label → key). */
export const examLabelKeys = { "Bundesweit": "lid.sec.federal", "Mein Bundesland": "lid.sec.state" };

/**
 * The exercise a page is about, from its URL (docs/klassen-tier0-v1.md §6). Pages that
 * hold several exercises call setRef() when the learner switches. null = not logged.
 */
export function pageRef(path = currentPath()) {
  // Refs stayed German when the URLs became English (src/lib/routes.js): map back first.
  const s = germanPath(path.replace(/\/+$/, "")).split("/").filter(Boolean);
  const [a, b, c] = s;
  switch (a) {
    case undefined: case "einfach": return null;
    case "wortschatz": return `w:${b ?? "redemittel"}`;
    // A teacher's shared card set: the class task for it carries the same ref.
    case "kartenset": {
      const t = new URLSearchParams(location.search).get("t");
      return t ? `vs:${t}` : null;
    }
    case "berufe": return b && c ? `w:berufe-${b}-${c}` : null;
    case "hoeren": return b ? `h:${b}` : null;
    case "lesen": return b ? `l:${b}` : null;
    case "lesen-schreiben": return "l:ls";
    case "kultur": return b === "insider" ? (c ? `k:insider/${c}` : null) : b ? `k:${b}` : null;
    case "schreiben": return b ? `s:${b}` : null;
    case "sprechen": return b ? `sp:${b}` : null;
    case "sprechen-b1b2": return "sp:b1b2";
    case "aussprache": return "a:aussprache";
    case "dtz": return b ? `x:dtz/${b === "uebungssatz" ? "uebungssatz-1" : b}` : null;
    case "grammatik": return b === "quiz" ? "g:quiz" : b === "lauf" ? "g:lauf" : null;
  }
  // Root-level grammar topics (/past-simple, /object-pronouns, /prepositions, …).
  const key = document.getElementById("vp-page")?.dataset.topicKey;
  return s.length === 1 ? `g:${key || a}` : null;
}
