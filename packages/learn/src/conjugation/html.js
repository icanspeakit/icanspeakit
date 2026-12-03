// Pure HTML helpers of the conjugation trainer and the verb-card table (no DOM, no app imports:
// the Astro component renders with them at build time, the browser modules at run time).
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** A form with the part to learn marked: "stud<mark>ies</mark>", "has <mark>gone</mark>".
 *  An irregular part is `ct-x` (the verb tables' highlight), a regular ending `ct-end`. */
export function formHtml(f) {
  if (!f) return "";
  if (!f.hi) return esc(f.text);
  const [a, b] = f.hi;
  const cls = f.x ? "ct-x" : "ct-end";
  return `${esc(f.text.slice(0, a))}<mark class="${cls}">${esc(f.text.slice(a, b))}</mark>${esc(f.text.slice(b))}`;
}
