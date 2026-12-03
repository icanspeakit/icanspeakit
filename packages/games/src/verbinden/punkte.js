// Connect the dots: the pure part (port of deutschacademy src/lib/verbinden/punkte.js). Dots
// with words on them, the student connects them in the right order and a picture appears. The
// board is punkteBrett.js; the outlines are bilder.json (shared), the sequences and the word for
// each picture are the course's src/data/verbinden.json.
//
// How a picture is used: it is a closed outline of N points. A sequence of k words (k <= N) puts
// its words on k points spread evenly along the outline; the N - k points between two word dots
// are joined automatically when the student makes that step. After the last word the outline
// closes back to the first dot, the picture fills with colour and its word appears.
//
//   art "punkte" set: { id, art: "punkte", titel, niveau, anweisung, folge: [words], bild: "haus" }
import bilderDaten from "./bilder.json" with { type: "json" };
import { seededShuffle } from "./sets.js";

export const BILDER = bilderDaten.bilder;
export const bildVon = (id) => BILDER.find((b) => b.id === id) ?? null;

/** Pictures with at least `k` points. */
export const bilderFuer = (k, bilder = BILDER) => bilder.filter((b) => b.punkte.length >= k);

/** A picture for a sequence: of the ones that fit, one by seed (never one in `ausser`, unless
 *  nothing else fits). */
export function waehleBild(k, seed, ausser = new Set(), bilder = BILDER) {
  const fit = bilderFuer(k, bilder);
  if (!fit.length) return null;
  const frei = fit.filter((b) => !ausser.has(b.id));
  return seededShuffle(frei.length ? frei : fit, seed)[0];
}

/** The k outline indexes that carry words: spread evenly by LENGTH along the outline (so a
 *  heart's tight curves do not collect all the dots), the first one is point 0, the order is the
 *  outline's. Without `punkte`: spread by index. */
export function wortIndizes(n, k, punkte = null) {
  if (!punkte || k >= n) return Array.from({ length: k }, (_, i) => Math.floor((i * n) / k));
  const cum = [0];
  for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(punkte[i % n][0] - punkte[i - 1][0], punkte[i % n][1] - punkte[i - 1][1]));
  const L = cum[n];
  const out = [0];
  for (let i = 1; i < k; i++) {
    const ziel = (i * L) / k;
    const von = out[i - 1] + 1;
    const bis = n - (k - i); // leave a point for every dot still to come
    let best = von;
    for (let j = von; j <= bis; j++) if (Math.abs(cum[j] - ziel) < Math.abs(cum[best] - ziel)) best = j;
    out.push(best);
  }
  return out;
}

/** The outline points of step i: from word dot i to word dot i+1 (the last one back to the
 *  first), through every point between. Returns [[x, y], ...] including both ends. */
export function segment(bild, indizes, i) {
  const n = bild.punkte.length;
  const von = indizes[i];
  const bis = indizes[(i + 1) % indizes.length];
  const out = [];
  let p = von;
  for (let guard = 0; guard <= n; guard++) {
    out.push(bild.punkte[p]);
    if (p === bis && guard > 0) break;
    p = (p + 1) % n;
    if (indizes.length === 1 && p === von) break;
  }
  return out;
}

/** The right move? `naechster` = how many dots are connected so far, `gewaehlt` = the word
 *  index the student picked. */
export const istRichtig = (folge, naechster, gewaehlt) => gewaehlt === naechster && naechster < folge.length;

/* ---------------------------------------------------------- label placing ---- */
const RING = [13, 18, 25, 33, 43, 55, 70, 90];

/** Box of a label: width from the character count (a safe estimate, not a measurement). */
export const labelBox = (text, schrift) => ({ w: Math.ceil(String(text).length * schrift * 0.58 + 10), h: Math.ceil(schrift * 1.4) });

/** Does the outline edge [x1,y1,x2,y2] run through the box? (sampled every 3 px) */
const kanteInBox = (e, b) => {
  const len = Math.hypot(e[2] - e[0], e[3] - e[1]);
  const n = Math.max(1, Math.ceil(len / 3));
  for (let i = 0; i <= n; i++) {
    const x = e[0] + ((e[2] - e[0]) * i) / n;
    const y = e[1] + ((e[3] - e[1]) * i) / n;
    if (x > b.x - 2 && x < b.x + b.w + 2 && y > b.y - 2 && y < b.y + b.h + 2) return true;
  }
  return false;
};

const schneidet = (a, b, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

/**
 * Puts every word beside its dot so that no two labels overlap, no label covers a dot and
 * every label stays inside the board. Greedy, dots in order; for each dot the directions are
 * tried outward first (away from the picture's centre), on growing rings.
 * @returns {{ x: number, y: number, w: number, h: number, ankerX: number }[] | null}  null = no room
 */
export function platziere(dots, o) {
  const mitte = o.mitte ?? { x: o.breite / 2, y: o.hoehe / 2 };
  const dist = (d) => Math.hypot(d.x - mitte.x, d.y - mitte.y);
  const ordnungen = [
    dots.map((_, i) => i),
    dots.map((_, i) => i).reverse(),
    dots.map((_, i) => i).sort((a, b) => dist(dots[b]) - dist(dots[a])),
    dots.map((_, i) => i).sort((a, b) => dist(dots[a]) - dist(dots[b])),
  ];
  for (const ordnung of ordnungen) {
    const r = platziereIn(dots, ordnung, { ...o, mitte });
    if (r) return r;
  }
  return null;
}

function platziereIn(dots, ordnung, { breite, hoehe, schrift, mitte, punktR = 13, kanten = [] }) {
  const placed = new Array(dots.length);
  const gesetzt = [];
  const kreise = dots.map((d) => ({ x: d.x - punktR, y: d.y - punktR, w: punktR * 2, h: punktR * 2 }));
  const rand = 2;
  for (const i of ordnung) {
    const d = dots[i];
    const { w, h } = labelBox(d.text, schrift);
    const aussen = Math.atan2(d.y - mitte.y, d.x - mitte.x);
    const winkel = [0, 1, -1, 2, -2, 3, -3, 4, 5, -5, 6, -6, 7, -7, 8].map((k) => aussen + (k * Math.PI) / 8);
    let box = null;
    outer: for (const ring of RING) {
      for (const a of winkel) {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const cx = d.x + c * (ring + (w / 2) * Math.abs(c));
        const cy = d.y + s * (ring + (h / 2) * Math.abs(s));
        const b = { x: cx - w / 2, y: cy - h / 2, w, h };
        if (b.x < rand || b.y < rand || b.x + b.w > breite - rand || b.y + b.h > hoehe - rand) continue;
        if (gesetzt.some((p) => schneidet(b, p, 3))) continue;
        if (kreise.some((k) => schneidet(b, k))) continue;
        if (kanten.some((e) => kanteInBox(e, b))) continue;
        box = b;
        break outer;
      }
    }
    if (!box) return null;
    placed[i] = box;
    gesetzt.push(box);
  }
  return placed.map((b) => ({ ...b, ankerX: b.x + b.w / 2 }));
}

/** The board's geometry for a picture at a given width: dots in px, the picture's box. */
export function brettMasse(breite, faktor = 1) {
  const rand = Math.round(Math.min(64, breite * 0.17));
  const seite = breite - rand * 2;
  const hoehe = Math.round(breite * faktor);
  return { breite, hoehe, seite, rand, oy: Math.round((hoehe - seite) / 2), scale: seite / 100 };
}

/**
 * The first (picture, font size) that places every label at this width, or null.
 * Fonts from 16 down to 12 px.
 */
export function layoutFuer(set, bilder, breite, startBild = null) {
  // first try labels that stay clear of the picture's outline; if the sequence is too dense, allow them over it
  return layoutPass(set, bilder, breite, startBild, true) ?? layoutPass(set, bilder, breite, startBild, false);
}

function layoutPass(set, bilder, breite, startBild, mitKanten) {
  const k = set.folge.length;
  const kandidaten = [...(startBild ? [startBild] : []), ...bilderFuer(k, bilder).filter((b) => b !== startBild)];
  for (const bild of kandidaten) {
    const idx = wortIndizes(bild.punkte.length, k, bild.punkte);
    for (const schrift of [16, 15, 14, 13, 12]) {
      // a taller board (more room above and below the picture) before a smaller font
      for (const faktor of [1, 1.2, 1.4]) {
        const m = brettMasse(breite, faktor);
        const dots = idx.map((n, i) => ({ x: m.rand + bild.punkte[n][0] * m.scale, y: m.oy + bild.punkte[n][1] * m.scale, text: set.folge[i] }));
        const kanten = mitKanten ? bild.punkte.map((p, i) => { const q = bild.punkte[(i + 1) % bild.punkte.length]; return [m.rand + p[0] * m.scale, m.oy + p[1] * m.scale, m.rand + q[0] * m.scale, m.oy + q[1] * m.scale]; }) : [];
        const boxes = platziere(dots, { breite: m.breite, hoehe: m.hoehe, schrift, mitte: { x: m.breite / 2, y: m.hoehe / 2 }, kanten });
        if (boxes) return { bild, idx, dots, boxes, schrift, masse: m, kantenFrei: mitKanten };
      }
    }
  }
  return null;
}

/* -------------------------------------------------------------- sequences ---- */

/**
 * One round of a dots pack.
 *   pack.folge = id of a fixed sequence in `folgen` (numbers, weekdays …): the same words,
 *     a different picture each round;
 *   pack.folge = "saetze": a sentence from the pool, its words in order.
 * `texte` = { titel, anweisung } of the pack (UI text, translated by the page) for sentences.
 * @returns {{ set: object|null, benutzt: string[] }}
 */
export function rundePunkte(pack, { folgen, saetzePool = [] }, { seed, niveau, ausser = new Set(), texte = {} }) {
  if (pack.folge === "saetze") {
    const s = seededShuffle(saetzePool.filter((x) => (!niveau || x.niveau === niveau) && !ausser.has(x.key)), seed)[0];
    if (!s) return { set: null, benutzt: [] };
    const bild = waehleBild(s.woerter.length, `${seed}|bild`);
    if (!bild) return { set: null, benutzt: [] };
    return { set: { id: `satz-${seed}`.replace(/[^A-Za-z0-9_-]/g, "-"), art: "punkte", titel: texte.titel ?? "", niveau: s.niveau, anweisung: texte.anweisung ?? "", folge: s.woerter, bild: bild.id }, benutzt: [s.key] };
  }
  const f = folgen.find((x) => x.id === pack.folge);
  if (!f) return { set: null, benutzt: [] };
  const bild = waehleBild(f.woerter.length, `${seed}|bild`, new Set([...ausser].filter((k) => k.startsWith(`${f.id}:`)).map((k) => k.split(":")[1])));
  if (!bild) return { set: null, benutzt: [] };
  return { set: { id: `${f.id}-${seed}`.replace(/[^A-Za-z0-9_-]/g, "-"), art: "punkte", titel: f.titel, niveau: f.niveau ?? "", anweisung: f.anweisung ?? "", folge: f.woerter, bild: bild.id }, benutzt: [`${f.id}:${bild.id}`] };
}

/* ------------------------------------------------------------------ print ---- */
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The dots sheet: the dots with their words (no lines, no numbers) on a square board, name
 *  and date, and the key on a second page (order, plus the finished picture). `T.bildWort(id)`
 *  names the picture in the course language, `T.lang` is the course's language code. */
export function punkteDruckHtml(set, kopf, T, breite = 600) {
  const bild = bildVon(set.bild) ?? waehleBild(set.folge.length, set.id);
  const lay = bild ? layoutFuer(set, [bild], breite, bild) : null;
  const lang = esc(T.lang ?? "");
  if (!bild || !lay) return `<article class="ab-sheet vbd" lang="${lang}">${kopf(set.titel, false)}<p class="ab-hint">${esc(T.hinweisPunkte ?? "")}</p></article>`;
  const { dots, boxes, schrift, masse } = lay;
  const wort = T.bildWort?.(bild.id) ?? "";
  const punkte = dots.map((d, i) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="7" fill="#fff" stroke="#000" stroke-width="2.5"/><text x="${boxes[i].ankerX.toFixed(1)}" y="${(boxes[i].y + boxes[i].h * 0.72).toFixed(1)}" text-anchor="middle" font-size="${schrift}" font-family="inherit">${esc(set.folge[i])}</text>`).join("");
  const umriss = bild.punkte.map((p) => `${(masse.rand + p[0] * masse.scale).toFixed(1)},${(masse.oy + p[1] * masse.scale).toFixed(1)}`).join(" ");
  const schluessel = set.folge.map((w) => `<li>${esc(w)}</li>`).join("");
  return `
  <article class="ab-sheet vbd" lang="${lang}">
    ${kopf(set.titel || T.punkteTitel, false)}
    <p class="ab-hint">${esc(set.anweisung || T.hinweisPunkte)}</p>
    <svg class="vbd-punkte" viewBox="0 0 ${masse.breite} ${masse.hoehe}" role="img" aria-label="${esc(set.titel)}">${punkte}</svg>
    <footer class="ab-foot">${esc(T.fuss)}</footer>
  </article>
  <article class="ab-sheet ab-key vbd" lang="${lang}" aria-label="${esc(T.loesungen)}">
    ${kopf(`${set.titel || T.punkteTitel} · ${T.loesungen}`, true)}
    <svg class="vbd-punkte vbd-punkte--klein" viewBox="0 0 ${masse.breite} ${masse.hoehe}" role="img" aria-label="${esc(wort)}"><polygon points="${umriss}" fill="#fff4d1" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>${dots.map((d, i) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="9" fill="#000"/><text x="${d.x.toFixed(1)}" y="${(d.y + 4).toFixed(1)}" text-anchor="middle" font-size="11" fill="#fff">${i + 1}</text>`).join("")}</svg>
    <p class="ab-hint">${esc(wort)}</p>
    <section class="ab-sec"><ol class="ab-keylist ab-keylist--cols">${schluessel}</ol></section>
  </article>`;
}
