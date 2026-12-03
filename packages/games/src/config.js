// @ts-check
/* The games' per-course config (extract-games-kit, docs/shared-engine/PLAN.md §2). Each course app
 * has `src/course/games.js`: `export default defineGames({ … })`. Engine game modules read it as
 * `virtual:icanspeak/app/course/games.js` (Vite only). It sits next to src/course/config.js rather
 * than inside it so the parallel engine lanes don't all edit the same file; the voice locale and
 * the course name still come from config.js (`locale`, `code`, `name`).
 *
 * Plain JS, no Vite or Astro imports. Functions here are course language code (article rules
 * for the printable games), like the language plugins in src/course/<kind>.js.
 */

/**
 * @typedef {object} GamesConfig
 * @property {GamesFeatures} features  per-course switches that keep today's behaviour where the copies diverged
 * @property {PrintGamesConfig} print  the printable group games (spiele/common.js, bingo, domino, erklaeren)
 * @property {SafariConfig} safari     Listening Safari (hoerSafari/*)
 * @property {SatzregenConfig} satzregen  Sentence Rain (satzregen/game.js)
 * @property {ImpostorConfig} impostor  Bruno sucht den Hochstapler (hochstapler/host.js, party.js; extract-games-articles)
 * @property {DiktatConfig} [diktat]   the articles dictation (artikelDiktat.js; English keeps its own older copy)
 * @property {SprintConfig} sprint    Article Sprint / Bruno Kart (artikelSprint/main.js, board, challenge, renderer,
 *                                     speak). Its questions, word lists and glosses stay in each app's src/lib/artikelSprint/
 * @property {NussnachtConfig} nussnacht  Hamstis Nussnacht (nussnacht/main.js, render.js, input.js). The simulation's
 *                                     language rules (radar, article buckets) are in each app's src/lib/nussnacht/sim.js,
 *                                     which plain Node loads (createNussnachtSim in nussnacht/sim.js)
 * @property {StoryConfig} story     the story games: the town game (lindenau/game.js, action.js; its quests and
 *                                     story text stay in each app's src/lib/lindenau/quests.js, story.js), the
 *                                     manners sim (knigge/game.js; scenes in src/lib/knigge/scenes.js) and the
 *                                     office game (buergeramt/*) read its lang (extract-games-story)
 * @property {FrontDeskConfig} [frontDesk]  Bruno at the desk (buergeramt/spiel.js, tisch.js; cases, rules, dates
 *                                     and the UI strings stay in each app's src/lib/buergeramt/). English keeps
 *                                     its own older Front Desk and has none
 */

/**
 * @typedef {object} StoryConfig
 * @property {string} town             the invented town's name (sign, "Welcome to …!" fallbacks)
 * @property {string} lang             the lang attribute of the course-language lines ("es", "pt-PT")
 * @property {string | null} [roleLang] the lang of a person's role and the missed line's place (default `lang`;
 *                                     null = none, English)
 * @property {string} [metroSign]      the letter on the town game's metro sign (default "M")
 * @property {RegExp} punct            the punctuation stripped before a word counts as a name (a /g regex)
 * @property {RegExp} capital          a capitalised word inside a sentence (a name the word list adds)
 * @property {string[]} [notWords]     capitalised words that are not names (default none; English "Please")
 */

/**
 * @typedef {object} FrontDeskConfig
 * @property {string} today            the calendar's label on Regi's memo ("Hoy")
 * @property {string} faxHead          the header line of a faxed paper
 * @property {string} blue             the photo background value (`fondo`) drawn blue
 * @property {string} rejectKey        the key of the sent-back stamp (C is always the complete one)
 * @property {string[]} neutral        case-code prefixes whose "can't be fixed today" answer leaves the customer
 *                                     neutral (sent on to another desk), not annoyed
 */

/**
 * @typedef {object} SprintConfig
 * @property {string} page             the game's path under the base (also the folder of woerter-<level>.json)
 * @property {string} board            the leaderboard fragment ("clasificacion")
 * @property {string} lang             the lang attribute of the missed words on the end card
 * @property {Record<string, string>} boxColours  box label (upper case) → theme key der/die/das (blue/red/green);
 *                                     anything else is the neutral trap colour
 * @property {RegExp} [presentTense]   tense names that count as "praesens" for the progress page (English)
 * @property {string} [needName]       the fallback text of sprint.room.needName (default the German one)
 */

/**
 * @typedef {object} NussnachtConfig
 * @property {string[]} arts           the article buttons, in order (the same list as src/lib/nussnacht/woerter.js ARTS)
 * @property {number} artsBase         how many show before the Plural popper (the rest come with it; all = none hidden)
 * @property {Array<[string, string, number]>} colours  one per button: [CSS token, fallback, how far toward white]
 * @property {string} [accuracy]       the end card's accuracy label (default "Right article")
 * @property {string} [split]          the cracked compound's popup ("{art} {first} | {rest}")
 * @property {(w: any, art: string) => { art: string, first: string, rest: string }} [crack]  the popup's parts
 *                                     (default: the article, the word up to its seam `h`, the rest)
 * @property {(art: string, w: string) => string} [withArt]  a boss word with its article (default "art w")
 */

/**
 * @typedef {object} DiktatConfig
 * @property {string} lang             the lang attribute of the right answer ("es", "pt-PT")
 * @property {string[]} definite       the definite articles (anything else typed is "not an article")
 * @property {string[]} indefinite     the indefinite ones ("you hear the definite article")
 * @property {string} example          the example of the "write the article and the noun" note
 * @property {(s: string) => string} plain  a word without accents, to tell an accent slip from a spelling mistake
 * @property {(s: string) => string} [same] what counts as the same noun (default: lower case)
 * @property {string | null} [elided]  the elided article, written against the noun ("l'"); default none. With it,
 *                                     typed apostrophes are made straight and "l' école" gets the "no space" note
 * @property {string[]} [elidable]     the articles that become the elided one before a vowel (["le", "la"])
 */

/**
 * @typedef {object} ImpostorConfig
 * @property {string} words            the folder of the word endpoints woerter-<level>.json ("/juegos/impostor")
 * @property {string} join             the phone page of the class mode ("/juego/hochstapler")
 * @property {(de: string) => string} bareLemma  the game word without its article, for the "clue names the word"
 *                                     test (each course writes it with its articles)
 * @property {(s: string) => string} [fold]  how clue and word are compared (default: accent-blind, lower case)
 * @property {string[]} [meaningLangs] interface languages that read the word's meaning in their own language
 *                                     (default en, ar, uk, ru, tr; the others read English)
 */

/**
 * The switches (all off unless a course sets them). Each names the course(s) whose copy had the
 * behaviour when the copies were merged.
 * @typedef {object} GamesFeatures
 * @property {boolean} [strictVoice]   spielKit: no voice of another language; with voices listed and none of the
 *                                     course language the line stays silent. French.
 * @property {boolean} [voiceClipNoBase] spielKit: a clip's URL is audioUrl() alone, without withBase() around it
 *                                     (the same on the website). English.
 * @property {boolean} [quakiLangEn]   Quaki Jumps: the missed-questions list is marked lang="en" (as the copies had
 *                                     it; a latent bug outside English). English, Spanish, French, Italian. Off = the
 *                                     course locale (Portuguese).
 * @property {boolean} [safariTopUp]   Listening Safari: a Niveau with too few words is topped up from the Niveau below
 *                                     (hoerSafari/levels.js wordsForLevel). Portuguese.
 * @property {boolean} [safariLegacyVoice] Listening Safari: the older voice code: no "no voice" note, no
 *                                     silent-on-failure, any regional voice of the language. English (its start card
 *                                     has no [data-novoice]). Off = the newer code of the other four.
 * @property {boolean} [safariGlossDeEn] Listening Safari: German as interface language takes the English gloss. English.
 * @property {boolean} [safariImgNoBase] Listening Safari: the picture list's <img src> without the base path (a
 *                                     latent bug). English.
 * @property {boolean} [safariLoginLegacy] Listening Safari leaderboard: the sign-in link is "/anmelden", without the
 *                                     base path (latent bugs). English. Off = withBase(sections.account).
 * @property {boolean} [printCurrentPath] printable games: the URL written back and the tool name read with
 *                                     currentPath() (without the base) instead of location.pathname. English.
 * @property {boolean} [impostorNoBase] Impostor: the class-mode join link, the pictures and avatars of view.js and
 *                                     the rescue pictures without the base path, "close" goes to currentPath()
 *                                     (latent base-path bugs). English.
 * @property {boolean} [sprintCurrentPath] Article Sprint: the room and duel links with currentPath() (without the base)
 *                                     instead of location.pathname (latent bugs). English.
 * @property {boolean} [sprintLoginLegacy] Article Sprint leaderboard: the sign-in link is "/anmelden", without the
 *                                     base path (latent bugs). English. Off = withBase(sections.account).
 * @property {boolean} [impostorLangDe] Impostor: a German interface keeps "de" and gets no meaning line (the other
 *                                     courses show German users the English meaning). English.
 * @property {boolean} [storyFrSpace] the story games set a course-language line for the screen with frSpace
 *                                     (no-break space before ? ! : ; and inside « »). French.
 * @property {boolean} [kniggeLegacy] the manners sim as the German fork had it: no lone 💡 Help row without an NPC
 *                                     line, voice clips and "Find out more" without the base path (latent bugs), a
 *                                     reaction spoken unless it is all one (stage direction), no lang on the end
 *                                     card's tag. English.
 */

/**
 * @typedef {object} PrintGamesConfig
 * @property {string} collation        the locale the bingo caller's list is sorted in
 * @property {string} dominoArticleLabel  the label of the article domino ("el / la")
 * @property {(w: any) => boolean} [dominoArticleNoun]  may the article domino use this noun (each course writes
 *                                     it with its articles plugin, e.g. isDrillNoun; missing = no article ring)
 * @property {(w: any) => [string, string] | null} [dominoPlural]  the two halves of a plural tile, null = skip the noun
 * @property {(w: any) => string} [display]  a noun as the cards show it (default `${gender} ${lemma}`)
 * @property {(s: string) => string} [explainNorm]  a word folded for the "related word" test of the explain cards
 */

/**
 * @typedef {object} SafariConfig
 * @property {string} page             the game's path under the base ("/juegos/safari-auditivo")
 * @property {string} board            the leaderboard fragment ("clasificacion")
 * @property {string[]} articles       the article choices of the article question
 * @property {string} articlePrompt    that question's fallback text ("el or la?")
 * @property {string[]} [b1Levels]     the lexicon levels the B1 Niveau plays (default ["B1", "B2"])
 * @property {string[]} [inline]       interface languages whose gloss the page inlines (default ["en"])
 * @property {'locale' | 'voice' | 'voiceRaw'} [voiceLang]  the utterance's lang: the course locale (default), the
 *                                     chosen voice's lang with "_" → "-" (French), or the voice's lang as is (Portuguese)
 */

/**
 * @typedef {object} SatzregenConfig
 * @property {string | null} lang      the lang attribute of the sentence tiles (null = none, English)
 * @property {Record<string, string>} rule  the rule line per mode (v2, w, janein, klammer, nebensatz)
 * @property {string} [v2Sub]          the subtitle of the word-order mode (default "Statements and questions")
 * @property {SatzregenMode[]} [modes] the modes the start card offers, in order (satzregen/modes.js; default: only
 *                                     v2 at A1). A mix per level is added when two or more modes exist.
 */

/**
 * @typedef {object} SatzregenMode
 * @property {string} id               the mode id of the sentences (quelle.txt "@<id> <level>")
 * @property {'A1' | 'A2' | 'B1'} level  the level it is played at
 * @property {string} name             the English name; translated through the i18n key sr.mode<Id> (sr.modeV2, sr.modeJanein …)
 * @property {string} sub              the subtitle under the name (course config text, like the rule lines)
 */

/** Sentence Rain without a mode list plays only the word-order mode, as before the modes port. */
function withModes(sr) {
  const modes = sr.modes?.length ? sr.modes : [{ id: "v2", level: "A1", name: "Word order", sub: sr.v2Sub }];
  return { ...sr, modes: Object.freeze(modes.map((m) => Object.freeze({ ...m }))) };
}

/**
 * Checks the shape and freezes it; throws on a missing key so a broken file stops the build.
 * @param {GamesConfig} config
 * @returns {Readonly<GamesConfig>}
 */
export function defineGames(config) {
  const problems = [];
  const str = (v) => typeof v === "string" && v.length > 0;
  if (!str(config?.print?.collation)) problems.push("print.collation: missing");
  if (!str(config?.print?.dominoArticleLabel)) problems.push("print.dominoArticleLabel: missing");
  for (const k of ["page", "board", "articlePrompt"]) if (!str(config?.safari?.[k])) problems.push(`safari.${k}: missing`);
  if (!Array.isArray(config?.safari?.articles) || !config.safari.articles.length) problems.push("safari.articles: missing");
  if (config?.satzregen?.lang !== null && !str(config?.satzregen?.lang)) problems.push("satzregen.lang: missing (null for none)");
  for (const k of ["v2", "w", "janein", "klammer", "nebensatz"]) if (!str(config?.satzregen?.rule?.[k])) problems.push(`satzregen.rule.${k}: missing`);
  for (const [i, m] of (config?.satzregen?.modes ?? []).entries()) {
    if (!str(m?.id) || m.id === "mix") problems.push(`satzregen.modes[${i}].id: missing (and not "mix")`);
    if (!["A1", "A2", "B1"].includes(m?.level)) problems.push(`satzregen.modes[${i}].level: A1, A2 or B1`);
    if (!str(m?.name) || !str(m?.sub)) problems.push(`satzregen.modes[${i}]: name and sub needed`);
  }
  for (const k of ["words", "join"]) if (!str(config?.impostor?.[k])) problems.push(`impostor.${k}: missing`);
  if (typeof config?.impostor?.bareLemma !== "function") problems.push("impostor.bareLemma: missing");
  for (const k of ["page", "board", "lang"]) if (!str(config?.sprint?.[k])) problems.push(`sprint.${k}: missing`);
  if (!config?.sprint?.boxColours) problems.push("sprint.boxColours: missing");
  const nn = config?.nussnacht;
  if (!Array.isArray(nn?.arts) || !nn.arts.length) problems.push("nussnacht.arts: missing");
  else {
    if (!Number.isInteger(nn.artsBase) || nn.artsBase < 1 || nn.artsBase > nn.arts.length) problems.push("nussnacht.artsBase: 1 to arts.length");
    if (!Array.isArray(nn.colours) || nn.colours.length !== nn.arts.length) problems.push("nussnacht.colours: one per article");
  }
  if (config?.diktat) {
    const d = config.diktat;
    if (!str(d.lang) || !str(d.example)) problems.push("diktat.lang/example: missing");
    if (!Array.isArray(d.definite) || !Array.isArray(d.indefinite)) problems.push("diktat.definite/indefinite: missing");
    if (typeof d.plain !== "function") problems.push("diktat.plain: missing");
    if (d.elided && !Array.isArray(d.elidable)) problems.push("diktat.elidable: needed with elided");
  }
  const st = config?.story;
  for (const k of ["town", "lang"]) if (!str(st?.[k])) problems.push(`story.${k}: missing`);
  if (!(st?.punct instanceof RegExp) || !st.punct.global) problems.push("story.punct: a /g regex");
  if (!(st?.capital instanceof RegExp)) problems.push("story.capital: missing");
  if (config?.frontDesk) {
    const fd = config.frontDesk;
    for (const k of ["today", "faxHead", "blue", "rejectKey"]) if (!str(fd[k])) problems.push(`frontDesk.${k}: missing`);
    if (!Array.isArray(fd.neutral)) problems.push("frontDesk.neutral: missing");
  }
  if (problems.length) throw new Error(`games config invalid:\n  ${problems.join("\n  ")}`);
  return Object.freeze({
    ...config,
    features: Object.freeze({ ...(config.features ?? {}) }),
    print: Object.freeze({ ...config.print }),
    safari: Object.freeze({ b1Levels: ["B1", "B2"], inline: ["en"], voiceLang: "locale", ...config.safari }),
    satzregen: Object.freeze(withModes({ v2Sub: "Statements and questions", ...config.satzregen })),
    story: Object.freeze({ metroSign: "M", notWords: [], ...st, roleLang: st.roleLang === undefined ? st.lang : st.roleLang }),
    impostor: Object.freeze({
      fold: (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
      meaningLangs: ["en", "ar", "uk", "ru", "tr"],
      ...config.impostor,
    }),
  });
}
