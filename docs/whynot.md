# "Why not …?": `whyNot` – why a wrong answer does not fit

`whyNot` on an exercise item: `{ "wrong answer": "why it does not fit" }`. Port of deutschacademy's
"Warum nicht …?" (docs/whynot.md there); the engine is built once in `@icanspeak/learn` and works
in all five courses. Content so far: the English pilot `apps/english/src/data/grammatik/als-oder-wenn.json`
(when or if?, exercises 1 and 3).

- **Topic page:** after a wrong check, under "Why?", the line "Why not “X”?" for exactly the answer
  the learner picked (gap sentences `fill`, gap texts `story`, tables `table` – for tables in the
  fix table after "Check", or, with `instant`, straight under the row).
- **Instant tables:** `"instant": true` on a `table` exercise (as on `fill`) judges each row the
  moment a pill is tapped, no "Check" button; a wrong pick shows the row's `why` and its whyNot line
  under the row, the wrong pill wobbles, the right one pops, the lines slide open.
- **Live practice, board:** "Common mistakes → Why? → More on this": first the answers the class
  really wrote, the others behind "Other answers".
- **Phone:** the learner's own "My results" view does not exist in icanspeak yet; it comes with
  `port-live-ueben-review` and will use the same `whyNotFor`.

## How it works

- Same answer = equal after `whyNotKey` (`packages/learn/src/whyNotMatch.js`): case, spaces, final
  punctuation (. ! ? … ; :) and quote style (“” "" ‘’ '' «») do not count. Exception as in the course's
  answerMatch.js: for the course's polite forms (`polite` in `src/course/answer.js`) case counts.
  The page (`grammarWorkspace.js`), the board (`@icanspeak/classroom` `liveUebung/lehrkraft.js`)
  and the check all use this one function (`packages/learn/src/whyNot.js` binds it to the course).
- `pnpm --dir apps/<course> check:whynot` checks all topics of that course and shows the coverage per
  topic (gaps = fill + story, rows = table). `--open` lists every gap/row without whyNot;
  `check:whynot present-simple` only one topic. It runs in every course's `prebuild` with `--prebuild`:
  errors only, and they stop the build.
- Errors: key is a right answer (`answer`/`also`, also after the normalising above), empty key or text,
  text over 220 characters, two keys the same after normalising, whyNot on an item without `why`,
  whyNot on a type the page does not show it for (match, build …).

## Writing rules

**Where:** every gap of `fill` exercises and every `story` segment with `blank`; `table` rows get
2–3 typical wrong whole sentences. Nothing for `match`, `build` or other types. Only on items that
have a `why`.

**Which wrong answers:**
- If the gap has choice pills (`choices` on the exercise or item, or the exercise's own answers):
  every option that is not right.
- Otherwise the 3–6 answers learners at this level really write: the forms the topic contrasts, the
  most common neighbour form, the typical first-language mistake where it is typical.
- Table rows: the sentence as a learner would type it, with the same final punctuation as the answer.
- Never a key that is accepted (`answer` / `also`). If a "wrong" answer is in fact also right: no
  whyNot for it; name it in the report as a candidate for `also`.
- Where the final punctuation is the point (punctuation topics), a whole sentence does not work:
  "Are you coming." and "Are you coming?" are the same key. Use only the gap itself ("." / "?").

**Text:**
- In the course language, 1–2 short sentences, at most 220 characters, at the level of the topic
  (A1: very short, main clauses, words from the page).
- Say what the wrong form would mean or where it belongs, and point to the clue in *this* sentence
  ("at six", "maybe you will", the subject, the verb).
- End with the right form where it helps ("…: when.").
- The same terms as the topic page and the item's `why`.
- No "Wrong!", no blame, no exclamation marks.
- Learning content: no i18n keys, no translations.

**Data:**
- Only add `whyNot`. `prompt`, `answer`, `also`, `why`, `hint`, order etc. stay. Do not fix mistakes
  in the existing content; list them in the report for Edgar.
- Keep the file's JSON format (indentation); `whyNot` goes straight after `why`.
