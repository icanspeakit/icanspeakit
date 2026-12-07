// Renders the exam listening clips of one course app to apps/<app>/public/audio/pruefungen/
// with Azure neural TTS (the files packages/learn/src/examHoeren.js looks for).
//
//   saetze sets   src/{data,paid}/pruefungen/saetze/*.json  -> pruefungen/<set.id>/<clip.id>.mp3
//                 voices: set.speakers[<s>].voice (one voice per speaker)
//   DTZ sets      src/{data,paid}/pruefungen/dtz/*.json     -> pruefungen/dtz-<NN>/<part>-<id>.mp3,
//                 <part>-bsp.mp3, <part>-dialog-<n>.mp3 (Hören parts only). The sets name speakers
//                 ("Mr Aydin"), not voices: each new speaker of a dialogue takes the next voice of
//                 the course table below (woman, man, woman, man), announcements take the first.
//
// One request per clip: a dialogue is one SSML with a <voice> element per turn and a short
// <break> between turns, so no ffmpeg is needed. Texts in German or placeholders are never voiced.
//
//   node --env-file=.env.local scripts/generate-exam-hoeren-audio.mjs --app english [--dry]
//        [--max-chars 60000] [--only <set-or-dir>]
//
// Stops at the first Azure error (401/429/...) and still reports what was done.
import { existsSync, mkdirSync, writeFileSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const APP = opt("--app");
const DRY = args.includes("--dry");
const MAX_CHARS = Number(opt("--max-chars")) || Infinity;
const ONLY = opt("--only");

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// Course voice tables (Azure). First = the course's usual voice; then man, woman, man.
const VOICES = {
  english: ["en-GB-SoniaNeural", "en-GB-RyanNeural", "en-GB-LibbyNeural", "en-GB-ThomasNeural"],
  spanish: ["es-ES-ElviraNeural", "es-ES-AlvaroNeural", "es-ES-AbrilNeural", "es-ES-ArnauNeural"],
  french: ["fr-FR-DeniseNeural", "fr-FR-HenriNeural", "fr-FR-EloiseNeural", "fr-FR-RemyMultilingualNeural"],
  italian: ["it-IT-ElsaNeural", "it-IT-DiegoNeural", "it-IT-IsabellaNeural", "it-IT-BenignoNeural"],
  portuguese: ["pt-PT-RaquelNeural", "pt-PT-DuarteNeural", "pt-PT-FernandaNeural", "pt-PT-DuarteNeural"],
};
if (!VOICES[APP]) {
  console.error(`--app must be one of ${Object.keys(VOICES).join(", ")}`);
  process.exit(1);
}
const table = VOICES[APP];

const DE_WORDS = new Set("der dem und ist nicht ich wir sie ein eine einen einem einer mit auf für von zu im ja nein bitte danke auch noch sehr wie wann warum heute hier dort aber oder wenn dass sind haben wird werden kann können muss".split(" "));
function skipReason(text) {
  if (!text || !String(text).trim()) return "empty";
  if (/^\s*(…|\.\.\.)\s*$|TODO|TBD|\?\?\?|Übersetzung folgt/.test(text)) return "placeholder";
  const words = String(text).toLowerCase().match(/\p{L}+/gu) ?? [];
  const hits = words.filter((w) => DE_WORDS.has(w)).length;
  if (/[äöß]/i.test(text)) return "german";
  if (words.length >= 3 && hits / words.length >= 0.25) return "german";
  return null;
}

const src = path.join(ROOT, "apps", APP, "src");
const outRoot = path.join(ROOT, "apps", APP, "public", "audio", "pruefungen");
const jsonFiles = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8"))) : [];

// jobs: { file: "<dir>/<name>", turns: [{ voice, text }] }
const jobs = [];
const skipped = [];
const push = (file, turns, from) => {
  const text = turns.map((t) => t.text).join(" ");
  const why = skipReason(text);
  if (why) return skipped.push(`${file} (${why}) ${from}`);
  jobs.push({ file, turns });
};
for (const tier of ["data", "paid"]) {
  for (const set of jsonFiles(path.join(src, tier, "pruefungen", "saetze")))
    for (const m of set.modules ?? [])
      for (const p of m.parts ?? [])
        for (const c of p.clips ?? [])
          push(
            `${set.id}/${c.id}`,
            (c.script ?? []).map((l) => ({ voice: set.speakers?.[l.s]?.voice ?? table[0], text: l.t })),
            set.id,
          );
  for (const s of jsonFiles(path.join(src, tier, "pruefungen", "dtz"))) {
    const dir = `dtz-${String(s.id).replace(/\D/g, "").padStart(2, "0")}`;
    for (const part of (s.parts ?? []).filter((x) => x.group === "Hören")) {
      if (part.type === "dialog")
        (part.groups ?? []).forEach((g, i) => {
          const names = [];
          const turns = (g.dialog ?? []).map(([who, text]) => {
            if (!names.includes(who)) names.push(who);
            return { voice: table[names.indexOf(who) % table.length], text };
          });
          push(`${dir}/${part.key}-dialog-${i + 1}`, turns, dir);
        });
      else {
        if (part.example) push(`${dir}/${part.key}-bsp`, [{ voice: table[0], text: part.example.transcript }], dir);
        for (const it of part.items ?? []) push(`${dir}/${part.key}-${it.id}`, [{ voice: table[0], text: it.transcript }], dir);
      }
    }
  }
}

const pending = jobs.filter((j) => (!ONLY || j.file.startsWith(ONLY + "/")) && !existsSync(path.join(outRoot, `${j.file}.mp3`)));
const charsOf = (j) => j.turns.reduce((n, t) => n + t.text.length, 0);
const total = pending.reduce((n, j) => n + charsOf(j), 0);
console.log(`${APP}: ${jobs.length} clips referenced, ${pending.length} missing, ${total} characters; skipped ${skipped.length}.`);
for (const s of skipped) console.log(`  skipped: ${s}`);
if (DRY || !pending.length) process.exit(0);

const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION;
if (!KEY || !REGION) {
  console.error("Missing AZURE_SPEECH_KEY / AZURE_SPEECH_REGION (run with node --env-file=.env.local).");
  process.exit(1);
}
const INTERVAL_MS = Number(process.env.AZURE_TTS_INTERVAL_MS) || 3100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const xml = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const lang = (voice) => voice.split("-").slice(0, 2).join("-");

let last = 0;
let sent = 0;
let done = 0;
try {
  for (const job of pending) {
    if (sent + charsOf(job) > MAX_CHARS) {
      console.log(`Reached --max-chars ${MAX_CHARS}.`);
      break;
    }
    const wait = last + INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const body = job.turns
      .map((t, i) => `<voice name="${t.voice}"><prosody rate="0%">${xml(t.text)}</prosody>${i < job.turns.length - 1 ? '<break time="450ms"/>' : ""}</voice>`)
      .join("");
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang(job.turns[0].voice)}">${body}</speak>`;
    let res;
    // A dropped connection (fetch throws) is retried; any HTTP error (401, 429, ...) stops the run.
    for (let attempt = 0; ; attempt++) {
      try {
        res = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": KEY,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
            "User-Agent": "icanspeak-exam-hoeren-audio",
          },
          body: ssml,
        });
        break;
      } catch (e) {
        if (attempt >= 4) throw e;
        await sleep(5000 * (attempt + 1));
      }
    }
    if (!res.ok) throw new Error(`Azure TTS ${res.status} on ${job.file}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    const out = path.join(outRoot, `${job.file}.mp3`);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    sent += charsOf(job);
    done++;
    if (done % 10 === 0) console.log(`  ${done}/${pending.length}, ${sent} chars`);
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  console.log(`${APP}: ${done} clips written, ${sent} characters sent to Azure.`);
}
