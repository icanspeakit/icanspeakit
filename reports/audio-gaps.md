# Audio-Lücken: Zusammenfassung für Edgar (6.12.2026)

**Alles, was vorgelesen werden darf, ist vertont: 7.038 neue Clips. Live ist davon noch nichts.**
Dafür braucht es ein Release: Branch `audio-gaps` in `monorepo` übernehmen und die fünf Kurs-Apps
deployen (dazu `apps/admin`, damit das Cockpit den neuen Stand zeigt). Nichts wurde gepusht.

## Clips pro Kurs

"Vorhanden" zählt die Clips, die die Seiten verlangen und die als Datei da sind.

| Kurs | verlangt | vorhanden vorher | vorhanden nachher | neu | fehlt noch (Absicht) |
|---|---:|---:|---:|---:|---:|
| Englisch | 15.429 | 13.379 | 14.962 | 1.583 | 467 |
| Spanisch | 13.074 | 10.464 | 12.260 | 1.796 | 814 |
| Französisch | 13.219 | 10.436 | 12.300 | 1.864 | 919 |
| Italienisch | 7.639 | 6.338 | 6.753 | 415 | 886 |
| Portugiesisch | 6.575 | 4.644 | 6.024 | 1.380 | 551 |

Neu sind: Berufe (Wörter und Beispielsätze) 5.029, Übungen nach Muttersprache 847, Lindenau-Spiel 410,
Prüfungs-Hörtexte 408, Satzmelodie 344. Im Cockpit ist "pages that expect audio but have none" für alle
fünf Kurse leer.

## Azure-Zeichen und Kosten

- Reiner Text: **342.284 Zeichen**.
- Abgerechnet vermutlich **rund 533.000**. Azure zählt auch die SSML-Tags mit (außer `<speak>` und
  `<voice>`): bei den Berufen etwa 153.000, bei den Prüfungen etwa 38.000 zusätzlich. Die Zwischenstände
  während der Arbeit haben das nicht mitgezählt.
- Damit liegt die Queue wahrscheinlich **über deiner Grenze von 500.000** (Gratis-Kontingent pro Monat).
  Fehler wegen Kontingent (429) oder Schlüssel (401) gab es keine.
- Kosten: im Gratis-Tarif (F0) 0 US$. Im bezahlten Tarif (S0) grob 9 US$, gerechnet mit etwa
  16 US$ je 1 Mio. Zeichen (Preis nicht nachgeprüft).
- **Bitte im Azure-Portal nachsehen**, welcher Tarif läuft und wie viel im Dezember verbraucht ist,
  bevor du in diesem Monat weiter vertonst.

## Was fehlt und warum

- **Karten-Erklärungen (`erklaerung`), 3.545 Clips in allen Kursen:** der Text ist die deutsche
  Bedeutung. Deutsch wird nicht vertont; ohne Datei erscheint kein Abspielknopf.
- **Englisch, 62 Clips in bezahlten Prüfungssätzen** (DTZ 2 bis 4, goethe-c1-1, telc-c1-1): der Text
  ist noch deutsch. Erst übersetzen, dann `scripts/generate-exam-hoeren-audio.mjs` laufen lassen.
- **Quiz-Musik, 6 Dateien je Kurs:** Musik, keine Sprache. Bis die Dateien unter
  `apps/<kurs>/public/audio/quiz/` liegen, spielt das Quiz seine Ersatzmelodien. Das Cockpit führt sie
  nicht mehr als Lücke.
- **Englisch `speak`:** Fehlalarm des Cockpits (nur ein Kommentar im Code), nichts zu vertonen.

## Vor dem Release wissen

- Die neuen Clips hat niemand angehört. Geprüft ist, dass die Dateien da sind: alle fünf Kurse gebaut,
  in den HTML-Seiten kein Audio-Verweis ins Leere. Stichprobe im Browser lohnt sich.
- In den DTZ-Dialogen wechseln die Stimmen der Reihe nach (Frau, Mann, ...). Eine "Mr"-Rolle kann also
  eine Frauenstimme haben.
- Nebenbei behoben: ein falscher Audio-Pfad auf der portugiesischen Startseite und der Aufnahme-Vergleich
  auf der englischen Intonationsseite.

---

# Audit vor dem Vertonen (Stand zu Beginn der Queue)

Die Zahlen unten sind der Ausgangsstand. Das dort genannte Budget von 2.000.000 Zeichen ist überholt
(es gelten 500.000), und die vorgeschlagene Satzmelodie ist inzwischen vertont.

Queue `icanspeak · Audio gaps`, item `audit`. Numbers from `node scripts/audit-audio.mjs` (rewritten for
the shared engine in this item). Full per-clip lists: `reports/missing-<course>.txt`, machine-readable
counts: `reports/audio-gaps.json`. Re-run the script after every fill; it skips nothing silently.

## How the Cockpit counts "pages that expect audio but have none"

`apps/admin/scripts/collect.mjs` (run at admin build time, writes the ignored `src/data/status.json`):
per course, every folder name in a `/audio/<folder>/…` string is "expected", and the column lists the
expected folders that do not exist under `apps/<course>/public/audio/`. It counts **folders, not
clips**: one clip in a folder clears the course for that folder, so the clip-level truth is this audit.

Two flaws, fixed in this item:

1. It only scanned `apps/<course>/src`. Since the shared engine the players live in `packages/*/src`
   (VokabelTrainer, drillAudio, examHoeren, exam engine, satzmelodieData, live quiz), so it now also
   scans `packages/*/src`. `muttersprache` and `pruefungen` were only still listed by luck (a JSON
   `_note` and page comments); `satzmelodie` and `quiz` were invisible.
2. It matched prose in comments. English `speak` came from the comment
   `(choice/cards/audio/speak/read/picker/…)` in `apps/english/src/oldux/inlineExercises.js`: **no
   page plays `/audio/speak/`; it is not a gap.** The regex now only counts a string that starts with
   `/audio/` (after a quote, backtick or `${…}`).

Folders the engine can play but a course must not have are listed in `NOT_EXPECTED`:
`erklaerung` (German gloss, see below) and `knigge` (the etiquette game builds a clip path but always
calls `voice.say(null, …)`: browser voice by design).

Cockpit column after the fix (same for all five unless noted):
`berufe` (not Italian), `lindenau`, `muttersprache`, `pruefungen`, `quiz`, `satzmelodie`.

## Per course and family: clips referenced but missing

"chars" = characters to synthesise (the text the generator would send, without SSML). Skipped clips
are counted but never voiced.

| Family | English | Spanish | French | Italian | Portuguese | Clips | Chars |
|---|---:|---:|---:|---:|---:|---:|---:|
| pruefungen (exam listening) | 131 (64 skipped, German) | 126 | 73 | 84 | 56 | 470 missing, **406** to voice | 145,646 |
| muttersprache (drills by first language) | 157 | 179 | 169 | 181 | 161 | 847 | 8,004 |
| berufe: job words (`/audio/berufe/<id>`) | 399 | 483 | 467 | 0 | 424 | 1,773 | 25,884 |
| berufe: deck example sentences (`/audio/saetze/`) | 809 | 858 | 1,000 | 0 | 589 | 3,256 | 139,943 |
| lindenau (story game lines) | 82 | 82 | 82 | 82 | 82 | 410 | 15,331 |
| satzmelodie (intonation page) | 67 | 68 | 73 | 68 | 68 | 344 | 7,456 |
| erklaerung (card explanation) | 399 | 808 | 913 | 880 | 545 | 3,545 **all skipped** | 0 |
| speak | 0 | – | – | – | – | 0 (false positive) | 0 |
| redemittel | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| redewendungen | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| hoeren | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| quiz music (not TTS) | 6 | 6 | 6 | 6 | 6 | 30 | – |
| **chars per course** | 78,812 | 94,816 | 90,009 | 26,313 | 52,314 | | **342,264** |

Pruefungen per course in characters: EN 32,208 · ES 47,203 · FR 30,161 · IT 20,334 · PT 15,740.
Berufe per course: EN 40,500 · ES 41,506 · FR 52,861 · PT 30,960. Lindenau: EN 3,098 · ES 2,950 ·
FR 3,472 · IT 2,909 · PT 2,902.

Everything already voiced stays as it is: wortschatz, lexicon saetze, aussprache-check, zungenbrecher,
wortfallen, grammatik (English) and hoeren are 0 missing in every course. **Italian redemittel,
redewendungen and berufe are complete** (the Cockpit reminder "Voice the rest of the Italian audio"
from 2026-11-24 is out of date on those three; what is really left for Italian is pruefungen,
muttersprache, lindenau, satzmelodie).

Total to synthesise for the whole queue: **342,264 characters** (budget 2,000,000). At Azure neural
TTS list price (about US$16 per million characters) that is roughly US$5.50.

### Skipped, never voiced

- **erklaerung, all courses (3,545 clips).** VokabelTrainer reads `translations.de` aloud on the
  "Auf Deutsch" face; in every course that is `deHint`, the German gloss ("Seniorenheim", "ältere
  Person"). German text must not be voiced, so the Cockpit no longer expects the folder. The play
  button only appears when a file exists, so nothing breaks.
- **English paid exam sets still in German (64 clips):** `src/paid/pruefungen/dtz/uebungssatz-2.json`,
  `-3.json`, `-4.json` (18 clips each) and `src/paid/pruefungen/saetze/goethe-c1-1.json` (7),
  `telc-c1-1.json` (3). Translate first, then voice. The free English sets are English.
- The audit flags a text as German by marker words or ä/ö/ß, and a whole source file when most of
  its texts are German; spot-checked: every other course's exam, drill, deck and game text is in the
  course language (French decks sit in folders called `dgt/`, `business-spanish/` but are French).

## Generators: what exists, what has to be written

| Family | Generator today | Needed |
|---|---|---|
| pruefungen | none (`check-pruefungen.mjs` names `generate-pruefungen-audio.mjs`, `packages/learn/src/examHoeren.js` names `generate-exam-hoeren-audio.mjs`; neither is in this repo) | new: exam sets `pruefungen/<set>/<clip>.mp3` from `clips[].script` and DTZ `pruefungen/dtz-<NN>/<part>-<id>.mp3` (Hören parts, `-bsp`, `h3-dialog-<n>`); one voice per speaker (`set.speakers`, dialog `[speaker, text]`) |
| muttersprache | none (`packages/learn/src/drillAudio.js` names `scripts/generate-muttersprache-audio.mjs`) | new: `drillTexts()` × `drillSlug()` from `src/lib/drillAudio.js`, course voice |
| berufe | Italian only: `apps/italian/scripts/generate-deck-audio.mjs` (berufe + saetze parts) | port to EN/ES/FR/PT; deck folders differ per course (read them from the globs in `src/lib/berufeWortschatz.js`: ES `dgt`, `business-spanish`; FR `dgt`, `business-spanish`; PT `imt`, `business-portuguese`; EN `berufe` only) |
| lindenau | none (English comment names `scripts/generate-lindenau-audio.mjs`) | new: `allClips()` in `src/lib/lindenau/quests.js` already gives `{ clip, text, voice }` with a voice per character |
| satzmelodie | none (`packages/learn/src/satzmelodieData.js` names `scripts/generate-satzmelodie-audio.mjs`) | new: `allLines()` of `src/lib/satzmelodieData.js` gives `{ src, text }` |
| redemittel, redewendungen, hoeren, saetze, wortschatz | `generate-sentence-audio.mjs` / `generate-deck-audio.mjs` / `generate-hoeren-audio.mjs` / `scripts/generate-vocab-audio.mjs` | nothing missing |
| quiz | not TTS: CC0 music loops (OpenGameArt, credits in `packages/classroom/src/liveQuiz/sound.js`) | copy the 6 mp3s into each course's `public/audio/quiz/` (or one shared place); until then the live quiz plays its synthesised fallback songs. Not part of this queue: for Edgar |

Course voices (Azure, from the existing generators): en-GB-SoniaNeural, es-ES-ElviraNeural,
fr-FR-DeniseNeural, it-IT-ElsaNeural, pt-PT-RaquelNeural (Lindenau has its own per-character table
in each `quests.js`).

## Fill order (most-visited pages first)

PostHog was not reachable from this unattended run (the tool needs an approval nobody could give),
so the order is by page role, not measured visits. Re-check against PostHog project 344818 (top
`$pathname` per course, last 30 days) before `fill-berufe` if the order matters for cost.

1. **pruefungen** (`fill-pruefungen`): the exam practice sets are the citizenship/residence
   landing pages (`nacionalidad/dele-a2/practica`, `cittadinanza/prova-b1/esercitazione`,
   `residence-et-nationalite/tcf-irn/serie-d-entrainement`, `nationality/ciple-a2/practice-set`,
   `trinity/ise-1/practice-set`) and the paid product; without clips the listening part shows only
   a transcript. 145,646 chars. English paid German sets excluded.
2. **muttersprache** (`fill-muttersprache`): the culture "mistakes" page and the pronunciation check
   use it; small (8,004 chars), now read by the browser voice.
3. **berufe** (`fill-berufe`): many sector pages, but the play button just hides when a clip is
   missing. Largest item: 165,827 chars (words first, then the example sentences).
4. **lindenau** (`fill-lindenau`): one game page per course, browser-voice fallback. 15,331 chars.
5. **Italian rest** (`fill-italian-rest`): after 1–4 only satzmelodie (1,380 chars) is left for
   Italian; erklaerung stays skipped (German).
6. **speak** (`fill-speak-english`): nothing to voice (false positive, see above). The item can be
   closed with that note.
7. **satzmelodie** for EN/ES/FR/PT (6,076 chars) is not covered by any queue item yet: suggest
   adding `fill-satzmelodie` (or doing it in `fill-italian-rest` for all five courses).

Within each family: English, Spanish, French, Portuguese, Italian (course size by lexicon words and
audio files; Italian is the smallest course and already furthest along).

## Wrong references fixed (instead of generating duplicates)

- `apps/portuguese/src/components/mocks/UebungenMock.astro`: the home-page pronunciation mock
  pointed at `/audio/aussprache/obrigado.mp3`; its text "Obrigado / Obrigada" is voiced as
  `obrigado-obrigada.mp3` (slugify of the text, made by `generate-sentence-audio.mjs phrases`).
  Re-pointed. No other literal path in any course points at a missing file except the quiz music.
- `/audio/wortschatz/der-hund.mp3` in `packages/learn/src/audioSource.js` is a doc-comment example,
  ignored by the audit.
