# DIPA-Wachstum icanspeak.it, Dezember 2026

Branch `dipa-growth` (Basis `monorepo`). Nichts gepusht, nichts deployt.

## Ausgangslage

PostHog (Okt–Dez 2026): ChatGPT ist die größte Quelle. Besucher holen ein kostenloses PDF und gehen wieder.
Wer online übt, den Einstufungstest macht oder auf eine Prüfung trainiert, kommt 3–5-mal so oft zurück.
Jede Änderung unten macht aus dem einmaligen Download einen Weg zurück zum Üben.

## Was gebaut wurde

1. **QR- und Link-Block in den PDFs** (alle fünf Kurse: Englisch, Spanisch, Französisch, Italienisch, Portugiesisch).
   - Fußzeile auf jeder Seite: ein klickbarer Kurzlink, Seitenzahl links.
   - QR-Codes nur als gestaltete Hinweisboxen: auf Seite 2, am Ende, bei Kapitelanfängen ab 40 Seiten.
   - Logo im QR-Code, Fehlerkorrektur H, mindestens 20 mm, Ruhezone bleibt.
   - Abstand von mindestens 12 mm zwischen Inhalt und Fußzeile; keine einzelnen Waisenzeilen.
   - Kurzlinks im Muster `icanspeak.it/<kurs>/<wort>`, 301 am Edge, UTM-Tags bleiben erhalten.
     Daten in `data/short-links.json`; Prüfungen: `scripts/check-short-links.mjs`, `scripts/check-pdf-qr.mjs`.
   - UTM: `utm_source=pdf`, `utm_medium=qr` bzw. `pdflink`, `utm_content` je Platzierung (page2 / end / chapter-<slug>).
2. **„Und jetzt?“-Karte**: erscheint auf den Wissens-/Download-Seiten schon beim Öffnen des PDF-Blatts, nicht erst nach dem Download.
   Das Event `wissen_next_step` trägt `shown: "on_open"`, damit PostHog vorher/nachher vergleichen kann.
3. **Aktualität**: sichtbare Zeile „Stand: <Monat Jahr>“ (bzw. „Updated: …“) auf Download- und Prüfungsübersichten,
   Datum aus der letzten Git-Änderung der Datendateien zur Build-Zeit. `dateModified` im JSON-LD, wo es JSON-LD gibt
   (Englisch, Französisch, Spanisch). Neu: `packages/core/src/freshness.js`.
4. **llms.txt**: pro Kurs unter 10 KB (Englisch 9632, Italienisch 9644, Portugiesisch 9401, Französisch 9929,
   Spanisch 10089 Bytes bei Limit 10240). Reihenfolge: Start, Prüfungen, Downloads, Grammatik, Fertigkeiten.
   Hub-llms.txt war schon klein und blieb unverändert.
5. **Sprachseiten für Downloads**: `ar`, `id`, `vi`, `hi`, `tr`, `uk` unter `/<sprache>/<download-seite>` in allen
   fünf Kursen, erzeugt wie die bestehenden Kopien. Nur die Download-Seite ist übersetzt (Teilwörterbuch
   `public/i18n/entry/<code>.json`, Registry-Flag `entryOnly`). Keine Länderseiten, keine erfundenen lokalen Fakten.
6. **Start-Seite beruhigt** (Feedback von Edgar): ein dunkler Grund, ein Muster-Streifen, kein hellblaues Band, Gelb nur am Button.

## Parallel-Lane `dipa-growth-downloads`

`git merge --no-edit dipa-growth-downloads` ergab „Already up to date“: die Commits 212a45e5, ed8a35f6 und c766b4c1
waren schon im Branch. Es gibt keine offenen Punkte dieser Lane außer den unten genannten.

## Nicht gemacht / offen

- **Prüfungspläne „In 4 Wochen zur Prüfung“**: nicht Teil dieser Queue, nicht umgesetzt.
- Monatsnamen werden im Build auf Englisch gerendert (nur das Label ist übersetzt); lokalisierte Monatsnamen fehlen.
- Die Texte in ar, hi, vi, id, tr, uk sollte ein Muttersprachler gegenlesen.
- Im Arbeitsverzeichnis liegen unversionierte Dateien `apps/italian|portuguese/public/downloads/grammatik-*.pdf`
  (gehören dem Owner, unberührt).
- Kein Browser-Test der „Und jetzt?“-Karte.
- Vor dem Deploy: PDFs stichprobenartig im Druck prüfen; Kurzlinks erst nach dem Deploy tatsächlich auflösbar.

## Prüfungen dieses Laufs

Siehe `reports/final.md` im overclaude-Projekt (check-parity und Builds).
