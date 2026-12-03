// @ts-check
/* This course's part of the group poster (@icanspeak/classroom/plakat/*, keys documented in
 * packages/classroom/src/plakat/course.js): paths, the suggested title, the example task and the
 * week-plan template, in English. Plain JS, no imports beyond definePlakat. */
import { definePlakat } from "@icanspeak/classroom/plakat/course.js";

export default definePlakat({
  lang: "en",
  paths: { teacher: "/teachers/group-poster", phone: "/poster" },
  title: "Our perfect language course",
  task: "You are on a language course for a week. Design your \"perfect\" language course: what do you do every day? How do the lessons work? Then present your poster.",
  week: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Weekend"],
  weekNote: "This is how the lessons work:",
  textHint: "Monday: lessons from 9 to 11",
});
