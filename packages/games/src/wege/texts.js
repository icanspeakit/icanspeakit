// The directions game: one course's words (src/data/wege.json) put onto the shared plans (maps.js).
// Pure, no DOM and no Vite imports: the page's frontmatter runs checkTexts() at build time, so a
// course file with a missing place, route or sentence stops the build instead of a broken game.
//
// A course's wege.json:
//   prompt   { finden, beschreiben, wo }: the task lines in the course language; {at} {from} {to}
//            are filled from the start and goal places.
//   mascot   what the mascot asks on the page.
//   levels   { A1|A2|B1: { title, places, routes, redemittel, floors?, stairs?, labels? } }
//     places  { id: { label (on the sign), the (with article, for feedback), to (as goal),
//                     at + from (start places only) } }
//     routes  { id: { steps: [{ t, f: [wrong, wrong] }] (one per step of the map), goal: { t, f },
//                     without (the goal sentence without its name, for "Where am I?") } }
//     floors / stairs / labels (B1 only): the floor names, the two stair signs, the four room labels.
import { LEVELS, MAPS } from "./maps.js";

/** The problems of a course file, as lines ("" = fine). */
export function checkTexts(texts) {
  const out = [];
  const str = (v) => typeof v === "string" && v.trim().length > 0;
  for (const k of ["finden", "beschreiben", "wo"]) if (!str(texts?.prompt?.[k])) out.push(`prompt.${k}: missing`);
  for (const lv of LEVELS) {
    const map = MAPS[lv];
    const L = texts?.levels?.[lv];
    if (!L) { out.push(`levels.${lv}: missing`); continue; }
    if (!str(L.title)) out.push(`${lv}.title: missing`);
    if (!Array.isArray(L.redemittel) || !L.redemittel.length) out.push(`${lv}.redemittel: missing`);
    const starts = new Set(map.routes.map((r) => r.start));
    for (const p of map.places) {
      const P = L.places?.[p.id];
      for (const k of ["label", "the", "to", ...(starts.has(p.id) ? ["at", "from"] : [])]) {
        if (!str(P?.[k])) out.push(`${lv}.places.${p.id}.${k}: missing`);
      }
    }
    for (const r of map.routes) {
      const R = L.routes?.[r.id];
      if (!R) { out.push(`${lv}.routes.${r.id}: missing`); continue; }
      if (R.steps?.length !== r.steps.length) out.push(`${lv}.routes.${r.id}.steps: ${r.steps.length} needed, ${R.steps?.length ?? 0} given`);
      for (const [i, s] of [...(R.steps ?? []), R.goal].entries()) {
        const at = i < (R.steps?.length ?? 0) ? `steps[${i}]` : "goal";
        if (!str(s?.t)) out.push(`${lv}.routes.${r.id}.${at}.t: missing`);
        if (!Array.isArray(s?.f) || s.f.length !== 2 || !s.f.every(str)) out.push(`${lv}.routes.${r.id}.${at}.f: two wrong sentences needed`);
        else if (s.f.includes(s.t)) out.push(`${lv}.routes.${r.id}.${at}.f: a wrong sentence equals the right one`);
      }
      if (!str(R.without)) out.push(`${lv}.routes.${r.id}.without: missing`);
    }
    if (map.floors && (L.floors?.length !== map.floors.length || !L.floors.every(str))) out.push(`${lv}.floors: ${map.floors.length} names needed`);
    if (map.treppen && (L.stairs?.length !== map.treppen.length || !L.stairs.every(str))) out.push(`${lv}.stairs: ${map.treppen.length} signs needed`);
    if (map.labels && (L.labels?.length !== map.labels.length || !L.labels.every(str))) out.push(`${lv}.labels: ${map.labels.length} labels needed`);
  }
  return out;
}

/** Throws with every problem listed (for the build). */
export function assertTexts(texts, where = "src/data/wege.json") {
  const p = checkTexts(texts);
  if (p.length) throw new Error(`${where} does not match the directions plans:\n  ${p.join("\n  ")}`);
}

/** The playable levels: plan + words, in the shape the engine and the drawing use. */
export function buildLevels(texts) {
  const levels = {};
  for (const lv of LEVELS) {
    const map = MAPS[lv];
    const L = texts.levels[lv];
    levels[lv] = {
      ...map,
      title: L.title,
      redemittel: L.redemittel,
      floors: map.floors?.map((f, i) => ({ ...f, label: L.floors[i] })),
      treppen: map.treppen?.map((s, i) => ({ ...s, pfeil: L.stairs[i] })),
      labels: map.labels?.map((l, i) => ({ ...l, t: L.labels[i] })),
      places: map.places.map((p) => ({ ...p, ...L.places[p.id] })),
      routes: map.routes.map((r) => {
        const R = L.routes[r.id];
        return {
          id: r.id, start: r.start, ziel: r.ziel,
          steps: r.steps.map((pts, i) => ({ p: pts, t: R.steps[i].t, f: R.steps[i].f })),
          zielSatz: R.goal,
          ohne: R.without,
        };
      }),
    };
  }
  return levels;
}

/** "{at}" → the place's words. */
export const fillPrompt = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

/** The description read out in "Find the way". */
export const findenText = (r) => [...r.steps.map((s) => s.t), r.zielSatz.t].join(" ");
/** The (wrong) description read out in "Where am I?". */
export const woText = (r) => [...r.steps.map((s) => s.t), r.ohne].join(" ");
