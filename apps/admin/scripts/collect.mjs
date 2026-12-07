// Collects what the ops board shows, from the repo, at build time: per course, how many audio
// files exist per folder, which /audio/<folder> the code references that has no files yet, how
// many lexicon words there are, and the last commit that touched the app. Writes
// src/data/status.json. Nothing here needs the network.
import { readdirSync, readFileSync, existsSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ADMIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APPS = path.resolve(ADMIN, "..");
const COURSES = [
  { id: "english", name: "English", path: "/english" },
  { id: "spanish", name: "Spanish", path: "/espanol" },
  { id: "french", name: "French", path: "/francais" },
  { id: "italian", name: "Italian", path: "/italiano" },
  { id: "portuguese", name: "Portuguese", path: "/portugues" },
];

const dirs = (p) => (existsSync(p) ? readdirSync(p).filter((f) => statSync(path.join(p, f)).isDirectory()) : []);
const countFiles = (p) => {
  let n = 0;
  for (const f of existsSync(p) ? readdirSync(p) : []) {
    const full = path.join(p, f);
    n += statSync(full).isDirectory() ? countFiles(full) : f.endsWith(".mp3") ? 1 : 0;
  }
  return n;
};
function walk(p, out = []) {
  for (const f of existsSync(p) ? readdirSync(p) : []) {
    const full = path.join(p, f);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(astro|js|ts|mjs|json)$/.test(f)) out.push(full);
  }
  return out;
}
function git(args) {
  try { return execFileSync("git", args, { cwd: APPS, encoding: "utf8" }).trim(); } catch { return ""; }
}

const PACKAGES = path.resolve(APPS, "..", "packages");
const PACKAGE_SRC = dirs(PACKAGES).map((p) => path.join(PACKAGES, p, "src"));
// Folders the engine can play but a course should not have: erklaerung is the card's German
// gloss (deHint) read aloud, German text the course voices must not speak
// (reports/audio-gaps.md, scripts/audit-audio.mjs). knigge: packages/games/src/knigge/game.js
// builds a clip path but always calls voice.say(null, …), so the browser voice reads every line.
// quiz: the live-quiz music loops (packages/classroom/src/liveQuiz/sound.js) are CC0 music, not TTS;
// the files were never in the repo and the game falls back to its synthesised songs without them.
const NOT_EXPECTED = { erklaerung: "German gloss", knigge: "browser voice only", quiz: "optional music loops, synthesised fallback" };

const out = { generated: new Date().toISOString(), courses: [] };
for (const c of COURSES) {
  const app = path.join(APPS, c.id);
  if (!existsSync(app)) continue;
  const audioRoot = path.join(app, "public", "audio");
  const have = {};
  for (const d of dirs(audioRoot)) have[d] = countFiles(path.join(audioRoot, d));

  // A folder counts as expected when a string starts with /audio/<folder> ("…", '…', `…` or
  // `${base}/audio/…`), in the app's src or in the shared engine (packages/*/src: since
  // docs/shared-engine the players live there and serve from each app's public/audio).
  // Prose like "public/audio/x" or "cards/audio/speak/read" in a comment is not a reference.
  const referenced = new Set();
  for (const f of [path.join(app, "src"), ...PACKAGE_SRC].flatMap((d) => walk(d))) {
    for (const m of readFileSync(f, "utf8").matchAll(/(?<=["'`}])\/audio\/([a-z][a-z0-9-]*)[\/"'`]/g)) referenced.add(m[1]);
  }
  const missing = [...referenced].filter((d) => !(d in have) && !NOT_EXPECTED[d]).sort();

  let words = 0;
  const lex = path.join(app, "src", "content", "lexicon");
  for (const f of existsSync(lex) ? readdirSync(lex).filter((f) => f.endsWith(".json")) : []) {
    try { for (const u of JSON.parse(readFileSync(path.join(lex, f), "utf8")).units ?? []) words += (u.words ?? []).length; } catch {}
  }
  const [lastDate, lastSubject] = git(["log", "-1", "--format=%cs%x09%s", "--", `apps/${c.id}`]).split("\t");
  out.courses.push({ ...c, audio: have, audioTotal: Object.values(have).reduce((a, b) => a + b, 0), missing, words, lastDate: lastDate ?? "", lastSubject: lastSubject ?? "" });
}
// Marketing files in docs/marketing (name, first heading, last commit date).
const MK = path.resolve(APPS, "..", "docs", "marketing");
out.marketing = (existsSync(MK) ? readdirSync(MK).filter((f) => f.endsWith(".md") && f !== "README.md") : []).map((f) => {
  const txt = readFileSync(path.join(MK, f), "utf8");
  const title = (txt.match(/^#\s+(.+)$/m) ?? [, f])[1];
  return { file: f, title, date: git(["log", "-1", "--format=%cs", "--", `docs/marketing/${f}`]) };
});
writeFileSync(path.join(ADMIN, "src", "data", "status.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`collect: ${out.courses.length} courses`);
