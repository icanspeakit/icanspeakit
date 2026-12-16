// What the Work log, Content and Scripts pages show, from git and the repo, at build time. Writes
// src/data/{log,content,scripts}.json (git-ignored). Same idea as deutschacademy's
// build-arbeitslog.mjs, build-inhalte-stand.mjs and skripte.server.ts. Never fails the build:
// without git the files are empty and the pages say so.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ADMIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(ADMIN, "../..");
const COURSES = { english: "/english", spanish: "/espanol", french: "/francais", italian: "/italiano", portuguese: "/portugues" };
const LOG_DAYS = 90;
const BULK = 10; // a commit over this many content files counts as a bulk change, not as an edit

const git = (...args) => {
  try { return execFileSync("git", ["-c", "core.quotepath=off", ...args], { cwd: ROOT, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { return ""; }
};
const save = (name, v) => writeFileSync(path.join(ADMIN, "src/data", `${name}.json`), JSON.stringify(v) + "\n");
const now = new Date().toISOString();

// ---- work log -----------------------------------------------------------------------------
const KIND = { feat: "new", fix: "fix", docs: "docs", refactor: "rework", perf: "rework", style: "design", test: "tests", content: "content" };
const unpushed = new Set(git("rev-list", "HEAD", "--not", "--remotes=origin").split("\n").filter(Boolean));
const days = new Map();
for (const line of git("log", "--no-merges", `--since=${LOG_DAYS} days ago`, "--date=iso-strict", "--format=%H%x1f%ad%x1f%s").split("\n").filter(Boolean)) {
  const [hash, iso, subject] = line.split("\x1f");
  const m = subject.match(/^([a-z]+)(?:\(([^)]*)\))?!?:\s*(.*)$/);
  const area = (m?.[2] ?? "").split(/[,/]/)[0].trim() || "general";
  const day = iso.slice(0, 10);
  if (!days.has(day)) days.set(day, { day, commits: 0, unpushed: 0, areas: {} });
  const d = days.get(day);
  d.commits++;
  if (unpushed.has(hash)) d.unpushed++;
  (d.areas[area] ??= []).push({ h: hash.slice(0, 8), t: iso.slice(11, 16), kind: KIND[m?.[1]] ?? "upkeep", text: m ? m[3] : subject, pushed: !unpushed.has(hash) });
}
const log = [...days.values()].sort((a, b) => b.day.localeCompare(a.day))
  .map((d) => ({ ...d, areas: Object.entries(d.areas).sort((a, b) => b[1].length - a[1].length).map(([name, commits]) => ({ name, commits })) }));
save("log", { at: now, days: log });

// ---- content: pages and grammar topics of every course ------------------------------------
const PATHS = Object.keys(COURSES).flatMap((c) => [`apps/${c}/src/pages`, `apps/${c}/src/data/grammatik`]);
const isContent = (f) => /\.astro$/.test(f) ? !/\[/.test(f) : /\/data\/grammatik\/[^/]+\.json$/.test(f);
const items = new Map(git("ls-files", "--", ...PATHS).split("\n").filter(isContent).map((f) => [f, { f, edits: 0, bulk: 0, history: [] }]));
for (const block of git("log", "--no-merges", "--name-only", "--format=%x1e%h%x1f%cs%x1f%s", "--", ...PATHS).split("\x1e").filter((b) => b.trim())) {
  const [head, ...names] = block.trim().split("\n");
  const [h, d, subject] = head.split("\x1f");
  const files = names.filter(isContent);
  const bulk = files.length >= BULK;
  for (const f of files) {
    const it = items.get(f);
    if (!it) continue;
    it.created = d; // newest first, so the last one seen is the first commit
    it.last ??= d;
    bulk ? it.bulk++ : it.edits++;
    if (!bulk && it.history.length < 5) it.history.push({ h, d, s: subject.slice(0, 140) });
    it.first = bulk ? null : h;
  }
}
save("content", {
  at: now, bulk: BULK,
  items: [...items.values()].filter((i) => i.created).map(({ first, ...i }) => {
    const [, course, , kind, ...rest] = i.f.split("/");
    const page = kind === "pages";
    const name = (page ? rest.join("/") : rest.at(-1)).replace(/\.(astro|json)$/, "");
    // The commit that made the file is not an edit of it.
    return { ...i, edits: Math.max(0, i.edits - (first ? 1 : 0)), course, kind: page ? "page" : "grammar topic", name, href: page ? `${COURSES[course]}/${name}`.replace(/\/index$/, "") : null };
  }),
});

// ---- scripts ------------------------------------------------------------------------------
const header = (file) => {
  if (!existsSync(file)) return "";
  const out = [];
  for (const l of readFileSync(file, "utf8").split(/\r?\n/).slice(0, 14)) {
    if (/^#!/.test(l) || (!l.trim() && !out.length)) continue;
    const m = l.match(/^\s*(?:\/\/|#|\/?\*+)\s?(.*?)(?:\*\/)?$/);
    if (!m || (!m[1].trim() && out.length)) break;
    if (m[1].trim()) out.push(m[1].trim());
  }
  return out.join(" ").slice(0, 260);
};
const kindOf = (name, cmd, file) => {
  const src = file && existsSync(file) ? readFileSync(file, "utf8") : "";
  if (/deploy|indexnow/.test(`${name} ${cmd}`) && !/build:deploy/.test(name)) return "goes live";
  if (/ELEVENLABS_API_KEY|AZURE_SPEECH_KEY|OPENAI_API_KEY|GEMINI_API_KEY|ANTHROPIC_API_KEY/.test(src)) return "costs money";
  if (/^(check|audit|scan|test|validate)|report|diff/.test(name.replace(/^.*\//, ""))) return "read-only";
  return "writes files";
};
const scripts = [];
const PKGS = [["", "package.json"], ...readdirSync(path.join(ROOT, "apps")).map((a) => [a, `apps/${a}/package.json`])];
for (const [app, rel] of PKGS) {
  const p = path.join(ROOT, rel);
  if (!existsSync(p)) continue;
  const dir = path.dirname(p);
  for (const [name, cmd] of Object.entries(JSON.parse(readFileSync(p, "utf8")).scripts ?? {})) {
    const file = cmd.match(/[\w./-]+\.m?js/)?.[0];
    const full = file && path.resolve(dir, file);
    scripts.push({ where: app || "whole repo", name, run: app ? `pnpm --dir apps/${app} ${name}` : `pnpm ${name}`, about: (full && header(full)) || cmd.slice(0, 200), kind: kindOf(name, cmd, full) });
  }
}
for (const f of readdirSync(path.join(ROOT, "scripts")).filter((f) => f.endsWith(".mjs"))) {
  const full = path.join(ROOT, "scripts", f);
  scripts.push({ where: "scripts/", name: f, run: `node scripts/${f}`, about: header(full), kind: kindOf(f, "", full) });
}
save("scripts", { at: now, scripts });
console.log(`history: ${log.length} days, ${items.size} content files, ${scripts.length} scripts`);
