// The nav's one primary action, picked from what this browser already knows.
// Decision and table: NAV-CTA-PROMPT.md. Checked in this order:
//
//   0 · plan       has a next lesson       → "Weiter üben" + that lesson → the guided run
//                  (the weekly plan's "Up next", lernplan.js)
//   A · resume     has practised          → "Weiter üben" + the topic   → last.path
//   B · level      took the placement test → "Mit A2 starten"            → sections.grammar#<levelAnchor>a2
//   C · placement  nothing known           → "Wo stehe ich?" + "Einstufungstest" → sections.placementTest
//
// C is also what the server renders, so no JS, no storage and any failure here all land on
// the same honest button. Reads only existing keys; writes nothing.
//
// Shared engine (@icanspeak/learn): the course's slugs come from SECTION_PATHS and
// `levelAnchor`; `features.progressNoBase` (English) keeps the older copy's hrefs without the
// base path (packages/core/src/course.js).
import course from "virtual:icanspeak/course";
import { getResume } from "./progress.js";
import { getNaechste } from "./lernplan.js";
import { withBase as based, stripBase as unbased, currentPath } from "virtual:icanspeak/app/lib/paths.js";
import { SECTION_PATHS } from "virtual:icanspeak/app/lib/routes.js";

const NO_BASE = !!course.features?.progressNoBase;
const withBase = NO_BASE ? (p) => p : based;
const stripBase = NO_BASE ? (p) => p : unbased;

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const PLACEMENT = SECTION_PATHS.placementTest;

const norm = (p) => (stripBase(String(p || "").split(/[?#]/)[0]).replace(/\/+$/, "") || "/");

/** The state for a page at `path` that has no stored knowledge — also the server render. */
export function fallbackStep(path) {
  // The button never links to the page it is on: on the test itself, point onward.
  if (norm(path) === PLACEMENT) {
    return { state: "placement", labelKey: "nav.next.toExercises", label: "Go to exercises", href: withBase(SECTION_PATHS.exercises) };
  }
  return {
    state: "placement",
    labelKey: "nav.next.placement", label: "Where do I stand?",
    subKey: "nav.next.placementSub", sub: "Placement test",
    href: withBase(PLACEMENT),
  };
}

function placementLevel() {
  try {
    const v = String(localStorage.getItem("da-einstufung") || "").toUpperCase();
    return LEVELS.includes(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * @param {string} [path]  the current page, so the button never points at it
 * @returns {{ state: "resume"|"level"|"placement", labelKey: string, label: string,
 *   subKey?: string, sub?: string, vars?: object, href: string }}
 */
export function getNextStep(path = typeof location !== "undefined" ? currentPath() : "/") {
  const here = norm(path);
  // The plan's next lesson beats "where I last was": one answer to "what now?" (lernplan.js,
  // port of deutschacademy 2026-11-15). Its path is the run's own, saved by grammarRun.js.
  // That path is always stored without the base (currentPath()), whatever progressNoBase says.
  const naechste = getNaechste();
  const runPath = naechste?.t && typeof naechste.path === "string" ? naechste.path.replace(/\/+$/, "") : "";
  if (runPath && (unbased(String(path || "").split(/[?#]/)[0]).replace(/\/+$/, "") || "/") !== runPath) {
    return { state: "resume", labelKey: "nav.next.resume", label: "Keep practising", sub: naechste.t, href: based(runPath) };
  }
  try {
    const resume = getResume();
    if (resume) {
      const next = [resume.last, ...(resume.recents || [])].find((r) => r?.path && norm(r.path) !== here);
      if (next) {
        return {
          state: "resume",
          labelKey: "nav.next.resume", label: "Keep practising",
          sub: next.title || "", href: withBase(next.path),
        };
      }
    }
  } catch {
    // Unreadable progress is the same as none.
  }

  const level = placementLevel();
  if (level) {
    const href = `${SECTION_PATHS.grammar}#${course.levelAnchor}${level.toLowerCase()}`;
    if (norm(href) !== here) {
      return { state: "level", labelKey: "nav.next.level", label: `Start with ${level}`, vars: { level }, href: withBase(href) };
    }
  }

  return fallbackStep(path);
}

/** The level from the placement test, for marking "dein Niveau" in the drawer. */
export const getPlacementLevel = placementLevel;
