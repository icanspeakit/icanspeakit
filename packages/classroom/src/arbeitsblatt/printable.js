// Every set that has a printable sheet, with the page that holds it — what the Arbeitsmappe
// (<worksheetFolder>) can lay into one PDF and what the Live-Quiz's
// „Als Arbeitsblatt drucken“ can send there. Build time only.
//
//   w  a Lernset          → the teachers' worksheet (…/arbeitsblaetter/wortschatz/<id>)
//      a whole level (a1) → the same, words from the whole level
//      a frequency round  → the learners' print page (<vocabulary>/<printSlugs.vocabulary>/<id>)
//      a Berufe group     → its print page (<workPath>/<printSlugs.work>)
//   g  a grammar topic    → the teachers' worksheet (…/arbeitsblaetter/grammatik/<slug>)
//   p  a partner or group sheet, checked ones only (…/arbeitsblaetter/partner/<id>)
//
// Ids are the Live-Quiz's: a set's id after "unit:", a chapter's key after "g-".
import { worksheetUnits, worksheetLevels } from "./wortschatz.js";
import { sheetTopics, topicSlug } from "./grammatik.js";
import { sheetPath, workPath, SECTION_PATHS } from "virtual:icanspeak/app/lib/routes.js";
import { cohorts } from "@icanspeak/learn/lernsets.js";
import { BERUFE } from "virtual:icanspeak/app/lib/berufeCore.js";
import { DECKS as BERUF_DECKS, groupsOf as berufGroups } from "virtual:icanspeak/app/lib/berufeWortschatz.js";
import { publicSheets } from "virtual:icanspeak/app/lib/partneruebungen/index.js";
import classroom from "virtual:icanspeak/app/course/classroom.js";
import ws from "virtual:icanspeak/app/course/worksheets.js";

const { worksheets, partnerSheets } = classroom.paths;
const VOCAB = SECTION_PATHS.vocabulary;

let all = null;

export function printableSets() {
  all ??= [
    ...worksheetUnits().map((u) => ({ kind: "w", id: u.id, name: u.title ?? u.id, level: u.level, path: `${worksheets}${VOCAB}/${u.id}` })),
    ...worksheetLevels.map((id) => ({ kind: "w", id, name: ws.wholeLevel(id.toUpperCase()), level: id.toUpperCase(), path: `${worksheets}${VOCAB}/${id}` })),
    ...cohorts().map((c) => ({ kind: "w", id: c.id, name: c.lead.join(" · "), level: c.levels.join("–"), path: `${VOCAB}/${ws.printSlugs.vocabulary}/${c.id}` })),
    ...BERUFE.flatMap((b) => berufGroups(b.slug).map((g) => ({
      kind: "w",
      id: `berufe-${b.slug}-${g.id}`,
      name: `${g.title} (${BERUF_DECKS[b.slug]?.title.split(":")[0] ?? b.slug})`,
      level: "Beruf",
      path: `${workPath(b.slug, g.id)}/${ws.printSlugs.work}`,
    }))),
    ...sheetTopics.map((t) => ({ kind: "g", id: topicSlug(t), name: t.name, level: t.level, path: sheetPath(topicSlug(t)) })),
    ...publicSheets().map((s) => ({ kind: "p", id: s.id, name: s.titel, level: s.niveau, path: `${partnerSheets}/${s.id}` })),
  ];
  return all;
}
