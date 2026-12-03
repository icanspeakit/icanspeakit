// Connect: the A4 sheet (port of deutschacademy src/lib/verbinden/druck.js). Two columns of boxes
// with a connector dot on the facing edge and room between them to draw with a pen, a
// name/date line, and the key on a second page. Pure: returns HTML for #ab-root (the course's
// arbeitsblatt print stylesheet shows only that on paper). Generated rounds are seeded, so sheet
// and key match the screen.
//
//   druckBogenHtml(set, { texte })   → "<article class="ab-sheet">…</article><article class="ab-sheet ab-key">…"
// `texte` is UI text the page translates (eyebrow, name, datum, hinweis …) plus `lang` (the
// course language code: the cards are course language) and `bildWort(id)` for the dots key.
import { punkteDruckHtml } from "./punkte.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const plain = (s) => esc(String(s ?? "").replace(/<\/?u>/g, ""));
const LETTER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const EN = {
  eyebrow: "icanspeak · Connect",
  name: "Name:",
  datum: "Date:",
  hinweis: "Draw a line from each card on the left to the card on the right that fits.",
  hinweisMehrfach: "Draw a line from each card on the left to the card on the right that fits. Several lines can lead to one card on the right.",
  loesungen: "Answers",
  fuss: "icanspeak.it",
  titel: "Connect",
  punkteTitel: "Connect the dots",
  hinweisPunkte: "Connect the words in the right order. A picture appears.",
};

export function druckBogenHtml(set, { texte = {}, datum = "" } = {}) {
  const T = { ...EN, ...texte };
  const lang = esc(T.lang ?? "");
  const kopf = (titel, key) => `
    <header class="ab-head">
      <p class="ab-eyebrow">${esc(T.eyebrow)}${set.niveau ? ` · ${esc(set.niveau)}` : ""}${datum ? ` · ${esc(datum)}` : ""}</p>
      <h${key ? 2 : 1} class="ab-title${key ? " ab-title--key" : ""}">${esc(titel)}</h${key ? 2 : 1}>
      ${key ? "" : `<p class="ab-namerow"><span>${esc(T.name)} <i></i></span><span>${esc(T.datum)} <i></i></span></p>`}
    </header>`;
  if (set.art === "punkte") return punkteDruckHtml(set, kopf, T);
  const karte = (c, nr) => `<li class="vbd-karte"><b class="vbd-nr">${nr}</b><span class="vbd-text">${plain(c.text)}</span><i class="vbd-punkt" aria-hidden="true"></i></li>`;
  const links = set.links.map((c, i) => karte(c, i + 1)).join("");
  const rechts = set.rechts.map((c, i) => karte(c, LETTER[i])).join("");
  const nrVon = new Map(set.links.map((c, i) => [c.id, i + 1]));
  const bVon = new Map(set.rechts.map((c, i) => [c.id, LETTER[i]]));
  const schluessel = set.paare
    .slice()
    .sort((a, b) => nrVon.get(a.l) - nrVon.get(b.l))
    .map((p) => {
      const l = set.links.find((c) => c.id === p.l);
      const r = set.rechts.find((c) => c.id === p.r);
      return `<li><b>${nrVon.get(p.l)}</b> ${plain(l.text)} – <b>${bVon.get(p.r)}</b> ${plain(r.text)}${p.warum ? ` <span class="vbd-warum">(${plain(p.warum)})</span>` : ""}</li>`;
    })
    .join("");
  return `
  <article class="ab-sheet vbd" lang="${lang}">
    ${kopf(set.titel || T.titel, false)}
    <p class="ab-hint">${esc(set.anweisung || (set.mehrfach ? T.hinweisMehrfach : T.hinweis))}</p>
    <div class="vbd-brett" data-n="${Math.max(set.links.length, set.rechts.length)}">
      <ol class="vbd-liste vbd-liste--l">${links}</ol>
      <ol class="vbd-liste vbd-liste--r">${rechts}</ol>
    </div>
    <footer class="ab-foot">${esc(T.fuss)}</footer>
  </article>
  <article class="ab-sheet ab-key vbd" lang="${lang}" aria-label="${esc(T.loesungen)}">
    ${kopf(`${set.titel || T.titel} · ${T.loesungen}`, true)}
    <section class="ab-sec"><ol class="ab-keylist vbd-key">${schluessel}</ol></section>
  </article>`;
}
