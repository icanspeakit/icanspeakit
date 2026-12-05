// The course app a shared script works on (docs/shared-engine/PLAN.md §3, `@icanspeak/course-scripts`).
//
// The scripts in this package used to sit in every course's scripts/ folder and found the app
// through their own file location (import.meta.url). Here the app is:
//   1. the app whose scripts/ folder holds the file node was started with (`node scripts/x.mjs`
//      reaches the package through the stub at the old path, from any working directory), else
//   2. the working directory: package.json scripts run `node ../../packages/course-scripts/x.mjs`
//      with the app as cwd.
// Every app path, app module and third-party package (sharp, playwright, pdfkit, astro) is
// resolved from that app, exactly as the per-course copies did.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const isApp = (dir) => existsSync(path.join(dir, "src", "course", "config.js")) && existsSync(path.join(dir, "package.json"));

function findApp() {
  const entry = process.argv[1] ? path.resolve(process.argv[1]) : null;
  if (entry) {
    for (let dir = path.dirname(entry); ; ) {
      if (path.basename(dir) === "scripts" && isApp(path.dirname(dir))) return path.dirname(dir);
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return process.cwd();
}

/** Absolute path of the course app (its root folder, the one with package.json and src/). */
export const APP = findApp();
if (!isApp(APP)) {
  console.error(`@icanspeak/course-scripts: ${APP} is not a course app (no src/course/config.js). Run the script with the app folder as working directory, e.g. pnpm --dir apps/<course> <script>.`);
  process.exit(2);
}

/** file: URL of a path under the app root ("src/data/x.json"; a trailing "/" is kept). */
export const appUrl = (rel = "") => new URL(rel, pathToFileURL(APP + path.sep));

/** Imports a module of the app (path under the app root). */
export const appImport = (rel) => import(appUrl(rel).href);

/** require() as seen from the app: its node_modules, its pnpm layout. */
export const appRequire = createRequire(path.join(APP, "package.json"));

/** The file a package root resolves to under the "import" condition (dual packages such as sharp
 *  ship a separate ESM build: `import sharp from "sharp"` loads that one, not the CommonJS one). */
function esmEntry(spec, required) {
  const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
  if (name !== spec) return required; // subpath (@icanspeak/learn/x.mjs): exports "./*" maps it as is
  for (let dir = path.dirname(required); ; ) {
    const pj = path.join(dir, "package.json");
    if (existsSync(pj)) {
      const pkg = JSON.parse(readFileSync(pj, "utf8"));
      if (pkg.name === name) {
        let e = pkg.exports;
        if (e && typeof e === "object" && "." in e) e = e["."];
        if (e && typeof e === "object") e = e.import ?? e.default;
        if (e && typeof e === "object") e = e.default;
        if (typeof e !== "string" && !pkg.exports && pkg.type === "module") e = pkg.main;
        return typeof e === "string" ? path.join(dir, e) : required;
      }
    }
    const up = path.dirname(dir);
    if (up === dir) return required;
    dir = up;
  }
}

/** `import … from "<spec>"` as the app resolves it: its node_modules, the ESM build where there is one. */
export const appImportPkg = (spec) => import(pathToFileURL(esmEntry(spec, appRequire.resolve(spec))).href);

/** True when this script is the one node was started with: the package file itself, or its stub
 *  at the old path (apps/<course>/scripts/<rel>). For scripts that are also imported as modules. */
export function isEntry(metaUrl, rel) {
  if (!process.argv[1]) return false;
  const entry = path.resolve(process.argv[1]);
  return entry === fileURLToPath(metaUrl) || entry === path.join(APP, "scripts", ...rel.split("/"));
}
