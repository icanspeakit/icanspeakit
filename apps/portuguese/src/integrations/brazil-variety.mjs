// Brazil mode for the Brazilian build (ICANSPEAK_VARIETY=pt-BR, src/course/config.js).
//
// One codebase, two sites. The content is written for Portugal, and every item where Brazilian
// usage differs carries a `ptBR` note (docs/content-plan.md §1.5, src/lib/variety.js). This
// integration turns those notes into the Brazilian site at build time, so no page or data file
// needs a second copy:
//
//   1. Data (Vite transform of src/data, src/content and src/paid JSON, see brazilize() below):
//      `ptBR.form` replaces the item's Portuguese text, `ptBR.skip` items are left out, the note
//      is added to the item's explanation, and Portugal-only details of a swapped word (IPA,
//      plural, example sentence without the new word or with another gender) are dropped.
//      Sentences that need more than one swapped word come from brazil-texts.mjs (job decks,
//      intonation page, town game).
//   2. Code (Vite transform of the app's .astro/.js/.ts): `lang="pt-PT"`, `lang: "pt-PT"`,
//      `speechLang: "pt-PT"` … become pt-BR, so screen readers, spell check, LanguageTool and
//      the browser's voices use Brazilian Portuguese.
//   3. Output (astro:build:done): the public files that carry the base path as text (_headers,
//      robots.txt, site.webmanifest) move to /portugues-brasil/, and the few interface strings
//      that call the course "European Portuguese" get their Brazilian text (BR_STRINGS).
//      The culture section: the Brazil topics (src/data/kultur-brasil.json) go in front of the
//      Portugal topics of kultur.json, which are marked `country: "PT"` and shown below them.
//   4. Audio: the recordings in public/audio are European (Azure pt-PT voices). The Brazilian
//      site ships none of them except Portugal's own exam audio (AUDIO_KEEP); Brazilian
//      recordings go to public/audio-br/ under the same paths and are served as /audio/…
//      Anything without a Brazilian file is read by the browser's pt-BR voice (the players fall
//      back to speech on a missing file). Build-time file checks read ICANSPEAK_AUDIO_DIR.
//
// In the European build (the default) the integration does nothing.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUSINESS } from './brazil-business.mjs';
import { EXAMPLES, GAME, MELODY, PAGES, WORDS } from './brazil-texts.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const norm = (p) => p.replaceAll('\\', '/');
const APP_N = norm(APP);
const DATA_RE = /\/src\/(data|content|paid)\/.+\.json$/;

// ---------------------------------------------------------------------------------------------
// 1. Data
// ---------------------------------------------------------------------------------------------
const noteOf = (o) => (o && typeof o.ptBR === 'object' && !Array.isArray(o.ptBR) ? o.ptBR : null);
const isSentence = (s) => /[.?!…]["”»]?\s*$/.test(s) || s.trim().split(/\s+/).length > 6;
const EXPLAIN_KEYS = ['explain', 'why', 'r', 'info', 'nota', 'note', 'tip', 'blurb'];
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = (w) => new RegExp(`(^|[^\\p{L}])${escRe(w)}(?=$|[^\\p{L}])`, 'iu');

/** Adds the Brazil note to the item's explanation (replace: the old one now explains the wrong form). */
function explainWith(o, note, replace) {
  const key = EXPLAIN_KEYS.find((k) => typeof o[k] === 'string');
  if (!key) return;
  if (replace) { o[key] = note; return; }
  if (o[key].includes(note)) return;
  const base = o[key].trimEnd();
  o[key] = `${base}${/[.!?:…)]$/.test(base) || !base ? '' : '.'} ${note}`.trim();
}

/** Swaps one string in an options list (keeps it if the Brazilian form is already an option). */
function swapOption(list, from, to) {
  if (!Array.isArray(list) || list.includes(to)) return list;
  const i = list.indexOf(from);
  return i >= 0 ? list.map((x, j) => (j === i ? to : x)) : list;
}

/** The item with its ptBR applied, or null when Brazil mode leaves it out. */
function applyItem(o) {
  const n = noteOf(o);
  if (!n) return o;
  if (n.skip === true) return null;
  const form = typeof n.form === 'string' && n.form.trim() ? n.form : null;
  const note = typeof n.note === 'string' ? n.note : '';

  // Word-order sentences and contrast pairs: their parts are built around the Portugal form.
  if ('correct' in o && 'shuffled' in o) return form ? null : (explainWith(o, note, false), o);
  if ('a' in o && 'b' in o && 'check' in o) return form ? null : (explainWith(o, note, false), o);
  // Article game nouns: plural and distractors belong to the Portugal word.
  if ('word' in o && 'article' in o) return form ? null : o;

  // Exercises: a prompt with a gap, or a row (term → answer).
  const promptKey = ['prompt', 'q', 'gap'].find((k) => typeof o[k] === 'string');
  const answerKey = typeof o.answer === 'string' ? 'answer' : typeof o.a === 'string' ? 'a' : null;
  const isExercise = (promptKey || 'term' in o) && (answerKey || Array.isArray(o.a));
  if (isExercise) {
    if (!form) { explainWith(o, note, false); return o; }
    if (form.includes('___') && promptKey) {        // the Brazilian sentence around the same gap
      o[promptKey] = form;
      explainWith(o, note, false);
      return o;
    }
    if (!answerKey || isSentence(form)) return null;  // a whole Brazilian sentence: no gap left
    const old = o[answerKey];
    o[answerKey] = form;
    for (const k of ['options', 'choices']) o[k] = swapOption(o[k], old, form);
    if (typeof o.change === 'string') {
      const re = wordRe(old);
      if (re.test(o.change)) o.change = o.change.replace(re, (_m, pre) => pre + form);
      else delete o.change;
    }
    explainWith(o, note, true);
    return o;
  }

  // Words (lexicon, job and business decks): the Brazilian word replaces the lemma.
  if (typeof o.lemma === 'string') {
    if (!form) return o;
    const old = o.lemma;
    o.lemma = form;
    // Another gender (o saco → a sacola): the example's articles and adjectives no longer agree.
    if (n.gender && o.gender && n.gender !== o.gender) delete o.example;
    if (n.gender) o.gender = n.gender;
    // `audio` stays: audio-br/wortschatz/ voices the Brazilian word under the same file name.
    for (const k of ['plural', 'fem', 'forms', 'irregular']) delete o[k];
    if (typeof o.example === 'string') {
      const re = wordRe(old);
      if (re.test(o.example)) o.example = o.example.replace(re, (_m, pre) => pre + form);
      else delete o.example;
    }
    return o;
  }

  // Phrases and cards: business `pt`, redemittel `de`, flashcard `front`.
  for (const k of ['pt', 'de', 'front']) {
    if (typeof o[k] === 'string') {
      if (form) o[k] = form;
      if (k === 'front' && typeof o.note === 'string' && form) o.note = note;
      return o;
    }
  }

  // Anything else (slang entries, synonyms, listening texts, verb notes): keep it, add the note.
  explainWith(o, note, false);
  return o;
}

/** A deck's own word (bv-…) without a ptBR form: the Brazilian word of brazil-texts.mjs; null = left out. */
function applyWord(o) {
  if (typeof o.lemma !== 'string' || !String(o.id ?? '').startsWith('bv-') || noteOf(o)?.form || !Object.hasOwn(WORDS, o.lemma)) return o;
  const w = WORDS[o.lemma];
  if (!w) return null;
  o.lemma = w.form;
  if (w.gender) o.gender = w.gender;
  if (w.en) { o.translations = { en: w.en }; delete o.deHint; }
  for (const k of ['plural', 'pluralOnly', 'fem', 'forms', 'irregular']) delete o[k];
  return o;
}

/** The whole JSON value with Brazil mode applied (pure: returns a new value). */
export function brazilize(value) {
  // null inside an array is data (a gap in a table row): only DROP leaves an item out.
  const DROP = Symbol('drop');
  const walk = (v) => {
    if (Array.isArray(v)) {
      const out = [];
      for (const x of v) {
        const y = walk(x);
        if (y !== DROP) out.push(y);
      }
      return out;
    }
    if (!v || typeof v !== 'object') return v;
    const o = {};
    for (const [k, x] of Object.entries(v)) {
      const y = k === 'ptBR' ? x : walk(x);
      o[k] = y === DROP ? x : y;
    }
    // The lexicon's IPA is European Portuguese (vowel reduction, /ʃ/): wrong for Brazil.
    if (typeof o.lemma === 'string' && 'ipa' in o) { delete o.ipa; delete o.ipaSource; }
    // A grammar topic, a deck or a file keeps its own note for the page banner.
    if (noteOf(o) && ('exercises' in o || 'units' in o || 'groups' in o || 'sets' in o)) return o;
    const example = typeof v.example === 'string' && Object.hasOwn(EXAMPLES, v.example) ? EXAMPLES[v.example] : null;
    const item = applyWord(o) && applyItem(o);
    if (!item) return DROP;
    if (example) item.example = example;
    return item;
  };
  const out = walk(structuredClone(value));
  return out === DROP ? value : out;
}

/** The intonation lines with their Brazilian sentences (MELODY: whole strings). */
function brazilMelody(v) {
  if (typeof v === 'string') return Object.hasOwn(MELODY, v) ? MELODY[v] : v;
  if (Array.isArray(v)) return v.map(brazilMelody);
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, brazilMelody(x)])) : v;
}

/** A business unit with its Brazilian models, notes, tips and exercises (brazil-business.mjs). */
function brazilBusiness(unit) {
  const { phrases = {}, models = [], exercises = [], ...fields } = BUSINESS[unit.id] ?? {};
  const merge = (list, over) => list.map((x, i) => ({ ...x, ...over[i] }));
  return {
    ...unit, ...fields,
    phrases: unit.phrases.map((p) => ({ ...p, ...phrases[p.pt] })),
    models: merge(unit.models, models),
    exercises: merge(unit.exercises, exercises),
  };
}

/** One data file of the Brazilian site. `file`: path with forward slashes, ending in /src/… */
export function brazilData(file, value) {
  const data = brazilCulture(file, brazilize(value));
  if (file.includes('/src/data/business-portuguese/')) return brazilBusiness(data);
  return file.endsWith('/src/data/satzmelodie.json') ? brazilMelody(data) : data;
}

/** Source text of the town game (quests.js, story.js) and of PAGES in Brazilian Portuguese; others unchanged. */
export function brazilGame(file, src) {
  const pairs = GAME[file.match(/\/src\/lib\/lindenau\/(quests|story)\.js$/)?.[0].split('/').pop()] ?? PAGES[Object.keys(PAGES).find((p) => file.endsWith(p))];
  if (!pairs) return src;
  return pairs.reduce((s, [from, to]) => {
    if (!s.includes(from)) throw new Error(`brazil-texts.mjs: not in ${path.basename(file)} any more: ${from}`);
    return s.replaceAll(from, () => to);
  }, src);
}

/** The culture data of the Brazilian site: Brazil's topics first, Portugal's marked as such. */
function brazilCulture(file, data) {
  if (file.endsWith('/src/data/kultur.json')) {
    const br = JSON.parse(readFileSync(path.join(APP, 'src/data/kultur-brasil.json'), 'utf8'));
    return { ...data, sourcingNote: br.sourcingNote, topics: [...br.topics, ...data.topics.map((t) => ({ ...t, country: 'PT' }))] };
  }
  // "Portugal from the inside": the knowledge rail doesn't open with it here (knowledgeRail.js).
  if (file.endsWith('/src/data/kultur-insider.json')) return { ...data, secondary: true };
  return data;
}

// ---------------------------------------------------------------------------------------------
// 2. Code: the language tag of Portuguese text
// ---------------------------------------------------------------------------------------------
// `lang="pt-PT"`, `lang: "pt-PT"`, `speechLang: "pt-PT"`, `languageTool: "pt-PT"`,
// `u.lang = "pt-PT"`, `makeVoice(lang = "pt-PT")`. Not comparisons (=== "pt-PT") and not the
// `variety` values of the data, which stay "pt-PT" (the content's own variety).
const LANG_RE = /(\b[\w$]*(?:[Ll]ang|languageTool)[\w$]*\s*[:=]\s*)(["'`])pt-PT\2/g;
export const retagLang = (code) => code.replace(LANG_RE, '$1$2pt-BR$2');

// ---------------------------------------------------------------------------------------------
// 3. Output
// ---------------------------------------------------------------------------------------------
/** Interface strings that name the variety. English is also the text baked into the HTML. */
const BR_STRINGS = {
  'home3.hero.lead': {
    en: 'Grammar, everyday Portuguese as it is spoken in Brazil, and speaking, from A1 to C1: short exercises with instant feedback, free and without an account.',
    de: 'Grammatik, Alltagsportugiesisch, wie es in Brasilien gesprochen wird, und Sprechen, von A1 bis C1: kurze Übungen mit sofortigem Feedback, kostenlos und ohne Konto.',
    es: 'Gramática, el portugués de cada día tal como se habla en Brasil, y expresión oral, de A1 a C1: ejercicios cortos con corrección inmediata, gratis y sin cuenta.',
    fr: 'Grammaire, le portugais de tous les jours tel qu’on le parle au Brésil, et expression orale, de A1 à C1 : des exercices courts corrigés tout de suite, gratuits et sans compte.',
    it: 'Grammatica, il portoghese di tutti i giorni come si parla in Brasile, e conversazione, da A1 a C1: esercizi brevi con correzione immediata, gratis e senza account.',
    pt: 'Gramática, o português do dia a dia como se fala no Brasil, e conversação, do A1 ao C1: exercícios curtos com correção imediata, grátis e sem conta.',
    ru: 'Грамматика, повседневный португальский, как говорят в Бразилии, и разговорная практика, от A1 до C1: короткие упражнения с мгновенной проверкой, бесплатно и без регистрации.',
  },
  'kultur.mascot.hero': {
    en: 'This is how Brazil works.', de: 'So funktioniert Brasilien.', es: 'Así funciona Brasil.', fr: 'Voici comment fonctionne le Brésil.',
    it: 'Ecco come funziona il Brasile.', pt: 'É assim que o Brasil funciona.', ru: 'Вот как устроена Бразилия.',
  },
  'landkultur.say': {
    en: 'Brazil at a glance.', de: 'Brasilien auf einen Blick.', es: 'Brasil de un vistazo.', fr: 'Le Brésil en un coup d’œil.',
    it: 'Il Brasile in breve.', pt: 'O Brasil num relance.', ru: 'Бразилия с первого взгляда.',
  },
  'kultur.level.a2': {
    en: 'Regions, food, festivals, music & football', de: 'Regionen, Essen, Feste, Musik & Fußball', es: 'Regiones, comida, fiestas, música y fútbol', fr: 'Régions, cuisine, fêtes, musique et football',
    it: 'Regioni, cibo, feste, musica e calcio', pt: 'Regiões, comida, festas, música e futebol', ru: 'Регионы, еда, праздники, музыка и футбол',
  },
  'kultur.level.c1': {
    en: 'Democracy, the Constitution & elections', de: 'Demokratie, Verfassung & Wahlen', es: 'Democracia, Constitución y elecciones', fr: 'Démocratie, Constitution et élections',
    it: 'Democrazia, Costituzione ed elezioni', pt: 'Democracia, Constituição e eleições', ru: 'Демократия, Конституция и выборы',
  },
  'kultur.hero.lead': {
    en: 'Brazil from Carnaval to the Constitution, then Portugal and the wider Portuguese-speaking world, with a quiz on every topic.',
    de: 'Brasilien vom Karneval bis zur Verfassung, dann Portugal und die weitere portugiesischsprachige Welt, mit einem Quiz zu jedem Thema.',
    es: 'Brasil, del carnaval a la Constitución, y después Portugal y el mundo lusófono, con un cuestionario en cada tema.',
    fr: 'Le Brésil, du carnaval à la Constitution, puis le Portugal et le monde lusophone, avec un quiz pour chaque thème.',
    it: 'Il Brasile dal carnevale alla Costituzione, poi il Portogallo e il mondo di lingua portoghese, con un quiz su ogni argomento.',
    pt: 'O Brasil, do Carnaval à Constituição, e depois Portugal e o mundo de língua portuguesa, com um quiz em cada tema.',
    ru: 'Бразилия от карнавала до Конституции, затем Португалия и португалоязычный мир, с викториной по каждой теме.',
  },
  'tool.kultur.desc': {
    en: 'Everyday life and culture in Brazil, with a quiz.', de: 'Alltag und Kultur in Brasilien, mit Quiz.', es: 'Vida cotidiana y cultura en Brasil, con cuestionario.',
    fr: 'La vie quotidienne et la culture au Brésil, avec un quiz.', it: 'Vita quotidiana e cultura in Brasile, con un quiz.', pt: 'Dia a dia e cultura no Brasil, com quiz.', ru: 'Повседневная жизнь и культура Бразилии, с викториной.',
  },
  'group.kultur.blurb': {
    en: 'Everyday life and culture in Brazil', de: 'Alltag und Kultur in Brasilien', es: 'Vida cotidiana y cultura en Brasil',
    fr: 'La vie quotidienne et la culture au Brésil', it: 'Vita quotidiana e cultura in Brasile', pt: 'Dia a dia e cultura no Brasil', ru: 'Повседневная жизнь и культура Бразилии',
  },
  'kultur.quiz.headerTitle': {
    en: 'Culture quiz: Brazil', de: 'Kulturquiz: Brasilien', es: 'Quiz de cultura: Brasil', fr: 'Quiz de culture : le Brésil',
    it: 'Quiz di cultura: Brasile', pt: 'Quiz de cultura: Brasil', ru: 'Викторина о культуре: Бразилия',
  },
  'home3.footer.blurb': {
    en: 'Brazilian Portuguese from A1 to C1, free and without an account.',
    de: 'Brasilianisches Portugiesisch von A1 bis C1, kostenlos und ohne Konto.',
    es: 'Portugués de Brasil de A1 a C1, gratis y sin cuenta.',
    fr: 'Le portugais du Brésil de A1 à C1, gratuit et sans compte.',
    it: 'Portoghese brasiliano da A1 a C1, gratis e senza account.',
    pt: 'Português do Brasil do A1 ao C1, grátis e sem conta.',
    ru: 'Бразильский португальский от A1 до C1, бесплатно и без регистрации.',
  },
};

function walkFiles(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
  return out;
}

function patchOutput(outDir, fromBase, toBase, logger) {
  // Text files that carry the base path as text, not as links the build rewrites.
  for (const name of ['_headers', '_redirects', 'robots.txt', 'site.webmanifest']) {
    const f = path.join(outDir, name);
    if (!existsSync(f)) continue;
    const s = readFileSync(f, 'utf8');
    const t = s.replace(new RegExp(`${escRe(fromBase)}(?=[/"'\\s]|$)`, 'gm'), toBase);
    if (t !== s) writeFileSync(f, t);
  }
  // Interface dictionaries.
  const i18nDir = path.join(outDir, 'i18n');
  const english = {};
  if (existsSync(i18nDir)) {
    for (const f of readdirSync(i18nDir).filter((x) => x.endsWith('.json'))) {
      const lang = f.replace(/\.json$/, '');
      const file = path.join(i18nDir, f);
      const dict = JSON.parse(readFileSync(file, 'utf8'));
      let changed = false;
      for (const [key, texts] of Object.entries(BR_STRINGS)) {
        if (lang === 'en' && typeof dict[key] === 'string') english[key] = dict[key];
        if (key in dict && texts[lang]) { dict[key] = texts[lang]; changed = true; }
      }
      if (changed) writeFileSync(file, JSON.stringify(dict));
    }
  }
  // The English text baked into the pages.
  let pages = 0;
  for (const f of walkFiles(outDir).filter((x) => x.endsWith('.html'))) {
    const s = readFileSync(f, 'utf8');
    let t = s;
    for (const [key, old] of Object.entries(english)) t = t.split(old).join(BR_STRINGS[key].en);
    if (t !== s) { writeFileSync(f, t); pages++; }
  }
  logger.info(`brazil-variety: output patched (${pages} pages with Brazilian interface text)`);
}

/** Folders of public/audio that stay European on the Brazilian site: Portugal's own exams. */
const AUDIO_KEEP = new Set(['pruefungen']);

/** dist/audio: only the Brazilian recordings (from dist/audio-br) and the kept folders. */
function swapAudio(outDir, logger) {
  const audio = path.join(outDir, 'audio');
  const br = path.join(outDir, 'audio-br');
  let dropped = 0;
  if (existsSync(audio)) {
    for (const name of readdirSync(audio)) {
      if (AUDIO_KEEP.has(name)) continue;
      const p = path.join(audio, name);
      dropped += readdirSync(p, { recursive: true }).length || 1;
      rmSync(p, { recursive: true, force: true });
    }
  }
  let brazilian = 0;
  if (existsSync(br)) {
    brazilian = walkFiles(br).length;
    cpSync(br, audio, { recursive: true });
    rmSync(br, { recursive: true, force: true });
  }
  logger.info(`brazil-variety: audio — ${dropped} European files left out, ${brazilian} Brazilian recordings in (the rest: browser pt-BR voice)`);
}

// ---------------------------------------------------------------------------------------------
export default function brazilVariety({ enabled, fromBase = '/portugues', toBase = '/portugues-brasil' } = {}) {
  let outDir;
  return {
    name: 'icanspeak-brazil-variety',
    hooks: {
      'astro:config:setup'({ updateConfig, logger }) {
        if (!enabled) return;
        logger.info('Brazil mode: pt-BR forms, notes and language tags');
        // Build-time audio checks (hoeren.js, berufeWortschatz.js) look in public/audio-br.
        process.env.ICANSPEAK_AUDIO_DIR ||= 'audio-br';
        let data = 0;
        let code = 0;
        updateConfig({
          vite: {
            plugins: [{
              name: 'icanspeak-brazil-variety',
              enforce: 'pre',
              transform(src, id) {
                const file = norm(id.split('?')[0]);
                if (!file.startsWith(APP_N + '/src/')) return null;
                if (DATA_RE.test(file)) {
                  let parsed;
                  try { parsed = JSON.parse(src); } catch { return null; }
                  data++;
                  if (file.endsWith('/src/data/kultur.json')) this.addWatchFile(path.join(APP, 'src/data/kultur-brasil.json'));
                  return { code: JSON.stringify(brazilData(file, parsed)), map: null };
                }
                if (/\.(astro|[cm]?js|ts|jsx|tsx)$/.test(file) && !file.endsWith('/src/lib/variety.js') && !file.endsWith('/src/course/config.js')) {
                  // `?astro&type=script` and the like are parts of a page, without its texts.
                  const out = retagLang(id.includes('?') ? src : brazilGame(file, src));
                  if (out === src) return null;
                  code++;
                  return { code: out, map: null };
                }
                return null;
              },
              buildEnd() {
                if (data || code) logger.info(`brazil-variety: ${data} data files, ${code} code files switched to pt-BR`);
              },
            }],
          },
        });
      },
      'astro:build:done'({ dir, logger }) {
        outDir = fileURLToPath(dir);
        // The European site never serves the Brazilian recordings.
        if (!enabled) { rmSync(path.join(outDir, 'audio-br'), { recursive: true, force: true }); return; }
        // Paid content reaches the browser as copies of src/paid in /inhalt/ (prebuild), not
        // through Vite: switch those files here.
        const paid = path.join(outDir, 'inhalt');
        if (existsSync(paid)) {
          const files = walkFiles(paid).filter((f) => f.endsWith('.json'));
          for (const f of files) {
            try { writeFileSync(f, JSON.stringify(brazilize(JSON.parse(readFileSync(f, 'utf8'))))); } catch { /* not JSON data */ }
          }
          logger.info(`brazil-variety: ${files.length} paid content files switched`);
        }
        swapAudio(outDir, logger);
        patchOutput(outDir, fromBase, toBase, logger);
      },
    },
  };
}
