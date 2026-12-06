#!/usr/bin/env node
// Voices the intonation page (satzmelodie) lines with Azure neural TTS, in the course voice:
//   apps/<app>/src/lib/satzmelodieData.js allLines() -> apps/<app>/public<src>  (src = /audio/satzmelodie/<kind>-<slug>.mp3)
// Existing files are skipped; German text and placeholders are never voiced.
//
//   node scripts/generate-satzmelodie-audio.mjs <english|spanish|french|italian|portuguese> [--dry] [--max-chars N]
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
const APPS = Object.keys(VOICES);
const args = process.argv.slice(2);
const app = args.find((a) => !a.startsWith("--"));
const DRY = args.includes("--dry");
const MAX = Number(args.includes("--max-chars") ? args[args.indexOf("--max-chars") + 1] : Infinity);
if (!APPS.includes(app)) {
  console.error(`usage: generate-satzmelodie-audio.mjs <${APPS.join("|")}> [--dry] [--max-chars N]`);
  process.exit(1);
}

const DE_WORDS = new Set("der dem und ist nicht ich wir sie ein eine einen einem einer mit auf für von zu im ja nein bitte danke auch noch sehr wie wann warum heute hier dort aber oder wenn dass sind haben wird werden kann können muss".split(" "));
function skipReason(text) {
  if (!text || /^\s*(…|\.\.\.)\s*$|TODO|TBD|\?\?\?|Übersetzung folgt/.test(text)) return "placeholder";
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (/[äöß]/i.test(text)) return "german";
  if (words.length >= 3 && words.filter((w) => DE_WORDS.has(w)).length / words.length >= 0.25) return "german";
  return null;
}

const appDir = path.join(ROOT, "apps", app);
const { allLines } = await import(pathToFileURL(path.join(appDir, "src", "lib", "satzmelodieData.js")).href);
const voice = VOICES[app];
const publicDir = path.join(appDir, "public");
const outDir = path.join(publicDir, "audio", "satzmelodie");

const jobs = new Map();
const skipped = [];
for (const { src, text } of allLines()) {
  const clip = path.basename(src, ".mp3");
  const why = skipReason(text);
  if (why) skipped.push(`${clip} (${why}): ${text}`);
  else if (!jobs.has(clip) && !existsSync(path.join(publicDir, src))) jobs.set(clip, { text });
}
const total = [...jobs.values()].reduce((n, j) => n + j.text.length, 0);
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
  for (const [clip, { text }] of jobs) {
    const lang = voice.split("-").slice(0, 2).join("-");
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
            "User-Agent": "icanspeak-satzmelodie-audio",
          },
          body: ssml,
        });
        break;
      } catch (e) {
        if (attempt >= 4) throw e;
        await sleep(5000 * (attempt + 1));
      }
    }
    if (!res.ok) throw new Error(`Azure TTS ${res.status} on ${clip}`);
    writeFileSync(path.join(outDir, `${clip}.mp3`), Buffer.from(await res.arrayBuffer()));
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
