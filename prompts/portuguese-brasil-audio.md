# Brazilian Portuguese recordings for icanspeak.it/portugues-brasil/

Repo: `C:\Users\Edgar\Projects\icanspeakit` (pnpm monorepo, house rules in `CLAUDE.md`: no `cd`,
absolute paths, never push, stage by path, never print `.env.local`).

## Background

`apps/portuguese` is built twice: the European site `/portugues/` and, with
`ICANSPEAK_VARIETY=pt-BR`, the Brazilian site `/portugues-brasil/` (`apps/portuguese-brasil`,
README there). Read `apps/portuguese/src/integrations/brazil-variety.mjs` first: its `brazilize()`
turns the Portugal data into the Brazilian data (the `ptBR.form` swaps, `skip` items dropped), and
its section 4 explains audio.

All ~4,700 recordings in `apps/portuguese/public/audio/` are European (Azure
`pt-PT-RaquelNeural`, listening texts also `pt-PT-DuarteNeural`). The Brazilian build leaves them
out (except `audio/pruefungen`, Portugal's exam) and serves `public/audio-br/` as `/audio/` instead.
Today `audio-br/` is empty, so the Brazilian site uses the browser's pt-BR voice everywhere.

## Task

Fill `apps/portuguese/public/audio-br/` with Brazilian recordings, **same sub-paths and file
names** as `public/audio/` (`audio-br/wortschatz/<slug>.mp3`, `audio-br/saetze/<satzSlug>.mp3`,
`audio-br/hoeren/<id>.mp3` + its `manifest.json`, …), so no page or player changes.

1. Find the generator of every folder in `public/audio/` (`scripts/generate-sentence-audio.mjs`,
   `scripts/generate-hoeren-audio.mjs`, and whatever made `wortschatz`, `redemittel`,
   `redewendungen`, `wortfallen`, `aussprache`, `aussprache-check`, `zungenbrecher`; check git log
   if a script is missing).
2. Give each generator a variety switch (e.g. `--variety pt-BR`) instead of copying it:
   - voice `pt-BR-FranciscaNeural` (Raquel's role) and `pt-BR-AntonioNeural` (Duarte's role),
     SSML `xml:lang="pt-BR"`;
   - the text from the **Brazilian** data: run the data through `brazilize()` from
     `brazil-variety.mjs` (export what you need from there; don't fork the rules), so swapped words
     and phrases (ônibus, celular, Me parece…) are voiced in their Brazilian form;
   - the file name stays the European item's slug (the pages ask for that path), except where the
     page builds the path from the swapped text, then use what the page asks for: check by
     building the Brazilian site and listing 404s for `/audio/` (step 4);
   - output into `public/audio-br/…`; skip files that exist, so runs can be stopped and resumed;
   - Portugal-only items (dropped by `brazilize()`) get no Brazilian file.
   Default (no flag) must stay byte-identical: the European files are not touched.
3. Budget: estimate the characters first and print them. Azure F0 is 0.5 M characters/month; if
   the total is above ~450k, do words, sentences and phrases first and stop, saying what is left.
   Keys: `AZURE_SPEECH_KEY` / `AZURE_SPEECH_REGION` in the repo-root `.env.local` (as the scripts
   already read them). Respect the existing rate limits / intervals in the scripts.
4. Check: `pnpm --dir C:\Users\Edgar\Projects\icanspeakit\apps\portuguese-brasil build`, then
   `node C:\Users\Edgar\Projects\icanspeakit\apps\portuguese-brasil\preview-both.mjs` and listen to a
   few: a vocabulary deck with a swapped word (A1 unit with *bebê* / *moça*), a listening text,
   a tongue twister. The build log line "brazil-variety: audio — … Brazilian recordings in" gives
   the count. Also build `/portugues/` and confirm `dist/` has no `audio-br/`.
5. The mp3s are large binaries: check how `public/audio/` is committed today (`.gitattributes`,
   LFS?) and do the same for `public/audio-br/`. Commit scripts and audio in separate commits,
   staged by path. Do not deploy.

Report: files per folder, characters used, anything skipped and why.
