// What the search lens in the nav can find, built once at build time and served as
// /suche.json. The overlay (components/SiteSearch.astro) fetches it the first time it opens,
// so no page pays for it until someone actually searches.
//
// Kinds of hit, in the order a learner is likely to mean them:
//   topic  a grammar topic, a Präpositionen pack or a Kultur topic — matched on its name,
//          its subtitle and the course's keywords, which are the words a learner types
//          ("der die das", "past tense", "wo wohin") rather than the name we gave it.
//   page   a trainer or exam hub (catalog.js), the course's own page rows, the generated ones.
//   word   every lexicon entry with a translation, linked to the Lernset it belongs to.
//   verb   a verb table, found by every form.
//   set    a Vokabelset (Lernset) with a page — matched on its title, its theme words
//          (lernsetKeywords.js: "Sport", "Landschaft", "food") and the words it teaches.
//   ref    a Nachschlagewerk entry the other kinds don't cover.
//
// Rows are arrays, not objects, for words: ~2700 of them, and the keys would be most of
// the file. The overlay knows the column order (see WORD_COLUMNS).
//
// Shared engine (@icanspeak/learn): `createSearchIndex(src)`, applied by each course's
// src/lib/searchIndex.js, which imports the course's data and modules (the grammar catalog,
// lexicon, Lernsets, Kultur, Redemittel …) and its search data (src/course/searchData.js:
// keywords, the page rows, the course's slugs and verb columns) and passes them in. No imports
// here: the data comes in, the shape of the index is built here.
//
// src/course/searchData.js, the course's part:
//   keywords          { [grammar topic key]: "extra words" }
//   extraTopics       topic rows after the catalog's (pages outside its [id] route, trainers)
//   conjugationPath   the conjugation trainer's path, one topic row per set (null: no trainer)
//   praep             { s, k, h } of the Präpositionen packs
//   kulturConfig, kulturInsiderConfig  { s, base, path }: subtitle, base search words, item path
//   pages             the page rows, in order; generated blocks are marked with `$`:
//                       { $: "fehler", t, s, k, h }  Typische Fehler, its pairs appended to k
//                       { $: "refLists", lists: [[ref, k], …] }  the Nachschlagewerk verb lists
//                       { $: "redemittel", path, t(set), s(set), k(set) }  every Redemittel set
//                       { $: "redewendungen", word, hub }  the idioms hub and every phrase (once
//                         LIVE), each phrase found by `word` too ("redewendung", French "idiom")
//   vocabularyPath    the vocabulary section ("/vocabulario"): words and sets link below it
//   verbPreview(v), verbForms(v)  a verb table's preview line and its "|"-joined forms
//   quotesHub         the Zitat-des-Tages hub's path, found by its authors
//   partnerSheets     { path, k }: where the partner and group worksheets live (<path>/<id>),
//                     and the course's own words for them ("parejas", "binômes")
//
// One entry per URL: a second topic (or page) for the same address is dropped and its search
// words go to the first one; a page that already is a topic stays out of the pages list.

/** Word rows: [lemma, gender, plural, en, level, href, pos]. */
export const WORD_COLUMNS = ["lemma", "gender", "plural", "en", "level", "href", "pos"];

/**
 * @param {object} src  the course's modules and data (see the app's src/lib/searchIndex.js)
 *                      and its search data (src/course/searchData.js)
 */
export function createSearchIndex(src) {
  const {
    grammarCatalog, subtitles, refPath, itemPath, tools, exams, all, LEVELS, lernsets, lernsetCards,
    kultur, kulturInsider, KULTUR_KEYWORDS, lernsetKeywords, redemittel, seitenSuche, zitate,
    RW_LIVE, rwEintraege, rwHref, praepTrainer, conjugationTrainer, verbTables, verbHref, fehlerPairs,
    nachschlagenEntries, GAMES_HUB, GAME_TAGS, soloGames, refLists, publicSheets, FORMAT_NAMES,
    keywords: KEYWORDS, extraTopics, conjugationPath, praep, kulturConfig, kulturInsiderConfig,
    pages: pageRows, vocabularyPath, verbPreview, verbForms, quotesHub, partnerSheets,
  } = src;

  // A Landeskunde topic's search words: its keywords (kulturKeywords.js), its eyebrow
  // („Liebe & Beziehung") and the vocab words it teaches, articles dropped.
  const kulturHay = (topic, base) => [
    base,
    KULTUR_KEYWORDS[topic.id] ?? "",
    (topic.eyebrow ?? "").replace(/&/g, " "),
    ...(topic.vocab ?? []).map((v) => v.word.replace(/^(der|die|das|sich) |\//g, " ")),
  ].join(" ").replace(/\s+/g, " ").trim().toLowerCase();

  // A set's words for matching: lemma and each English gloss, articles and "to " dropped.
  const lernsetCardsWords = (id) =>
    all()
      .filter((w) => w.unit === id)
      .flatMap((w) => [w.lemma, ...String(w.en ?? "").split(/[,;/()]/)])
      .map((x) => x.replace(/^\s*(der|die|das|to)\s+/i, "").trim())
      .filter(Boolean);

  const kulturRows = (list, c) => list.topics.map((k) => ({
    t: k.title,
    s: c.s,
    k: kulturHay(k, c.base),
    l: k.level ?? "",
    h: itemPath(c.path, k.id),
    c: "kultur",
  }));

  // One entry per URL: a second entry for the same page is dropped, its search words go to the
  // first, so nothing stops being found. Entries whose page is in `taken` (the topics, when the
  // pages are filtered) are dropped the same way. Rows are copied before their words grow.
  function uniqueByHref(list, taken = []) {
    const byHref = new Map(taken.map((e) => [e.h, e]));
    const out = [];
    for (const entry of list) {
      const keep = byHref.get(entry.h);
      if (keep) {
        keep.k = [keep.k, entry.t, entry.k].filter(Boolean).join(" ");
        continue;
      }
      const copy = { ...entry };
      byHref.set(copy.h, copy);
      out.push(copy);
    }
    return out;
  }

  // A row of the course's page list, or the block it marks.
  function pushPageRow(pages, row) {
    if (!row.$) { pages.push(row); return; }
    if (row.$ === "fehler") {
      // Typische Fehler is a Nachschlagewerk page, not a catalog topic: found by its pairs
      // („man Mann", „seit seid") as well as by its name.
      const fehlerWords = [...new Set(fehlerPairs.flatMap((p) => [p.a.w, p.b.w]).map((w) => w.replace(/^(der|die|das) /, "")))].join(" ").toLowerCase();
      pages.push({ t: row.t, s: row.s, k: `${row.k} ${fehlerWords}`, h: row.h });
    } else if (row.$ === "refLists") {
      // The three verb lists, found by their verbs too: "warten auf" finds Verben mit Präpositionen.
      for (const [ref, k] of row.lists) {
        const d = refLists[ref];
        const items = d.sections.flatMap((x) => x.items.filter((it) => typeof it !== "string").map((it) => it[0].replace(/[[\]|]/g, "")));
        pages.push({ t: d.title, s: d.description ?? "", k: `${k} ${items.join(" ")}`.toLowerCase(), h: refPath(ref) });
      }
    } else if (row.$ === "redemittel") {
      // Every Redemittel set (<path>/<id>), found by its name and its phrases.
      for (const set of redemittel.sets) {
        pages.push({ t: row.t(set), s: row.s(set), k: row.k(set).toLowerCase(), h: itemPath(row.path, set.id) });
      }
    } else if (row.$ === "redewendungen") {
      // Redewendungen & Sprichwörter: the hub and every phrase, found by its words, its meaning
      // and the English equivalent. Only once released (redewendungenData.js LIVE).
      if (RW_LIVE) {
        pages.push(row.hub);
        for (const e of rwEintraege) {
          pages.push({ t: e.de, s: e.bedeutung, k: `${e.de} ${e.bedeutung} ${e.en} ${row.word}`.toLowerCase(), h: rwHref(e) });
        }
      }
    } else {
      throw new Error(`searchData.js: unknown page block "${row.$}"`);
    }
  }

  function buildSearchIndex() {
    const topics = [
      ...grammarCatalog.map((t) => ({
        t: t.name,
        s: subtitles[t.key] ?? "",
        k: KEYWORDS[t.key] ?? "",
        l: t.level,
        h: t.href,
        c: "grammatik",
      })),
      ...extraTopics,
      ...(conjugationPath
        ? conjugationTrainer.sets.map((s) => ({
          t: s.title,
          s: "Conjugation trainer",
          k: `conjugation ${s.id.replace(/-/g, " ")}`,
          l: s.level,
          h: `${conjugationPath}?set=${s.id}`,
          c: "grammatik",
        }))
        : []),
      ...praepTrainer.packs.map((p) => ({
        t: p.title ?? p.name,
        s: praep.s,
        k: praep.k,
        l: p.id.slice(0, 2).toUpperCase(),
        h: `${praep.h}?pack=${p.id}`, // opens this pack, not the page's A1 mix
        c: "praep",
      })),
      ...kulturRows(kultur, kulturConfig),
      // „Deutschland von innen": matched on the same kind of keywords, so „Frau" or „Dating"
      // finds the topics about them, not only a title that happens to contain the word.
      ...kulturRows(kulturInsider, kulturInsiderConfig),
    ];

    const pages = [...tools, ...exams].map((e) => ({
      t: e.title,
      s: e.desc ?? "",
      k: [e.short, e.id, e.keywords].filter(Boolean).join(" "),
      h: e.href,
    }));
    for (const row of pageRows) pushPageRow(pages, row);

    // A word links to its Lernset when that set has a page, else to the level's full list,
    // opened on the word's own card (?wort=, read by wortschatz-app.js).
    const builtSets = new Set(
      lernsets({ status: "built" }).map((s) => s.id).filter((id) => lernsetCards(id).length > 0),
    );
    const words = all()
      .filter((w) => w.en != null && LEVELS.includes(w.level))
      .map((w) => [
        w.lemma,
        w.gender ?? "",
        w.plural ?? "",
        w.en,
        w.level,
        `${builtSets.has(w.unit) ? `${vocabularyPath}/${w.unit}` : `${vocabularyPath}/${w.level.toLowerCase()}`}?wort=${encodeURIComponent(w.id)}`,
        w.pos ?? "",
      ]);

    // Verb tables: [infinitive, preview, href, every form]. Every form so that a conjugated
    // form also finds its verb.
    const verbs = verbTables.map((v) => [
      v.inf,
      verbPreview(v),
      verbHref(v),
      verbForms(v),
    ]);

    // Vokabelsets: [title, level, href, theme words, its words]. Its words (lemma and
    // English, "|"-joined) let "Fußball" or "valley" find the set; the overlay only matches
    // those from the start of a word, so short queries don't pull in every set.
    const sets = lernsets({ status: "built" })
      .filter((s) => builtSets.has(s.id))
      .map((s) => [
        s.title,
        s.level ?? "",
        `${vocabularyPath}/${s.id}`,
        [s.moduleTitle ?? "", ...(s.topics ?? []), lernsetKeywords(s.id)].join(" ").replace(/&/g, " ").replace(/\s+/g, " ").trim(),
        [...new Set(lernsetCardsWords(s.id))].join("|"),
      ]);

    // Nachschlagewerk rows the other kinds don't cover: the verb lists, word classes and
    // Typische-Fehler pairs, each opening on its entry. [label, preview, href, kind]. Verbs
    // and nouns are left out: the verb tables and the words above already find those, and
    // the overlay shows a noun as a word hit.
    const refs = nachschlagenEntries({ nouns: false })
      .filter(([, , , kind]) => kind !== "verb")
      .map(([label, sub, href, kind]) => [label, sub, href, kind]);

    // Games: the hub and every released game, straight from gamesCatalog.js (port of
    // deutschacademy e219f2c0 ff.), so a new game is found at once with what it practises.
    // The printable class games come from the sitemap snapshot below.
    const tagName = Object.fromEntries(GAME_TAGS.map((t) => [t.id, t.name]));
    pages.push({
      t: `Games for learning ${GAMES_HUB.course}`,
      s: "All games: on your own or together, with the game of the day",
      h: GAMES_HUB.href,
      k: `games game play playing learning games game of the day all games ${GAMES_HUB.href.slice(1)} spiele`,
    });
    const gameHrefs = new Set(pages.map((p) => p.h));
    for (const g of soloGames) {
      if (gameHrefs.has(g.href)) continue;
      pages.push({
        t: `${g.title} – game`,
        s: g.hint,
        h: g.href,
        k: ["game", "play", g.id.replace(/-/g, " "), ...g.practises.map((p) => tagName[p] ?? p), ...g.levels].join(" ").toLowerCase(),
      });
    }

    // Partner and group worksheets: every checked sheet (drafts stay out, their pages are
    // noindex), found by title, theme, grammar and "partner"/"group".
    for (const s of publicSheets()) {
      const group = s.modus === "gruppe";
      pages.push({
        t: `${s.titel} – ${group ? "group exercise" : "partner exercise"} ${s.niveau}`,
        s: String(s.untertitel ?? "").replace(/[*_]/g, ""),
        h: `${partnerSheets.path}/${s.id}`,
        k: [
          group ? "group groups group work group exercise" : "partner partners pair pairs pair work partner exercise",
          partnerSheets.k ?? "", "worksheet worksheets teachers classroom print",
          FORMAT_NAMES[s.format] ?? "", s.thema ?? "", ...(s.grammatik ?? []), s.niveau,
        ].join(" ").toLowerCase(),
      });
    }

    // Pages without a data source of their own (sucheSeiten.mjs reads them from the built
    // site): Berufe, Fertigkeiten, Prüfungen, Wortgeschichten, Spiele … Only those not indexed above.
    const have = new Set(pages.map((p) => p.h));
    for (const p of seitenSuche) if (!have.has(p.h)) pages.push(p);
    // Zitat des Tages: found by every author, not by its 366 single quotes.
    const zitatHub = pages.find((p) => p.h === quotesHub);
    if (zitatHub) zitatHub.k = `${zitatHub.k ?? ""} zitat zitate ${Object.values(zitate.authors).map((a) => a.name).join(" ")}`.toLowerCase();
    const uniqueTopics = uniqueByHref(topics);
    return { topics: uniqueTopics, pages: uniqueByHref(pages, uniqueTopics), words, verbs, sets, refs };
  }

  return { WORD_COLUMNS, buildSearchIndex };
}
