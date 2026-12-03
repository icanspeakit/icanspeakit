// The writing plugin (docs/shared-engine/PLAN.md §2): the Italian writing check's own rules (the
// findings the course adds to LanguageTool's), the task's word range and LanguageTool's language
// code. Used by src/lib/schreibKorrektur.js. Moved from there unchanged. Plain JS, no imports
// but the plugin contract.
import { definePlugin } from "@icanspeak/core/language.js";

// A statement can start with almost anything, so only words that make a sentence a question
// beyond doubt count here. (No "Chi", "Dove", "Come", "Quando": "Chi ha figli sa di cosa parlo."
// and "Dove abito, fa freddo." are statements.)
const QUESTION_START = /^(Dov'è|Quale|Quali|Che cosa|Come mai|Potrebbe|Potresti|Puoi|Quanto costa|Quanto costano)(?![\p{L}])/u;

// Words that always carry a written accent (or a final apostrophe typed instead of it). Only
// words with one possible spelling, so the hint can't be wrong: "e/è", "da/dà", "si/sì", "la/là",
// "pero/però" depend on the sentence and are left to a person.
const withoutAccent = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
const ACCENTED = Object.fromEntries(
  ("perché poiché finché benché affinché cioè così più già può città università qualità possibilità libertà verità età felicità novità attività società identità priorità responsabilità difficoltà caffè lunedì martedì mercoledì giovedì venerdì")
    .split(" ").map((w) => [withoutAccent(w), w]),
);
// "perchè" with a grave accent: the -ché words take the acute one.
const GRAVE_CHE = /(?<!\p{L})(perch|benc|finch|poich|affinch)è(?!\p{L})/giu;

// Words that are misspelt in one way only.
const MISSPELT = {
  sopratutto: "soprattutto", propio: "proprio", daccordo: "d'accordo", perfavore: "per favore",
  avvolte: "a volte", putroppo: "purtroppo", pultroppo: "purtroppo", qundi: "quindi",
};
// Regular endings put on irregular participles.
const PARTICIPLES = {
  mettuto: "messo", scrivuto: "scritto", prendato: "preso", prenduto: "preso", chiuduto: "chiuso",
  leggiuto: "letto", diciuto: "detto", vedduto: "visto", facciuto: "fatto", apriuto: "aperto",
  rispondato: "risposto", perdato: "perso", vinciuto: "vinto",
};

// Days and months take a small letter in Italian. JavaScript's \b counts "ì" as a word break, so
// these patterns use letter lookarounds instead. A month after a number ("12 Maggio") or after
// di/a/in/da is wrong with a capital; so is a day after il/di/questo/ogni.
const CAPITAL_DATE = /(?<=(?<!\p{L})(?:il|di|questo|ogni|dal|entro|fino a|da)\s)(?:Lunedì|Martedì|Mercoledì|Giovedì|Venerdì|Sabato|Domenica)(?!\p{L})|(?<=(?:(?<!\p{L})(?:di|a|ad|in|da|entro|fino a)|\d)\s)(?:Gennaio|Febbraio|Marzo|Aprile|Maggio|Giugno|Luglio|Agosto|Settembre|Ottobre|Novembre|Dicembre)(?!\p{L})/gu;

// Fixed errors: wrong in any sentence these words can appear in.
const MASC_A = "problema|sistema|programma|tema|clima|diploma|panorama|dilemma|schema";
const ADJ_MASC = { grossa: "grosso", nuova: "nuovo", altra: "altro", bella: "bel", vera: "vero" };
const FEM_NOUNS = "mano|foto|moto|radio|chiave|notte|classe|gente";
const HAVE = { sono: "ho", sei: "hai", è: "ha", siamo: "abbiamo", siete: "avete" };
const BE = { ho: "sono", hai: "sei", ha: "è", abbiamo: "siamo", avete: "siete", hanno: "sono" };
const ELIDE = { nel: "nell'", del: "dell'", al: "all'", dal: "dall'", sul: "sull'" };
const CONTRACT = {
  di: { il: "del", lo: "dello", la: "della", i: "dei", gli: "degli", le: "delle" },
  a: { il: "al", lo: "allo", la: "alla", i: "ai", gli: "agli", le: "alle" },
  da: { il: "dal", lo: "dallo", la: "dalla", i: "dai", gli: "dagli", le: "dalle" },
  in: { il: "nel", lo: "nello", la: "nella", i: "nei", gli: "negli", le: "nelle" },
  su: { il: "sul", lo: "sullo", la: "sulla", i: "sui", gli: "sugli", le: "sulle" },
};
const FIXED = [
  [new RegExp(`(?<!\\p{L})(la|una)\\s+((?:grande|grossa|nuova|altra|bella|vera)\\s+)?(${MASC_A})(?!\\p{L})`, "giu"),
    (m) => `${m[1].toLowerCase() === "la" ? "il" : "un"} ${m[2] ? `${ADJ_MASC[m[2].trim().toLowerCase()] ?? m[2].trim()} ` : ""}${m[3]}`,
    "This word is masculine, even though it ends in -a: “il problema”, “un grande problema”."],
  [new RegExp(`(?<!\\p{L})(il|un)\\s+(${FEM_NOUNS})(?!\\p{L})`, "giu"),
    (m) => `${m[1].toLowerCase() === "il" ? "la" : "una"} ${m[2]}`, "This word is feminine."],
  [/(?<!\p{L})il\s+(?=[aeiouàèéìòù])/giu, () => "l'", "Before a vowel, “il” becomes “l'”: “l'ingresso”, “l'ufficio”."],
  [/(?<!\p{L})(nel|del|al|dal|sul)\s+(?=[aeiouàèéìòù])/giu, (m) => ELIDE[m[1].toLowerCase()], "Before a vowel the article is elided: “nell'ingresso”, “dell'ufficio”, “all'inizio”."],
  [/(?<!\p{L})una\s+(?=[aeiouàèéìòù])/giu, () => "un'", "Before a vowel “una” is elided: “un'amica”, “un'altra volta”."],
  [/(?<!\p{L})un'(?=(?:amico|appartamento|ufficio|uomo|albergo|esame|ospedale|ingresso|anno|orario|errore|indirizzo|impiegato|inquilino|edificio|aiuto)(?!\p{L}))/giu, () => "un ", "A masculine noun takes “un” with no apostrophe: “un amico”. The apostrophe is only for feminine nouns."],
  [/(?<!\p{L})qual'è(?!\p{L})/giu, () => "qual è", "“Qual è” is written without an apostrophe."],
  [/(?<!\p{L})un\s+(?:pò|po)(?![\p{L}'])/giu, () => "un po'", "“Un po'” is short for “un poco”: it takes an apostrophe, not an accent."],
  [/(?<![\p{L}'])e'(?!\p{L})/giu, () => "è", "“È” is written with a grave accent, not an apostrophe."],
  [GRAVE_CHE, (m) => `${m[1]}é`, "The -ché words (perché, benché, finché, poiché) take the acute accent."],
  [/(?<!\p{L})nè(?!\p{L})/giu, () => "né", "“Né … né” takes the acute accent."],
  [/(?<!\p{L})(ho|hai|ha|abbiamo|avete|hanno)\s+(andat[oaie]|venut[oaie]|stat[oaie]|arrivat[oaie]|partit[oaie]|cadut[oaie]|nat[oaie]|entrat[oaie]|rimast[oaie])(?!\p{L})/giu,
    (m) => `${BE[m[1].toLowerCase()]} ${m[2]}`, "Verbs of movement and state (andare, venire, essere, arrivare, partire, nascere…) take “essere” in the passato prossimo: “sono andato”."],
  [/(?<!\p{L})(sono|sei|è|siamo|siete)\s+(\d+)\s+anni(?!\s+(?:che|fa)(?!\p{L}))/giu,
    (m) => `${HAVE[m[1].toLowerCase()]} ${m[2]} anni`, "In Italian you “have” your age: “ho 20 anni”, not “sono 20 anni”."],
  [/(?<!\p{L})(sono|sei|siamo|siete)\s+(fame|sete|paura|sonno|fretta|ragione)(?!\p{L})/giu,
    (m) => `${HAVE[m[1].toLowerCase()]} ${m[2]}`, "These states take “avere”: “ho fame”, “ho paura”, “ho fretta”."],
  [/(?<!\p{L})([Dd]i|[Aa]|[Dd]a|[Ii]n|[Ss]u)\s+(il|lo|la|i|gli|le)(?!\p{L})/gu,
    (m) => CONTRACT[m[1].toLowerCase()][m[2]], "A preposition and the article that follows it join into one word: “nel”, “dal”, “della”, “sugli”."],
];
const GREETING = /^(Ciao|Buongiorno|Buonasera|Buon pomeriggio|Salve|Gentile|Gentili|Egregio|Egregia|Egregi|Egr\.|Spettabile|Spett\.le|Caro|Cara|Cari|Care|Illustrissim[oa]|Alla cortese attenzione|Alla c\.a\.|Signor[ae]?|Sig\.)(?![\p{L}])/iu;
const SIGN_OFF = /(saluti|cordialmente|distinti|abbracc[io]|baci|bacioni|a presto|a dopo|a domani|ci vediamo|ci sentiamo|grazie|ringrazio|buona giornata|buon lavoro|buona serata|in attesa)/iu;
const keepCase = (src, fix) => (src[0] === src[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix);

export function ownRules(text, task) {
  const out = [];
  const add = (cat, offset, length, message, replacements = []) => out.push({ cat, offset, length, message, replacements, source: "own" });

  // A "sentence" here runs to the next end mark, so "int." and "n." cut one in two: only the
  // last one of the text and the question starts are judged on their own.
  const sentences = [...text.matchAll(/[^.!?\n]+[.!?]*/g)];
  for (const s of sentences) {
    const raw = s[0];
    const body = raw.trimEnd();
    const lead = raw.length - raw.trimStart().length;
    const sentence = body.trimStart();
    if (!sentence) continue;
    const endAt = s.index + body.length;

    const words = sentence.split(/\s+/);
    const lastWord = words.at(-1);
    // 1. A sentence that starts like a question, with no question mark at all.
    if (QUESTION_START.test(sentence) && !/[?!]/.test(sentence) && words.length >= 3) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "A question ends with “?”.", [`${lastWord.replace(/[.,]$/, "")}?`]);
    }
    // 2. The text needs a final mark. A last line of capitalised words is a signature.
    const isLast = s.index + lead + sentence.length === text.trimEnd().length;
    if (isLast && words.length >= 3 && !/[.!?:,]$/.test(sentence) && words.some((w) => /^\p{Ll}/u.test(w))) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "The sentence needs a full stop at the end.", [`${lastWord}.`]);
    }
  }

  // 3. Words that always carry an accent, or an apostrophe typed in its place ("perche'").
  for (const m of text.matchAll(/\p{L}+'?(?!\p{L})/gu)) {
    const fix = ACCENTED[m[0].replace("'", "").toLowerCase()];
    if (fix) add("rechtschreibung", m.index, m[0].length, "This word needs a written accent. In Italian it is part of the spelling.", [keepCase(m[0], fix)]);
  }

  // 4. Words with one common misspelling, and regular endings on irregular participles.
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const low = m[0].toLowerCase();
    if (MISSPELT[low]) add("rechtschreibung", m.index, m[0].length, "Check the spelling of this word (double consonants and word breaks).", [keepCase(m[0], MISSPELT[low])]);
    if (PARTICIPLES[low]) add("grammatik", m.index, m[0].length, "This participle is irregular: it does not follow the -ato / -uto / -ito pattern.", [keepCase(m[0], PARTICIPLES[low])]);
  }

  // 5. Days and months take a small letter in Italian.
  for (const m of text.matchAll(CAPITAL_DATE)) {
    add("rechtschreibung", m.index, m[0].length, "Days and months are written with a small letter in Italian.", [m[0].toLowerCase()]);
  }

  // 6. Fixed errors of gender, elision, contraction, auxiliary and accent.
  for (const [re, fix, msg] of FIXED) {
    for (const m of text.matchAll(re)) {
      const cat = /accent|apostrophe/.test(msg) ? "rechtschreibung" : "grammatik";
      add(cat, m.index, m[0].length, msg, [keepCase(m[0], fix(m))]);
    }
  }

  // 7. "Io" three times in a row: Italian verbs already say who it is.
  let run = 0;
  for (const s of sentences) {
    const sentence = s[0].trimStart();
    if (/^Io(?!\p{L})/u.test(sentence)) {
      run++;
      if (run === 3) add("ausdruck", s.index + (s[0].length - sentence.length), 2, "Three sentences in a row start with “Io”. The verb already says who it is, so Italian usually leaves it out: “Lavoro…”, not “Io lavoro…”.");
    } else run = 0;
  }

  // 8. A message, email or letter needs a greeting and a sign-off.
  if (["nachricht", "email", "brief"].includes(task?.type)) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    // A letter may open with the sender's address, so the greeting can be a few lines down.
    const greeting = lines.slice(0, 6).find((l) => GREETING.test(l));
    if (lines.length && !greeting) {
      add("ausdruck", 0, 0, "A greeting is missing at the start, e.g. “Ciao Giulia!” or “Gentile signora Conti,”.");
    }
    const tail = lines.slice(-3).join(" ");
    if (lines.length > 1 && !SIGN_OFF.test(tail)) {
      add("ausdruck", text.trimEnd().length, 0, "A sign-off is missing at the end, e.g. “Un abbraccio,” or “Cordiali saluti,”.");
    }
    // 9. The greeting's punctuation: a comma (or “!” in a message), never a colon.
    if (greeting && greeting.split(/\s+/).length <= 6) {
      const lineAt = text.indexOf(greeting);
      if (greeting.endsWith(":")) {
        add("satzzeichen", lineAt + greeting.length - 1, 1, "In Italian, the greeting of an email or letter ends with a comma, not a colon.", [","]);
      } else if (task.type !== "nachricht" && !/[,!?.]$/.test(greeting)) {
        add("satzzeichen", lineAt + greeting.length, 0, "The greeting line of an email or letter ends with a comma: “Gentile signora Conti,”.", [","]);
      }
    }
  }
  return out;
}


/** "(30–40 words)" or "(80–100 parole)" in the task situation, or null. */
export function wordRange(task) {
  const m = (task?.situation ?? "").match(/(\d+)\s*[–-]\s*(\d+)\s*(words|parole)/);
  return m ? { min: +m[1], max: +m[2] } : null;
}

export default definePlugin("writing", { languageTool: "it", ownRules, wordRange });
