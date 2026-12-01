// Connect: the pools the generators in sets.js draw from, built at build time (the course
// page's frontmatter) from data the course already has, plus its own word lists. Pure: the
// caller hands the data in, nothing is imported here that needs Vite (port of deutschacademy
// src/lib/verbinden/quellen.js; the lexicon-based sources there are German-only).
//
//   grammatik   the free `match` exercises of the course's grammar topics (src/data/grammatik/*.json;
//               paid ones carry no pairs and are skipped)
//   saetze      the sentences of the topics' `build` exercises (words in order) for Connect the dots
//   gegenteile  the hand-written list in the course's src/data/verbinden.json (each word once)
//
// What is left out, and counted: see `auslassungen`. A pool item is only here when the
// generator can be SURE about it.

/** Sentences of an exercise hint that tell the learner how to work the old widget (tap,
 *  click, match …) are dropped; only the grammar hint after them is kept. The hints are
 *  English UI text in every course. */
export function hinweis(hint) {
  const teile = String(hint ?? "").match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) ?? [];
  const bleibt = teile
    .map((s) => s.trim())
    .filter((s) => s && !/^(Tap|Click|Choose|Pick|Select|Drag|Match|Connect|Find the pairs|Read (the|each|it)|First )/i.test(s));
  return bleibt.join(" ").slice(0, 200);
}

/**
 * @param {{ themen: object[], gegenteile?: object[] }} daten
 *   themen = the parsed src/data/grammatik/*.json of the course
 *   gegenteile = verbinden.json → gegenteile: [{ a, b, niveau, gruppe? }]
 */
export function baueQuellen({ themen, gegenteile = [] }) {
  const aus = { grammatik: { paid: 0, zuKurz: 0 }, saetze: { form: 0, doppelt: 0, laenge: 0 } };

  /* ------------------------------------------------------------ grammatik ---- */
  const grammatik = [];
  for (const j of themen) {
    (j.exercises ?? []).forEach((e, i) => {
      if (e.type !== "match") return;
      if (!Array.isArray(e.pairs)) {
        aus.grammatik.paid++;
        return;
      }
      const paare = e.pairs.filter((p) => p?.q && p?.a).map((p) => ({ q: String(p.q), a: String(p.a), why: p.why ? String(p.why) : "" }));
      if (paare.length < 4) {
        aus.grammatik.zuKurz++;
        return;
      }
      grammatik.push({ key: `${j.id}#${i}`, thema: j.id, name: j.name ?? j.id, niveau: j.level ?? "", titel: e.title ?? "", hint: hinweis(e.hint), paare });
    });
  }

  /* --------------------------------------------------------------- saetze ---- */
  // Sentences of the `build` exercises for Connect the dots: 4 to 12 words, punctuation
  // tokens dropped, no word twice (a repeated word could not tell its two dots apart), no
  // word group with a space in it.
  const saetze = [];
  for (const j of themen) {
    (j.exercises ?? []).forEach((e, i) => {
      if (e.type !== "build" || !Array.isArray(e.sentences)) return;
      for (const sn of e.sentences) {
        const w = (sn.correct ?? []).map((x) => String(x).trim()).filter((x) => x && !/^[.,!?;:¿¡]+$/.test(x));
        if (w.length < 4 || w.length > 12) {
          aus.saetze.laenge++;
          continue;
        }
        if (w.some((x) => /\s/.test(x) || x.length > 24)) {
          aus.saetze.form++;
          continue;
        }
        if (new Set(w.map((x) => x.toLocaleLowerCase())).size < w.length) {
          aus.saetze.doppelt++;
          continue;
        }
        saetze.push({ key: `${j.id}#${i}/${sn.id ?? w[0]}`, thema: j.id, name: j.name ?? j.id, niveau: j.level ?? "", woerter: w });
      }
    });
  }

  /* ----------------------------------------------------------- gegenteile ---- */
  // Hand-written, so nothing to filter by form; `gruppe` keeps pairs that could cross
  // (easy/difficult – light/heavy) out of the same round.
  const gegenteil = gegenteile
    .filter((p) => p?.a && p?.b && p?.niveau)
    .map((p, i) => ({ key: `g:${i}:${p.a}`, a: String(p.a), b: String(p.b), niveau: p.niveau, ...(p.gruppe ? { gruppe: p.gruppe } : {}) }));

  return { grammatik, saetze, gegenteile: gegenteil, auslassungen: aus };
}

/** Problems of a course's verbinden.json, as lines ("" = fine): the page throws on them, so a
 *  broken file stops the build instead of a broken game. */
export function pruefeKursDaten(d, bildIds) {
  const out = [];
  const str = (v) => typeof v === "string" && v.trim().length > 0;
  for (const k of ["mascot", "sprache"]) if (!str(d?.[k])) out.push(`${k}: missing`);
  for (const id of bildIds) if (!str(d?.bilder?.[id])) out.push(`bilder.${id}: missing (the word for the picture)`);
  for (const [k, v] of Object.entries(d?.beispiele ?? {})) if (!str(v)) out.push(`beispiele.${k}: empty`);
  const g = d?.gegenteile ?? [];
  if (!Array.isArray(g) || g.length < 15) out.push("gegenteile: at least 15 pairs");
  const seen = new Map();
  for (const [i, p] of g.entries()) {
    if (!str(p?.a) || !str(p?.b)) out.push(`gegenteile[${i}]: a and b needed`);
    if (!["A1", "A2", "B1", "B2"].includes(p?.niveau)) out.push(`gegenteile[${i}].niveau: A1–B2`);
    for (const w of [p?.a, p?.b]) {
      const k = String(w ?? "").trim().toLocaleLowerCase();
      if (seen.has(k)) out.push(`gegenteile[${i}]: "${w}" is already in pair ${seen.get(k)} (each word once)`);
      else seen.set(k, i);
    }
  }
  for (const [i, f] of (d?.folgen ?? []).entries()) {
    if (!str(f?.id)) out.push(`folgen[${i}]: id needed`);
    if (!Array.isArray(f?.woerter) || f.woerter.length < 4 || f.woerter.length > 26) out.push(`folgen[${i}].woerter: 4 to 26 words`);
    else if (new Set(f.woerter.map((w) => String(w).toLocaleLowerCase())).size < f.woerter.length) out.push(`folgen[${i}].woerter: a word twice`);
  }
  return out;
}

/** Counts per source and level (for the report). */
export function poolStatistik(q) {
  const out = {};
  for (const k of ["grammatik", "saetze", "gegenteile"]) {
    const m = {};
    for (const x of q[k]) m[x.niveau] = (m[x.niveau] ?? 0) + 1;
    out[k] = { gesamt: q[k].length, niveau: m };
  }
  return out;
}
