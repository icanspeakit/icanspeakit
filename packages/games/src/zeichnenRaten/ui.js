// Draw and guess: the small DOM helpers both sides share (element builder, article colours, the
// pen toolbar). Upstream has a copy of each in lehrkraft.js and schueler.js.
import course from "virtual:icanspeak/course";
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { FARBEN, FARBEN_NAMEN } from "./brett.js";
import { mitArtikel } from "./woerter.js";

export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}

/** Course-language content (words, guesses): marked with the course's language. */
export const kursLang = (props = {}) => ({ lang: course.code, dir: "ltr", ...props });
/** Names and guesses never go into session recordings. */
export const MASK = { "data-private": "", "data-sentry-mask": "" };
export const maskCls = "ph-no-capture rr-mask";

/**
 * The word with its article, the article coloured by gender (sprache.artikel: { "el": "m" }).
 * English has no articles: just the word.
 */
export function artSpan(sprache, artikel, wort) {
  const g = sprache?.artikel?.[artikel] ?? "";
  return h("span", { class: `zr-art${g ? ` zr-art--${g}` : ""}`, ...kursLang() }, mitArtikel(artikel, wort));
}
export const artikelKlasse = (sprache, artikel) => {
  const g = sprache?.artikel?.[artikel] ?? "";
  return g ? `zr-art--${g}` : "";
};

/** The pen toolbar: four colours, two widths, eraser, undo, clear (asks once). */
export function werkzeuge(brett) {
  const farben = FARBEN.map((c, i) => h("button", { type: "button", class: "zr-tool zr-tool--farbe", style: `--zr-c:${c}`, "aria-label": t(...FARBEN_NAMEN[i]), onclick: () => { brett.farbe = i; brett.werkzeug = "stift"; sync(); } }));
  const dick = [0, 1].map((i) => h("button", { type: "button", class: "zr-tool zr-tool--breit", "aria-label": i ? t("zr.thick", "Thick") : t("zr.thin", "Thin"), onclick: () => { brett.breite = i; sync(); } }, h("i", { style: `--zr-w:${i ? 14 : 6}px` })));
  const radier = h("button", { type: "button", class: "zr-tool zr-tool--text zr-tool--radierer", onclick: () => { brett.werkzeug = brett.werkzeug === "radierer" ? "stift" : "radierer"; sync(); } }, t("zr.eraser", "Eraser"));
  const undo = h("button", { type: "button", class: "zr-tool zr-tool--text", onclick: () => brett.rueckgaengig() }, t("zr.undo", "Undo"));
  let frage = false, ft = 0;
  const alles = h("button", { type: "button", class: "zr-tool zr-tool--text", onclick: () => {
    if (!frage) { frage = true; alles.textContent = t("zr.clear.sure", "Sure?"); alles.classList.add("is-ask"); ft = setTimeout(reset, 2500); return; }
    brett.alleLoeschen(); reset();
  } }, t("zr.clear", "Clear all"));
  function reset() { clearTimeout(ft); frage = false; alles.textContent = t("zr.clear", "Clear all"); alles.classList.remove("is-ask"); }
  function sync() {
    farben.forEach((b, i) => b.setAttribute("aria-pressed", String(brett.farbe === i && brett.werkzeug === "stift")));
    dick.forEach((b, i) => b.setAttribute("aria-pressed", String(brett.breite === i)));
    radier.setAttribute("aria-pressed", String(brett.werkzeug === "radierer"));
  }
  sync();
  return h("div", { class: "zr-tools", role: "toolbar", "aria-label": t("zr.tools", "Pens") }, ...farben, ...dick, radier, undo, alles);
}

/** "m:ss" */
export const uhr = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
