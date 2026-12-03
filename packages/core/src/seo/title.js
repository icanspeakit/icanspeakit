// Page titles for templated pages (SEO-BRAND-TIERED-PROMPT.md, Tier 2).
//
// Pattern: "<topic> – <section> – icanspeak <Course>", at most ~60 characters so Google shows it
// whole. Pass the candidates from most to least detailed; the first that fits wins. If none
// fits (the topic alone is long), the shortest candidate is used. The first " – " segment
// must stay the topic: src/lib/progress.js names the "Weitermachen" card after it.
//
// A factory over the course config (src/course/config.js): the app's src/lib/seo/title.js
// applies it, so BRAND is "icanspeak Spanish", "icanspeak English" … as before.
export const MAX_TITLE = 60;

/** @param {{ name: string }} course */
export function createSeoTitle(course) {
  const BRAND = `icanspeak ${course.name}`;
  function fitTitle(...candidates) {
    const full = candidates.filter(Boolean).map((c) => `${c} – ${BRAND}`);
    return full.find((t) => t.length <= MAX_TITLE) ?? full[full.length - 1];
  }
  return { BRAND, MAX_TITLE, fitTitle };
}
