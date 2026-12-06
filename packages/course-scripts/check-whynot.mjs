// Checks the "Why not …?" lines (`whyNot`) of the grammar topics in src/data/grammatik and says
// how far each topic is. Writing rules: docs/whynot.md. Port of deutschacademy
// scripts/check-whynot.mjs, run per course (the app is the working directory, lib/app.mjs).
//
//   pnpm check:whynot                         errors + coverage per topic, exit 1 on errors
//   node ../../packages/course-scripts/check-whynot.mjs --prebuild   errors only (prebuild)
//   … --open                                  also list every gap/row still without whyNot
//   … present-simple                          only these topics (file names without .json)
//
// ERRORS (exit 1):
//   accepted    a key is an accepted answer (answer/also): the page would never show it, and it
//               would tell a learner who was right that they were wrong. Judged like the page:
//               the course's answerMatch.js `accepts`, and whyNot matching (case, spaces, final
//               punctuation, quotes) – a key the page would find for a right answer is one too.
//   empty       empty key or empty text
//   too-long    text over 220 characters
//   duplicate   two keys that are the same answer after normalising
//   no-why      whyNot on an item without `why` ("Why not …?" hangs under "Why?")
//   wrong-type  whyNot on an item the page does not show it for (only fill, table, story)
import fs from "node:fs";
import path from "node:path";
import { APP, appImport, appImportPkg } from "./lib/app.mjs";

const { createWhyNot } = await appImportPkg("@icanspeak/learn/whyNotMatch.js");
const { accepts } = await appImport("src/lib/answerMatch.js");
const { default: answer } = await appImport("src/course/answer.js");
const { whyNotKey } = createWhyNot(answer?.polite ?? null);

const DIR = process.env.WHYNOT_DIR ?? path.join(APP, "src/data/grammatik"); // WHYNOT_DIR: test data
const MAX = 220;

const args = process.argv.slice(2);
const PREBUILD = args.includes("--prebuild");
const OPEN = args.includes("--open");
const only = new Set(args.filter((a) => !a.startsWith("--")));

const list = (a) => (a == null ? [] : Array.isArray(a) ? a : [a]).map(String);
const short = (s, n = 60) => { const v = String(s ?? "").replace(/\s+/g, " ").trim(); return v.length > n ? `${v.slice(0, n - 1)}…` : v; };

/** Every item of one exercise that can carry whyNot, with where it is. */
function itemsOf(ex) {
  if (ex.type === "fill") return (ex.items ?? []).map((it, i) => ({ it, kind: "gap", where: `sentence ${i + 1}`, label: it.prompt }));
  if (ex.type === "table") return (ex.rows ?? []).map((it, i) => ({ it, kind: "row", where: `row ${i + 1}`, label: it.term }));
  if (ex.type === "story") return (ex.segments ?? []).filter((s) => s.blank !== undefined).map((it) => ({ it, kind: "gap", where: `gap ${it.blank + 1}`, label: list(it.answer)[0] }));
  return null;
}

/** Anything else in an exercise that has a whyNot (match pairs, build sentences …). */
function strayWhyNot(ex) {
  const out = [];
  const walk = (v, at) => {
    if (!v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${at}[${i}]`));
    if ("whyNot" in v) out.push(at);
    for (const [k, x] of Object.entries(v)) if (k !== "whyNot") walk(x, `${at}.${k}`);
  };
  walk(ex, ex.type ?? "?");
  return out;
}

function checkItem({ it }, errors, at) {
  const wn = it.whyNot;
  if (wn == null) return false;
  if (typeof wn !== "object" || Array.isArray(wn)) {
    errors.push({ code: "empty", at, msg: 'whyNot is not an object { "wrong answer": "why not" }' });
    return true;
  }
  const right = [...list(it.answer), ...list(it.also)];
  const rightKeys = new Set(right.map(whyNotKey));
  if (!String(it.why ?? "").trim()) errors.push({ code: "no-why", at, msg: "whyNot without `why`" });
  const seen = new Map();
  for (const [key, text] of Object.entries(wn)) {
    const k = whyNotKey(key);
    if (!k) errors.push({ code: "empty", at, msg: "empty key" });
    else if (accepts(right, key) || rightKeys.has(k)) errors.push({ code: "accepted", at, msg: `"${key}" is a right answer (${right.map((r) => `"${r}"`).join(", ")})` });
    if (seen.has(k)) errors.push({ code: "duplicate", at, msg: `"${seen.get(k)}" and "${key}" are the same answer` });
    else seen.set(k, key);
    const txt = typeof text === "string" ? text.trim() : "";
    if (!txt) errors.push({ code: "empty", at, msg: `no text for "${key}"` });
    else if (txt.length > MAX) errors.push({ code: "too-long", at, msg: `"${key}": ${txt.length} characters (at most ${MAX})` });
  }
  return Object.keys(wn).length > 0;
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
const errors = [];
const topics = [];
for (const f of files) {
  const slug = f.replace(/\.json$/, "");
  if (only.size && !only.has(slug)) continue;
  let data;
  try {
    data = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  } catch (e) {
    errors.push({ code: "json", at: f, msg: e.message });
    continue;
  }
  const row = { slug, gaps: 0, gapsWith: 0, rows: 0, rowsWith: 0, open: [] };
  (data.exercises ?? []).forEach((ex, e) => {
    const exAt = `${slug} · exercise ${e + 1} (${ex.type})`;
    const items = itemsOf(ex);
    if (!items) {
      for (const at of strayWhyNot(ex)) errors.push({ code: "wrong-type", at: `${exAt} ${at}`, msg: "whyNot is not shown here (only fill, table, story)" });
      return;
    }
    for (const entry of items) {
      const has = checkItem(entry, errors, `${exAt} · ${entry.where}`);
      if (entry.kind === "row") { row.rows++; if (has) row.rowsWith++; }
      else { row.gaps++; if (has) row.gapsWith++; }
      if (!has) row.open.push(`exercise ${e + 1} (${ex.type}) · ${entry.where}: ${short(entry.label)}`);
    }
  });
  topics.push(row);
}

const course = path.basename(APP);
if (errors.length) {
  console.log(`check:whynot (${course}) – ${errors.length} error(s):`);
  for (const e of errors) console.log(`  ERROR ${e.code.padEnd(11)} ${e.at}: ${e.msg}`);
}

const sum = (k) => topics.reduce((n, t) => n + t[k], 0);
if (!PREBUILD) {
  const done = (t) => t.gaps + t.rows > 0 && t.gapsWith === t.gaps && t.rowsWith === t.rows;
  const started = topics.filter((t) => t.gapsWith + t.rowsWith > 0);
  console.log(`\nCoverage (gaps = fill + story, rows = table), ${topics.length} topics:`);
  for (const t of topics) {
    if (!t.gaps && !t.rows) continue;
    const mark = done(t) ? "✓" : t.gapsWith + t.rowsWith ? "…" : " ";
    console.log(`  ${mark} ${t.slug.padEnd(38)} gaps ${String(t.gapsWith).padStart(3)}/${String(t.gaps).padEnd(3)} open ${String(t.gaps - t.gapsWith).padStart(3)}   rows ${String(t.rowsWith).padStart(3)}/${String(t.rows).padEnd(3)} open ${String(t.rows - t.rowsWith).padStart(3)}`);
    if (OPEN && !done(t)) for (const o of t.open) console.log(`        – ${o}`);
  }
  console.log(`\nTotal: gaps ${sum("gapsWith")}/${sum("gaps")} with whyNot, table rows ${sum("rowsWith")}/${sum("rows")}; ${topics.filter(done).length} topics done, ${started.length} started.`);
}
if (!errors.length) console.log(`check:whynot (${course}) – no errors (${sum("gapsWith") + sum("rowsWith")} items with whyNot).`);
process.exit(errors.length ? 1 : 0);
