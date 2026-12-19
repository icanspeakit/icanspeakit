#!/usr/bin/env node
// Brazilian recordings (public/audio-br) for the sets the shared generators voice only for Portugal:
//   berufe         own words of the job, business and driving decks   <id>.mp3
//   saetze         the decks' example sentences                       <satzSlug>.mp3
//   muttersprache  the first-language pronunciation drills            <drillSlug>.mp3
//   satzmelodie    the intonation lines                               <audioKey>.mp3
//   lindenau       the town game, one voice per character             <clip>.mp3
// The text is what the Brazilian site shows: the data as brazilize() makes it. Existing files are
// skipped, so a run can be stopped and resumed.
//
//   node apps/portuguese/scripts/generate-brazil-extra-audio.mjs [set ...] [--dry] [--max-chars N] [--list FILE]
//
// --list writes every clip with its text as JSON. After a text change, compare two lists: a clip
// whose file name does not contain its text (berufe, lindenau) must be deleted to be recorded again.
//
// Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION in the repo-root .env.local; ffmpeg on PATH trims
// the silence of words and sentences (optional).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brazilData, brazilGame } from "../src/integrations/brazil-variety.mjs";
import { spokenForm } from "../src/course/articles.js";
import { satzSlug } from "../src/lib/audioSlug.js";
import { drillSlug, drillTexts } from "../src/lib/drillAudio.js";
import { marks } from "../src/lib/satzmelodieData.js";
import { createSatzmelodieData } from "@icanspeak/learn/satzmelodieData.js";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(APP, "../..");
const OUT = path.join(APP, "public", "audio-br");
const SETS = ["berufe", "saetze", "muttersprache", "satzmelodie", "lindenau"];
const FRANCISCA = "pt-BR-FranciscaNeural";
const ANTONIO = "pt-BR-AntonioNeural";
// The game's characters: the Brazilian counterparts of VOICES in src/lib/lindenau/quests.js.
const CAST = { bruno: ANTONIO, baeckerei: FRANCISCA, bahnhof: ANTONIO, arzt: "pt-BR-BrendaNeural", supermarkt: ANTONIO, nachbarin: FRANCISCA, cafe: "pt-BR-BrendaNeural", du: "pt-BR-ThalitaNeural" };

const args = process.argv.slice(2);
const DRY = args.includes("--dry");
const MAX = args.includes("--max-chars") ? Number(args[args.indexOf("--max-chars") + 1]) : Infinity;
const wanted = args.filter((a) => SETS.includes(a));
const on = (s) => !wanted.length || wanted.includes(s);
const read = (rel) => brazilData(`/${rel}`, JSON.parse(readFileSync(path.join(APP, rel), "utf8")));
const { allLines } = createSatzmelodieData({ data: read("src/data/satzmelodie.json"), satzSlug, marks });
// quests.js imports nothing, so its Brazilian source can be loaded as a data: module.
const QUESTS = "/src/lib/lindenau/quests.js";
const { allClips } = await import(`data:text/javascript;base64,${Buffer.from(brazilGame(QUESTS, readFileSync(path.join(APP, QUESTS), "utf8"))).toString("base64")}`);

const LIST = args.includes("--list") ? args[args.indexOf("--list") + 1] : null;
const listed = {};
const jobs = new Map();
const add = (set, name, text, voice = FRANCISCA, rate = null) => {
  const file = path.join(OUT, set, `${name}.mp3`);
  if (name && text) listed[`${set}/${name}`] ??= text;
  if (on(set) && name && text && !jobs.has(file) && !existsSync(file)) jobs.set(file, { set, text, voice, rate });
};

for (const dir of ["berufe", "imt", "business-portuguese"]) {
  for (const f of readdirSync(path.join(APP, "src/data", dir)).filter((x) => x.endsWith(".json")).sort()) {
    const j = read(`src/data/${dir}/${f}`);
    for (const w of (j.groups ?? [{ words: j.words ?? [] }]).flatMap((g) => g.words ?? [])) {
      if (!w.ref && w.id && w.lemma) add("berufe", w.id, spokenForm(w), FRANCISCA, "-10%");
      if (w.example) add("saetze", satzSlug(w.example), w.example, FRANCISCA, "-5%");
    }
  }
}
for (const d of Object.values(read("src/data/aussprache-muttersprache.json").drills ?? {})) for (const t of drillTexts(d)) add("muttersprache", drillSlug(t), t);
for (const { src, text } of allLines()) add("satzmelodie", path.basename(src, ".mp3"), text);
for (const { clip, text } of allClips()) add("lindenau", clip, text, clip.endsWith("-du") ? CAST.du : CAST[clip.split("-")[0]] ?? FRANCISCA);

if (LIST) { writeFileSync(LIST, JSON.stringify(listed, null, 1)); console.log(`${Object.keys(listed).length} clips listed`); process.exit(0); }

const total = [...jobs.values()].reduce((n, j) => n + j.text.length, 0);
for (const s of SETS.filter(on)) {
  const list = [...jobs.values()].filter((j) => j.set === s);
  console.log(`${s}: ${list.length} missing, ${list.reduce((n, j) => n + j.text.length, 0)} characters`);
}
console.log(`total: ${jobs.size} clips, ${total} characters`);
if (DRY || !jobs.size) process.exit(0);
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

async function voiceOne(file, { set, text, voice, rate }) {
  const body = rate ? `<prosody rate="${rate}">${xml(text)}</prosody>` : xml(text);
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR"><voice name="${voice}">${body}</voice></speak>`;
  for (let attempt = 0; ; attempt++) {
    let res;
    try {
      res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: "POST",
        headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "icanspeak-brazil-audio" },
        body: ssml,
      });
    } catch (e) { if (attempt >= 5) throw e; }
    if (res?.ok) {
      const mp3 = Buffer.from(await res.arrayBuffer());
      if (mp3.length < 1000) throw new Error(`empty audio for ${path.basename(file)}`);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, set === "berufe" || set === "saetze" ? trim(mp3) : mp3);
      return;
    }
    // 429: the per-minute limit, wait it out; any other refusal stops the run.
    if (attempt >= 5 || (res && res.status !== 429 && res.status < 500)) throw new Error(`Azure TTS ${res?.status} on ${path.basename(file)} (${voice})`);
    await sleep(6000 * (attempt + 1));
  }
}

const queue = [...jobs];
let done = 0, sent = 0, stop = null;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length && !stop) {
    const [file, job] = queue.shift();
    try { await voiceOne(file, job); } catch (e) { stop = e; break; }
    done++; sent += job.text.length;
    if (done % 200 === 0) console.log(`${done}/${jobs.size}`);
    await sleep(150);
  }
}));
if (stop) { console.error(stop.message); process.exitCode = 1; }
console.log(`${done} clips written, ${sent} characters sent`);
