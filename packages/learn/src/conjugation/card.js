// "Conjugation" under a verb flashcard (port of deutschacademy e97aecac, 29dee1ad, 6b824361): the
// present table (the part to learn marked), one line each for the other tenses, and below it,
// quietly, "Practise conjugating", which opens the trainer on exactly this verb (?verb=, 93faef0b
// shows its whole table at the end of that round). Shown with the course-language side of the
// card only (CSS in ./conjugation.css). The forms come from the course's verb engine
// (`cardTable` of its conjugation plugin's `trainer`), so every verb card with forms gets one.
import { esc, formHtml } from "./html.js";
import "./conjugation.css";

/**
 * @param {any} card  a flashcard ({ front, pos, forms })
 * @param {any} engine  the conjugation plugin's `trainer`, or null (then nothing is shown)
 * @param {{ href: (id: string) => string, tenseLabel: (id: string) => string, t: (key: string, text: string) => string }} opts
 */
export function cardConjugationHtml(card, engine, { href, tenseLabel, t }) {
  const table = engine?.cardTable?.(card);
  if (!table) return "";
  const L = engine.lang;
  const rows = table.rows.map((r) => `<tr><th scope="row">${esc(r.pron)}</th><td>${formHtml(r.form)}</td></tr>`).join("");
  const more = table.more.map((m) => `<li><span class="cj-card-tense">${esc(tenseLabel(m.tense))}:</span> <span lang="${L}">${esc(m.pron)} ${formHtml(m.form)}</span></li>`).join("");
  return `
    <details class="cj-card-konj">
      <summary data-i18n="conj.card.title">${esc(t("conj.card.title", "Conjugation"))}</summary>
      <table lang="${L}"><caption class="cj-card-cap">${esc(tenseLabel(table.tense))}</caption><tbody>${rows}</tbody></table>
      <ul class="cj-card-more">${more}</ul>
      <a class="cj-card-link" href="${esc(href(table.id))}" data-i18n="conj.card.practise">${esc(t("conj.card.practise", "Practise conjugating"))}</a>
    </details>`;
}
