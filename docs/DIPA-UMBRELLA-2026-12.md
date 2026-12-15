# DIPA-Dach: icanspeak.it (Stand 08.12.2026)

Branch `dipa-umbrella`, Basis `monorepo`. Nichts gepusht, nichts deployt.

## Was sich geändert hat

1. **Startseite (Hub):** neue Gruppe „German“ unter den Kursen mit drei Karten für deutschacademy.com,
   pflegeplace.com und arztdeutsch.com, als externe Seiten markiert.
2. **Startseite (Hub):** neuer Abschnitt „About icanspeak“ mit allen vier Seiten, dazu ein Link im Footer.
   Die Domains stehen dort als Text, die Links liefern schon die Karten.
3. **Alle fünf Kurse:** im großen Footer „Learning German? deutschacademy.com“. Der schmale Footer
   (Lektionen, Spiele, Übungen, Prüfungen, Einstufungstest) bleibt ohne.

Alle Texte gibt es in en, de, es, pt, fr, it, ru (Kurse: in den UI-Sprachen des jeweiligen Kurses).

**UTM in PostHog:** `utm_source=icanspeak`, bei den Hub-Karten mit `utm_medium=hub&utm_campaign=german-tiles`,
im Kurs-Footer mit `utm_medium=footer`. Wer nur nach `utm_medium=crosslink` filtert, sieht diese Klicks nicht.

## Wo du schauen kannst

Hub-Vorschau: `pnpm --dir apps/hub exec astro dev --port 4401 --host 127.0.0.1`

- http://127.0.0.1:4401/ (Karten unter den Kursen)
- http://127.0.0.1:4401/#about

Der Kurs-Footer ist in der Hub-Vorschau nicht enthalten. Dafür:
`pnpm --dir apps/english exec astro dev --port 4391 --host 127.0.0.1`

- http://127.0.0.1:4391/english/ (ganz unten)

Die Sprache stellst du auf dem Hub über das Sprachmenü um.

## Prüfungen

- `check-parity`: ok. Je eine Warnung bei spanish, french und portuguese (die Kurssprache ist auch UI-Sprache).
- `build:hub`: ok. Die drei Karten und `#about` sind in der gebauten Startseite.
- `build:english`: ok (1723 Seiten). Der Footer-Link ist in der Ausgabe.
- Die anderen vier Kurse wurden beim Footer-Schritt gebaut, in diesem Lauf nicht noch einmal.

## Was offen ist

- **Ansehen:** Die Änderungen wurden nur gebaut, nicht im Browser angeschaut (auch nicht mobil).
- **Merge und Deploy:** Ein Push deployt nicht. Nach dem Merge den Hub und alle fünf Kurse einzeln deployen:
  `pnpm --dir apps/<app> run deploy`.
- **Übersetzungen:** Die nicht-englischen Texte sollte noch jemand mit der jeweiligen Muttersprache lesen.
- **Andere Seiten:** Die Footer-Zeile „Ein Projekt von icanspeak“ gehört in die anderen Repos und wurde hier
  nicht geprüft. Ihr Link auf `https://icanspeak.it/?utm_source=…` funktioniert live (Antwort 200).
- **`llms.txt` des Hubs:** nennt die drei deutschen Seiten nicht. War nicht Teil des Auftrags.

## Außerhalb dieses Auftrags gefunden: Kurs-Links mit UTM liefern 404

`https://icanspeak.it/english/?utm_source=test&utm_medium=check` antwortete am 08.12.2026 mit **404**.
Das ist schon live so und kommt nicht aus diesem Branch. Solange es so ist, keine Links mit Parametern auf
Kursseiten setzen oder verteilen (Anzeigen, Newsletter, Cross-Links der anderen Seiten). Die Startseite
`icanspeak.it/?…` ist nicht betroffen.

Vermutete Ursache, nicht nachgewiesen: In `apps/english/wrangler.jsonc` passt die Route `icanspeak.it/english`
(ohne `*`) nicht auf Adressen mit Parametern. `/english/?…` wird auf `/english?…` umgeleitet und landet dann
beim Hub. Das sollte als eigene Aufgabe geprüft werden.
