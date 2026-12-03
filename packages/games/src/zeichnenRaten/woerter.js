// Draw and guess: the word pool (port of deutschacademy src/lib/zeichnenRaten/woerter.js).
// Upstream takes lexicon ids; here every course brings its own pool, chosen by hand (drawable in
// 60 seconds), grouped by word field, in src/data/zeichnen-raten.json:
//
//   { "sprache": { "artikel": { "el": "m", "la": "f" }, "fueller": ["un", "una"], "tasten": ["ñ"] },
//     "beispiel": "el perro\nla luna\nnadar",
//     "gruppen": { "animals": [["perro", "el", "perros", "dog"], …], …, "actions": [["nadar", "", "", "to swim"]] } }
//
// One entry = [word, article ("" for verbs and in English), plural ("" if none), English gloss
// ("" in the English course)]. Group names are UI text (zr.g.<id>). Own words (one per line,
// with article) can be added by the teacher. Pure.

export const GRUPPEN_IDS = ["animals", "food", "home", "clothes", "nature", "town", "actions"];

/** The groups of a word file: [{ id, eintraege }]. */
export function gruppenVon(data) {
  return Object.entries(data?.gruppen ?? {}).map(([id, list]) => ({
    id,
    eintraege: (Array.isArray(list) ? list : []).map((e, i) => eintrag(e, id, i)).filter(Boolean),
  }));
}

/** A pool entry from a file row: { id, lemma, artikel, plural, en, gruppe, pos }. */
export function eintrag(row, gruppe = "", i = 0) {
  if (!Array.isArray(row) || typeof row[0] !== "string" || !row[0].trim()) return null;
  const [lemma, artikel = "", plural = "", en = ""] = row;
  return { id: `${gruppe}-${i}`, lemma: lemma.trim(), artikel: artikel || "", plural: plural || "", en: en || "", gruppe, pos: gruppe === "actions" ? "verb" : "noun" };
}

/** Every pool entry (all groups), duplicates (same word) removed. */
export function alle(data) {
  const seen = new Set();
  const out = [];
  for (const g of gruppenVon(data)) for (const e of g.eintraege) {
    const k = `${e.artikel}|${e.lemma}`.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out;
}

/** The pool for a game: groups (ids, [] = all), plus own words. */
export function poolFuer(data, { gruppen = [], eigene = [] } = {}) {
  const gr = new Set(gruppen);
  const base = alle(data).filter((e) => gr.size === 0 || gr.has(e.gruppe));
  return [...eigene, ...base];
}

/**
 * Own words: one per line, "el perro" / "nadar" → { lemma, artikel }. The article is one of the
 * course's (sprache.artikel); elided ones ("l'arbre") are split too. Lines without an article
 * are verbs or names. At most 60 lines, 40 characters each.
 */
export function parseEigene(text, sprache = {}) {
  const arts = Object.keys(sprache.artikel ?? {}).sort((a, b) => b.length - a.length);
  const out = [];
  for (const line of String(text ?? "").split(/\r?\n/).slice(0, 60)) {
    const l = line.replace(/\s+/g, " ").replace(/’/g, "'").trim().slice(0, 40);
    if (!l) continue;
    const low = l.toLowerCase();
    const a = arts.find((x) => (x.endsWith("'") ? low.startsWith(x) && l.length > x.length : low.startsWith(x + " ")));
    const lemma = a ? l.slice(a.length).trim() : l;
    if (!lemma) continue;
    out.push({ id: "own-" + out.length, lemma, artikel: a ?? "", plural: "", en: "", gruppe: "own", pos: a ? "noun" : "verb" });
  }
  return out;
}

/** Fisher–Yates, returns a new array. */
export function mischen(list, rnd = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Three words to choose from, not used yet in this game; fewer than 3 left → fill from used. */
export function dreiWoerter(poolList, benutzt = new Set(), rnd = Math.random) {
  const frei = mischen(poolList.filter((e) => !benutzt.has(e.id)), rnd);
  const out = frei.slice(0, 3);
  if (out.length < 3) {
    for (const e of mischen(poolList.filter((x) => !out.includes(x)), rnd)) { if (out.length >= 3) break; out.push(e); }
  }
  return out;
}

/** What goes over the channel for one word. */
export const fuerKanal = (e) => ({ wort: e.lemma, artikel: e.artikel, en: e.en });

/** The word with its article as it is shown: "el perro", "l'arbre", "dog". */
export function mitArtikel(artikel, lemma) {
  if (!artikel) return lemma;
  return /['’]$/.test(artikel) ? `${artikel}${lemma}` : `${artikel} ${lemma}`;
}

/** Problems in a word file (the build stops on them): unknown articles, too few words, long words. */
export function checkData(data) {
  const out = [];
  const arts = new Set(Object.keys(data?.sprache?.artikel ?? {}));
  const groups = gruppenVon(data);
  if (!groups.length) out.push("no gruppen");
  for (const g of groups) {
    if (!GRUPPEN_IDS.includes(g.id)) out.push(`unknown group ${g.id} (zr.g.* keys: ${GRUPPEN_IDS.join(", ")})`);
    if (g.eintraege.length < 3) out.push(`group ${g.id}: fewer than 3 words`);
    for (const e of g.eintraege) {
      if (e.artikel && !arts.has(e.artikel)) out.push(`${g.id}: "${e.lemma}" has the article "${e.artikel}", not in sprache.artikel`);
      if (arts.size && g.id !== "actions" && !e.artikel) out.push(`${g.id}: "${e.lemma}" has no article`);
      if (e.lemma.length > 40) out.push(`${g.id}: "${e.lemma}" is longer than 40 characters`);
    }
  }
  if (alle(data).length < 30) out.push("fewer than 30 words in all");
  return out;
}
