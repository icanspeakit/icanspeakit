#!/usr/bin/env node
// Voices the job decks (berufe) of a course with Azure neural TTS, the way
// apps/italian/scripts/generate-deck-audio.mjs does for Italian:
//   words      own words of the decks that src/lib/berufeWortschatz.js globs  -> public/audio/berufe/<id>.mp3
//   saetze     their example sentences                                          -> public/audio/saetze/<satzSlug>.mp3
// Text = what the page speaks (src/course/articles.js spokenForm), voice = the course voice.
// Existing files are skipped; German text and placeholders are never voiced.
//
//   node scripts/generate-berufe-audio.mjs <english|spanish|french|portuguese|italian> [words|saetze|all]
//        [--dry] [--max-chars N] [--limit N]
//
// Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in the repo-root .env.local; ffmpeg on PATH trims
// the silence (optional). Stops at the first 401/403/429 and reports what was written.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VOICES = { english: "en-GB-SoniaNeural", spanish: "es-ES-ElviraNeural", french: "fr-FR-DeniseNeural", portuguese: "pt-PT-RaquelNeural", italian: "it-IT-ElsaNeural" };
const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith("--") && !["--max-chars", "--limit"].includes(args[i - 1]));
const app = pos[0];
const part = pos[1] ?? "all";
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? Number(args[i + 1]) : Infinity; };
const DRY = args.includes("--dry");
const MAX = opt("max-chars");
const LIMIT = opt("limit");
if (!VOICES[app] || !["words", "saetze", "all"].includes(part)) {
  console.error(`usage: generate-berufe-audio.mjs <${Object.keys(VOICES).join("|")}> [words|saetze|all] [--dry] [--max-chars N] [--limit N]`);
  process.exit(1);
}
const voice = VOICES[app];
const lang = voice.split("-").slice(0, 2).join("-");
const appDir = path.join(ROOT, "apps", app);
const src = path.join(appDir, "src");
const imp = (rel) => import(pathToFileURL(path.join(appDir, rel)).href);
const { satzSlug } = await imp("src/lib/audioSlug.js");
const { spokenForm } = await imp("src/course/articles.js");

const DE_WORDS = new Set("der dem und ist nicht ich wir sie ein eine einen einem einer mit auf für von zu im ja nein bitte danke auch noch sehr wie wann warum heute hier dort aber oder wenn dass sind haben wird werden kann können muss".split(" "));
function skipReason(text) {
  if (/^\s*(…|\.\.\.)\s*$|TODO|TBD|\?\?\?|Übersetzung folgt/.test(text)) return "placeholder";
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (/[äöß]/i.test(text)) return "german";
  if (words.length >= 3 && words.filter((w) => DE_WORDS.has(w)).length / words.length >= 0.25) return "german";
  return null;
}

const glob = readFileSync(path.join(src, "lib", "berufeWortschatz.js"), "utf8");
const deckDirs = [...glob.matchAll(/\.\.\/data\/([a-z-]+)\/\*\.json/g)].map((m) => m[1]);
const words = deckDirs.flatMap((d) => {
  const dir = path.join(src, "data", d);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort().flatMap((f) => {
    const j = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
    return (j.groups ?? [{ words: j.words ?? [] }]).flatMap((g) => g.words ?? []);
  });
});

const out = (...p) => path.join(appDir, "public", "audio", ...p);
const jobs = new Map(); // file -> { text, rate }
const skipped = [];
const add = (file, text, rate) => {
  if (!text || jobs.has(file)) return;
  const why = skipReason(text);
  if (why) skipped.push(`${path.basename(file)} (${why}): ${text}`);
  else if (!existsSync(file)) jobs.set(file, { text, rate });
};
if (part !== "saetze") for (const w of words) if (!w.ref && w.id && w.lemma) add(out("berufe", `${w.id}.mp3`), spokenForm(w), "-10%");
if (part !== "words") for (const w of words) if (w.example) add(out("saetze", `${satzSlug(w.example)}.mp3`), w.example, "-5%");

let todo = [...jobs].slice(0, LIMIT);
const total = todo.reduce((n, [, j]) => n + j.text.length, 0);
console.log(`${app} ${part}: ${todo.length} missing, ${total} characters, ${skipped.length} skipped, voice ${voice}.`);
for (const s of skipped) console.log(`  skipped: ${s}`);
if (DRY || !todo.length) process.exit(0);
if (total > MAX) { console.error(`over --max-chars (${total} > ${MAX})`); process.exit(1); }

for (const line of readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
}
const { AZURE_SPEECH_KEY: KEY, AZURE_SPEECH_REGION: REGION } = process.env;
if (!KEY || !REGION) { console.error("AZURE_SPEECH_KEY / AZURE_SPEECH_REGION missing in .env.local"); process.exit(1); }

const xml = (s) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HAS_FFMPEG = spawnSync("ffmpeg", ["-version"]).status === 0;
const TRIM = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,adelay=60:all=1,apad=pad_dur=0.2";
const trim = (mp3) => {
  if (!HAS_FFMPEG) return mp3;
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", "pipe:0", "-af", TRIM, "-ac", "1", "-ar", "24000", "-b:a", "48k", "-f", "mp3", "pipe:1"], { input: mp3, maxBuffer: 1 << 24 });
  return r.status === 0 && r.stdout.length > 1000 ? r.stdout : mp3;
};

let done = 0, sent = 0;
try {
  for (const [file, { text, rate }] of todo) {
    const ssml = `<speak version="1.0" xml:lang="${lang}"><voice name="${voice}"><prosody rate="${rate}">${xml(text)}</prosody></voice></speak>`;
    let res;
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
          method: "POST",
          headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "icanspeak-berufe-audio" },
          body: ssml,
        });
        break;
      } catch (e) {
        if (attempt >= 4) throw e;
        await sleep(5000 * (attempt + 1));
      }
    }
    if (!res.ok) throw new Error(`Azure TTS ${res.status} on ${path.basename(file)}`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, trim(Buffer.from(await res.arrayBuffer())));
    done++;
    sent += text.length;
    if (done % 100 === 0) console.log(`${done}/${todo.length}`);
    await sleep(Number(process.env.AZURE_TTS_INTERVAL_MS) || 150);
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  console.log(`${app} ${part}: ${done} clips written, ${sent} characters sent.`);
}
