#!/usr/bin/env node
// Guarded deploy for one app: the only way an app should reach Cloudflare.
//
//   node <repo>/scripts/deploy.mjs [appDir] [--dry-run] [--allow-remove <path>]... [--bootstrap]
//   (each app's `pnpm deploy` runs this; appDir defaults to the current folder)
//
// Why: a Worker's assets are replaced as a whole on every `wrangler deploy`. A deploy from a
// worktree whose branch lacks a page silently takes that page offline (icanspeak.it/influence
// went down this way on 2026-12-08 and 2026-12-11). This script refuses such a deploy:
//
//   1. Clean tree: no uncommitted or untracked files in the app or in packages/, so what goes
//      live is in git and every later branch can rebuild it.
//   2. No going back: the live deployment's message carries `commit=<sha>`; HEAD must contain
//      that commit (merge the live state first, then deploy).
//   3. No lost files: the live site serves <base>/deploy-manifest.json, the list of files of the
//      last guarded deploy (hashed _astro/ bundles left out). Any file in it that the new build
//      lacks stops the deploy, unless named with --allow-remove (a path like /influence/index.html
//      or a folder prefix like /influence/).
//
// --bootstrap: only for a Worker whose live deployment predates this script (no commit, no
// manifest), or the first deploy of a new app. Then checks 2 and 3 are skipped, with a warning.
//
// It works on any checkout, including a worktree on an old branch: the app's build steps come
// from its `build:deploy` script, or else from its `deploy` script minus `wrangler deploy`.
// Rollbacks (`wrangler rollback`) bypass this script on purpose.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { delimiter, join, relative, resolve, sep } from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const allowRemove = [];
let appArg = null;
for (let i = 0; i < args.length; i++) {
  // Leading slash optional ("influence/" = "/influence/"): Git Bash rewrites "/x/" into a Windows path.
  if (args[i] === "--allow-remove") allowRemove.push("/" + String(args[++i]).replace(/^\/+/, ""));
  else if (!args[i].startsWith("--")) appArg = args[i];
}
const DRY = flag("--dry-run");
const BOOTSTRAP = flag("--bootstrap");

const appDir = resolve(appArg ?? process.cwd());
const fail = (msg) => {
  console.error(`\n✖ deploy refused (${relative(process.cwd(), appDir) || "."}):\n${msg}\n`);
  process.exit(1);
};
const warn = (msg) => console.warn(`⚠ ${msg}`);
const info = (msg) => console.log(`• ${msg}`);

// The app's own bin folder first, as `pnpm run` would, so `astro build` works when this script
// is called directly with node.
const PATH_KEY = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
const env = { ...process.env, [PATH_KEY]: [join(appDir, "node_modules", ".bin"), process.env[PATH_KEY]].join(delimiter) };
function run(cmd, cwd, { capture = false } = {}) {
  const r = spawnSync(cmd, { cwd, env, shell: true, encoding: "utf8", stdio: capture ? "pipe" : "inherit" });
  return { code: r.status ?? 1, out: (r.stdout ?? "") + (r.stderr ?? "") };
}
const git = (a) => {
  const r = spawnSync("git", ["-C", appDir, ...a], { encoding: "utf8" });
  return { code: r.status ?? 1, out: (r.stdout ?? "").trim() };
};

// ---- app config -------------------------------------------------------------------------
const pkgPath = join(appDir, "package.json");
const wranglerPath = join(appDir, "wrangler.jsonc");
if (!existsSync(pkgPath) || !existsSync(wranglerPath)) fail(`no package.json + wrangler.jsonc in ${appDir}`);
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
const stripJsonc = (s) =>
  s.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, str) => str ?? "").replace(/,(\s*[}\]])/g, "$1");
const wrangler = JSON.parse(stripJsonc(readFileSync(wranglerPath, "utf8")));
const worker = wrangler.name;
const assetsDir = wrangler.assets?.directory ? resolve(appDir, wrangler.assets.directory) : null;

// Public base of the Worker, from its first route: "icanspeak.it/english/*" -> https://icanspeak.it/english/
const route = (wrangler.routes ?? [])[0];
const pattern = typeof route === "string" ? route : route?.pattern;
let origin = null;
let base = "/";
if (pattern) {
  const m = pattern.replace(/\*$/, "").match(/^([^/]+)(\/.*)?$/);
  origin = `https://${m[1]}`;
  base = (m[2] ?? "/").replace(/\/?$/, "/");
}

let buildCmd = pkg.scripts?.["build:deploy"];
if (!buildCmd) {
  const d = pkg.scripts?.deploy ?? "";
  buildCmd = d.includes("deploy.mjs") ? "" : d.replace(/\s*&&\s*wrangler deploy.*$/, "").replace(/^wrangler deploy.*$/, "");
}

// ---- 1. clean tree ----------------------------------------------------------------------
const top = git(["rev-parse", "--show-toplevel"]).out;
if (!top) fail("not inside a git checkout");
const head = git(["rev-parse", "HEAD"]).out;
const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]).out;
// An app built from another app's code (apps/portuguese-brasil) names it in package.json
// `icanspeak.sources`: that code goes live too, so it must be clean as well.
const sources = (pkg.icanspeak?.sources ?? []).map((d) => resolve(appDir, d));
const dirty = git(["status", "--porcelain", "--", appDir, ...sources, join(top, "packages")]).out;
if (dirty) {
  const lines = dirty.split("\n");
  fail(
    `uncommitted or untracked files would go live without being in git:\n` +
      lines.slice(0, 25).map((l) => "    " + l).join("\n") +
      (lines.length > 25 ? `\n    … ${lines.length - 25} more` : "") +
      `\n  Commit them (or move them out) first.`
  );
}
info(`${worker} from ${branch} @ ${head.slice(0, 10)}`);

// ---- 2. live deployment contains nothing HEAD lacks -------------------------------------
const wr = (a, opts) => run(`pnpm exec wrangler ${a}`, appDir, opts);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// The live deployment's message, or null when wrangler's answer holds no deployment JSON.
const readLiveMessage = (out) => {
  try {
    return JSON.parse(out.slice(out.indexOf("{"))).annotations?.["workers/message"] ?? "";
  } catch {
    return null;
  }
};
const status = wr("deployments status --json", { capture: true });
const parsed = readLiveMessage(status.out);
const liveMessage = parsed ?? "";
if (parsed === null) {
  // 10007: a brand-new app whose Worker does not exist yet. Still needs --bootstrap below.
  if (!/no deployments|does not exist on your account\. \[code: 10007\]/i.test(status.out)) fail(`could not read the live deployment:\n${status.out.trim()}`);
}
const liveCommit = liveMessage.match(/commit=([0-9a-f]{7,40})/)?.[1];
if (liveCommit) {
  if (git(["cat-file", "-e", `${liveCommit}^{commit}`]).code !== 0)
    fail(`live ${worker} was deployed from commit ${liveCommit}, which this checkout does not have.\n  Fetch and merge it first.`);
  if (git(["merge-base", "--is-ancestor", liveCommit, "HEAD"]).code !== 0)
    fail(
      `live ${worker} runs commit ${liveCommit.slice(0, 10)} (${liveMessage}), and ${branch} does not contain it.\n` +
        `  Deploying would take its changes offline. Merge it into ${branch} first:\n    git -C ${top} merge ${liveCommit.slice(0, 10)}`
    );
  info(`live commit ${liveCommit.slice(0, 10)} is in HEAD`);
} else if (BOOTSTRAP) {
  warn(`live ${worker} carries no commit (deployed before this guard); --bootstrap skips the ancestry check`);
} else {
  fail(`live ${worker} carries no commit=… in its message, so it predates this guard.\n  Re-run with --bootstrap once, after checking by hand that nothing live is missing here.`);
}

// ---- 3. build, then compare files with the live manifest --------------------------------
const MANIFEST = "deploy-manifest.json";
let live = null;
if (assetsDir && origin) {
  const url = `${origin}${base}${MANIFEST}`;
  // Node's fetch fails now and then on Windows ("fetch failed") where a second try works:
  // three tries, 2 s apart, and the underlying cause (ECONNRESET, UND_ERR_CONNECT_TIMEOUT, …) in the message.
  let res;
  for (let i = 1; i <= 3; i++) {
    res = await fetch(url, { headers: { "cache-control": "no-cache" } }).catch((e) => ({
      ok: false,
      status: `${e.message}${e.cause?.code ? ` (${e.cause.code})` : e.cause?.message ? ` (${e.cause.message})` : ""}`,
      network: true,
    }));
    if (res.ok || !res.network) break;
    warn(`live manifest: ${res.status}, try ${i} of 3`);
    if (i < 3) await sleep(2000);
  }
  if (res.network && !BOOTSTRAP) fail(`could not reach the live manifest at ${url}: ${res.status}`);
  if (res.ok) live = await res.json();
  else if (BOOTSTRAP) warn(`no live manifest at ${url} (${res.status}); --bootstrap skips the lost-files check`);
  else fail(`no live manifest at ${url} (${res.status}).\n  Re-run with --bootstrap once, after checking by hand that nothing live is missing here.`);
}

if (buildCmd) {
  info(`build: ${buildCmd}`);
  if (run(buildCmd, appDir).code !== 0) fail("build failed");
}

let files = null;
if (assetsDir) {
  if (!existsSync(assetsDir)) fail(`build left no ${relative(appDir, assetsDir)}/`);
  files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) {
        if (name !== "_astro") walk(p);
      } else files.push("/" + relative(assetsDir, p).split(sep).join("/"));
    }
  };
  walk(assetsDir);
  const self = `${base}${MANIFEST}`;
  files = files.filter((f) => f !== self).sort();
}

if (live?.files && files) {
  const have = new Set(files);
  const allowed = (f) => allowRemove.some((a) => f === a || (a.endsWith("/") && f.startsWith(a)));
  const lost = live.files.filter((f) => !have.has(f));
  const blocking = lost.filter((f) => !allowed(f));
  if (blocking.length)
    fail(
      `${blocking.length} file(s) live now (commit ${String(live.commit).slice(0, 10)}) are missing from this build:\n` +
        blocking.slice(0, 30).map((f) => "    " + f).join("\n") +
        (blocking.length > 30 ? `\n    … ${blocking.length - 30} more` : "") +
        `\n  If removing them is intended, repeat with --allow-remove <path> (a folder ending in / covers its files).`
    );
  if (lost.length) warn(`removing on purpose: ${lost.join(", ")}`);
  const kept = live.files.length - lost.length;
  info(`${kept} of ${live.files.length} live files kept, ${files.length - kept} new`);
}

if (files) {
  const target = join(assetsDir, ...base.split("/").filter(Boolean), MANIFEST);
  writeFileSync(
    target,
    JSON.stringify({ worker, commit: head, branch, deployedAt: new Date().toISOString(), files }, null, 1) + "\n"
  );
}

// ---- deploy ------------------------------------------------------------------------------
const nonce = Date.now().toString(36);
const message = `commit=${head} branch=${branch} id=${nonce}`;
if (DRY) {
  info(`dry run: would deploy ${worker} with message "${message}"`);
  process.exit(0);
}
const d = wr(`deploy --message "${message}"`);
// wrangler can exit non-zero after a successful upload (e.g. a token that cannot read zone
// routes); what counts is whether the live deployment is now ours.
// Cloudflare's deployments API can lag right after an upload (seen on a brand-new Worker), so
// read it up to 5 times, 3 s apart, before calling the deploy failed.
let seen = "";
let ours = false;
for (let i = 1; i <= 5 && !ours; i++) {
  if (i > 1) await sleep(3000);
  const after = wr("deployments status --json", { capture: true });
  seen = readLiveMessage(after.out) ?? after.out.trim().split("\n").slice(-3).join(" ");
  ours = seen.includes(`id=${nonce}`);
}
if (!ours) fail(`wrangler deploy did not go live (exit ${d.code}); after 5 reads the live deployment still says:\n  ${seen || "(no message)"}`);
if (d.code !== 0) warn(`wrangler exited ${d.code}, but the deployment is live (see above)`);
console.log(`\n✔ ${worker} live: ${message}`);
