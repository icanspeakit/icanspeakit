// @ts-check
/* This course's part of the group poster (@icanspeak/classroom/plakat/*, keys documented in
 * packages/classroom/src/plakat/course.js): paths, the suggested title, the example task and the
 * week-plan template, in French. Plain JS, no imports beyond definePlakat. */
import { definePlakat } from "@icanspeak/classroom/plakat/course.js";

export default definePlakat({
  lang: "fr",
  paths: { teacher: "/enseignants/affiche-de-groupe", phone: "/affiche" },
  title: "Notre cours de langue idéal",
  task: "Vous suivez un cours de langue pendant une semaine. Imaginez votre cours « idéal » : que faites-vous chaque jour ? Comment se passent les cours ? Ensuite, présentez votre affiche.",
  week: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Week-end"],
  weekNote: "Voilà comment se passent les cours :",
  textHint: "Lundi : cours de 9 h à 11 h",
});
