#!/usr/bin/env node
// Voices the pronunciation drills by first language with Azure neural TTS:
//   apps/<app>/src/data/aussprache-muttersprache.json  ->  apps/<app>/public/audio/muttersprache/<slug>.mp3
// Text and file name come from src/lib/drillAudio.js (drillTexts x drillSlug), the same code the page
// (packages/learn/src/ausspracheFuerDich.js) uses, in the course language and the course voice.
// Existing files are skipped; German text and placeholders are never voiced.
//
//   node scripts/generate-muttersprache-audio.mjs <english|spanish|french|italian|portuguese> [--dry] [--max-chars N]
//
// Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in the repo-root .env.local. Stops at the first HTTP error.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VOICES = {
  english: "en-GB-SoniaNeural",
  spanish: "es-ES-ElviraNeural",
  french: "fr-FR-DeniseNeural",
  portuguese: "pt-PT-RaquelNeural",
  italian: "it-IT-ElsaNeural",
};
const args = process.argv.slice(2);
const app = args.find((a) => !a.startsWith("--"));
const DRY = args.includes("--dry");
const MAX = Number(args.includes("--max-chars") ? args[args.indexOf("--max-chars") + 1] : Infinity);
if (!VOICES[app]) {
  console.error(`usage: generate-muttersprache-audio.mjs <${Object.keys(VOICES).join("|")}> [--dry] [--max-chars N]`);
  process.exit(1);
}
const voice = VOICES[app];
const lang = voice.split("-").slice(0, 2).join("-");

const DE_WORDS = new Set("der dem und ist nicht ich wir sie ein eine einen einem einer mit auf für von zu im ja nein bitte danke auch noch sehr wie wann warum heute hier dort aber oder wenn dass sind haben wird werden kann können muss".split(" "));
function skipReason(text) {
  if (/^\s*(…|\.\.\.)\s*$|TODO|TBD|\?\?\?|Übersetzung folgt/.test(text)) return "placeholder";
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (/[äöß]/i.test(text)) return "german";
  if (words.length >= 3 && words.filter((w) => DE_WORDS.has(w)).length / words.length >= 0.25) return "german";
  return null;
}

const appDir = path.join(ROOT, "apps", app);
const ms = JSON.parse(readFileSync(path.join(appDir, "src", "data", "aussprache-muttersprache.json"), "utf8"));
const { drillSlug, drillTexts } = await import(pathToFileURL(path.join(appDir, "src", "lib", "drillAudio.js")).href);
const drills = Array.isArray(ms.drills) ? ms.drills : Object.values(ms.drills ?? {});
const outDir = path.join(appDir, "public", "audio", "muttersprache");

const jobs = new Map();
const skipped = [];
for (const d of drills)
  for (const t of drillTexts(d)) {
    const slug = drillSlug(t);
    const why = skipReason(t);
    if (why) skipped.push(`${slug} (${why}): ${t}`);
    else if (slug && !jobs.has(slug) && !existsSync(path.join(outDir, `${slug}.mp3`))) jobs.set(slug, t);
  }
const total = [...jobs.values()].reduce((n, t) => n + t.length, 0);
console.log(`${app}: ${jobs.size} missing, ${total} characters, ${skipped.length} skipped.`);
for (const s of skipped) console.log(`  skipped: ${s}`);
if (DRY || !jobs.size) process.exit(0);
if (total > MAX) {
  console.error(`over --max-chars (${total} > ${MAX})`);
  process.exit(1);
}

for (const line of readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION;
if (!KEY || !REGION) {
  console.error("AZURE_SPEECH_KEY / AZURE_SPEECH_REGION missing in .env.local");
  process.exit(1);
}
const xml = (s) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(outDir, { recursive: true });
let done = 0;
let sent = 0;
try {
  for (const [slug, text] of jobs) {
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${voice}">${xml(text)}</voice></speak>`;
    let res;
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": KEY,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
            "User-Agent": "icanspeak-muttersprache-audio",
          },
          body: ssml,
        });
        break;
      } catch (e) {
        if (attempt >= 4) throw e;
        await sleep(5000 * (attempt + 1));
      }
    }
    if (!res.ok) throw new Error(`Azure TTS ${res.status} on ${slug}`);
    writeFileSync(path.join(outDir, `${slug}.mp3`), Buffer.from(await res.arrayBuffer()));
    done++;
    sent += text.length;
    await sleep(Number(process.env.AZURE_TTS_INTERVAL_MS) || 1000);
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  console.log(`${app}: ${done} clips written, ${sent} characters sent.`);
}
