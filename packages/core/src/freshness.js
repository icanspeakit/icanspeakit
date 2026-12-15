// Build-time freshness date for download and exam overview pages: the last git change of the
// files a page is made from (never a hard-coded "today"). Node only (called from .astro
// frontmatter and integrations). Falls back to the files' modification time when git is not
// available (e.g. a build from an archive), and to null when neither exists.
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";

/** @param {string[]} files paths relative to `root` (default: the app's cwd)
 *  @param {string} [root]
 *  @returns {Date | null} */
export function lastChange(files, root = process.cwd()) {
  const present = files.filter((f) => existsSync(path.join(root, f)));
  if (!present.length) return null;
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", ...present], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const d = new Date(out);
    if (out && !Number.isNaN(d.getTime())) return d;
  } catch {}
  const times = present.map((f) => statSync(path.join(root, f)).mtimeMs);
  return new Date(Math.max(...times));
}

/** "December 2026" in the page's language (default English). */
export function monthYear(date, locale = "en") {
  return date ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(date) : "";
}

/** ISO date "2026-12-10" for dateModified. */
export const isoDate = (date) => (date ? date.toISOString().slice(0, 10) : undefined);
