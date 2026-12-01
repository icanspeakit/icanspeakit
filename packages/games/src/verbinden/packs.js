// Connect: the packs and the rounds per session. Pure (no DOM, no Vite imports): the course page's
// frontmatter reads it at build time, seite.js in the browser.

export const RUNDEN = 5;

/**
 * The packs. `quelle` = the pool (sets.js GENERATOREN, or "folge"/"saetze" for the dots);
 * `folge` = a sequence id in the course's verbinden.json → folgen; `bild` = an OpenMoji emoji.
 * Labels are English UI text (vb.pack.<id>, vb.pack.<id>.kurz when the course has no example).
 * The course page drops a pack whose pool or sequence is empty, and fills in `niveaus`.
 */
export const PACKS = [
  { id: "grammatik", art: "paare", quelle: "grammatik", skill: "grammatik", label: "From the grammar topics", bild: "🧩" },
  { id: "gegenteile", art: "paare", quelle: "gegenteile", skill: "wortschatz", label: "Opposites", bild: "⚖️" },
  { id: "punkte-zahlen10", art: "punkte", quelle: "folge", folge: "zahlen10", skill: "wortschatz", label: "Dots: numbers 1 to 10", bild: "🔢", titel: "Numbers from one to ten", anweisung: "Connect the numbers from one to ten. Start with one." },
  { id: "punkte-zahlen", art: "punkte", quelle: "folge", folge: "zahlen", skill: "wortschatz", label: "Dots: numbers 1 to 20", bild: "🔢", titel: "Numbers from one to twenty", anweisung: "Connect the numbers from one to twenty. Start with one." },
  { id: "punkte-zehner", art: "punkte", quelle: "folge", folge: "zehner", skill: "wortschatz", label: "Dots: the tens", bild: "🔢", titel: "The tens", anweisung: "Connect the tens, from the smallest to the biggest." },
  { id: "punkte-alphabet", art: "punkte", quelle: "folge", folge: "alphabet", skill: "wortschatz", label: "Dots: the alphabet", bild: "🔤", titel: "The alphabet", anweisung: "Connect the letters from A to Z." },
  { id: "punkte-wochentage", art: "punkte", quelle: "folge", folge: "wochentage", skill: "wortschatz", label: "Dots: days of the week", bild: "📅", titel: "The days of the week", anweisung: "Connect the days of the week. The week starts on Monday." },
  { id: "punkte-monate", art: "punkte", quelle: "folge", folge: "monate", skill: "wortschatz", label: "Dots: months", bild: "📅", titel: "The months", anweisung: "Connect the months from January to December." },
  { id: "punkte-ordinal", art: "punkte", quelle: "folge", folge: "ordinal", skill: "wortschatz", label: "Dots: ordinal numbers", bild: "🏅", titel: "Ordinal numbers", anweisung: "Connect the ordinal numbers: first, second, third …" },
  { id: "punkte-saetze", art: "punkte", quelle: "saetze", folge: "saetze", skill: "grammatik", label: "Dots: build a sentence", bild: "💬", titel: "Build a sentence", anweisung: "Connect the words so that they make a sentence." },
];
