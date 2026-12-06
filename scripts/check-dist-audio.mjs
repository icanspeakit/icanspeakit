#!/usr/bin/env node
// Checks a built course: every /audio/... URL written into the built HTML (href, src, data-src,
// data-audio, ...) resolves to a file in dist/audio. Run after the app's build.
//   node scripts/check-dist-audio.mjs <dist dir> <base>      e.g. apps/english/dist /english
// Exit 1 when a referenced file is missing. Only static references in HTML count; URLs the page
// scripts assemble at runtime are covered by scripts/audit-audio.mjs (source level).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const [dir = "dist", base = ""] = process.argv.slice(2);
const b = base.replace(/\/+$/, "");
const re = /["'(](?:\/[a-z][\w-]*)?\/audio\/([^"'\s)<>?#]+\.(?:mp3|ogg|wav|m4a))/g;
const missing = new Map();
let refs = 0;
let pages = 0;
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = path.join(d, f);
    if (statSync(p).isDirectory()) { if (f !== "audio" && f !== "_worker.js") walk(p); continue; }
    if (!f.endsWith(".html")) continue;
    pages++;
    const text = readFileSync(p, "utf8");
    for (const m of text.matchAll(re)) {
      const whole = m[0].slice(1);
      if (b && !whole.startsWith(`${b}/audio/`) && !whole.startsWith("/audio/")) continue; // another app's base
      refs++;
      let rel;
      try { rel = decodeURIComponent(m[1]); } catch { rel = m[1]; }
      if (!existsSync(path.join(dir, "audio", rel))) missing.set(`/audio/${rel}`, (missing.get(`/audio/${rel}`) ?? 0) + 1);
    }
  }
};
walk(dir);
console.log(`check-dist-audio: ${pages} pages, ${refs} audio references, ${missing.size} missing files`);
for (const [u, n] of [...missing].slice(0, 30)) console.log(`  ${n}x ${u}`);
process.exit(missing.size ? 1 : 0);
