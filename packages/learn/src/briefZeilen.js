// The "In short" box of a grammar topic (src/pages/[id].astro in each course) for a subtitle
// with line breaks (a "\n" where a new term or rule starts). Every line becomes a row:
//   "One thing or an action: me gusta."
//     → rule "One thing or an action", example "me gusta." (after the last colon)
//   "Whose is it: …" (a term of at most 3 words before the first colon) → that term in bold
//   a line without a colon stays one plain row.
// A subtitle without a line break, and a topic with its own briefHtml or subtitleMarked, look
// as before. Pure string → HTML (escaped); bindBriefLines is the only part that needs a DOM.
// Styles: @icanspeak/ui/styles/brief-lines.css. Port of deutschacademy 2807a6a2.

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

/** One line → { label, rule, example } (each may be ""). */
export function zerlegeZeile(line) {
  let rest = line.trim();
  let label = "";
  const m = rest.match(/^([^:]{2,40}):\s+(.+)$/);
  if (m && words(m[1]) <= 3) {
    // French sets a space before the colon ("Avec un article :"): keep it, unbreakable.
    label = m[1].trim() + (/\s$/.test(m[1]) ? " " : "");
    rest = m[2].trim();
  }
  // rule: example – split at the last colon followed by a space
  // (only a short tail is an example; a long one is more explanation and stays in the text)
  const i = rest.lastIndexOf(": ");
  if (i > 0 && words(rest.slice(i + 2)) <= 12) return { label, rule: rest.slice(0, i).trim(), example: rest.slice(i + 2).trim() };
  if (label) {
    // "Term: Short rule. Example …": a short first sentence is the rule, the rest the example
    const s = rest.match(/^([^.!?]+[.!?])\s+(.+)$/);
    if (s && words(s[1]) <= 3) return { label, rule: s[1].trim(), example: s[2].trim() };
    return { label, rule: "", example: rest };
  }
  return { label: "", rule: rest, example: "" };
}

/** The whole subtitle → HTML for the box, or null when it has no line break. */
export function briefZeilenHtml(subtitle) {
  if (typeof subtitle !== "string" || !subtitle.includes("\n")) return null;
  const rows = subtitle.split("\n").map((l) => l.trim()).filter(Boolean).map(zerlegeZeile);
  return `<ul class="vp-brief-lines">${rows.map(({ label, rule, example }) => `<li>${
    label ? `<b class="vp-brief-lab">${esc(label)}:</b> ` : ""}${
    rule ? `<span class="vp-brief-rule">${esc(rule)}</span>` : ""}${
    example ? `<span class="vp-brief-ex">${esc(example)}</span>` : ""}</li>`).join("")}</ul>`;
}

/**
 * Keeps the rows in step with the interface language. An element with data-brief-lines="<key>"
 * is repainted from that dictionary string: as rows, or as one paragraph where a translation
 * has no line break. (data-i18n would replace the rows with plain text.)
 *
 * @param {{ getLang: () => string, loadDict: (code: string) => Promise<object>,
 *           onLangChange: (fn: (code: string, dict: object) => void) => void }} i18n  the course's src/lib/i18n.js
 */
export function bindBriefLines({ getLang, loadDict, onLangChange }) {
  const boxes = document.querySelectorAll("[data-brief-lines]");
  if (!boxes.length) return;
  const paint = (dict) => {
    for (const box of boxes) {
      const text = dict[box.dataset.briefLines];
      if (typeof text !== "string") continue;
      box.innerHTML = briefZeilenHtml(text) ?? `<p>${esc(text)}</p>`;
    }
  };
  onLangChange((code, dict) => paint(dict));
  // The first language may have been applied before this ran.
  const first = getLang();
  loadDict(first).then((dict) => { if (getLang() === first) paint(dict); });
}
