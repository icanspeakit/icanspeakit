// Connect (port of deutschacademy /verbinden, src/lib/verbinden/sets.js): the set model, the
// check and the generators. Pure: no DOM, no storage, no Vite imports, so it runs in the
// browser, in an Astro frontmatter and in Node. The line engine is linien.js, the pools behind
// the generators are built in quellen.js from each course's data.
//
// ONE SHAPE for generated and teacher-made sets:
//
//   art "paare":
//     { id, art: "paare", titel, niveau, anweisung, mehrfach,
//       links:  [{ id, text }],          // the cards on one side, in the order shown
//       rechts: [{ id, text }],          // the cards on the other side, in the order shown
//       paare:  [{ l, r, warum? }] }     // card ids; `warum` = why this pair is right
//
//     MANY TO ONE: two left cards may point at the same right card (a/an ↔ nouns, el/la …).
//     The right card is there once, several lines may end on it, and the set says so with
//     `mehrfach: true` (the board then lets a right card take any number of lines; otherwise a
//     new line to a taken right card replaces the old one). One left card always has exactly
//     one right card.
//
//   art "punkte":
//     { id, art: "punkte", titel, niveau, anweisung, folge: ["one", "two", ...], bild? }
//     The words in the order the student connects them; `bild` names an outline in bilder.json
//     (punkte.js).
//
// Sets from a link or a code are UNTRUSTED: leseSet() rebuilds them from scratch, text only
// (marks and tags stripped), with the same limits as the builder.
//
// Upstream had a picture card kind (Bildkarten) and German-only packs (articles, Partizip II);
// the icanspeak courses play their grammar topics' match exercises and their own word lists
// (opposites), so those two generators are not ported (see the item report).

export const GRENZEN = {
  paareMin: 3,
  paareMax: 12,
  karteMax: 60,
  folgeMin: 4,
  folgeMax: 26,
  titelMax: 80,
  anweisungMax: 200,
};
export const NIVEAUS = ["A1", "A2", "B1", "B2", "C1", "C2"];
/** A generated round has 5 to 8 pairs; a short grammar exercise may give 4, never fewer. */
export const RUNDE = { min: 5, max: 8, kleinsteAusnahme: 4 };

/* ---------------------------------------------------------- randomness ---- */

/** A 32-bit hash of a string (FNV-1a): the seed of a shuffle. */
function hash(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32: the same numbers on every device. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new array with `list` in an order fixed by `seed` (any string): sheet and screen match. */
export function seededShuffle(list, seed) {
  const rnd = rng(hash(seed));
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ----------------------------------------------------------------- text ---- */

const unmark = (s) => String(s ?? "").replace(/<\/?u>/g, "");

/** Text only: tags and marks off, whitespace and control characters collapsed, length capped. */
export function sauber(s, max = GRENZEN.karteMax) {
  return unmark(String(s ?? ""))
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** What makes two cards "the same text": marks off, case and spaces folded. */
export const schluessel = (s) => unmark(String(s ?? "")).replace(/\s+/g, " ").trim().toLocaleLowerCase();

/* --------------------------------------------------------------- building ---- */

const inhalt = (c) => (typeof c === "string" ? { text: c } : c);
const kKey = (c) => schluessel(c.text);

/**
 * Builds a "paare" set from pairs of card texts.
 * - the same left card with two different right cards is ambiguous: both pairs are left out;
 * - the same left and right twice is one pair;
 * - the same right text on two pairs is ONE right card (many to one; `erlaubeMehrfach: false`
 *   refuses such a set);
 * - both columns are shuffled by `seed` (`linksFest`: the left column keeps the given order).
 * @returns {{ set: object|null, ausgelassen: number }} ausgelassen = pairs left out
 */
export function baueSet({ id, titel = "", niveau = "", anweisung = "", paare, seed = id, erlaubeMehrfach = true, linksFest = false, min = GRENZEN.paareMin, max = GRENZEN.paareMax, textMax = 400 }) {
  let ausgelassen = 0;
  const byL = new Map();
  for (const p of paare) {
    const l = inhalt(p.l);
    const r = inhalt(p.r);
    const lk = kKey(l);
    const rk = kKey(r);
    if (!schluessel(l.text) || !schluessel(r.text)) {
      ausgelassen++;
      continue;
    }
    if (!byL.has(lk)) byL.set(lk, []);
    byL.get(lk).push({ l, r, lk, rk, warum: p.warum });
  }
  const rows = [];
  for (const list of byL.values()) {
    if (new Set(list.map((x) => x.rk)).size > 1) {
      ausgelassen += list.length;
      continue;
    }
    ausgelassen += list.length - 1;
    rows.push(list[0]);
  }
  const perR = new Map();
  for (const x of rows) perR.set(x.rk, (perR.get(x.rk) ?? 0) + 1);
  const mehrfach = [...perR.values()].some((n) => n > 1);
  if (mehrfach && !erlaubeMehrfach) return { set: null, ausgelassen: ausgelassen + rows.length };
  if (rows.length < min) return { set: null, ausgelassen: ausgelassen + rows.length };
  const used = rows.length > max ? seededShuffle(rows, `${seed}|kuerzen`).slice(0, max) : rows;
  ausgelassen += rows.length - used.length;

  const lefts = linksFest ? used : seededShuffle(used, `${seed}|l`);
  const rightMap = new Map();
  for (const x of used) if (!rightMap.has(x.rk)) rightMap.set(x.rk, x.r);
  let rightKeys = seededShuffle([...rightMap.keys()], `${seed}|r`);
  // a shuffled column that lines up with the left one gives every answer away
  if (!mehrfach && rightKeys.length > 1 && lefts.every((x, i) => x.rk === rightKeys[i])) {
    rightKeys = [...rightKeys.slice(1), rightKeys[0]];
  }
  const rId = new Map(rightKeys.map((k, i) => [k, `r${i}`]));
  const set = {
    id,
    art: "paare",
    titel,
    niveau,
    anweisung,
    mehrfach,
    links: lefts.map((x, i) => ({ id: `l${i}`, text: String(x.l.text ?? "").slice(0, textMax) })),
    rechts: rightKeys.map((k, i) => ({ id: `r${i}`, text: String(rightMap.get(k).text ?? "").slice(0, textMax) })),
    paare: lefts.map((x, i) => ({ l: `l${i}`, r: rId.get(x.rk), ...(x.warum ? { warum: x.warum } : {}) })),
  };
  return { set, ausgelassen };
}

/* ------------------------------------------------------------------ check ---- */

/**
 * Checks the lines a student drew. `linien` = [{ l, r }] (card ids); a left card with two
 * lines counts its last one. A line is right when the pair exists. Open cards: every left
 * card needs a line and every right card at least one.
 * @returns {{ linien: {l,r,ok,warum?}[], richtig: number, falsch: number,
 *   offen: { links: string[], rechts: string[] }, vollstaendig: boolean, alleRichtig: boolean,
 *   fehlend: {l,r}[] }}
 */
export function checkPaare(set, linien) {
  const ziel = new Map(set.paare.map((p) => [p.l, p]));
  const rechtsIds = new Set(set.rechts.map((c) => c.id));
  const last = new Map();
  for (const li of linien ?? []) if (ziel.has(li?.l) && rechtsIds.has(li?.r)) last.set(li.l, li.r);
  const out = [];
  for (const [l, r] of last) {
    const p = ziel.get(l);
    const ok = p.r === r;
    out.push(ok ? { l, r, ok } : { l, r, ok, ...(p.warum ? { warum: p.warum } : {}) });
  }
  const usedR = new Set(out.map((x) => x.r));
  const offen = {
    links: set.links.map((c) => c.id).filter((id) => !last.has(id)),
    rechts: set.rechts.map((c) => c.id).filter((id) => !usedR.has(id)),
  };
  const richtig = out.filter((x) => x.ok).length;
  return {
    linien: out,
    richtig,
    falsch: out.length - richtig,
    offen,
    vollstaendig: offen.links.length === 0 && offen.rechts.length === 0,
    alleRichtig: richtig === set.paare.length,
    fehlend: set.paare.filter((p) => !out.some((x) => x.ok && x.l === p.l)).map((p) => ({ l: p.l, r: p.r })),
  };
}

/** The solution as lines. */
export const loesung = (set) => set.paare.map((p) => ({ l: p.l, r: p.r }));

export const karteVon = (set, id) => [...set.links, ...set.rechts].find((c) => c.id === id) ?? null;

/* ------------------------------------------------------------- untrusted ---- */

const BILD_ID = /^[a-z0-9-]{1,30}$/;

/**
 * Rebuilds a set from anything (a link, a code, the database). Text only, same limits as the
 * builder; ids and order are made here, never trusted. The left column keeps the sender's
 * order (a teacher typed it row by row), the right column is shuffled by the set's id.
 * @returns {{ set: object } | { fehler: "form" | "zuWenig" | "zuViel" }}
 */
export function leseSet(raw) {
  if (!raw || typeof raw !== "object") return { fehler: "form" };
  const titel = sauber(raw.titel, GRENZEN.titelMax);
  const niveau = NIVEAUS.includes(raw.niveau) ? raw.niveau : "";
  const anweisung = sauber(raw.anweisung, GRENZEN.anweisungMax);
  const id = /^[A-Za-z0-9_-]{1,40}$/.test(String(raw.id ?? "")) ? String(raw.id) : "set";
  if (raw.art === "punkte") {
    const folge = (Array.isArray(raw.folge) ? raw.folge : []).map((w) => sauber(w)).filter(Boolean);
    if (folge.length < GRENZEN.folgeMin) return { fehler: "zuWenig" };
    if (folge.length > GRENZEN.folgeMax) return { fehler: "zuViel" };
    const bild = BILD_ID.test(String(raw.bild ?? "")) ? String(raw.bild) : "";
    return { set: { id, art: "punkte", titel, niveau, anweisung, folge, ...(bild ? { bild } : {}) } };
  }
  if (raw.art !== "paare" || !Array.isArray(raw.paare) || !Array.isArray(raw.links) || !Array.isArray(raw.rechts)) return { fehler: "form" };
  if (raw.paare.length > GRENZEN.paareMax * 2) return { fehler: "zuViel" };
  const byId = (arr) => new Map(arr.map((c) => [String(c?.id), c]));
  const L = byId(raw.links);
  const R = byId(raw.rechts);
  const paare = [];
  for (const p of raw.paare) {
    const l = L.get(String(p?.l));
    const r = R.get(String(p?.r));
    if (!l || !r) continue;
    const warum = sauber(p.warum, 300);
    paare.push({ l: { text: sauber(l.text) }, r: { text: sauber(r.text) }, ...(warum ? { warum } : {}) });
  }
  if (paare.length > GRENZEN.paareMax) return { fehler: "zuViel" };
  const bau = baueSet({ id, titel, niveau, anweisung, paare, seed: id, linksFest: true, textMax: GRENZEN.karteMax });
  if (!bau.set) return { fehler: paare.length > GRENZEN.paareMax ? "zuViel" : "zuWenig" };
  return { set: bau.set };
}

/* ------------------------------------------------------------- generators ---- */
// A pool item per source is built in quellen.js. Every generator takes
//   (pool, { seed, n?, niveau?, ausser?: Set<string>, texte })
// and returns { set, ausgelassen, benutzt: string[] } (set null if the pool is too small).
// `ausser` = item keys already used in this session, so five rounds never repeat an item.
// `texte` = { titel, anweisung } of the pack (UI text, already translated by the page).

const wahl = (liste, seed, ausser) => seededShuffle(liste.filter((x) => !ausser?.has(x.key)), seed);
const leer = { set: null, ausgelassen: 0, benutzt: [] };

/** The first `n` items whose texts are new on their side, and whose group (optional) is not
 *  in the round yet. */
function einzigartig(liste, n, keysOf, gruppeOf) {
  const links = new Set();
  const rechts = new Set();
  const gruppen = new Set();
  const out = [];
  for (const x of liste) {
    const [lk, rk] = keysOf(x);
    const g = gruppeOf?.(x);
    if (links.has(lk) || rechts.has(rk) || (g && gruppen.has(g))) continue;
    links.add(lk);
    rechts.add(rk);
    if (g) gruppen.add(g);
    out.push(x);
    if (out.length >= n) break;
  }
  return out;
}

/** From the free `match` exercises of the course's grammar topics: one exercise per round (a
 *  long one is cut to 8 pairs).
 *  pool = [{ key, thema, name, niveau, titel, hint, paare: [{ q, a, why }] }]. */
export function rundeGrammatik(pool, { seed, thema, niveau, ausser }) {
  const e = wahl(pool.filter((x) => (!thema || x.thema === thema) && (!niveau || x.niveau === niveau)), seed, ausser)[0];
  if (!e) return leer;
  const bau = baueSet({
    id: `grammatik-${e.key}-${seed}`.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 80),
    titel: e.titel || e.name,
    niveau: e.niveau,
    anweisung: e.hint || "",
    paare: e.paare.map((p) => ({ l: p.q, r: p.a, warum: p.why })),
    seed,
    max: RUNDE.max,
    min: RUNDE.kleinsteAusnahme,
  });
  return { set: bau.set, ausgelassen: bau.ausgelassen, benutzt: bau.set ? [e.key] : [], thema: e.thema, themaName: e.name };
}

/** Word ↔ opposite. pool = [{ key, a, b, niveau, gruppe? }] from the course's verbinden.json. */
export function rundeGegenteile(pool, { seed, n = 6, niveau, ausser, texte = {} }) {
  const items = einzigartig(wahl(pool.filter((x) => !niveau || x.niveau === niveau), seed, ausser), n, (x) => [schluessel(x.a), schluessel(x.b)], (x) => x.gruppe);
  if (items.length < RUNDE.min) return leer;
  const bau = baueSet({ id: `gegenteile-${seed}`, titel: texte.titel ?? "Opposites", niveau: niveau ?? "", anweisung: texte.anweisung ?? "", paare: items.map((x) => ({ l: x.a, r: x.b })), seed, erlaubeMehrfach: false });
  return { set: bau.set, ausgelassen: bau.ausgelassen, benutzt: bau.set ? items.map((x) => x.key) : [] };
}

/** The generator for a pack's source. */
export const GENERATOREN = {
  grammatik: rundeGrammatik,
  gegenteile: rundeGegenteile,
};

/** A seed for round `i` (0-based) of a session. */
export const rundenSeed = (basis, i) => `${basis}-${i + 1}`;
