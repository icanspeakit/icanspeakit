// @ts-check
/* This course's part of the picture box (@icanspeak/classroom/bilderkiste/*, keys documented in
 * packages/classroom/src/bilderkiste/course.js): the two paths, in the Portuguese course's slugs. */
import { defineBilderkiste } from "@icanspeak/classroom/bilderkiste/course.js";

export default defineBilderkiste({
  paths: { teacher: "/professores/caixa-de-imagens", phone: "/imagem" },
});
