#!/usr/bin/env node
// Audit: every audio clip a course app references vs. what exists under apps/<app>/public/audio,
// with the text each missing clip would speak (so the characters to synthesise are known).
//
//   node scripts/audit-audio.mjs [app ...] [--no-write]
//
// Since the shared engine (docs/shared-engine/PLAN.md) the players live in packages/* (learn:
// VokabelTrainer, drillAudio, examHoeren, exam/pruefungEngine) while the data, the slug letters
// (src/course/audioSlug.js via src/lib/audioSlug.js, src/lib/drillAudio.js) and the generator
// scripts stay per app. Clips are served from the app's own public/audio either way.
//
// Families (folder under public/audio, where the references come from):
//   wortschatz     lexicon words[].audio
//   saetze         lexicon examples + the job decks' own examples (satzSlug)
//   berufe         own words of the job decks (src/lib/berufeWortschatz.js globs)  <id>.mp3
//   erklaerung     the card's translations.de (deHint), VokabelTrainer             <satzSlug>.mp3
//   muttersprache  src/data/aussprache-muttersprache.json drills (drillSlug)
//   lindenau       src/lib/lindenau/quests.js allClips()
//   pruefungen     exam sets (src/{data,paid}/pruefungen/saetze, clips[]) and DTZ sets
//                  (src/{data,paid}/pruefungen/dtz, Hören parts; dtz-<NN>/<part>-<id>.mp3)
//   satzmelodie    src/lib/satzmelodieData.js allLines() (intonation page)
//   aussprache-check, zungenbrecher, redemittel, redewendungen, wortfallen, hoeren: data files
//   grammatik / other: literal "/audio/....mp3" paths in the app's src and in packages/*/src
// Every missing clip carries a `skip` reason when its text must not be voiced in the course
// voice: German text (erklaerung is German by design: deHint), placeholder text ("…", TODO).
// Writes reports/missing-<app>.txt (full lists) and reports/audio-gaps.json (counts, characters).
// Note: several pages fall back to the browser voice or hide the play button when a clip is
// missing, so "missing" means "not voiced yet", not necessarily "404".
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APPS = ["english", "spanish", "french", "italian", "portuguese"];
const FAMILIES = [
  "wortschatz", "saetze", "berufe", "erklaerung", "muttersprache", "lindenau", "pruefungen", "satzmelodie", "aussprache-check",
  "zungenbrecher", "redemittel", "redewendungen", "wortfallen", "hoeren", "grammatik", "other",
];

const argv = process.argv.slice(2);
const NO_WRITE = argv.includes("--no-write");
const apps = argv.filter((a) => !a.startsWith("--"));
if (!apps.length) apps.push(...APPS);

// Paths that only appear as an example in a doc comment (packages/learn/src/audioSource.js).
const DOC_EXAMPLES = new Set(["/audio/wortschatz/der-hund.mp3"]);

const readJson = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null);
const jsonFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => [f, readJson(path.join(dir, f))]) : []);

function* walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

// German function words: a text with many of them is German, whatever course it sits in.
// (No words that are also English, French, Spanish, Italian or Portuguese: die, das, des, du, was, hat…)
const DE_WORDS = new Set("der dem und ist nicht ich wir sie ein eine einen einem einer mit auf für von zu im ja nein bitte danke auch noch sehr wie wann warum heute hier dort aber oder wenn dass sind haben wird werden kann können muss".split(" "));
function skipReason(text, course) {
  if (!text || !String(text).trim()) return "empty";
  // "En mi opinión, …" is a real phrase frame; a text that is only dots or a marker is not.
  if (/^\s*(…|\.\.\.)\s*$|TODO|TBD|\?\?\?|Übersetzung folgt/.test(text)) return "placeholder";
  if (course === "german") return null;
  const words = String(text).toLowerCase().match(/\p{L}+/gu) ?? [];
  const hits = words.filter((w) => DE_WORDS.has(w)).length;
  // ü is Spanish/French/Portuguese too (vergüenza); ä, ö, ß are not in the course languages.
  if (/[äöß]/i.test(text)) return "german";
  if (words.length >= 3 && hits / words.length >= 0.25) return "german";
  return null;
}

// The German-origin slug for tongue-twister dialect clips (pages/tongue-twisters.astro).
const dialectSlug = (s) => s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const spoken = (w) => (w.pos === "noun" && w.gender && !w.pluralOnly ? `${w.gender}${/['’]$/.test(w.gender) ? "" : " "}${w.lemma}` : w.lemma);
const strings = (x) => (typeof x === "string" ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === "object" ? Object.values(x).flatMap(strings) : []);
// The spoken text of a dialogue script: [{ s, t }] or [[speaker, text]].
const scriptText = (script) => (script ?? []).map((l) => (Array.isArray(l) ? l[1] : l.t ?? l.text ?? "")).join(" ");

// Generators: a generate-*.mjs (app scripts, root scripts, packages) whose source writes the folder.
function generatorsFor(app, folder) {
  const files = [
    ...[...walk(path.join(ROOT, "apps", app, "scripts"))],
    ...[...walk(path.join(ROOT, "scripts"))],
    ...[...walk(path.join(ROOT, "packages"))].filter((f) => f.includes(`${path.sep}scripts${path.sep}`)),
  ].filter((f) => /generate-[^\\/]*audio[^\\/]*\.mjs$/.test(f));
  const re = new RegExp(`["'\`/(]${folder}["'\`/]`);
  return files.filter((f) => re.test(readFileSync(f, "utf8"))).map((f) => path.relative(ROOT, f).replaceAll("\\", "/"));
}

async function auditApp(app) {
  const appDir = path.join(ROOT, "apps", app);
  const src = path.join(appDir, "src");
  const data = path.join(src, "data");
  const pub = path.join(appDir, "public");
  const imp = (rel) => import(pathToFileURL(path.join(appDir, rel)).href);
  const refs = new Map(); // url -> { family, from, text, voices }
  const add = (family, url, from, text = null, extra = {}) => {
    if (!refs.has(url)) refs.set(url, { family, from, text, ...extra });
  };

  const { satzSlug } = await imp("src/lib/audioSlug.js");

  // wortschatz + saetze + erklaerung (lexicon)
  for (const [f, lex] of jsonFiles(path.join(src, "content", "lexicon")))
    for (const unit of lex?.units ?? [])
      for (const e of unit.words ?? []) {
        if (e.audio) add("wortschatz", `/audio/wortschatz/${e.audio}.mp3`, `lexicon/${f}:${e.lemma}`, spoken(e));
        if (e.example) add("saetze", `/audio/saetze/${satzSlug(e.example)}.mp3`, `lexicon/${f}:${e.lemma}`, e.example);
      }

  // berufe: the job decks berufeWortschatz.js globs (berufe/ + the driving deck + business-*)
  const glob = readFileSync(path.join(src, "lib", "berufeWortschatz.js"), "utf8");
  const deckDirs = [...glob.matchAll(/\.\.\/data\/([a-z-]+)\/\*\.json/g)].map((m) => m[1]);
  const deckWords = deckDirs.flatMap((d) =>
    jsonFiles(path.join(data, d)).flatMap(([f, j]) => (j.groups ?? [{ words: j.words ?? [] }]).flatMap((g) => (g.words ?? []).map((w) => [`${d}/${f}`, w]))),
  );
  for (const [from, w] of deckWords) {
    if (!w.ref && w.id && w.lemma) add("berufe", `/audio/berufe/${w.id}.mp3`, from, spoken(w));
    if (w.example) add("berufe", `/audio/saetze/${satzSlug(w.example)}.mp3`, `${from}:${w.id ?? w.ref} (example)`, w.example);
  }

  // erklaerung: VokabelTrainer reads translations.de aloud (deHint). Lexicon + decks.
  const deHints = [
    ...jsonFiles(path.join(src, "content", "lexicon")).flatMap(([f, lex]) => (lex?.units ?? []).flatMap((u) => (u.words ?? []).map((e) => [`lexicon/${f}`, e.deHint]))),
    ...deckWords.map(([from, w]) => [from, w.deHint]),
  ];
  for (const [from, de] of deHints)
    if (de && !de.includes("…")) add("erklaerung", `/audio/erklaerung/${satzSlug(de)}.mp3`, from, de, { skip: app === "german" ? null : "german (deHint is the German gloss)" });

  // muttersprache: the drills by first language
  const ms = readJson(path.join(data, "aussprache-muttersprache.json"));
  if (ms) {
    const { drillSlug, drillTexts } = await imp("src/lib/drillAudio.js");
    const drills = Array.isArray(ms.drills) ? ms.drills : Object.values(ms.drills ?? {});
    for (const d of drills) for (const t of drillTexts(d)) add("muttersprache", `/audio/muttersprache/${drillSlug(t)}.mp3`, "aussprache-muttersprache.json", t);
  }

  // lindenau: every line of the story game, with its speaker's voice
  if (existsSync(path.join(src, "lib", "lindenau", "quests.js"))) {
    const q = await imp("src/lib/lindenau/quests.js");
    for (const c of q.allClips?.() ?? []) add("lindenau", q.clipPath ? q.clipPath(c.clip) : `/audio/lindenau/${c.clip}.mp3`, "lib/lindenau/quests.js", c.text, { voice: c.voice });
  }

  // pruefungen: exam sets (one clip per clips[] entry) and DTZ sets (Hören parts)
  for (const tier of ["data", "paid"]) {
    for (const [f, set] of jsonFiles(path.join(src, tier, "pruefungen", "saetze")))
      for (const m of set.modules ?? [])
        for (const p of m.parts ?? [])
          for (const c of p.clips ?? [])
            add("pruefungen", `/audio/pruefungen/${set.id}/${c.id}.mp3`, `${tier}/pruefungen/saetze/${f}`, scriptText(c.script), { speakers: new Set((c.script ?? []).map((l) => l.s)).size });
    for (const [f, s] of jsonFiles(path.join(src, tier, "pruefungen", "dtz"))) {
      const dir = `dtz-${String(s.id).replace(/\D/g, "").padStart(2, "0")}`;
      for (const part of (s.parts ?? []).filter((x) => x.group === "Hören")) {
        const from = `${tier}/pruefungen/dtz/${f}`;
        if (part.type === "dialog")
          (part.groups ?? []).forEach((g, i) => add("pruefungen", `/audio/pruefungen/${dir}/${part.key}-dialog-${i + 1}.mp3`, from, scriptText(g.dialog), { speakers: new Set((g.dialog ?? []).map((l) => l[0])).size }));
        else {
          if (part.example) add("pruefungen", `/audio/pruefungen/${dir}/${part.key}-bsp.mp3`, from, part.example.transcript);
          for (const it of part.items ?? []) add("pruefungen", `/audio/pruefungen/${dir}/${part.key}-${it.id}.mp3`, from, it.transcript);
        }
      }
    }
  }

  // satzmelodie (intonation page): every line of src/lib/satzmelodieData.js allLines()
  if (existsSync(path.join(src, "lib", "satzmelodieData.js"))) {
    const sm = await imp("src/lib/satzmelodieData.js");
    for (const l of sm.allLines?.() ?? []) add("satzmelodie", l.src, "data/satzmelodie.json", l.text);
  }

  // pronunciation check
  for (const lv of readJson(path.join(data, "aussprache-check.json"))?.levels ?? [])
    for (const s of lv.sentences ?? []) add("aussprache-check", `/audio/aussprache-check/${s.id}.mp3`, `aussprache-check.json:${s.id}`, s.text);

  // tongue twisters (normal, slow, dialect)
  for (const lv of readJson(path.join(data, "zungenbrecher.json"))?.levels ?? [])
    for (const s of lv.sentences ?? []) {
      add("zungenbrecher", `/audio/zungenbrecher/${s.id}.mp3`, `zungenbrecher.json:${s.id}`, s.text);
      add("zungenbrecher", `/audio/zungenbrecher/${s.id}-langsam.mp3`, `zungenbrecher.json:${s.id}`, s.text);
      if (s.dialect?.name) add("zungenbrecher", `/audio/zungenbrecher/${s.id}-${dialectSlug(s.dialect.name)}.mp3`, `zungenbrecher.json:${s.id}`, s.dialect.text ?? s.text);
    }

  // phrases (Redemittel)
  for (const set of readJson(path.join(data, "redemittel.json"))?.sets ?? [])
    for (const p of set.phrases ?? []) add("redemittel", `/audio/redemittel/${satzSlug(p.de)}.mp3`, `redemittel.json:${set.id}`, p.de);

  // idioms: <id>.mp3 and <id>-bsp-<n>.mp3
  for (const e of readJson(path.join(data, "redewendungen.json"))?.eintraege ?? []) {
    add("redewendungen", `/audio/redewendungen/${e.id}.mp3`, `redewendungen.json:${e.id}`, e.de);
    (e.bsp ?? []).forEach((b, i) => add("redewendungen", `/audio/redewendungen/${e.id}-bsp-${i + 1}.mp3`, `redewendungen.json:${e.id}`, b));
  }

  // word traps: <group>-q<n>.mp3 (the page only uses it once the group's `audio` flag is set)
  for (const g of readJson(path.join(data, "wortfallen.json"))?.groups ?? [])
    (g.quiz ?? []).forEach((q, n) => add("wortfallen", `/audio/wortfallen/${g.id}-q${n + 1}.mp3`, `wortfallen.json:${g.id}`, q.s?.replace("___", q.a ?? "___")));

  // listening
  for (const t of readJson(path.join(data, "hoeren.json"))?.texts ?? [])
    add("hoeren", `/audio/hoeren/${t.id}.mp3`, `hoeren.json:${t.id}`, Array.isArray(t.script) ? scriptText(t.script) : strings(t.script ?? t.text).join(" "));

  // literal paths in the app's src and in the shared packages (string literals, JSON values)
  const lit = /\/audio\/[A-Za-z0-9_\-./%]+?\.(?:mp3|ogg|wav|m4a)\b/g;
  const pkgSrc = readdirSync(path.join(ROOT, "packages")).map((p) => path.join(ROOT, "packages", p, "src"));
  for (const dir of [src, ...pkgSrc])
    for (const f of walk(dir)) {
      if (!/\.(astro|js|mjs|ts|tsx|json|md|mdx|svelte|css)$/.test(f)) continue;
      for (const m of readFileSync(f, "utf8").matchAll(lit)) {
        const u = decodeURI(m[0]);
        if (DOC_EXAMPLES.has(u)) continue;
        add(u.startsWith("/audio/grammatik/") ? "grammatik" : "other", u, path.relative(ROOT, f).replaceAll("\\", "/"));
      }
    }

  const exists = (url) => existsSync(path.join(pub, url.replace(/^\//, "")));
  const stats = Object.fromEntries(FAMILIES.map((f) => [f, { total: 0, missing: 0, voiceable: 0, chars: 0, skipped: {}, generators: [] }]));
  const missing = [];
  // A source file is untranslated as a whole: when most of its texts read German, every text
  // of it is skipped (short German lines like "Ja, gern." have too few marker words alone).
  const perFile = new Map();
  for (const r of refs.values()) {
    if (r.text == null || r.skip) continue;
    const f = perFile.get(r.from.split(":")[0]) ?? { n: 0, de: 0 };
    f.n++;
    if (skipReason(r.text, app) === "german") f.de++;
    perFile.set(r.from.split(":")[0], f);
  }
  const germanFile = (from) => { const f = perFile.get(from.split(":")[0]); return f && f.n >= 3 && f.de / f.n >= 0.5; };
  for (const [url, r] of refs) {
    const s = stats[r.family];
    s.total++;
    if (exists(url)) continue;
    s.missing++;
    const skip = r.skip ?? (r.text == null ? null : germanFile(r.from) ? "german" : skipReason(r.text, app));
    if (skip) s.skipped[skip] = (s.skipped[skip] ?? 0) + 1;
    else {
      s.voiceable++;
      s.chars += (r.text ?? "").length;
    }
    missing.push({ ...r, url, skip });
  }
  const folderOf = { pruefungen: "pruefungen", other: null, grammatik: "grammatik" };
  for (const f of FAMILIES) if (stats[f].total && folderOf[f] !== null) stats[f].generators = generatorsFor(app, folderOf[f] ?? f);
  return { app, stats, missing, total: refs.size };
}

const results = [];
for (const app of apps) {
  if (!existsSync(path.join(ROOT, "apps", app))) {
    console.error(`no such app: ${app}`);
    continue;
  }
  const r = await auditApp(app);
  results.push(r);
  const chars = Object.values(r.stats).reduce((a, s) => a + s.chars, 0);
  console.log(`\n${app}: ${r.total} references, ${r.missing.length} missing, ${chars.toLocaleString("en")} characters to voice`);
  for (const f of FAMILIES) {
    const s = r.stats[f];
    if (!s.total) continue;
    const skip = Object.entries(s.skipped).map(([k, v]) => `${v} ${k}`).join(", ");
    console.log(`  ${f.padEnd(16)} ${String(s.missing).padStart(6)} missing / ${String(s.total).padEnd(6)} ${String(s.chars).padStart(8)} chars${skip ? `  (skip: ${skip})` : ""}  ${s.generators.join(" ") || (s.missing ? "NO GENERATOR" : "")}`);
  }
}

if (!NO_WRITE) {
  const dir = path.join(ROOT, "reports");
  mkdirSync(dir, { recursive: true });
  for (const r of results) {
    const lines = r.missing
      .sort((a, b) => a.family.localeCompare(b.family) || a.url.localeCompare(b.url))
      .map((m) => `${m.family}\t${m.url}\t${m.from}\t${m.skip ? `SKIP ${m.skip}` : (m.text ?? "").length}`);
    writeFileSync(path.join(dir, `missing-${r.app}.txt`), `# ${r.app}: ${r.missing.length} missing of ${r.total} referenced (family<TAB>url<TAB>referenced from<TAB>characters or SKIP reason)\n${lines.join("\n")}\n`);
  }
  const summary = Object.fromEntries(results.map((r) => [r.app, { total: r.total, missing: r.missing.length, families: Object.fromEntries(Object.entries(r.stats).filter(([, s]) => s.total)) }]));
  writeFileSync(path.join(dir, "audio-gaps.json"), JSON.stringify(summary, null, 2) + "\n");
}
process.exitCode = results.some((r) => r.missing.length) ? 1 : 0;
