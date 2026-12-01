// Moved to the shared engine: packages/classroom/src/liveQuiz/nicknames.js (@icanspeak/classroom,
// docs/shared-engine/PLAN.md), applied here to this course's nicknames (src/course/liveQuiz.js).
// Plain JS with no Vite imports: scripts/fetch-openmoji.mjs loads it in Node.
import liveQuiz from "../../course/liveQuiz.js";
import { createNames } from "@icanspeak/classroom/liveQuiz/nicknames.js";

// English's avatar URLs come without the base path (legacy.noBaseLinks): the player page adds it.
export const { ANIMAL_EMOJI, drawAnimal, freshAnimal, animalName, animalOf, randomAnimal, avatarSrc } =
  createNames(liveQuiz, (p) => p);
