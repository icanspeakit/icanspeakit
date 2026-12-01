// „Vokabeln vom Foto“, between step 1 and 2: a screenshot of the whole screen → only the word list.
//
// Teachers who cannot clip a screenshot upload the whole screen (Edgar 2026-11-18): browser
// tabs, the address and bookmarks bar, the reader's menu, the taskbar. The OCR reads all of it
// and „Edupool“, „Projects“, „GitHub“ became cards. This file keeps the lines of the word list
// and hands the rest back separately, so the page can still offer them („Trotzdem hinzufügen“).
// Rules only, no model: the same picture always gives the same list.
//
// Careful on purpose – a real word list must lose nothing:
//   1. Nothing happens unless the picture looks like a screenshot (a web address, a file name,
//      a clock, a page counter, a menu bar …). A photo of a book page passes untouched.
//   2. Rows that read as vocab entries are grouped by their vertical distance. A group stays when
//      it clearly is a list (three rows with article, plural, „sich“, „an|rufen“ or a word our
//      lexicon knows), or when it is short but stands in the same column as such a list.
//   3. At the edge of a kept group, rows go only when they are no clear entry AND look like a
//      bar: many items side by side, an address, or a gap to the list.
//   4. Without positions (text from a PDF or Word file) nothing is filtered.
import { parseEntry } from "./parse.js";

const ADRESSE = /(https?:|www\.|\b[\w-]{2,}\.(com|de|org|net|io|at|ch|eu|app|edu|info)\b)/i;
const DATEI = /\.(pdf|docx?|pptx?|xlsx?|png|jpe?g|epub)\b/i;
const UHR = /^\d{1,2}:\d{2}(\s?(AM|PM|Uhr))?$/i;
const DATUM = /^\d{1,2}\.\d{1,2}\.\d{2,4}$/;
const ZAEHLER = /^(seite\s+)?\d{1,4}\s*(\/|von|of)\s*\d{1,4}$/i;
const ZOOM = /^\d{2,3}\s?%$/;
const MENUE = /^(datei|bearbeiten|ansicht|anzeige|einfügen|format|extras|fenster|hilfe|chronik|verlauf|lesezeichen|file|edit|view|insert|tools|window|help|history|bookmarks|tabs?)$/i;

const istLeiste = (text) => ADRESSE.test(text) || DATEI.test(text) || UHR.test(text) || DATUM.test(text) || ZAEHLER.test(text) || ZOOM.test(text);
const median = (list) => {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Does the text on the picture look like a screen, not like a page? */
export function siehtNachBildschirmAus(lines) {
  const texte = lines.map((l) => String(l?.text ?? "").trim()).filter(Boolean);
  if (texte.some((t) => ADRESSE.test(t) || DATEI.test(t))) return true;
  const menue = texte.reduce((n, t) => n + t.split(/\s+/).filter((w) => MENUE.test(w)).length, 0);
  const klein = texte.filter((t) => UHR.test(t) || DATUM.test(t) || ZAEHLER.test(t) || ZOOM.test(t)).length;
  return menue >= 3 || klein >= 2 || (menue >= 2 && klein >= 1);
}

/**
 * @param {{ text: string, box?: { x: number, y: number, h: number } }[]} lines  one photo's OCR lines
 * @param {(entry: object) => boolean} [isKnown]  true when the lexicon knows the entry
 * @returns {{ lines: object[], rand: object[] }} the list's lines (order kept) and the ones left out
 */
export function nurWortliste(lines, isKnown = () => false) {
  const alle = lines.filter((l) => l?.text?.trim());
  const nichts = { lines, rand: [] };
  if (alle.length < 6 || !alle.every((l) => l.box) || !siehtNachBildschirmAus(alle)) return nichts;

  // Rows: lines on the same height, left to right (as parse.js toRows).
  const rows = [];
  for (const line of [...alle].sort((a, b) => a.box.y - b.box.y)) {
    const row = rows.find((r) => Math.abs(r.y - line.box.y) < Math.max(r.h, line.box.h) * 0.5);
    if (row) row.cells.push(line); else rows.push({ y: line.box.y, h: line.box.h, cells: [line] });
  }
  for (const r of rows) {
    r.cells.sort((a, b) => a.box.x - b.box.x);
    r.entries = r.cells.map((c) => (istLeiste(c.text.trim()) ? null : parseEntry(c.text)));
    // Clear vocab: what a course book prints with a headword, or a word of ours.
    r.klar = r.cells.filter((c, i) => {
      const e = r.entries[i];
      return e && (e.article || e.plural || e.separable || e.reflexive || isKnown(e));
    });
    // A bar: an address, a clock, a menu – unless a clear entry stands on the same height.
    const menue = r.cells.filter((c) => MENUE.test(c.text.trim())).length >= 2;
    r.leisten = r.cells.filter((c) => istLeiste(c.text.trim()) || (menue && MENUE.test(c.text.trim())));
    r.leiste = !r.klar.length && r.leisten.length > 0;
  }
  const hMed = median(alle.map((l) => l.box.h)) || 1;
  const eintraege = rows.filter((r) => r.entries.some(Boolean) && !r.leiste);
  if (eintraege.length < 4) return nichts;
  // The page's line pitch: the usual distance between two entry rows.
  const abstaende = eintraege.slice(1).map((r, i) => r.y - eintraege[i].y);
  const d = Math.max(median(abstaende), hMed * 1.1);

  // Groups of entry rows, split where the distance is far more than a line.
  const gruppen = [];
  for (const r of eintraege) {
    const g = gruppen[gruppen.length - 1];
    if (g && r.y - g[g.length - 1].y <= d * 3.5) g.push(r); else gruppen.push([r]);
  }
  const klarIn = (g) => g.filter((r) => r.klar.length).length;
  const haupt = gruppen.filter((g) => klarIn(g) >= 3 && klarIn(g) >= g.length * 0.25);
  if (!haupt.length) return nichts;
  // Columns of the list: where its clear entries start.
  const spalten = haupt.flatMap((g) => g.flatMap((r) => r.klar.map((c) => c.box.x)));
  const inSpalte = (x) => spalten.some((s) => Math.abs(s - x) <= hMed * 1.5);
  const bleibt = gruppen.filter((g) => haupt.includes(g)
    // A short part of the list (two words under a heading): same column, mostly clear, no bar.
    || (klarIn(g) >= 1 && klarIn(g) >= g.length * 0.5 && g.every((r) => r.cells.length <= 4) && g.some((r) => r.klar.some((c) => inSpalte(c.box.x)))));

  // Edges of a kept group: a row that is no clear entry and looks like a bar goes.
  const baender = bleibt.map((g) => {
    const rest = [...g];
    const weg = (r, nachbar) => !r.klar.length && (r.cells.length >= 5 || !nachbar || Math.abs(nachbar.y - r.y) > d * 1.8 || !r.cells.some((c) => inSpalte(c.box.x)));
    while (rest.length > 1 && weg(rest[0], rest[1])) rest.shift();
    while (rest.length > 1 && weg(rest[rest.length - 1], rest[rest.length - 2])) rest.pop();
    return { oben: rest[0].y - rest[0].h * 0.6, unten: rest[rest.length - 1].y + rest[rest.length - 1].h * 0.6 };
  });
  const imBand = (l) => baender.some((b) => l.box.y >= b.oben && l.box.y <= b.unten);

  // A column left of the list that only a few rows have (a reader's side bar): not the list's
  // translation column, which stands on most rows.
  const links = Math.min(...spalten) - hMed * 4;
  const bandRows = rows.filter((r) => imBand(r.cells[0]));
  const mitLinks = bandRows.filter((r) => r.cells.some((c) => c.box.x < links)).length;
  const seitenleiste = mitLinks > 0 && mitLinks < bandRows.length * 0.35;

  const leisten = new Set(rows.flatMap((r) => (r.leiste ? r.cells : r.leisten)));
  const drin = (l) => imBand(l) && !leisten.has(l) && !(seitenleiste && l.box.x < links);
  const kept = alle.filter(drin);
  if (kept.length === alle.length) return nichts;
  return { lines: kept, rand: alle.filter((l) => !drin(l)) };
}
