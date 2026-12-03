// @ts-check
/* This course's part of the group poster (@icanspeak/classroom/plakat/*, keys documented in
 * packages/classroom/src/plakat/course.js): paths, the suggested title, the example task and the
 * week-plan template, in Spanish. Plain JS, no imports beyond definePlakat. */
import { definePlakat } from "@icanspeak/classroom/plakat/course.js";

export default definePlakat({
  lang: "es",
  paths: { teacher: "/profesores/cartel-en-grupo", phone: "/cartel" },
  title: "Nuestro curso de idiomas perfecto",
  task: "Estáis una semana en un curso de idiomas. Diseñad vuestro curso «perfecto»: ¿qué hacéis cada día? ¿Cómo son las clases? Después presentad vuestro cartel.",
  week: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Fin de semana"],
  weekNote: "Así son las clases:",
  textHint: "Lunes: clase de 9 a 11",
});
