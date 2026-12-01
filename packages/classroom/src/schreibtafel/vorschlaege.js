// The one seam for automatic correction suggestions on the Schreibtafel.
//
//   vorschlaege(text, aufgabe) → Promise<marken[]>   (vorschlaegeDetail: + hinweise, fehler, offline)
//
// marken are suggested marks (same shape as the teacher's own, with `quelle`); the teacher
// accepts or rejects each one, none is sent to a phone before that. Sources are registered in
// QUELLEN_REGISTER: v1 has "lt" (LanguageTool + the own rules of the writing page, via the
// app's schreibKorrektur.js). An AI source later is one more entry with quelle "ki": nothing in
// the board, the marks or the student view has to change.
import { CATS, FIX_MAX, MARKEN_MAX, passendeMarken } from "./protocol.js";

/**
 * Findings of schreibKorrektur.js ({ cat, offset, length, message, replacements }) → marks.
 * Whole-text hints (length 0) cannot be marked on a word and are returned as `hinweise`.
 */
export function markenAusFunden(issues, text, quelle = "lt") {
  const roh = [];
  const hinweise = [];
  for (const i of issues ?? []) {
    if (!i || !CATS.includes(i.cat)) continue;
    if (!(i.length > 0)) { if (i.message) hinweise.push(String(i.message).slice(0, 200)); continue; }
    const fix = (i.replacements ?? [])[0];
    roh.push({
      von: i.offset, bis: i.offset + i.length, kat: i.cat, quelle,
      ...(typeof fix === "string" && fix.trim() && fix.length <= FIX_MAX ? { fix } : {}),
      hinweis: i.message,
    });
  }
  return { marken: passendeMarken(roh, text).slice(0, MARKEN_MAX), hinweise };
}

/** A source: async (text, aufgabe) → { marken, hinweise?, offline? }. */
export const QUELLEN_REGISTER = {
  // LanguageTool's free public API has a limit per IP (20 checks a minute) and a cooldown of
  // 6 s: the teacher's tab is one IP for the whole class, so this is run per text on click.
  // The course's own checker (the app's lib/schreibKorrektur.js): its own rules always, plus
  // LanguageTool in the course language when BACKEND.languageTool is on (it is off: then only the
  // own rules run and nothing leaves the browser). The board's task is not a writing-page task
  // (no type), so the task-specific rules (greeting, sign-off) stay out.
  async lt(text) {
    const { korrigieren } = await import("virtual:icanspeak/app/lib/schreibKorrektur.js");
    const { issues, ltDown } = await korrigieren(text, null);
    return { ...markenAusFunden(issues, text, "lt"), offline: ltDown };
  },
};

/** Adds a source (the AI step: registriere("ki", fn)). */
export function registriere(name, fn) {
  QUELLEN_REGISTER[name] = fn;
}

/**
 * Suggestions for one text from every registered source (or `nur`). A source that fails is
 * skipped and named in `fehler`; overlaps between sources: the first source in the list wins.
 */
export async function vorschlaegeDetail(text, aufgabe, nur = null) {
  const namen = (nur ?? Object.keys(QUELLEN_REGISTER)).filter((n) => QUELLEN_REGISTER[n]);
  const roh = [];
  const hinweise = [];
  const fehler = [];
  let offline = false;
  for (const n of namen) {
    try {
      const r = await QUELLEN_REGISTER[n](text, aufgabe);
      roh.push(...(r.marken ?? []));
      hinweise.push(...(r.hinweise ?? []));
      if (r.offline) offline = true;
    } catch {
      fehler.push(n);
    }
  }
  return { marken: passendeMarken(roh, text), hinweise, fehler, offline };
}

/** The seam as decided: suggested marks only. (vorschlaegeDetail also tells what failed.) */
export async function vorschlaege(text, aufgabe) {
  return (await vorschlaegeDetail(text, aufgabe)).marken;
}
