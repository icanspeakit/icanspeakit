// @ts-check
/* This course's part of the group poster (@icanspeak/classroom/plakat/*, keys documented in
 * packages/classroom/src/plakat/course.js): paths, the suggested title, the example task and the
 * week-plan template, in Italian. Plain JS, no imports beyond definePlakat. */
import { definePlakat } from "@icanspeak/classroom/plakat/course.js";

export default definePlakat({
  lang: "it",
  paths: { teacher: "/insegnanti/cartellone-di-gruppo", phone: "/cartellone" },
  title: "Il nostro corso di lingua perfetto",
  task: "Siete a un corso di lingua per una settimana. Progettate il vostro corso «perfetto»: che cosa fate ogni giorno? Come si svolgono le lezioni? Poi presentate il vostro cartellone.",
  week: ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Fine settimana"],
  weekNote: "Ecco come si svolgono le lezioni:",
  textHint: "Lunedì: lezione dalle 9 alle 11",
});
