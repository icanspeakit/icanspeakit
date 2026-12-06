# Shared engine: analysis and plan

Status: analysis done 2026-11-27 (queue item `analysis`, branch `shared-engine`). `extract-scaffold` done
2026-11-27: `packages/core` (`@icanspeak/core`) with the integration and `virtual:icanspeak/course`,
`src/course/config.js` in all five courses, `scripts/dist-diff.mjs`, `scripts/check-engine.mjs`, the
pre-push hook builds all five courses on a `packages/` change; first moves: `theme.js`, `premium.js`,
`safeNext.js`, `ModeSwitch.astro`, the partner-sheet loader (root-relative glob). Note for §4: two builds
of the same commit differ in `quiz-chapters/*.json` (answer order shuffled with `Math.random()` at build
time) and in `LidGrafik.astro`'s SVG title ids; dist-diff skips/blanks them by default.
`extract-identical` done 2026-11-27: packages `ui`, `learn`, `games`, `classroom` created; 135 identical
files + `seo/title.js` moved (stubs at the old paths, `scripts/engine-move.mjs`). New mechanism:
engine code that still needs a module the app keeps (a config stub like `lib/i18n.js`, app data, a
not-yet-moved module) imports `virtual:icanspeak/app/<path under src>`, resolved per app by the
integration; Vite only (check-engine guards it), replaced by a package import once that module moves.
`styles/brand-tokens.css`, `tiles.css` (brand-kit copies checked by check-parity) and `home4.css` stay
in the apps.
`extract-analytics-guard` done 2026-11-27: `analytics.js` (with the iframe/dev/intern/app guard
`blocked()`), `track.js`, `intent.js`, `touchpoints.js` + `styles/touchpoints.css` and
`components/ConsentBanner.astro` in `@icanspeak/core` (stubs at the old paths). `core/analytics.js` stays
byte-identical with `apps/hub/src/lib/analytics.js` (check-parity compares them now; hub and
linguistics keep their own copies, they don't use the engine). The app id is `course.id`
(ConsentBanner's default `app`; Layout reads the banner's `data-app`); new config key `touchpoints
{ progress, vocabulary }` (joins `routes.js` in `extract-routes-config`) and switch
`features.touchpointsNoBase` (English: hint links without base path, kept). `today()` (Berlin day)
moved to `core/day.js`, `learn/srs.js` re-exports it (core must not import learn).
`extract-routes-config` done 2026-11-28: `core/routes.js` (`createRoutes(tables)`: every helper that was
copied five times, plus `mapItem`, `sheetKeys`, `SECTION_PATHS`); each course's slug tables moved verbatim
into `src/course/routes.js` (plain data, no imports; shape `RouteTables`), with the course's differences as
data (`work.special` for the driving-test vocabulary page, French maps its groups; `business` null in
English; `refSheetPrefix` "referencia-" in Spanish). `src/lib/routes.js` is the stub that applies the
factory under the old export names; English keeps its German→English legacy layer (`ROUTE_RENAMES`,
`englishPath`, `legacyRedirects` …) there until `extract-integrations`. Named section paths
(`sections`: progress, account, quizHost, quizPlay, lesson, teacherLesson, teachers, liveJoin, timetable
… 24 keys) are required and `check-engine` checks each has a page. The `touchpoints` config key is gone:
`touchpoints.js` reads `SECTION_PATHS`.
`extract-near-identical` done 2026-11-28: 88 files moved (75 comments-only, 13 whose only course
differences were section paths or config values). `scripts/engine-move.mjs` gained `comments: true`
(copies equal without comments, `scripts/lib/code-views.mjs`), relative globs become root-relative
(`globValuesOnly`), and stubs forward self-closing slots (one `Astro.slots.has()` slot forwarded only
when filled). Engine comments name pages by their section key (`sections.progress`), never by one
course's slug. Section links in engine code read `SECTION_PATHS` (Vite modules through
`virtual:icanspeak/app/lib/routes.js`); Node-reachable ones are link factories
(`createLernenHrefs`, `createSpeichernHrefs`) applied by the app stub. Remaining data-only files and
why they stay: `reports/extract-near-identical.md` (outside the repo).
`extract-integrations` done 2026-11-28: the build integrations are factories in
`@icanspeak/core/integrations/` (`base-language`, `entry-pages`, `sitemap`, `llms-txt`,
`legacy-redirects`) applied by stubs in each app's `src/integrations/` (old exports kept for
astro.config.mjs and `scripts/build-entry-pages.mjs`); `src/middleware.js` re-exports
`@icanspeak/core/middleware.js` (Vite only). Course differences are config: `entryPages { ogLocale,
h1Langs }` and the switches `features.entrySwitcher` / `entrySlashFree` (English, French) and
`entryLd` (English, French, Spanish); the llms.txt section list stays in the app stub (course data);
legacy redirects have two list formats (`split`: French, `flat` with folder grouping: ES/IT/PT) and
give astro.config.mjs its `redirects` too (`astroRedirects()`); the plugin is optional, English keeps
its German→English layer in `routes.js` + astro.config.mjs. Old vs new modules ran on each course's
last build: byte-identical output.
`extract-layout-shell` (2026-11-29, partial: the full build timed out twice on a loaded machine, see
`reports/extract-layout-shell.md`): `Layout.astro` (`packages/ui/src/layouts/`), `LearnShell`,
`SiteNav`, `NavDrawer`, `SiteFooter`, `CourseBar`, `Header`, `Wordmark`, `PartOfIcanspeak` and the
`global/nav/site-nav/mobile/mobile3` CSS in `@icanspeak/ui`, stubs at the old paths. New config:
`brand { pill, pillLang, forkLogo, footerLogo, faviconVersion, fontPreload }`, `seo { title,
description, ogAlt, titleSuffixes }`, `levelAnchor`; English-only switches `htmlDataBase`,
`clickNoBaseNet`, `navActiveNoBase`, `routeWithBase`, `learnShellNoBase` (latent base-path bugs kept,
fix = drop the switch). LearnShell's sections literal (course content) is `src/course/learnShell.js`.
English keeps its own `global.css` (palette and pre-kit rules) and restates its values in the shell
CSS stubs. Note for later items: Astro orders a page's CSS by import depth, so a component behind a
stub moves its stylesheet's position; equivalence is checked rule by rule (same rules, no element
matched by two swapped rules of equal specificity), not by byte-identical CSS.
`extract-language-plugins` (2026-11-29, partial only because the parallel `pnpm build` does not fit
its 40-minute limit (four timeouts). All five courses build one at a time, postbuild checks included,
and none of them has an HTML difference caused by this item. Every touched function was checked old
against new in Node, over each course's data. See `reports/extract-language-plugins.md`): the plugin contract is `@icanspeak/core/language.js`
(`definePlugin(kind, impl)`: defaults for a new course + shape check; kinds `articles`, `answer`,
`typography`, `audioSlug`, `conjugation`, `pronunciation`, `writing`, `grammar`, `gap`) with the engine
factories whose five copies differed only in plugin data: `createAnswerMatch` (answerMatch.js),
`createAudioSlug` (audioSlug.js), `createExampleGap` (exampleGap.js), `melodyTypeOf`
(satzmelodie.js). Each course's language code moved **unchanged** into `src/course/<kind>.js`
(default export = the plugin, named exports = the old helpers): FR/IT `articles.js` + `generoDrill.js`
+ lexicon `spokenForm`/`pluralArticle` (IT: `isIt`, lexicon plural renamed `nounPluralArticle`, drill
plural `drillPluralArticle`), ES/PT the same from `lexicon.js`/`generoDrill.js`, EN `["a","an","some"]`
+ `spokenForm`; `verbtabellenCore.js` whole (EN: persons and regular forms of `verbtabellen.js`); the
question words of `satzmelodie.js`; `schreibKorrektur.js`'s own rules, `wordRange` and LanguageTool code;
`grammarWorkspace.js` fold, SUBORD/PRON, `lowW`, `swapClauses(words, hint, bare)` and
`practiceWorkspace.js` article colour/lang; worksheet `joinWords`. Old modules are stubs or read the
plugin. German/Spanish leftovers in a course's language code are kept as they were (listed in
`reports/extract-language-plugins.md`); fixing them is content work, one plugin file each.
`check-engine` (5) checks every course has all nine and they load in Node. Later items take a plugin
instead of a course switch: games read `articles`, the grammar workspace `answer`/`grammar`, audio
`audioSlug`, pronunciation `pronunciation` (patterns.ts and the sound tips still to move there).
`extract-games-kit` done 2026-11-30 (lane se-games): `spielKit`, `spielMelden`, `spiele/{common,bingo,
domino,erklaeren}`, Quaki (`main`, `renderer`), Sentence Rain (`engine`, `game`) and Listening Safari
(`game`, `board`, `levels`) in `@icanspeak/games`, stubs at the old paths. Per-course game config is
its own file `src/course/games.js` (`defineGames()` in `packages/games/src/config.js`, read as
`virtual:icanspeak/app/course/games.js`): `print { collation, dominoArticleLabel, dominoArticleNoun,
dominoPlural, display, explainNorm }`, `safari { page, board, articles, articlePrompt, b1Levels,
inline, voiceLang }`, `satzregen { lang, rule, v2Sub }` and switches `features.strictVoice` (FR),
`voiceClipNoBase`, `safariLegacyVoice`, `safariGlossDeEn`, `safariImgNoBase`, `safariLoginLegacy`,
`printCurrentPath` (EN), `quakiLangEn` (EN/ES/FR/IT), `safariTopUp` (PT). Course data stays in the
apps: `hoerSafari/woerter.js` and `satzregen/check.js` (sentence typography, loaded in Node by
`scripts/build-satzregen.mjs`). Details: `reports/extract-games-kit.md` (outside the repo).
`extract-games-articles` done 2026-12-01 (lane se-games; check-parity ok, English built, old vs new checked
in Node per course): Impostor (`hochstapler/{host,party,view,bruno}`), `artikelDiktat`, `artikelPacks` (the
Node-safe factory `createArtikelPacks(config, rules)`: FR/IT/EN pass their own `ruleMatch`/`classify`),
Nut Night (`nussnacht/{main,render,input}`, `sim.js` the Node-safe factory `createNussnachtSim(rules)`
applied by each app's `src/lib/nussnacht/sim.js`) and Article Sprint (`artikelSprint/{main,board,
challenge,renderer,speak}`) in `@icanspeak/games`, stubs at the old paths. games.js gained `impostor`,
`diktat`, `nussnacht`, `sprint` and the English switches `impostorNoBase`, `impostorLangDe`,
`sprintCurrentPath`, `sprintLoginLegacy`. Course data stays in the apps: `hochstapler/themes.js`,
`nussnacht/{bosse,woerter,upgrades}.js`, `artikelSprint/{questions,lexWords,glosses}.js`; English keeps its
own older `artikelDiktat.js`; `generoDrill.js` was already a stub of the articles plugin.
`extract-games-story` done 2026-12-01 (lane se-games; all five courses built, check-parity and check-engine ok,
old vs new reviewed per course): the town game (`lindenau/{action,game}` + `lindenau.css`), the manners sim
(`knigge/game` + `knigge.css`) and Bruno at the desk (`buergeramt/{spiel,tisch}` + `buergeramt.css`, the four
Romance courses) in `@icanspeak/games`; `zimmerUebung.js` + `styles/zimmer.css` in `@icanspeak/learn` (the
grammar workspace uses it; learn must not import games). Stubs at the old paths. Story text and names are
per-course data: `src/lib/lindenau/story.js` (STORY) and `src/lib/buergeramt/ui.js` (UI) moved verbatim;
`lindenau/quests.js`, `knigge/scenes.js`, `buergeramt/{faelle,regeln,daten}.js` stay in the apps. games.js
gained `story { town, lang, roleLang, metroSign, punct, capital, notWords }`, `frontDesk { today, faxHead,
blue, rejectKey, neutral }` and the switches `storyFrSpace` (French) and `kniggeLegacy` (English). English
keeps its own older Front Desk (a different program: one shift, no days) and restates its old colours in
the CSS stubs. The `sims/*` components and `zimmerSzene` were already moved by earlier items.
`extract-exam` done 2026-12-02 (lane se-games; all five courses built, check-parity and check-engine ok, old
vs new reviewed per course): `exam/{pruefungEngine,renderHelpers}`, `dtzTrainer`, the components
`ExamDisclaimer`, `ExamFacts`, `ExamPractice`, `ExamRail` and `styles/{exam-app,pruefung-satz,pruefungen}.css`
in `@icanspeak/learn` (`examApp`, `examHoeren`, `exam/{i18n,minutes,saetze,scoring,state}`, `ExamApp`,
`ExamShell` were already there; ExamShell now imports the package's rail and disclaimer). `exam/registry.js`
and `pruefungsplan.js` are factories (`createExamRegistry`, `createPruefungsplan`) the app stubs apply. The
course's part is the new `src/course/exams.js` (keys in `packages/learn/src/exam/course.js`): `EXAM_NAMES`,
`examLabel` (moved from `exam/names.js`, now a stub), `label`, `registry` texts, `rail`, `practice`,
`disclaimer`, `plan`; content lang = `brand.pillLang`, mistakes link = `sections.mistakes`. English keeps its
own older engine, renderHelpers, dtzTrainer and exam CSS; English-only switch `examRailNoBase`.
`extract-pronunciation` done 2026-12-03 (lane se-games; all five courses built, check-parity and check-engine ok,
old vs new reviewed per course, satzmelodie lines identical in Node): `ausspracheCheck`, `ausspracheCheckFuerDich`,
`ausspracheFuerDich`, `aussprachePatterns`, `pronunciation`, `satzmelodie`, the components `AusspracheFuerDich`,
`AusspracheRegeln` and `styles/{aussprache,satzmelodie}.css` in `@icanspeak/learn` (`pronunciation/{index,browser,
types}.ts`, `aussprache-check.css`, `aussprache-fuer-dich.css`, `AusspracheSim` were already moved); `satzmelodieData`
is the Node-safe factory `createSatzmelodieData({ data, satzSlug, marks })` (the app stub keeps the line marks).
The language logic is the `pronunciation` plugin: each course's `pronunciation/patterns.ts` and `ausspracheTipps.js`
moved unchanged to `src/course/pronunciationPatterns.ts` / `pronunciationTips.js` (stubs at the old paths), new
members `drillPatterns`, `detectPatterns`, `sounds`, `tipFor`, `soundLabel`, `alignNorm`, `alignPunct`, `bareWord`.
Voice = `course.locale`, lang attributes = `brand.pillLang`; the pages are the new `src/course/speaking.js`
(`checkPage`, `mistakesPage`, `loginPath`; keys in `packages/learn/src/speakingCourse.js`). English-only switch
`pronunciationLegacy`. `learn` gained the `pitchy` dependency.
`extract-components-rest` done 2026-12-05 (lane se-finish; all five courses built, check-parity ok): 17 diverged
components into `@icanspeak/ui` (CaseMap, MascotComic, Mascot, MascotGuide, TextWithTranslation, VocabList,
KursTimeline, WortDesTagesCard, WortAbo, RwStrip, SprintTeaser, GrammatikStartTeaser, ZitatAbo, ThemeToggle, HubBild,
PositionTable, SatzRahmen), UiText/ZitatCard/ArtikelPicker into `learn`, DeckActions/GrammarPicker into `classroom`,
41 more stylesheets into `packages/ui/src/styles` (course value differences restated in the stubs). Per-course links
in the new `src/course/components.js`; English-only switch `componentsFork`.
`extract-scripts` done 2026-12-05 (lane se-finish; check-parity, check-engine and every course's prebuild ok,
outputs compared old against new per course): new package `@icanspeak/course-scripts` (`packages/course-scripts`,
Node only, never bundled) with the 34 `.mjs` scripts that were identical or differed in comments only (28 + 6,
among them `clean-prerender`, `check-lehrwerk-leak`, `check-base` (strict), `check-pillen`, `check-pruefungen`,
`check-premium`, `validate-wortgeschichte`, `validate-partner`, `check-grammatik-ui`, `lib/pdf-art`,
`lib/stockfoto`). `lib/app.mjs` finds the course app (the app whose `scripts/` holds the started file, else the
cwd) and resolves app paths, app modules and npm packages (sharp, playwright, pdfkit, astro) from it. The apps'
package.json scripts run `node ../../packages/course-scripts/<x>.mjs`; `apps/<course>/scripts/<x>.mjs` are
`export *` stubs, so `node scripts/<x>.mjs`, `check-content`'s list and imports keep working. Diverged scripts
(PDF generators, `check-links`, `build-paid-manifest`, `lib/wiktionary`, …) and the Python tools stay per course.
`extract-live-quiz` done 2026-11-29 (lane se-classroom, quick check): `liveQuiz/{host,player,builder,
chapters,recordView,sound,questions}`, `quiz.js`, `liveQuizNav.js`, `LiveQuizLink.astro` and
`styles/quiz-record.css` in `@icanspeak/classroom` (stubs at the old paths; `live-quiz.css` and
`quiz-builder.css` stay where `extract-identical` put them, `@icanspeak/ui`). New per-course file
`src/course/liveQuiz.js` (`defineLiveQuiz`, keys in `packages/classroom/src/liveQuiz/course.js`):
`lang`, `createPath`, `emptySetHint`, the nickname lists (`names`, factory `liveQuiz/nicknames.js`
applied by the Node-reachable `lib/liveQuiz/names.js` stub), `wortfallenArticle`, and the language
logic of the quiz chapters as hooks (`verbItems`, `refRow`, `prepRegex`); slugs come from
`SECTION_PATHS`. `legacy.noBaseLinks` (English) and `legacy.navQuizPaths` (French) keep latent link
bugs as they were (fix = drop the switch). `chapters.js` gives byte-identical output old vs new in all
five courses; see `reports/extract-live-quiz.md`.
`extract-audio` (lane se-learn, 2026-11-29, done; check-parity and check-engine ok, the five course
builds are left to the lane's next full build): `audioPlayer`, `audioSource`, `redewendungenAudio` and
`drillAudio` in `@icanspeak/learn` (`uiSound` and `audioSlug` were already done), stubs at the old
paths. `drillAudio` is the factory `createDrillAudio(audioSlug)` over two new `audioSlug` plugin
members, `drillLetters` and `drillCapital` (each course's map moved unchanged; drill file names checked
old against new in Node). The idioms voice is `course.locale`, the app fallback URL `siteOrigin +
basePath`; the player's play-button fallback label is "Play" everywhere (was German in four courses).
`extract-progress` (lane se-learn, 2026-11-29, done; check-parity and check-engine ok, old vs new checked
in Node per course, the course builds are left to the lane's next full build): `progress`, `versuche`,
`versucheSenden`, `nextStep`, `examDashboard`, `fehlerSeite` and the components `NextStepCta`,
`FehlerSprache` in `@icanspeak/learn` (`topicStatus`, `aufgabenStatus`, `fehler` were already there),
stubs at the old paths. The course's part is `src/course/progress.js`: `pageRef` (URL → exercise ref,
moved unchanged), `recentPath` (English: `englishPath` for old recents, else null) and `examLabelKeys`.
nextStep reads `sections.placementTest/exercises/grammar` and `levelAnchor`. English-only switches
`progressNoBase` (latent base-path bugs kept) and `mistakesNoLang`.
`extract-cards-srs` (lane se-learn, 2026-11-29, done; check-parity and check-engine ok, lexicon checked old
against new in Node per course, the course builds are left to the lane's next full build):
`wortschatz-app`, `VokabelTrainer`, `LernsetPicker`, `deckSwap`, `cardLangPicker`, `vokabelFoto/*`
and the `bildkarten/*` drawings in `@icanspeak/learn` (`srs`, `srsSync`, `glossen`, `lernsets`,
`cardLangGloss` were already there), stubs at the old paths. `lexicon.js` is the Node-safe factory
`createLexicon(options)`: each course's `src/lib/lexicon.js` imports its level files and sidecars and
passes its noun rules (`cardGender`, `cardNounExtra`) and keeps its own extras (`SPANISH_LEVELS` …,
re-exported article helpers). The course's part of the trainer is `src/course/cards.js` (slugs,
deckSwap's `trainerRoute`, the side list's driving/business decks, French article helpers, English's
phrasal-verb chip); course-language text gets `brand.pillLang`. English-only switches `cardsFork`
(the German fork's trainer: "Erklärung auf Deutsch", lang="de" labels) and `cardsNoBase` (latent
base-path bugs). `vokabeltrainer.css` (course palette/article colours) and `lernsetKeywords.js`
(search data) stay in the apps.
`extract-grammar-workspace` (lane se-learn, 2026-11-30, done; check-parity and check-engine ok, the course
builds are left to the lane's next full build): `grammarWorkspace`, `practiceWorkspace`, `grammarRun`,
`ruleIntro`, `ruleColumn`, `exerciseRule`, `practicePicker` and the components `PracticePicker`,
`GrammarActions`, `TopicRail` in `@icanspeak/learn` (`grammarTasks`, `grammarUi` were already there;
`answerMatch`/`exampleGap` are the `answer`/`gap` plugin factories since extract-language-plugins), stubs
at the old paths. The course's part is `src/course/workspace.js` (defaults in `workspaceCourse.js`):
lang attributes, the done table's plural article, the "Also correct" quoting (French « »), the sign-in
path, the worksheet button's label (IT/PT still `pr.open`) and TopicRail's exam links; slugs come from
`sections.*`, the print footer from `course.name`, the speech voice from `course.locale`. English-only
switch `grammarNoBase` (latent base-path bugs).
`extract-search` (lane se-learn, 2026-12-01, done; check-parity and check-engine ok, the index checked old
against new in Node per course (byte-identical), the course builds are left to the lane's next full build):
`searchIndex.js` is the factory `createSearchIndex(src)` in `@icanspeak/learn`; each course's
`src/lib/searchIndex.js` keeps its imports and passes them in with `src/course/searchData.js` (keywords,
topic and page rows with `$`-marked generated blocks, slugs, verb preview/forms; generated from the old
copies, literals and comments verbatim). `SiteSearch.astro` is in the package (stubs import the app's
`site-search.css`); the course's part is `src/course/search.js` (`verbFormStopwords`, `sucheSeitenSkip`),
the verb preview gets `brand.pillLang`. `build-suche-seiten` is `sucheSeiten.mjs` (reads dist/, strips
`course.basePath`, entry languages derived from `entryLanguages()` as in French). English-only switches
`searchNoBase` (latent base-path bug) and `searchFork` (lang="de").
`extract-einfach` (lane se-learn, 2026-12-01, done; check-parity and check-engine ok, every course's path
resolved old against new in Node, the course builds are left to the lane's next full build): `einfach-app`,
`einfach-view`, `einfach-content` (the factory `createEinfachContent(articles)`) and `styles/einfach.css`
in `@icanspeak/learn`, stubs at the old paths. The course's part is `src/course/einfach.js` (defaults in
`einfachCourse.js`): the article rules (`articles`: placeholders, hints, card front/plural, lexicon
article task, row "why"), lang attributes, voice, Bruno's lines, gap spacing (French no-break spaces),
the help tag, the account path and the placement jumps. The path data (`einfach-pfad.json`) and the
fixtures stay per course. English-only switch `einfachNoBase` (latent base-path bugs).
`final` (lane se-finish, 2026-12-06): `dup-report-after.md` (diverged 455 → 212 files, 111,786 → 38,591
lines; identical 233 → 491, mostly stubs), root CLAUDE.md and the five ARCHITECTURE.md say where shared code
lives and how a fix reaches all courses, owner summary `_FINAL-REPORT.md`; check-engine fix in
`course-scripts/check-whynot.mjs` (package import instead of `../learn/src`).

Inputs: `node scripts/dup-report.mjs --md docs/shared-engine/dup-report.md` (the full per-file report,
committed as the "before" snapshot), five read-only per-course reviews (one subagent per course, their
findings are folded in below), the apps' ARCHITECTURE.md, DEPLOY.md, and the Upstream sync queue.

Scope of the numbers: per course app `src/lib`, `src/components`, `src/layouts`, `src/integrations`,
`src/styles`, `src/middleware.js` and the app's own `scripts/`. **Not** counted: `src/pages`, `src/data`,
`src/content`, `public/` (pages are discussed in §6).

---

## 1. The numbers

828 distinct paths; per course 716 (english) to 759 (portuguese) files. Lines = the longest copy.

| class | files | lines | meaning |
|---|---:|---:|---|
| identical | 233 | 22,940 | byte-identical in all five |
| normalised | 5 | 310 | identical after whitespace + the course's own strings (base path, course name, locale, code) |
| diverged | 455 | 111,786 | in all five, different after normalising |
| partial | 35 | 5,326 | in 2-4 courses |
| course-specific | 100 | 8,837 | in one course only |

The 455 diverged files split by **kind of difference** (comments stripped, then string literals and
HTML text blanked, to separate "same logic, other data" from real drift):

| kind | files | lines | what it means for extraction |
|---|---:|---:|---|
| comments only | 88 | 12,356 | the code is identical; pick neutral comments and move |
| data only | 65 | 11,002 | same code shape, only literals differ (slugs, `lang="es"`, exam names): literals → config |
| code | 302 | 88,428 | the logic differs somewhere |

How far the 302 code-diverged files are apart (lowest pairwise code-shape similarity): **161 at 97-99 %**
(a handful of lines), 64 at 90-96 %, 52 at 70-89 %, 15 at 40-69 %, 10 below 40 % (the language-logic
files: `answerMatch`, `artikelDiktat`, `verbtabellen`, `einfach-view`, `nussnacht/woerter`,
`exam/names`, `routes`, `generate-*-karte`, `check-links`).

Who is the odd one out (copies sharing one code shape): **4-1: 169 files** (the odd one is English in
160, French in 7, Portuguese in 2), 1-1-1-1-1: 64, 2-1-1-1: 32, 3-1-1: 30, 3-2: 4, 2-2-1: 3.

Course-specific files: english 17 (dead German-fork landing components, Life-in-the-UK PDF, mail
previews), spanish 3, french 0, italian 36, portuguese 44 (most of both: lexicon import sources under
`scripts/`, the business-course module).

**Summary.** Of the 693 files all five courses have, 391 (56 %) are already the same engine
(identical, normalised, comments-only or data-only), and another 161 (23 %) differ in only a few lines
of code: **~80 % of the shared files can become one copy with config and a few hooks.** The real
work is 141 files (~25k lines) whose code differs by more than a few lines: language logic and drift.

**Import graph.** 156 of the identical files (14,786 lines) can move today: nothing they import,
transitively, is diverged. The other 82 identical files are blocked by a handful of diverged
modules they import: `lib/languages.js` (blocks 37), `lib/paths.js` (29), `lib/backend.js` (24),
`lib/i18n.js` (20), `lib/langCss.js` (20), `lib/reviewBanner.js` (20, missing in 3 courses),
`lib/scriptFonts.js` (20), `lib/mascots.js` (15), `lib/audioSlug.js` (14), `lib/articles.js` (12,
French/Italian only), `lib/lexicon.js` (12), `lib/api.js` (9). Merging those first unblocks the rest.

### Why the copies differ (the five course reviews)

1. **Course data written into code** (the bulk). Route slugs (`/ejercicios`, `/exercices`,
   `/esercizi` …), `lang="es"`, voice locales (`es-ES`), exam names (DELE/SIELE, DELF/TCF, CILS/CELI,
   CIPLE/CAPLE, Trinity/IELTS) in `exam/names.js`, `ExamRail`, `LearnShell`, `Layout.astro`; town and
   office names in the games (Villabruno/Montbruno/Casalbruno/Brambleford, Questura, DEVUELTO);
   search keywords; mock quiz items; SEO strings; `CORE` UI locales. All of it becomes per-course config
   or data.
2. **English vs. the Romance line.** Spanish was cloned from English and then improved; French,
   Italian and Portuguese were cloned from Spanish. English kept the German fork's state in many
   places: old palette and logo (no `Wordmark`/`PartOfIcanspeak`, teal gradient, Sora/Fredoka), German
   leftovers (`lang="de"` on English text, the dead "Erklärung auf Deutsch" toggle, `aria-label="Abspielen"`,
   German search keywords, German `lead` strings in `LearnShell`, `UMLAUT_MAP` audio slugs), missing
   `withBase` on image sources, search rows, live-practice links and print links, `stripBase` missing in
   `SiteNav`/`ExamRail` (dead active states), `/preise`/`/mein-zugang` nav links that only 302, the
   German→English redirect layer in `routes.js`/`astro.config.mjs` where the Romance courses use
   `legacy-redirects.json` + `integrations/legacy-redirects.mjs`. English is **ahead** on: `withBase`
   for the live-quiz music (`liveQuiz/sound.js`, 2026-11-23), consistent `currentPath()`/`stripBase`,
   `audioSource.js` deriving its URL from `paths.js`, `data-base` on `<html>`, English strings in
   `grammarRun.js` (Spanish regressed to German).
3. **Genuine language logic** (needs a per-course hook, not a merge): articles and gender (`articles.js`
   in FR/IT; inline in ES/PT `lexicon.js`; a/an/some in English) used by the article games, cards,
   practice colours, Nut Night, Impostor, domino; conjugation (`verbtabellen`, `verbtabellenCore`,
   `conjugationTrainer`, live-quiz verb questions, vosotros/es-419 via `variety.js`); answer matching
   (`answerMatch.normalize`/`accentOnly`, apostrophe folding, ñ as a letter, œ); typography (French
   nbsp before `? ! : ;` and « », Spanish ¿¡, no opening mark in Portuguese) in `spielKit`,
   `knigge`, `lindenau`, `satzregen/check`, `partneruebungen`; audio slug letter maps (`audioSlug`,
   `drillAudio`: filenames must stay stable); pronunciation drill patterns (`pronunciation/patterns.ts`,
   `ausspracheTipps`, `satzmelodie` question words); writing checks (`schreibKorrektur`); clause
   swapping in `grammarWorkspace`; the example-gap stemmer (`exampleGap`); closed-class word lists
   (`klassentest/pool`); ending radars (`nussnacht`).
4. **One Romance course ahead of the others.**
   - Spanish (+French): review banner for draft UI languages and `COURSE_LANG` first-visit language
     (`i18n.js`, `languages.js`, `reviewBanner.js`, `Layout.astro`), worksheet versions
     (`lib/worksheet/version.js`, also English), the fuller `downloads.js` (Italian/Portuguese still
     have the earlier one), the dark-mode wordmark pill in `SiteFooter` (ES/FR/EN).
   - French: language switcher and slash-free canonical in `integrations/entry-pages.mjs`, entry
     languages derived in `llms-txt.mjs` and `build-suche-seiten.mjs`, `varsOf(el, globals)` in
     `i18n.js`, `examLabel()` (DALF at C1), `check-paid-leak` skipping `sourcing`, silent-instead-of-
     wrong-voice in `spielKit`, `articles.js` split out of `lexicon.js`, phrase field = course code in
     the business module.
   - Italian/Portuguese: `<Wordmark/>` in `SiteFooter`, favicon `?v=5`; Italian apostrophe folding in
     `answerMatch`, `withBase` on the Impostor join URL.
   - Portuguese: Listening-Safari level top-up (`hoerSafari/levels.js`, 2026-11-22), `makeVoice(lang)`,
     pt-PT-first voice order, the Brazilianism deny-list with self-tests.
5. **Clone leftovers** to clean up as content (not engine) work, listed for the owner: Italian
   `hoerSafari` variable `esVoice`, Portuguese `scripts/prune-a2-refs.mjs` naming Spanish ids and its
   stale CLAUDE.md, `scripts/crawl-links.mjs` comments saying `/english/`, the French/Spanish
   `businessSpanish*` file names, Portuguese slugs that are still English (`/civics`,
   `/nationality/ciple-a2`, grammar slugs), English's eleven unused landing components.

---

## 2. Proposed packages

Six workspace packages under `packages/` (the workspace already includes `packages/*`). Layered so
lower packages never import higher ones:

| package | contents (families) | depends on |
|---|---|---|
| `@icanspeak/core` | course-config contract and helpers (`createPaths`, route helpers), language registry, i18n loader, backend stand-ins (`backend`, `api`, `supabase/browser`, `monitoring`), analytics guard (`analytics`, `track`, `touchpoints`, consent), storage (`courseStorage`), small utilities (`notReady`, `safeNext`, `seededShuffle`, `fold`, `theme` …), the build integrations (`base-language`, `sitemap`, `entry-pages`, `llms-txt`, `legacy-redirects`, middleware), the language-plugin interface with defaults | — |
| `@icanspeak/ui` | layout shell (`Layout.astro`, `LearnShell`, `NavDrawer`, `Header`, `SiteNav`, `NavMenubar`, `SiteFooter`, `Wordmark`, `PartOfIcanspeak`, `CourseBar`, `SiteSearch`), mascots, the shared components and `styles/*.css` | core |
| `@icanspeak/learn` | audio (`audioPlayer`, `audioSource`, `audioSlug`, `drillAudio`, `uiSound`), progress (`progress`, `topicStatus`, `versuche`, `nextStep`, `examDashboard`), cards/SRS (`srs`, `srsSync`, `wortschatz-app`, `VokabelTrainer`, `deckSwap`, `cardLang*`, `bildkarten`, `lexicon`, `glossen`, `vokabelFoto`), grammar workspace/practice (`grammarWorkspace`, `practiceWorkspace`, `grammarRun`, `answerMatch`, `ruleIntro`, `ruleColumn`, `practicePicker`), search index, exam engine (`exam/*`, `examApp`, `pruefungsplan`), pronunciation, the step-by-step path (`einfach-*`) | core, ui |
| `@icanspeak/games` | game kit (`spielKit`, `spiele/*`, `spieleEinstellungen`, `spielMelden`), Quaki, Sentence Rain, Listening Safari, Article Sprint, Nut Night, Impostor, Brambleford/Lindenau, Knigge, Front Desk, Melody Labyrinth | core, learn |
| `@icanspeak/classroom` | live quiz, live practice, classes, class test, surveys, lesson mode (`unterricht`), timetable, partner exercises, worksheets (`arbeitsblatt`, `worksheet`), presentation | core, learn, games |
| `@icanspeak/course-scripts` | the shared build/check scripts (`check-paid-leak`, `check-lehrwerk-leak`, `build-paid-manifest`, `clean-prerender`, `check-base`, `check-links`, PDF generators, `lang-coverage` …), run as `node ../../packages/course-scripts/<x>.mjs` with the app as cwd | core |

Language plugins are **not** a package: each course keeps its own in `apps/<course>/src/course/`
(see below), because they are course content.

### How course config and data get in

- **`apps/<course>/src/course/config.js`**: one plain-JS object, no Vite or Astro imports, so
  `astro.config.mjs`, Node scripts and browser code can all import it. Keys, from the five reviews:
  `id` (english/spanish/…), `code` (en/es/fr/it/pt), `locale` (en-GB, es-ES, fr-FR, it-IT, pt-PT),
  `name`, `native`, `siteOrigin`, `basePath`, `uiBaseLang: "en"`, `courseLang` (null for English),
  `consentApp`, `seo { title, description, ogAlt, sameAs, parentOrg, titleSuffix, ogLocales }`,
  `speech { locale, langPrefix, voicePrefs, strictVoice }`, `exams { slots { goethe, telc, testdaf,
  dtz, lid }, rail, label(set) }`, `ui { coreLocales, collation }`, `brand { pill, hubCards, wordmark }`,
  `games { articles, lindenau.townName, civic { town, office, stampReject } … }`, `features { reviewBanner,
  autoUiLang, entrySwitcher, worksheetVersions, … }` (the per-course switches that keep today's
  behaviour, see §4).
- **`apps/<course>/src/course/routes.js`**: the slug tables (today's `routes.js` data, moved, plus
  named section paths such as `progress`, `account`, `quizHost`, `quizPlay`, `lesson`, `teachers`).
  The helper functions (`topicSlug`, `itemPath`, `sheetPath` …) move to core as factories over the
  tables. `src/lib/routes.js` and `src/lib/paths.js` stay as one-line stubs so `astro.config.mjs` and
  the scripts keep importing them unchanged.
- **`apps/<course>/src/course/*.js` language plugins**, one interface defined (JSDoc typedef + default
  implementation) in core: `articles` (`list`, `colours`, `withArticle`, `genderOf`, `indefinite`,
  `pluralArticle`, `stripArticle`, `drillChoice`, `validate`), `answer` (`normalize`, `accentOnly`),
  `typography` (`screenSpacing`, `questionOpen`, `nbspBeforeQuestion`), `audioSlug` (letter map,
  capital regex: must reproduce today's filenames), `conjugation`, `pronunciation` (patterns, question
  words), `writing` (rules, greeting, LanguageTool language), `grammar` (`clauseSwap`, `foldForDistance`,
  `closedClassWords`, `articleColour`), `gap` (stemmer). Each course starts from its own current code,
  so nothing changes in behaviour.
- **Data stays in the app** (`src/data`, `src/content`, `src/paid`, `public/`). Engine code that reads
  it today with relative `import.meta.glob("../data/…")` switches to **root-relative globs**
  (`import.meta.glob("/src/data/grammatik/*.json")`), which Vite resolves against the app's root, i.e.
  per course. `process.cwd()` reads keep working (the build runs in the app folder).
- **How engine modules get the config without breaking Node scripts.** About 40 different `src/lib`
  modules are imported directly by the apps' Node scripts (`scripts/*.mjs`, `astro.config.mjs`), where
  no Vite alias exists, and Node resolves a bare import from the package's own folder, not the app's.
  So:
  1. Every moved module leaves a **stub at its old path** (`src/lib/srs.js` →
     `export * from "@icanspeak/learn/srs.js";`). Pages, components and scripts keep their imports;
     the diff per step stays small.
  2. Engine modules that need course values and are used from Node are **factories**
     (`createAudioSlug(course)`), and the app stub applies them:
     `import course from "../course/config.js"; export const { slugOf, … } = createAudioSlug(course);`.
  3. Browser-only modules and `.astro` components may instead import the virtual module
     `virtual:icanspeak/course` (config + routes + plugins), registered by an Astro integration
     `@icanspeak/core/integration` that each app adds in `astro.config.mjs`. A check
     (`scripts/check-engine.mjs`, written in `extract-scaffold`) fails if a module that a Node script
     reaches imports the virtual module.
- **UI strings**: unchanged. The engine keeps using `data-i18n` keys; each app's `public/i18n/*.json`
  stays the dictionary and `base-language` renders it. (A shared base dictionary with per-course
  overrides is possible later; not part of this queue.)

### Astro components and CSS

`.astro`, `.css`, `.json` and `.ts` files are shipped as source inside the packages (no build step).
pnpm links `packages/*` into each app's `node_modules`; Vite resolves the symlink to a path outside
`node_modules`, so it treats the package as source: it compiles the `.astro` files, runs PostCSS
(including `postcss-rtlcss` from the app's config) on the package CSS and bundles the JS. Components
are imported as `import Header from "@icanspeak/ui/Header.astro"` (through the stub, so pages don't
change). Package `exports` use a wildcard (`"./*": "./src/*"`). Third-party imports used by engine
code (`qrcode`, `pitchy`, `fflate`, `@supabase/supabase-js`) are declared as `dependencies` of the
package with the apps' exact versions, so `pnpm install --offline` links them from the store.

### How each app's build bundles them

Nothing changes in the deploy model: each app is still built on its own (`astro build` in the app),
and Vite inlines the package code into that app's `dist/` (static HTML, `_astro/*.js`, CSS). There is
no runtime dependency between Workers: the packages exist only at build time. Each app's
`package.json` gets `"@icanspeak/core": "workspace:*"` (etc.). Consequences, handled in
`extract-scaffold`: a change under `packages/` must rebuild and redeploy **all five** courses
(`.githooks/pre-push` today only maps `apps/<x>/` paths and would build nothing; `pnpm run deploy`
already deploys all live apps), and `check:base` must still pass (no `/packages/…` path in `dist/`).

---

## 3. Migration order

Rules for every item: one family per item; the copies are replaced by imports (stubs at the old
paths) plus per-course config; all five courses build; `check-parity`, `check:base`, the apps'
postbuild checks and `check:i18n` stay green; **`scripts/dist-diff.mjs` shows no unintended change in
the built HTML/JS of any course** (§4). Sizes: S = up to ~15 files per course, M = ~15-40,
L = ~40-80, XL = split before running.

Order = value (fan-in, how identical, how much upcoming upstream work lands there) against risk;
blockers first.

| # | item | size | contents | why here |
|---:|---|---|---|---|
| 1 | `extract-scaffold` | S | `packages/core` skeleton + `@icanspeak/core/integration`, `src/course/config.js` in all five, deps + `pnpm install --offline`, `scripts/dist-diff.mjs`, `scripts/check-engine.mjs`, pre-push hook builds all courses on a `packages/` change, first move: a few identical leaf utilities and one identical `.astro` component (proves .astro, CSS and root-relative glob from a package) | everything depends on it; proves the build mechanics on trivial files |
| 2 | `extract-core-config` | M | `paths.js` (factory), `languages.js` (shared registry + per-course surfaces/status/`courseLang`), `i18n.js` (union: French `varsOf`, Spanish review banner + auto UI language behind `features.*`, English `stripBase`), `langCss`, `scriptFonts`, `backend`, `api`, `supabase/browser`, `monitoring`, `reviewBanner` | the top blockers: unblocks 82 identical files; fan-in ~415 |
| 3 | `extract-identical` | M (mechanical) | every identical/normalised file movable after #2 (~200 files: lib, components, 37 CSS files), one commit per family, stubs left | largest file count at zero logic risk |
| 4 | `extract-analytics-guard` | S | `analytics`, `track`, `touchpoints`, `intent`, `ConsentBanner`, iframe guard | small, used everywhere, identical except the app id |
| 5 | `extract-routes-config` | M | route helpers into core, slug tables into `src/course/routes.js`, named section paths (`progress`, `account`, `quizHost` …) | prerequisite for every "data only" file and the shell |
| 6 | `extract-near-identical` | M | the 88 comments-only files (neutral comments) and the data-only files whose literals are slugs/codes now in config | 150 files become one copy cheaply |
| 7 | `extract-integrations` | M | `base-language`, `sitemap`, `entry-pages` (French switcher behind `features.entrySwitcher`), `llms-txt`, `legacy-redirects` (English keeps its astro.config redirects as an optional plugin), `middleware` | build pipeline, low fan-in, clear diffs |
| 8 | `extract-layout-shell` | L | `Layout.astro`, `LearnShell`, `NavDrawer`, `Header`, `SiteNav`, `NavMenubar`, `SiteFooter`, `Wordmark`, `PartOfIcanspeak`, `CourseBar`, `global/nav/site-nav/mobile` CSS; English keeps its palette via a per-course `theme.css` token override and its own logo via `brand.*` | highest fan-in after core (~290); every upstream UI port touches it |
| 9 | `extract-language-plugins` | M | plugin interface + defaults in core; `src/course/{articles,answer,typography,audioSlug,…}.js` per course from today's code (FR/IT `articles.js`, ES/PT from `lexicon.js`, EN a/an/some) | needed by audio, cards, grammar and the games |
| 10 | `extract-audio` | S | `audioPlayer`, `audioSource`, `audioSlug`, `drillAudio`, `uiSound`, `redewendungenAudio` | small; slug maps must keep filenames (checked against `public/audio`) |
| 11 | `extract-progress` | M | `progress`, `topicStatus`, `versuche`, `nextStep`, `examDashboard`, `aufgabenStatus`, `fehler*` | core learner state; upstream progress ports land here |
| 12 | `extract-cards-srs` | L | `srs`, `srsSync`, `wortschatz-app`, `VokabelTrainer`, `deckSwap`, `cardLang*`, `bildkarten`, `lernsets`, `lexicon`, `glossen`, `vokabelFoto`, `LernsetPicker` | high value, 12 of 24 files identical |
| 13 | `extract-grammar-workspace` | L | `grammarWorkspace`, `practiceWorkspace`, `grammarRun`, `grammarTasks`, `answerMatch` (via `answer` plugin), `ruleIntro`, `ruleColumn`, `exerciseRule`, `practicePicker`, `exampleGap` (via `gap`), `GrammarActions`, `TopicRail` | most-used learning engine; many upstream ports |
| 14 | `extract-live-quiz` | L | `liveQuiz/*`, `liveQuizNav`, `quiz`, live-quiz CSS | 10 of 22 identical; recently ported upstream features |
| 15 | `extract-live-practice` | M | `liveUebung/*`, CSS | small, high upstream activity |
| 16 | `extract-search` | M | `searchIndex` (keywords → data), `SiteSearch`, `build-suche-seiten` | fixes English `withBase` gap on the way (flagged) |
| 17 | `extract-games-kit` | L | `spielKit`, `spiele/*`, `spieleEinstellungen`, `spielMelden`, Quaki, Sentence Rain, Listening Safari | many upstream game ports wait for it |
| 18 | `extract-games-articles` | L | Article Sprint, Nut Night, Impostor, `artikelDiktat`, `artikelPacks`, `generoDrill` | language-heavy; needs #9 |
| 19 | `extract-games-story` | L | Brambleford/Lindenau, Knigge, Front Desk (`buergeramt`), `zimmer*`, sims | story text → data, mechanics shared |
| 20 | `extract-classroom` | L | `klassen*`, `klassentest`, `umfrage`, `unterricht`, `stundenplan` | teacher tools; upstream timetable/teacher ports |
| 21 | `extract-worksheets` | M | `arbeitsblatt/*`, `worksheet/*`, `partneruebungen/*`, `praesentation*`, `folien` | Spanish/English worksheet versions behind a flag |
| 22 | `extract-exam` | M | `exam/*`, `examApp`, `examHoeren`, `pruefungsplan`, `dtzTrainer`, `ExamRail`, `ExamShell` | registry → config `exams` |
| 23 | `extract-pronunciation` | M | `ausspracheCheck*`, `aussprache*`, `pronunciation/*`, `satzmelodie*` | patterns via plugin |
| 24 | `extract-einfach` | M | `einfach-*`, step-by-step path | all five copies differ; late on purpose |
| 25 | `extract-components-rest` | L | the remaining shared components and CSS | cleanup of the long tail |
| 26 | `extract-scripts` | M | the identical and near-identical build/check scripts → `@icanspeak/course-scripts` | 41 identical scripts; no runtime effect |
| 27 | `extract-pages-eval` | S (analysis) | measure page duplication; prototype `injectRoute` with localised slugs for one family | decides how far a new course can go without copying pages (§6) |

Total: ~27 runs. Items 1-8 make the next upstream ports 1x for shell/core work; 9-19 cover the
families the open upstream items touch.

---

## 4. Risks and how each step is verified

**Verification in every item**
1. Before the change: build the five courses (or reuse the previous item's snapshot) and store each
   `dist/` outside the repo (`scripts/dist-diff.mjs snapshot`).
2. After the change: build again, `scripts/dist-diff.mjs compare`: every HTML file and every JS/CSS
   asset compared with hashed file names normalised (`_astro/x.AbC123.js` → `_astro/x.js`). Expected:
   **no difference** in HTML; JS/CSS differences only where the item says so (e.g. a module now
   bundled from another path), each one listed in the item's report.
3. The repo checks: `node C:/Users/Edgar/Projects/overclaude/buildlock.mjs "timeout 2400 pnpm build …"`,
   `node scripts/check-parity.mjs`, `pnpm check:base`, `pnpm check:i18n`, the apps' postbuild checks
   (paid/lehrwerk leak), `node scripts/check-engine.mjs`.
4. `node scripts/dup-report.mjs`: the moved files are now stubs (identical); report before/after counts.
5. Shell, games and live tools additionally: `scripts/visual-pass.mjs` on a few pages per course.

**Risks**
| risk | mitigation |
|---|---|
| Vite/Astro treat a workspace package differently than expected (`.astro` compile, PostCSS RTL on package CSS, `import.meta.glob` from a package, SSR externalising) | `extract-scaffold` proves each on a trivial file before anything else moves; root-relative globs for app data |
| Node scripts importing `src/lib/*` can't see Vite aliases | stubs at the old paths + factories; `check-engine.mjs` guards the virtual module |
| "Keep the best version" silently changes a course's behaviour | policy below: features become per-course switches set to today's behaviour; dist-diff proves it |
| Conflicts with the Upstream sync queue (it edits the same files five times) | §5: pause and gate; never both queues on one family |
| `pnpm install` / lockfile: new workspace links, offline machine | no new external packages; `pnpm install --offline`; the lockfile change is committed with the scaffold |
| Audio filenames change when slug code moves (progress keys, `public/audio`) | slug maps move verbatim per course; `audit-audio.mjs`/`check-built-audio.mjs` and dist-diff |
| i18n keys used by engine code missing in one course's dictionaries | `check:i18n` and `check-parity` in every item |
| Package code leaks a `/packages/…` path or a root-absolute URL into `dist/` | `check:base` per app; dist-diff |
| A change in a package is deployed to one course only | pre-push builds all courses on `packages/` changes; `pnpm run deploy` deploys all; noted in DEPLOY.md in `final` |
| Build time (five full course builds per item, twice with the snapshot) | the snapshot of item N is the "before" of item N+1 |
| English dead code (German leftovers, 11 unused components) tempts deletion | never delete content in this queue: unused files stay where they are; listed for the owner |

**Behaviour policy where copies diverged** (the constraint says "exactly as before"):
- *Features one course has* (review banner, auto UI language, entry-page switcher, worksheet versions,
  Safari level top-up, footer pill vs. Wordmark, favicon version …): the engine gets the most recent
  implementation; a `features.*` switch in each course's config keeps today's behaviour (on where it
  was, off elsewhere). Switching a course on later is a one-line config change for the owner.
- *Language logic*: each course's current code becomes its plugin; nothing is unified that isn't
  identical.
- *Latent bugs that only one copy has fixed* (e.g. missing `withBase` on English image sources, search
  rows and live-practice links, `stripBase` in `SiteNav`/`ExamRail`, Spanish live-quiz music path):
  the fixed version is taken only where the old one produces the same output on today's pages
  (dist-diff proves it, e.g. `withBase` is idempotent); where the output would change, keep a switch,
  and list it in the item report as "fix available, off for <course>". The owner decides.
- Every behaviour change an item could not avoid is listed in its report and collected in
  `_FINAL-REPORT.md`.

---

## 5. Sequencing with the Upstream sync queue

State today: `upstream-sync` has **9 finished port items not yet in `monorepo`** (439 files,
+14.7k/−1.8k lines: live quiz, live practice, grammar engine, progress, layout, cards/audio, persona
fixes), touching exactly the files this queue moves (`liveQuiz/*`, `liveUebung/*`, `grammarWorkspace`,
`i18n`, `Layout`, `LearnShell`, `NavDrawer`, `progress` …). **36 port items** are still open.

**Recommendation**
1. **Pause Upstream sync now**, after the item that is running (if any).
2. **Merge `upstream-sync` into `monorepo`, then `monorepo` into `shared-engine`**, before
   `extract-scaffold` runs. Extracting from the pre-port code and merging the ports afterwards would
   mean re-doing all nine ports by hand in the packages. `extract-scaffold` checks
   `git merge-base --is-ancestor upstream-sync HEAD` and ends BLOCKED otherwise.
3. Run `extract-scaffold` … `extract-layout-shell` (items 1-8) with Upstream sync paused: they touch
   nearly every file.
4. Then **resume Upstream sync item by item, each gated on its family** being extracted (table
   below), with the port prompt changed from "build in apps/english, roll out to the four others" to
   "build once in `packages/<pkg>`, add per-course data/config/plugin entries in each app". Never run
   a port and an extract item on the same family at the same time; merge to `monorepo` between them.
5. Brand-new features (Connect, writing board, dice, group games, group poster, practice counter,
   alphabet/numbers, directions, level ladder) are written directly into the packages once their
   gate is done: they never exist five times.

| open port item | gate (extract item that must be done) |
|---|---|
| `port-live-ueben-join` | `extract-live-practice` |
| `port-games-hub`, `port-game-volume`, `port-quaki-update`, `port-satzregen-polish`, `port-satzregen-modes`, `port-wege` | `extract-games-kit` |
| `port-nussnacht-update` | `extract-games-articles` |
| `port-small-game-fixes` | `extract-games-story` (touches Brambleford, Safari, Impostor) |
| `port-front-desk-update` | `extract-games-story` |
| `port-topicbar`, `port-grammar-actions-menu`, `port-brief-zeilen`, `port-stufenleiter`, `port-einfach-regel`, `port-ausfuehrlich-ueben` | `extract-grammar-workspace` (+ `extract-progress` for the last) |
| `port-print-grid` | `extract-layout-shell` |
| `port-kurzfilm-standard`, `port-hub-photos` | `extract-components-rest` (or move `MascotGuide`/`HubBild` earlier if wanted) |
| `port-guided-run-weekplan` | `extract-einfach` + `extract-progress` |
| `port-lernzaehler` | `extract-progress` |
| `port-vokabel-foto` | `extract-cards-srs` |
| `port-search-ux` | `extract-search` |
| `port-unterricht-clock`, `port-stundenplan-layout`, `port-stundenplan-words`, `port-teachers-hub`, `port-teachers-material` | `extract-classroom` |
| `port-partner-worksheets` | `extract-worksheets` |
| `port-verbinden`, `port-group-games`, `port-dice-tools` | `extract-games-kit` |
| `port-schreibtafel`, `port-gruppenplakat-bilderkiste` | `extract-classroom` |
| `port-konjugation` | `extract-language-plugins` (conjugation plugin) |
| `port-alphabet-numbers` | `extract-audio` |
| `retriage` | any time; new items get a gate when queued |

Effect: today each port is built once in English and copied four times by hand (the done ports'
commits all say "in all five courses"). After the gate, the engine part is written once; only
genuinely per-course parts (word pools, slugs, UI strings, language rules) are touched per course.
Rough estimate: the engine share of the remaining items is most of their work, so the 36 items shrink
to roughly a third of the effort, and the five copies stop drifting further apart.

---

## 6. Effect on adding a course later (e.g. Greek)

After this queue a new course needs:

1. **The app shell**: `apps/greek/` with `package.json` (workspace deps), `astro.config.mjs` (base
   path, the engine integration; a small helper in core builds the redirects/vite/postcss part),
   `wrangler.jsonc`, and the brand kit files that check-parity expects.
2. **`src/course/config.js`**: code `el`, locale `el-GR`, name/native, base path (e.g. `/ellinika`),
   SEO, exam slots (e.g. Ellinomatheia levels), speech voices, feature switches.
3. **`src/course/routes.js`**: the slug table in Greek (transliterated or Greek script, see the URL
   rule in memory: slugs in the learned language).
4. **Language plugins** in `src/course/`: articles (ο/η/το with case forms: a bigger plugin than the
   Romance ones), answer normalisation (tonos/diaeresis folding, final sigma), typography (the Greek
   question mark `;`), audio slugs for Greek script (a transliteration map that stays stable),
   pronunciation patterns, conjugation, writing checks. These are the real per-language work.
5. **Content and data**: lexicon, grammar topics, word pools, culture, exams, idioms, audio
   (`generate-vocab-audio.mjs`), UI dictionaries (`public/i18n/*.json`: today copied per course;
   most keys are identical, so a shared base dictionary would cut this further).
6. **Pages**: `src/pages` is still copied per course today (not part of the numbers above; the page
   files carry the localised slugs in their file names). Until `extract-pages-eval` decides on
   injected routes, a new course copies `src/pages` from the closest course and renames the folders.
   With `injectRoute` and the routes table, pages could become engine templates too; then a new course
   is config + plugins + data only. **Decision (`extract-pages-eval`, 2026-12-05): see "Pages" below.**
7. Non-Latin script specifics the engine must already handle generally: `scriptFonts` (Greek
   glyph coverage), search folding, `langCss`, slug transliteration. Check them in the first Greek
   item; nothing in the five Latin-script courses exercises them today.

No engine code would be copied: a fix in a game, the live quiz, the cards or the shell reaches Greek
and the other five courses with one change.

### Pages: measured, prototyped, decided (`extract-pages-eval`, 2026-12-05)

**Measured** (before the prototype; pages matched across courses by content, because the file
names carry the localised slugs; scripts in the se-finish lane's `reports/pe-measure.mjs`,
`pe-routes.mjs`): src/pages has 172 / 181 / 181 / 183 / 179 files (en/es/fr/it/pt), about 28,500
lines per course, 142,800 together. Of the 172 English pages, matched in the other four:

| kind | pages | lines (en) |
|---|---|---|
| identical in all five | 23 | 787 |
| near-identical (>= 90 % of the lines) | 35 | 10,658 |
| same structure, localised copy inline (>= 80 % after blanking strings/text) | 94 | 12,646 |
| diverged (50-80 %) | 17 | 3,212 |
| course-specific | 3 | 172 |

Each other course has 15-18 pages of its own (exams and national tracks: DELE/SIELE/CCSE, DELF/TCF,
CELI/CILS, CELPE/CAPLE, business vocabulary …). 43 pages are thin (<= 40 lines). The slug table
(`src/course/routes.js` `sections`) names 24 pages by role, and all 24 exist in every course;
34-40 pages per course are dynamic routes (`[slug]`, `[id]` …) whose slugs come from the tables.

**Prototyped**: the six QR classroom tool pages (picture box, group poster, writing board; teacher
and phone side) had an identical eight-line page file in every course (30 files). Now there is
none: `packages/classroom/src/pages.js` (`classroomPages()`) lists `{ pattern, entrypoint }` from the
course's own `paths` (src/course/bilderkiste.js, plakat.js, schreibtafel.js), each app lists its
injected pages in `src/course/pages.js`, and `@icanspeak/core/integration` calls Astro's
`injectRoute` for every entry. The routes keep their localised slugs (/enseignants/boite-a-images,
/image …); the built HTML is the same (snapshot compare); the checks that walk src/pages
(check-links in es/fr/it/pt, the English old-address redirects) read `src/course/pages.js` too.

**Decision**:
1. Injected routes are the pattern for **engine-owned pages**: a page whose file is only an import
   of a package component (or an identical JSON endpoint) moves to `<pkg>/src/pages.js` and the app's
   `src/course/pages.js`, its pattern taken from the course config or the `sections` table, never
   a hard-coded slug. Next candidates: the other 17 identical pages (the JSON endpoints,
   `games/index`, `word-stories/review`, `cambridge/[slug]`-style wrappers), then the 35
   near-identical ones once their few differing lines are config (`features.*`) — family by family,
   with the family's extract item, not as one big move.
2. The ~110 **localised-copy and diverged pages stay files** in each course for now: their copy is
   inline in the markup, so templating them first means moving that copy into i18n/config, which is
   content work per page and course, not a mechanical move. Revisit page by page when a page is
   touched anyway (port or redesign).
3. **Course-own pages** (exams, national tracks) stay files in that course for good.
4. For **Greek** this means: config + plugins + data + the injected engine pages for free, plus a
   copy of the ~110 localised pages from the closest course (to translate anyway) and its own exam
   pages. Roughly 60 of ~175 page files would no longer be copied once decision 1 is done.
