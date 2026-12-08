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
  [/^\/comprension-auditiva\/?$/, "hoeren"],
  [/^\/comprension-lectora\/?$/, "lesen"],
  [/^\/expresion-oral\/?$/, "sprechen"],
  [/^\/ejercicios\/?$/, "uebungen"],
  [/^\/pronunciacion\/?$/, "aussprache"],
  [/^\/vocabulario(\/|$)/, "wortschatz"],
  // Wort des Tages and every word page: the card first explains what etymology is.
  [/^\/conocimientos\/historias-de-palabras(\/|$)/, "wortgeschichte"],
];

mountMascotHelp(PAGES);
