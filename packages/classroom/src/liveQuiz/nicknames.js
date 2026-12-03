// Default nicknames for the live quiz: an animal and a friendly adjective in the course's
// language ("Zorro valiente", "Brave Fox") — a player learns a phrase just by joining. The
// word lists are course data (`names` in src/course/liveQuiz.js): only adjectives nobody
// minds being called, and only combinations that fit the 16 characters cleanName() allows,
// so a name is never cut off mid-word.
//
// The animal is also the player's picture (avatar): in the lobby, on the ranking and on
// the podium. Only animals with an OpenMoji face, so name and picture always match
// (public/img/openmoji/, fetched by scripts/fetch-openmoji.mjs).
//
// A factory, because a Node script (fetch-openmoji.mjs) loads it: the app's
// src/lib/liveQuiz/names.js applies it to its course file and its withBase.

const cap = (s) => s[0].toUpperCase() + s.slice(1);

/**
 * @param {{ names: { adjectives: string[], animals: [string, string][], order: "noun-adj" | "adj-noun" } }} course
 *   the course's live-quiz part (src/course/liveQuiz.js)
 * @param {(path: string) => string} withBase  the course's withBase (identity for unbased avatar URLs)
 */
export function createNames({ names }, withBase) {
  const { adjectives: ADJECTIVES, animals: ANIMALS, order } = names;
  const adjFirst = order === "adj-noun";

  /** Animal → emoji, for the icon fetch script and for avatarSrc(). */
  const ANIMAL_EMOJI = Object.fromEntries(ANIMALS);

  const NAMES = ADJECTIVES.flatMap((adj) =>
    ANIMALS.map(([noun]) => ({ name: adjFirst ? `${cap(adj)} ${noun}` : `${noun} ${adj}`, animal: noun }))
  ).filter(({ name }) => name.length <= 16);

  const ANIMAL_NAMES = Object.keys(ANIMAL_EMOJI);

  /** A random name with its animal, never the name passed in (so the dice always changes something). */
  function drawAnimal(not) {
    let pick;
    do pick = NAMES[Math.floor(Math.random() * NAMES.length)];
    while (pick.name === not && NAMES.length > 1);
    return pick;
  }

  /** A random name nobody in the room has yet (`taken`: lower-case names), with its animal:
   *  a second "Brave Fox" becomes another animal, not "Brave Fox 2". */
  function freshAnimal(taken) {
    const free = NAMES.filter(({ name }) => !taken.has(name.toLowerCase()));
    const pool = free.length ? free : NAMES;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /** A random name, never the one passed in. */
  const animalName = (not) => drawAnimal(not).name;

  /** The animal of a name ("Búho feliz" → "Búho", "Clever Owl" → "Owl"), or null for an own name. */
  function animalOf(name) {
    const words = String(name ?? "").trim().split(/\s+/);
    const word = adjFirst ? words.pop() : words[0];
    return ANIMAL_NAMES.find((a) => a.toLowerCase() === word?.toLowerCase()) ?? null;
  }

  /** A random animal, for bots and for players whose phone sent none. */
  const randomAnimal = () => ANIMAL_NAMES[Math.floor(Math.random() * ANIMAL_NAMES.length)];

  /** `/img/openmoji/<code>.svg` for an animal, or null for one this list does not know. */
  function avatarSrc(animal) {
    const emoji = ANIMAL_EMOJI[animal];
    if (!emoji) return null;
    const code = [...emoji].map((c) => c.codePointAt(0)).filter((cp) => cp !== 0xfe0f).map((cp) => cp.toString(16).toUpperCase()).join("-");
    return withBase(`/img/openmoji/${code}.svg`);
  }

  return { ANIMAL_EMOJI, drawAnimal, freshAnimal, animalName, animalOf, randomAnimal, avatarSrc };
}
