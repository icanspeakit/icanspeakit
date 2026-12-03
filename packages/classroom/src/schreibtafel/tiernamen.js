// Writing board: a friendly stand-in for a learner's name (port of deutschacademy
// src/lib/schreibtafel/tiernamen.js, 166009dc). A phone joins with an animal name it keeps until
// the learner types the real one; with names hidden on the board, a coloured animal per join
// number stands in for everyone ("look at the Brave Fox"), so a real name on the projector does
// not expose who made the mistake.
//
// The names are in the course language (the course's src/course/schreibtafel.js, `animals`):
// 24 animals, 12 kind adjectives with a form per gender, and the word order of the language.
// One animal per join number, stable for the round and unique for the first 24 learners; after
// that the adjective changes. Pure module.

// Hues that read on a white card at 600-ish lightness; one per animal, spread round the wheel.
const FARBEN = ["#c2410c", "#7c3aed", "#0f766e", "#b45309", "#be185d", "#1d4ed8", "#4d7c0f", "#a21caf", "#0e7490", "#b91c1c", "#6d28d9", "#15803d"];

/**
 * @param {{ list: [string, string, string][], adjectives: Record<string, string>[], order: "adj-noun" | "noun-adj" }} animals
 *   list: [name, gender key, emoji]; adjectives: one form per gender key ({ m, f } or { x } for
 *   a language without gender: the key of the animal picks the form, falling back to `x`).
 */
export function createTiernamen(animals) {
  const TIERE = animals.list;
  const ADJ = animals.adjectives;
  const form = (adj, g) => adj[g] ?? adj.x ?? Object.values(adj)[0];
  const join = (adj, tier) => (animals.order === "noun-adj" ? `${tier} ${adj}` : `${adj} ${tier}`);
  const textOf = (i, a) => {
    const [tier, g] = TIERE[i];
    return join(form(ADJ[a], g), tier);
  };

  /** { text, emoji, farbe } for join number `nr` (1-based). */
  function tierName(nr) {
    const i = Math.max(0, (Number(nr) || 1) - 1);
    const t = i % TIERE.length;
    const runde = Math.floor(i / TIERE.length);
    return { text: textOf(t, (i * 5 + runde) % ADJ.length), emoji: TIERE[t][2], farbe: FARBEN[t % FARBEN.length] };
  }

  /** A random animal name for a phone that has no name yet (it does not know its join number). */
  function zufallsTier() {
    return tierName(1 + Math.floor(Math.random() * TIERE.length * ADJ.length)).text;
  }

  // Every name we can give → its animal, for tierVonName.
  const alle = new Map();
  for (let i = 0; i < TIERE.length; i++) for (let a = 0; a < ADJ.length; a++) alle.set(textOf(i, a), i);

  /** { emoji, farbe } when `text` is one of our animal names (a phone kept its default), else null. */
  function tierVonName(text) {
    const i = alle.get(String(text ?? "").trim());
    return i == null ? null : { emoji: TIERE[i][2], farbe: FARBEN[i % FARBEN.length] };
  }

  return { tierName, zufallsTier, tierVonName };
}
