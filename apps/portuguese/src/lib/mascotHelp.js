// Tap the mascot, get help. The engine moved to the shared engine:
// packages/ui/src/mascotHelp.js (@icanspeak/ui, docs/shared-engine/PLAN.md). This course keeps
// only its own paths (the hub slugs in the learned language) and the course stylesheet.
import { mountMascotHelp } from "@icanspeak/ui/mascotHelp.js";
import "../styles/mascot-help.css";

/** Which help a path gets. The hubs only, not their subpages — except Wortschatz, where
 *  every deck page has the same trainer. */
const PAGES = [
  [/^\/cultura\/?$/, "kultur"],
  [/^\/gramatica\/?$/, "grammatik"],
  [/^\/compreensao-oral\/?$/, "hoeren"],
  [/^\/leitura\/?$/, "lesen"],
  [/^\/expressao-oral\/?$/, "sprechen"],
  [/^\/exercicios\/?$/, "uebungen"],
  [/^\/pronuncia\/?$/, "aussprache"],
  [/^\/vocabulario(\/|$)/, "wortschatz"],
  // Wort des Tages and every word page: the card first explains what etymology is.
  [/^\/conhecimentos\/historias-de-palavras(\/|$)/, "wortgeschichte"],
];

mountMascotHelp(PAGES);
