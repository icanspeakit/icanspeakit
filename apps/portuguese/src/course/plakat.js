// @ts-check
/* This course's part of the group poster (@icanspeak/classroom/plakat/*, keys documented in
 * packages/classroom/src/plakat/course.js): paths, the suggested title, the example task and the
 * week-plan template, in European Portuguese. Plain JS, no imports beyond definePlakat. */
import { definePlakat } from "@icanspeak/classroom/plakat/course.js";

export default definePlakat({
  lang: "pt-PT",
  paths: { teacher: "/professores/cartaz-de-grupo", phone: "/cartaz" },
  title: "O nosso curso de línguas perfeito",
  task: "Vocês estão num curso de línguas durante uma semana. Criem o vosso curso «perfeito»: o que fazem todos os dias? Como são as aulas? Depois apresentem o vosso cartaz.",
  week: ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Fim de semana"],
  weekNote: "É assim que são as aulas:",
  textHint: "Segunda: aula das 9h às 11h",
});
