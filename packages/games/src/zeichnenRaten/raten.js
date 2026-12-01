// Draw and guess: judging a typed guess and the points (port of deutschacademy
// src/lib/zeichnenRaten/raten.js). Pure, no DOM. The teacher's tab judges, never the phones.
//
// Upstream knows German: der/die/das earn an article bonus, ein/eine are no claim. Here the
// course's word file says which words in front of a noun are articles (`sprache.artikel`:
// { "el": "m", "la": "f" }; English has none, so there is no bonus there) and which are filler
// that count for nothing (`sprache.fueller`: "a", "the", "to", "un", "une" …).

export const PUNKTE = {
  basisMin: 40, // a right guess at the very end of the round
  basisMax: 100, // a right guess at once
  artikelBonus: 30, // the right article with the first right guess
  artikelSpaeter: 15, // half: after "Which article?" on a wrong article
  zeichnerJeLoeser: 15, // the drawer, per phone that solved it
  zeichnerRufen: 50, // mode "shout": the drawer, once, when the class got it
  rufenName: 60, // mode "shout": the learner the teacher tapped
};

/** Lower case, accents folded (ñ and ç too: a phone without them still counts), single-spaced. */
export function norm(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[’`´]/g, "'")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss").replace(/œ/g, "oe").replace(/æ/g, "ae")
    .replace(/[.,!?;:"„“”«»¿¡()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The course's article lists, normalised; elided ones ("l'") are matched without a space. */
function listen(sprache = {}) {
  const art = Object.keys(sprache.artikel ?? {}).map(norm);
  const fill = (sprache.fueller ?? []).map(norm);
  const all = [...art.map((a) => ({ a, art: true })), ...fill.map((a) => ({ a, art: false }))].sort((x, y) => y.a.length - x.a.length);
  return all;
}

/**
 * "el perro" → { artikel: "el", rest: "perro" }; "un perro" → { artikel: "", rest: "perro",
 * unbestimmt: true }; "l'arbre" → { artikel: "l'", rest: "arbre" }. Several fillers in a row
 * ("to the") go as well.
 */
export function artikelAbspalten(text, sprache = {}) {
  let n = norm(text);
  let artikel = "", unbestimmt = false;
  const liste = listen(sprache);
  for (let k = 0; k < 3; k++) {
    const hit = liste.find(({ a }) => (a.endsWith("'") ? n.startsWith(a) && n.length > a.length : n.startsWith(a + " ")));
    if (!hit) break;
    n = n.slice(hit.a.length).trim();
    if (hit.art && !artikel) artikel = hit.a;
    else if (!hit.art) unbestimmt = true;
  }
  return { artikel, rest: n.replace(/'/g, ""), unbestimmt: unbestimmt && !artikel };
}

/** Edit distance (insert, delete, substitute; an adjacent swap counts as one). */
export function abstand(a, b) {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > 3) return Math.abs(n - m);
  const d = Array.from({ length: n + 1 }, (_, i) => [i, ...Array(m).fill(0)]);
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[n][m];
}

/**
 * pruefe(guess, wort, sprache) → "richtig_mit_artikel" | "richtig" | "falscher_artikel" | "fast" | "falsch"
 * wort: { lemma: "perro", artikel: "el" | "" (verbs, English), plural?: "perros" }.
 *  - the word alone solves the round ("richtig"); with the right article it earns the bonus;
 *  - with a wrong article: "falscher_artikel" (solves, the phone asks "Which article?");
 *  - a filler ("un", "a", "to") in front is no article claim: "richtig";
 *  - a plural or the last part of a compound is NOT right: "fast";
 *  - "fast" = edit distance 1 (2 for words of 8+ letters).
 */
export function pruefe(guess, wort, sprache = {}) {
  const g = artikelAbspalten(guess, sprache);
  const lemma = artikelAbspalten(wort.lemma, sprache).rest;
  if (!g.rest || !lemma) return "falsch";
  if (g.rest === lemma) {
    if (!wort.artikel || g.unbestimmt || !g.artikel) return "richtig";
    return g.artikel === norm(wort.artikel) ? "richtig_mit_artikel" : "falscher_artikel";
  }
  const plural = wort.plural ? artikelAbspalten(wort.plural, sprache).rest : "";
  if (plural && plural !== lemma && g.rest === plural) return "fast";
  if (g.rest.length >= 3 && lemma.length > g.rest.length + 2 && (lemma.endsWith(g.rest) || lemma.startsWith(g.rest + " "))) return "fast";
  const max = lemma.length >= 8 ? 2 : 1;
  if (g.rest.length >= 3 && abstand(g.rest, lemma) <= max) return "fast";
  return "falsch";
}

/** Solved? (a wrong article still solves the round) */
export const geloest = (art) => art === "richtig_mit_artikel" || art === "richtig" || art === "falscher_artikel";

/**
 * Points for a first right guess: faster = more. rest/gesamt: time left of the round.
 * Returns { basis, bonus, summe }; a wrong article has no bonus yet (later: `artikelNachtrag`).
 */
export function punkteFuer(art, rest, gesamt) {
  if (!geloest(art)) return { basis: 0, bonus: 0, summe: 0 };
  const f = gesamt > 0 ? Math.max(0, Math.min(1, rest / gesamt)) : 0;
  const basis = Math.round(PUNKTE.basisMin + (PUNKTE.basisMax - PUNKTE.basisMin) * f);
  const bonus = art === "richtig_mit_artikel" ? PUNKTE.artikelBonus : 0;
  return { basis, bonus, summe: basis + bonus };
}

/** The phone's answer to "Which article?": half the bonus when it is right, else 0. */
export const artikelNachtrag = (gewaehlt, wort) => (wort.artikel && norm(gewaehlt) === norm(wort.artikel) ? PUNKTE.artikelSpaeter : 0);

/** The drawer's points for a round: per solver, in mode "shout" a flat sum when the class got it. */
export function zeichnerPunkte(modus, loeser) {
  if (modus === "rufen") return loeser > 0 ? PUNKTE.zeichnerRufen : 0;
  return loeser * PUNKTE.zeichnerJeLoeser;
}

/** Hint after half the time: the first letter; in the last quarter the article. */
export function hinweisFuer(rest, gesamt, wort) {
  const f = gesamt > 0 ? rest / gesamt : 1;
  return {
    buchstabe: f <= 0.5 ? [...String(wort.lemma)][0] ?? "" : "",
    artikel: f <= 0.25 && wort.artikel ? wort.artikel : "",
  };
}

/** The blank lengths of a word: letters per part ("ice cream" → [3, 5]), at most 3 parts. */
export function laengeVon(lemma) {
  return String(lemma).split(/\s+/).filter(Boolean).map((p) => [...p].length).slice(0, 3);
}
