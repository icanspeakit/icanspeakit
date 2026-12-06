# Shared engine: Abschlussbericht für Edgar

Stand 2026-12-06, Branch `se-finish` (Lane-Ende des Shared-engine-Umbaus). Details: `PLAN.md`,
Duplikat-Zahlen vorher `dup-report.md`, nachher `dup-report-after.md`.

## Was jetzt anders ist

- Der gemeinsame Code der fünf Kurse (Englisch, Spanisch, Französisch, Italienisch, Portugiesisch)
  liegt jetzt **einmal** in `packages/`, nicht mehr fünfmal in `apps/<kurs>/src/lib` usw.
- Sechs Pakete:
  - `@icanspeak/core`: Kurs-Konfiguration, Routen, Sprachen, i18n, Backend-Platzhalter, Analytics/Consent,
    Build-Integrationen, Schnittstelle für Sprach-Plugins.
  - `@icanspeak/ui`: Layout, Navigation, Footer, Maskottchen, gemeinsame Komponenten, CSS.
  - `@icanspeak/learn`: Audio, Fortschritt, Karteikarten, Grammatik-Arbeitsfläche, Suche, Schritt für
    Schritt, Prüfungen, Aussprache, „Why not …?“.
  - `@icanspeak/games`: Spiele-Baukasten und alle Spiele.
  - `@icanspeak/classroom`: Live-Quiz, Live-Üben, Klassen, Klassentests, Unterrichtsmodus, Stundenplan,
    Arbeitsblätter, QR-Werkzeugseiten.
  - `@icanspeak/course-scripts`: gemeinsame Build- und Prüfskripte (nur Node, landen nicht auf der Seite).
- Jeder Kurs behält nur sein Eigenes: `apps/<kurs>/src/course/*.js` (Einstellungen, URL-Slugs,
  Sprachregeln wie Artikel, Antwortvergleich, Typografie, Aussprache), Inhalte (`src/data`,
  `src/content`), Wörterbücher (`public/i18n/*.json`) und die Seiten (`src/pages`).
- Die alten Dateien unter `apps/<kurs>/src/lib` usw. sind meist Einzeiler, die aufs Paket zeigen.
- Deploy bleibt gleich: jeder Kurs ist sein eigener Cloudflare Worker, der Paket-Code wird beim Build
  mit eingebaut. Keine Abhängigkeit zwischen den Workern zur Laufzeit.

## Wie ein Fix jetzt alle Kurse erreicht

- Fehler einmal im Paket beheben (`packages/<paket>/src/…`), fertig für alle fünf Kurse.
- Braucht ein Kurs etwas anderes: ein Konfig-Wert oder Schalter `features.*` in
  `apps/<kurs>/src/course/config.js` (erklärt in `packages/core/src/course.js`), keine Kopie.
- Texte weiterhin in jedem Kurs in `public/i18n/*.json`.
- Wichtig: eine Änderung in `packages/` muss für **alle fünf** Kurse gebaut und deployt werden. Der
  pre-push-Hook baut dann alle fünf; `pnpm run deploy` deployt alle.
- Neue Upstream-Ports (deutschacademy) werden jetzt einmal im Paket gebaut statt fünfmal.

## Zahlen vorher / nachher (`scripts/dup-report.mjs`)

Gezählt: `src/lib`, `src/components`, `src/layouts`, `src/integrations`, `src/styles`, `scripts` der fünf
Kurse (ohne Seiten, Daten, `public/`).

| | vorher (27.11.) | nachher (06.12.) |
|---|---:|---:|
| identisch in allen fünf | 233 Dateien, 22.940 Zeilen | 491 Dateien, 3.771 Zeilen (fast nur Einzeiler-Stubs) |
| auseinandergelaufen (in allen fünf, aber verschieden) | 455 Dateien, 111.786 Zeilen | 212 Dateien, 38.591 Zeilen |
| davon „nur Kommentare“ / „nur Daten“ | 88 / 65 | 1 / 25 |
| nur in 2-4 Kursen | 35 | 36 |
| nur in einem Kurs | 100 | 101 |

- Auseinandergelaufener Code: von rund 112.000 auf rund 39.000 Zeilen (je Kurs-Kopie gezählt die längste).
- Dafür neu: 716 Dateien in `packages/` (einmal statt fünfmal).
- Was noch verschieden ist, ist überwiegend echte Sprachlogik und Englisch als Sonderfall (Englisch ist in
  96 der übrigen Fälle der Ausreißer).

## Was sich auf den Seiten sichtbar geändert hat

Ziel war „sieht genauso aus wie vorher“. Nicht ganz vermeidbar (alles klein):
- Ersatztexte, die nur aufblitzen, wenn ein Wörterbuch-Schlüssel fehlt, sind jetzt Englisch statt Deutsch
  (Audio-Player „Play“, Live-Quiz, Grammatik, Fortschritt). Alle Schlüssel sind vorhanden, also unsichtbar.
- Englisch, Schritt für Schritt: nutzt jetzt die neuere gemeinsame Logik: 75 Lückenaufgaben haben ihr
  eigenes „Warum“, 3 Satzaufgaben akzeptieren eine andere Wortstellung.
- Englisch, HubBild: der Alt-Text kommt jetzt aus `hub-bilder.json`.
- Spanisch, Arbeitsblatt `lokale-praepositionen`: der zweite Satz der Zimmer-Aufgabe bleibt jetzt erhalten
  (alter Regex-Fehler).
- Italienisch/Portugiesisch, Schritt für Schritt: Hilfe-Etikett zeigt IT/PT statt „ES“.
- CSS-Reihenfolge und JS-Bündel haben sich verschoben; geprüft, keine sichtbare Wirkung.

## Bewusst behalten (Fix liegt bereit, Schalter aus)

- Englisch hat viele alte Pfad-Fehler aus der deutschen Vorlage (Links ohne `/english`). Die sind als
  Schalter erhalten, damit nichts ungeprüft anders wird: u. a. `touchpointsNoBase`, `routeWithBase`,
  `progressNoBase`, `cardsNoBase`, `grammarNoBase`, `searchNoBase`, `einfachNoBase`, `examRailNoBase`,
  `impostorNoBase`, `pronunciationLegacy`, `componentsFork`, `legacy.noBaseLinks`.
- Beheben = Schalter in `apps/english/src/course/config.js` (bzw. `games.js`, `liveQuiz.js`) löschen.
- Am dringendsten: `legacy.noBaseLinks`: QR-Code und Beitritts-Link im englischen Live-Quiz/Klassen
  verlieren `/english`.
- Französisch `legacy.navQuizPaths`: Quiz-Knopf im Menü erscheint auch auf den Quizseiten.

## Was Edgar ansehen sollte

- **Builds auf diesem Laptop zu langsam.** Ein einzelner Kurs-Build braucht ohne Last 6-10 Minuten,
  unter Last (andere Lanes bauen parallel) über 40 Minuten (siehe unten). Für Releases die Builds laufen lassen, wenn sonst nichts baut; ggf. `overclaude\work` von
  Windows Defender ausnehmen (das Kopieren von `public/audio` dauert 10+ Minuten).
- Englische Pfad-Schalter oben nach und nach abschalten (mit kurzem Blick auf die Seite).
- Inhalte noch in falscher Sprache (Content-Arbeit, je eine Datei): z. B. spanische Spitznamen/Hinweise im
  italienischen/portugiesischen Live-Quiz, spanische Artikel-Regeln in it/pt/fr-Spielen, deutsche
  Standardtexte „Beispiel i von n“ / „Die Regel“ in Arbeitsblättern, Englisch „Wortschatz-Bingo“,
  „Nicos Weg“ im Plan. Vollständige Liste in den Item-Berichten.
- Offene Entscheidungen aus früheren Ports: Supabase-Migrationen (Lernzähler, Verbinden-Sets) anwenden,
  Fotoroute für eigene Wortlisten, Alphabet/Zahlen-Audio (ElevenLabs oder Browser-Stimme), unverlinkte
  Prototyp-Seiten freigeben.
- Nie auf echten Handys getestet: Nut Night, Quaki, Sentence Rain, Schreibtafel/Plakat, Stundenplan,
  Themenleiste, Konjugationstrainer.
- Build ist nicht ganz reproduzierbar (zufällige Antwort-Reihenfolge in Quiz-Kapiteln, zufällige
  SVG-IDs): bei Gelegenheit festen Zufall (Seed) nehmen.

## Was noch nicht gemeinsam ist

- Etwa 110 Seiten je Kurs mit Text direkt im Markup (Entscheidung in PLAN.md §6: bleiben vorerst Dateien).
- Daten-/Sprachdateien je Kurs (Wortlisten, Spieltexte, Prüfungsseiten): gehören zum Kurs.
- Englisch hat noch 47 eigene Komponenten und 34 eigene Stylesheets (alte Version aus der deutschen
  Vorlage), dazu eigenes Front Desk und älteres Artikel-Diktat.
- Hub und Linguistics haben eigene Kopien von `analytics.js` und Consent-Banner (check-parity vergleicht).

## Checks in diesem Abschluss

- `check-parity`: ok. `check-engine`: ok, nachdem ein Fehler aus `port-whynot-engine` behoben wurde
  (`check-whynot.mjs` griff per relativem Pfad ins learn-Paket, jetzt über `@icanspeak/learn`).
- `check:i18n`: 0 Befunde. `check:whynot` (en, es): ok.
- Builds (6.12., einzeln nacheinander, Stand 410e0a94): **alle acht Apps grün**, Postbuild-Checks inklusive.
  Englisch 8 Min., Spanisch 6 Min., Französisch 7 Min., Italienisch 10 Min., Portugiesisch 10 Min., Hub,
  Admin, Linguistics je unter 1 Min. Vorher liefen Englisch und Portugiesisch unter Last (andere Lanes bauten
  parallel) ins 40-Minuten-Limit; das war Last, kein Fehler.
- Warnungen ohne Fehler: „entry-pages: home hero not found, intro skipped“ (es, fr, it, pt) und
  „llms.txt is over 10 KB“ (pt). Bei Gelegenheit ansehen.
