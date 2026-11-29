// The writing plugin (docs/shared-engine/PLAN.md §2): the Spanish writing check's own rules (the
// findings the course adds to LanguageTool's), the task's word range and LanguageTool's language
// code. Used by src/lib/schreibKorrektur.js. Moved from there unchanged. Plain JS, no imports
// but the plugin contract.
import { definePlugin } from "@icanspeak/core/language.js";

// A statement can start with almost anything, and "Qué alegría." or "Cuánto me alegro." are
// exclamations, so only words that make a sentence a question beyond doubt count here.
const QUESTION_START = /^(Dónde|Adónde|Cuándo|Quién(?:es)?|Cuál(?:es)?|Por qué|Podrías)(?![\p{L}])/u;
// Question words that need their accent straight after ¿. "¿Por qué" has its own rule below.
const QUESTION_WORD = { que: "qué", como: "cómo", donde: "dónde", adonde: "adónde", cuando: "cuándo", quien: "quién", quienes: "quiénes", cual: "cuál", cuales: "cuáles", cuanto: "cuánto", cuanta: "cuánta", cuantos: "cuántos", cuantas: "cuántas" };
// Only words with one possible spelling, so the hint can't be wrong: "esta/está", "si/sí", "tu/tú",
// "el/él", "mi/mí", "hablo/habló" depend on the sentence and are left to a person.
const withoutAcute = (w) => w.normalize("NFD").replace(/́/g, "").normalize("NFC");
const ALWAYS_ACCENT = Object.fromEntries(
  "también aquí allí así además después adiós más días sábado miércoles teléfono móvil número fácil difícil música médica rápido según quizás lápiz árbol país ningún algún común autobús avión camión jardín inglés francés alemán portugués japonés"
    .split(" ").map((w) => [withoutAcute(w), w]),
);
// JavaScript's \b counts "í" as a word break ("mejoraría el" would look like "a el"), so these
// patterns use letter lookarounds instead.
const CAPITAL_DATE = /(?<=(?<!\p{L})(?:el|los|este|cada|del|próximo)\s)(?:Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo)(?!\p{L})|(?<=(?<!\p{L})(?:de|en|hasta|desde)\s)(?:Enero|Febrero|Marzo|Abril|Mayo|Junio|Julio|Agosto|Septiembre|Octubre|Noviembre|Diciembre)(?!\p{L})/gu;
// Fixed errors: wrong in any sentence these words can appear in. "a el" and "de el" keep a
// small "el", because "de El País" is correct.
const SER_ESTAR = { soy: "estoy", eres: "estás", somos: "estamos", sois: "estáis" };
const FIXED = [
  [/(?<!\p{L})la (problema|sistema|tema|idioma|día|mapa)(?!\p{L})/giu, (m) => `el ${m[1]}`, "This word is masculine, even though it ends in -a."],
  [/(?<!\p{L})una (problema|sistema|tema|idioma|día|mapa)(?!\p{L})/giu, (m) => `un ${m[1]}`, "This word is masculine, even though it ends in -a."],
  [/(?<!\p{L})el (mano|foto|moto|gente|noche|calle|clase|leche)(?!\p{L})/giu, (m) => `la ${m[1]}`, "This word is feminine."],
  [/(?<!\p{L})un (mano|foto|moto|gente|noche|calle|clase|leche)(?!\p{L})/giu, (m) => `una ${m[1]}`, "This word is feminine."],
  [/(?<!\p{L})[Aa] el(?!\p{L})/gu, () => "al", "“a” + “el” contracts to “al”."],
  [/(?<!\p{L})[Dd]e el(?!\p{L})/gu, () => "del", "“de” + “el” contracts to “del”."],
  [/(?<!\p{L})muy mucho(?!\p{L})/giu, () => "muchísimo", "“Muy” does not go with “mucho”: say “mucho” or “muchísimo”."],
  [/(?<!\p{L})(soy|eres|somos|sois) (cansad[oa]s?|enferm[oa]s?|content[oa]s?)(?!\p{L})/giu, (m) => `${SER_ESTAR[m[1].toLowerCase()]} ${m[2]}`, "For a state or feeling, Spanish uses “estar”, not “ser”."],
];
const GREETING = /^(Hola|Buen[oa]s|Estimad[oa]s?|Querid[oa]s?|Señor|Señora|Sr\.|Sra\.|Muy señor|A quien corresponda|A la atención)(?![\p{L}])/iu;
const SIGN_OFF = /(saludos?|atentamente|cordialmente|abrazos?|besos?|besitos|hasta (pronto|luego|mañana)|nos vemos|gracias|cuídate)/iu;
const count = (s, ch) => s.split(ch).length - 1;
const keepCase = (src, fix) => (src[0] === src[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix);

export function ownRules(text, task) {
  const out = [];
  const add = (cat, offset, length, message, replacements = []) => out.push({ cat, offset, length, message, replacements, source: "own" });

  // A "sentence" here runs to the next end mark, so "Sra." and "3.º" cut one in two: the marks
  // are compared over the whole line, never inside one piece.
  const sentences = [...text.matchAll(/[^.!?\n]+[.!?]*/g)];
  for (const s of sentences) {
    const raw = s[0];
    const body = raw.trimEnd();
    const lead = raw.length - raw.trimStart().length;
    const sentence = body.trimStart();
    if (!sentence) continue;
    const start = s.index + lead;
    const endAt = s.index + body.length;
    const last = sentence.at(-1);
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const lineSoFar = text.slice(lineStart, endAt);
    const restOfLine = text.slice(start).split("\n")[0];

    // 1. ¿ and ¡ open what ? and ! close. A clause may open mid-sentence ("Hola, ¿qué tal?").
    if (last === "?" && count(lineSoFar, "¿") < count(lineSoFar, "?")) add("satzzeichen", start, 0, "Spanish opens a question with “¿”.", ["¿"]);
    if (last === "!" && count(lineSoFar, "¡") < count(lineSoFar, "!")) add("satzzeichen", start, 0, "Spanish opens an exclamation with “¡”.", ["¡"]);
    if (sentence.includes("¿") && !restOfLine.includes("?")) add("satzzeichen", endAt - 1, 1, "A question that opens with “¿” closes with “?”.", [`${last === "." ? "" : last}?`]);
    if (sentence.includes("¡") && !restOfLine.includes("!")) add("satzzeichen", endAt - 1, 1, "An exclamation that opens with “¡” closes with “!”.", [`${last === "." ? "" : last}!`]);

    const words = sentence.split(/\s+/);
    const lastWord = words.at(-1);
    // 2. An accented question word with no question marks at all.
    if (QUESTION_START.test(sentence) && !/[?!]/.test(sentence) && words.length >= 3) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "A question ends with “?” and opens with “¿”.", [`${lastWord.replace(/[.,]$/, "")}?`]);
    }
    // 3. The text needs a final mark. A last line of capitalised words is a signature.
    const isLast = start + sentence.length === text.trimEnd().length;
    if (isLast && words.length >= 3 && !/[.!?:,]$/.test(sentence) && words.some((w) => /^\p{Ll}/u.test(w))) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "The sentence needs a full stop at the end.", [`${lastWord}.`]);
    }
  }

  // 4. Accents on question words after ¿.
  for (const m of text.matchAll(/¿\s*(\p{L}+)/gu)) {
    const fix = QUESTION_WORD[m[1].toLowerCase()];
    if (fix) add("rechtschreibung", m.index + m[0].length - m[1].length, m[1].length, "Question words carry a written accent.", [keepCase(m[1], fix)]);
  }
  for (const m of text.matchAll(/¿\s*por que(?!\p{L})/giu)) {
    add("rechtschreibung", m.index + m[0].length - 3, 3, "“¿Por qué?” is two words, with an accent.", ["qué"]);
  }

  // 5. Words that always carry an accent, and every word ending in -cion or -sion.
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const low = m[0].toLowerCase();
    const fix = ALWAYS_ACCENT[low] !== low && ALWAYS_ACCENT[low]
      ? ALWAYS_ACCENT[low]
      : /.[cs]ion$/.test(low) ? low.replace(/ion$/, "ión") : null;
    if (fix) add("rechtschreibung", m.index, m[0].length, "This word needs a written accent. In Spanish it is part of the spelling.", [keepCase(m[0], fix)]);
  }

  // 6. Days and months take a small letter in Spanish.
  for (const m of text.matchAll(CAPITAL_DATE)) {
    add("rechtschreibung", m.index, m[0].length, "Days and months are written with a small letter in Spanish.", [m[0].toLowerCase()]);
  }

  // 7. Fixed errors of gender, contraction and ser/estar.
  for (const [re, fix, msg] of FIXED) {
    for (const m of text.matchAll(re)) add("grammatik", m.index, m[0].length, msg, [keepCase(m[0], fix(m))]);
  }

  // 8. "Yo" three times in a row: Spanish verbs already say who it is.
  let run = 0;
  for (const s of sentences) {
    const sentence = s[0].trimStart();
    if (/^Yo(?!\p{L})/u.test(sentence)) {
      run++;
      if (run === 3) add("ausdruck", s.index + (s[0].length - sentence.length), 2, "Three sentences in a row start with “Yo”. The verb already says who it is, so Spanish usually leaves it out: “Trabajo…”, not “Yo trabajo…”.");
    } else run = 0;
  }

  // 9. A message, email or letter needs a greeting and a sign-off.
  if (["nachricht", "email", "brief"].includes(task?.type)) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    // A letter may open with the sender's address, so the greeting can be a few lines down.
    const greeting = lines.slice(0, 6).find((l) => GREETING.test(l.replace(/^¡/, "")));
    if (lines.length && !greeting) {
      add("ausdruck", 0, 0, "A greeting is missing at the start, e.g. “¡Hola, Lucía!” or “Estimada señora Ortega:”.");
    }
    const tail = lines.slice(-3).join(" ");
    if (lines.length > 1 && !SIGN_OFF.test(tail)) {
      add("ausdruck", text.trimEnd().length, 0, "A sign-off is missing at the end, e.g. “Un abrazo,” or “Un saludo,”.");
    }
    // 10. The greeting's punctuation: a comma before the name, and a colon in emails and letters.
    if (greeting) {
      const lineAt = text.indexOf(greeting);
      const hola = greeting.match(/^¡?Hola (?=\p{Lu})/u);
      if (hola) add("satzzeichen", lineAt + hola[0].length - 1, 1, "A comma goes before the person's name: “Hola, Lucía”.", [", "]);
      if (task.type !== "nachricht" && /^(Estimad[oa]s?|Querid[oa]s?|Buen[oa]s|Hola)(?!\p{L}).*,$/iu.test(greeting) && greeting.split(/\s+/).length <= 6) {
        add("satzzeichen", lineAt + greeting.length - 1, 1, "In Spanish, the greeting of an email or letter ends with a colon, not a comma.", [":"]);
      }
    }
  }
  return out;
}

/** "(30–40 words)" or "(80–100 palabras)" in the task situation, or null. */
export function wordRange(task) {
  const m = (task?.situation ?? "").match(/(\d+)\s*[–-]\s*(\d+)\s*(words|palabras)/);
  return m ? { min: +m[1], max: +m[2] } : null;
}

export default definePlugin("writing", { languageTool: "es", ownRules, wordRange });
