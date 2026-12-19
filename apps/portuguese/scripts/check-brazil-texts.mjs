// check:brazil-texts — src/integrations/brazil-texts.mjs (the Brazilian wording) still fits the content:
// every Portugal text it replaces exists, no left-out word is referenced, and the Brazilian job-deck,
// intonation and game texts contain none of the Portugal forms in PORTUGAL below.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUSINESS } from "../src/integrations/brazil-business.mjs";
import { EXAMPLES, MELODY, PAGES, WORDS } from "../src/integrations/brazil-texts.mjs";
import { brazilData, brazilGame, brazilize } from "../src/integrations/brazil-variety.mjs";

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const text = (rel) => readFileSync(path.join(APP, rel), "utf8");
const errors = [];
const B = "(?<![\\p{L}-])", E = "(?![\\p{L}])";
const PORTUGAL = new RegExp(`${B}(autocarro|comboios?|telemóve(l|is)|casas? de banho|carrinhas?|camiã?o(es)?|camiões|pequeno-almoço|frigorífico|ecrã|ficheiros?|equipa|euros?|se faz(es)? favor|centro de saúde|utentes?|bilhetes?|estás|és|tens|podes|queres|teu|tua|teus|tuas|contigo|bocadinho|travão|embraiagem|passadeira|rotunda|portagens?|autocarros|receção|secção|registo|contacto|quilómetros?|carta de condução|chumbei|lixívia|esplanada|ementa|talão|está a \\p{L}+r|estou a \\p{L}+r|estão a \\p{L}+r|estamos a \\p{L}+r|\\p{L}+-(me|te|lhe|lhes|se|nos))${E}`, "iu");
const flag = (where, s) => { const m = s.match(PORTUGAL); if (m && !/Portugal|Lisboa/.test(s)) errors.push(`${where}: „${s}“ still has “${m[0]}”`); };

const examples = new Set(), lemmas = new Set(), refs = new Set(), dropped = new Set();
const words = (j) => (j.groups ?? [{ words: j.words ?? [] }]).flatMap((g) => g.words ?? []);
for (const dir of ["berufe", "imt", "business-portuguese"]) {
  for (const f of readdirSync(path.join(APP, "src/data", dir)).filter((x) => x.endsWith(".json"))) {
    const rel = `src/data/${dir}/${f}`, raw = JSON.parse(text(rel));
    for (const w of words(raw)) {
      if (w.example) examples.add(w.example);
      if (w.ref) refs.add(w.ref);
      else if (w.lemma) { lemmas.add(w.lemma); if (WORDS[w.lemma] === null) dropped.add(w.id); }
    }
    for (const w of words(brazilData(`/${rel}`, raw))) { if (w.example) flag(rel, w.example); if (!w.ref && w.lemma && !/r-se$/.test(w.lemma)) flag(`${rel} (word)`, w.lemma); }
  }
}
for (const k of Object.keys(EXAMPLES)) if (!examples.has(k)) errors.push(`EXAMPLES: no deck has „${k}“ any more`);
for (const k of Object.keys(WORDS)) if (!lemmas.has(k)) errors.push(`WORDS: no deck has „${k}“ any more`);
for (const id of dropped) if (refs.has(id)) errors.push(`WORDS: ${id} is left out but another deck refers to it`);

// The business units: keys and positions fit, every answer is an option, no Portugal wording left
// (notes may name a Portugal form when they say so).
for (const [id, over] of Object.entries(BUSINESS)) {
  const rel = `src/data/business-portuguese/${id}.json`, raw = JSON.parse(text(rel)), base = brazilize(raw), br = brazilData(`/${rel}`, raw);
  const said = new Set(base.phrases.map((p) => p.pt));
  for (const k of Object.keys(over.phrases ?? {})) if (!said.has(k)) errors.push(`BUSINESS.${id}: no phrase „${k}“`);
  for (const k of ["models", "exercises"]) if (over[k].length !== base[k].length) errors.push(`BUSINESS.${id}.${k}: ${over[k].length} for ${base[k].length} items`);
  for (const x of br.exercises) {
    if (!x.prompt.includes("___")) errors.push(`${id} ${x.id}: no gap`);
    if (x.options.filter((o) => o === x.answer).length !== 1) errors.push(`${id} ${x.id}: answer „${x.answer}“ is not one of the options`);
    flag(`${id} ${x.id}`, x.prompt.replace("___", x.answer));
  }
  for (const p of br.phrases) flag(`${id} phrase`, p.pt);
  for (const m of br.models) for (const l of m.text.split("\n")) flag(`${id} model`, l);
  for (const s of [br.intro, ...br.tips, ...br.models.flatMap((m) => m.notes), ...br.exercises.map((x) => x.explain)]) flag(`${id} note`, s.replace(/\p{L}+-(se|me|lhe)(-\p{L}+)?/giu, "")); // dictionary and formal forms
}
for (const p of Object.keys(PAGES)) try { brazilGame(p, text(p)); } catch (e) { errors.push(e.message); }

const MEL = "src/data/satzmelodie.json", strings = new Set(), br = [];
const walk = (v, out) => (typeof v === "string" ? out(v) : v && typeof v === "object" && Object.entries(v).forEach(([k, x]) => k !== "ptBR" && walk(x, out)));
walk(JSON.parse(text(MEL)), (s) => strings.add(s));
for (const k of Object.keys(MELODY)) if (!strings.has(k)) errors.push(`MELODY: not in satzmelodie.json any more: „${k}“`);
walk(brazilData(`/${MEL}`, JSON.parse(text(MEL))), (s) => br.push(s));
br.forEach((s) => flag(MEL, s));

for (const f of ["quests.js", "story.js"]) {
  const rel = `/src/lib/lindenau/${f}`;
  try {
    const src = brazilGame(rel, text(rel)); // throws when a text is gone
    for (const m of src.matchAll(/\b(?:npc|de|label|role|sign|title): (?:n === 1 \? )?"([^"]+)"/g)) flag(f, m[1]);
    for (const m of src.matchAll(/\bwords: \[([^\]]+)\]/g)) flag(f, m[1].replace(/[",]+/g, " "));
  } catch (e) { errors.push(e.message); }
}
if (errors.length) { console.error(`check:brazil-texts — ${errors.length} problem(s):\n  ` + errors.join("\n  ")); process.exit(1); }
console.log(`check:brazil-texts ok: ${Object.keys(EXAMPLES).length} sentences, ${Object.keys(WORDS).length} words, ${Object.keys(MELODY).length} intonation texts, game.`);
