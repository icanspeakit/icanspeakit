// The lesson photos WHOLE, not cut to the 16:6 strip of public/assets/szenen/opt/: in the photo
// prompt of a lesson's warm-up the photo is the task, and the strip cut off heads.
// Run it when a photo is added to a course's src/data/einstieg-bilder.json.
//
//   node scripts/generate-einstieg-voll.mjs [app ...]   write whatever is missing (default: all courses)
//   node scripts/generate-einstieg-voll.mjs --force     rewrite everything
//
// Per course, from the originals public/assets/szenen/<id>.jpg to
// public/assets/szenen/voll/<id>-{800,1400}.webp, which the lesson pages read
// (packages/classroom/src/unterricht/{seitenDaten,seite,lernseite}.js).
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const COURSES = ["english", "spanish", "french", "italian", "portuguese"];
const WIDTHS = [800, 1400];

const args = process.argv.slice(2);
const force = args.includes("--force");
const apps = args.filter((a) => !a.startsWith("--"));

// sharp comes with Astro (its optional dependency), so it is resolved from there.
const fromApp = createRequire(path.join(ROOT, "apps", "english", "package.json"));
const sharp = createRequire(fromApp.resolve("astro/package.json"))("sharp");

let failed = 0;
for (const app of apps.length ? apps : COURSES) {
  const dir = path.join(ROOT, "apps", app);
  const bilder = JSON.parse(readFileSync(path.join(dir, "src/data/einstieg-bilder.json"), "utf8"));
  const ids = [...new Set(Object.entries(bilder).filter(([k]) => !k.startsWith("_")).flatMap(([, v]) => v).filter(Boolean))];
  const out = path.join(dir, "public/assets/szenen/voll");
  mkdirSync(out, { recursive: true });
  let written = 0;
  for (const id of ids) {
    const src = path.join(dir, `public/assets/szenen/${id}.jpg`);
    if (!existsSync(src)) { console.error(`missing original: ${src}`); failed++; continue; }
    for (const w of WIDTHS) {
      const file = path.join(out, `${id}-${w}.webp`);
      if (existsSync(file) && !force) continue;
      const info = await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(file);
      if (w === 1400) console.log(`${app} ${id}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} kB`);
      written++;
    }
  }
  console.log(`${app}: ${ids.length} photos, ${written} files written`);
}
process.exit(failed ? 1 : 0);
