// The writing plugin (docs/shared-engine/PLAN.md §2): the Portuguese writing check's own rules (the
// findings the course adds to LanguageTool's), the task's word range and LanguageTool's language
// code. Used by src/lib/schreibKorrektur.js. Moved from there unchanged. Plain JS, no imports
// but the plugin contract.
import { definePlugin } from "@icanspeak/core/language.js";

// A statement can start with almost anything, so only words that make a sentence a question
// beyond doubt count here.
const QUESTION_START = /^(Onde|Aonde|Quando|Quem|Qual|Quais|Porquê|Quanto|Quantos|Quantas|Podia|Poderia)(?![\p{L}])/u;
// Only words with one possible spelling, so the hint can't be wrong ("é/e", "há/a", "à/a",
// "pôr/por" depend on the sentence and are left to a person).
const withoutMarks = (w) => w.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");
const ALWAYS_ACCENT = Object.fromEntries(
  "também além então não você amanhã mãe irmã irmão cidadão número fácil difícil música médico médica rápido útil último único inglês francês português telemóvel residência experiência Finanças licença agência máquina café"
    .split(" ").map((w) => [withoutMarks(w), w]),
);
// JavaScript's \b counts "í" as a word break, so these patterns use letter lookarounds.
// 1990 Orthographic Agreement: months and weekdays take a small letter.
const CAPITAL_DATE = /(?<=(?<!\p{L})(?:na|no|esta|este|próxima|próximo|à|às|ao|aos|de|em|até|desde|para)\s)(?:Segunda|Terça|Quarta|Quinta|Sexta)(?:-feira)?(?!\p{L})|(?<=(?<!\p{L})(?:no|ao|este|próximo|aos|nos|de|em|até|desde|para)\s)(?:Sábado|Domingo)(?!\p{L})|(?<=(?<!\p{L})(?:de|em|até|desde|para)\s)(?:Janeiro|Fevereiro|Março|Abril|Maio|Junho|Julho|Agosto|Setembro|Outubro|Novembro|Dezembro)(?!\p{L})/gu;
const SER_ESTAR = { sou: "estou", és: "estás", somos: "estamos" };
const BR_WORDS = [
  [/(?<!\p{L})ônibus(?!\p{L})/giu, "autocarro", "In Portugal it is “autocarro”; “ônibus” is Brazilian."],
  [/(?<!\p{L})trem(?!\p{L})/giu, "comboio", "In Portugal it is “comboio”; “trem” is Brazilian."],
  [/(?<!\p{L})celular(?!\p{L})/giu, "telemóvel", "In Portugal it is “telemóvel”; “celular” is Brazilian."],
  [/(?<!\p{L})café da manhã(?!\p{L})/giu, "pequeno-almoço", "In Portugal it is “pequeno-almoço”; “café da manhã” is Brazilian."],
  [/(?<!\p{L})banheiro(?!\p{L})/giu, "casa de banho", "In Portugal it is “casa de banho”; “banheiro” is Brazilian."],
  [/(?<!\p{L})geladeira(?!\p{L})/giu, "frigorífico", "In Portugal it is “frigorífico”; “geladeira” is Brazilian."],
];
// Fixed errors: wrong in any sentence these words can appear in.
const FIXED = [
  [/(?<!\p{L})a (problema|sistema|tema|idioma|dia|mapa|programa)(?!\p{L})/giu, (m) => `o ${m[1]}`, "This word is masculine, even though it ends in -a."],
  [/(?<!\p{L})uma (problema|sistema|tema|idioma|dia|mapa|programa)(?!\p{L})/giu, (m) => `um ${m[1]}`, "This word is masculine, even though it ends in -a."],
  [/(?<!\p{L})o (mão|foto|moto|noite|classe)(?!\p{L})/giu, (m) => `a ${m[1]}`, "This word is feminine."],
  [/(?<!\p{L})um (mão|foto|moto|noite|classe)(?!\p{L})/giu, (m) => `uma ${m[1]}`, "This word is feminine."],
  [/(?<!\p{L})a o(?!\p{L})/giu, () => "ao", "“a” + “o” contracts to “ao”."],
  [/(?<!\p{L})a os(?!\p{L})/giu, () => "aos", "“a” + “os” contracts to “aos”."],
  [/(?<!\p{L})(chamo|chamas|chama|chamamos|chamam) (me|te|se|nos)(?!\p{L})/giu, (m) => `${m[1]}-${m[2]}`, "In European Portuguese the pronoun follows the verb with a hyphen: “chamo-me”."],
  [/(?<!\p{L})(sou|és|somos) (cansad[oa]s?|doente|doentes|content[oa]s?)(?!\p{L})/giu, (m) => `${SER_ESTAR[m[1].toLowerCase()]} ${m[2]}`, "For a state or feeling, Portuguese uses “estar”, not “ser”."],
  [/(?<!\p{L})muito muito(?!\p{L})/giu, () => "muito", "“Muito” is not doubled; say “muito” or “muitíssimo”."],
];
const GREETING = /^(Olá|Bom dia|Boa tarde|Boa noite|Car[oa]s?|Estimad[oa]s?|Prezad[oa]s?|Exm[oa]s?\.?|Ex\.mo|Ex\.ma|Senhor|Senhora|Sr\.|Sra\.|À atenção|Ao cuidado)(?![\p{L}])/iu;
const SIGN_OFF = /(cumprimentos|atenciosamente|abraços?|beijinhos?|beijos?|até (já|breve|logo|amanhã|sábado|domingo)|obrigad[oa]|agradeço|melhores|grato|grata)/iu;
const keepCase = (src, fix) => (src[0] === src[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix);

export function ownRules(text, task) {
  const out = [];
  const add = (cat, offset, length, message, replacements = []) => out.push({ cat, offset, length, message, replacements, source: "own" });

  // A "sentence" here runs to the next end mark, so "Sra." and "3.º" cut one in two.
  const sentences = [...text.matchAll(/[^.!?\n]+[.!?]*/g)];
  for (const s of sentences) {
    const raw = s[0];
    const body = raw.trimEnd();
    const lead = raw.length - raw.trimStart().length;
    const sentence = body.trimStart();
    if (!sentence) continue;
    const start = s.index + lead;
    const endAt = s.index + body.length;
    const words = sentence.split(/\s+/);
    const lastWord = words.at(-1);
    // 1. A question word at the start and no question mark at all.
    if (QUESTION_START.test(sentence) && !/[?!]/.test(sentence) && words.length >= 3) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "A question ends with “?”.", [`${lastWord.replace(/[.,]$/, "")}?`]);
    }
    // 2. An unstressed pronoun does not start a sentence in European Portuguese.
    const pron = sentence.match(/^(Me|Te|Lhe|Lhes)(?![\p{L}])/u);
    if (pron && words.length >= 2) {
      add("grammatik", start, pron[0].length, "In European Portuguese a sentence does not start with an unstressed pronoun: put it after the verb, “Chamo-me Ana”, not “Me chamo Ana” (that is Brazilian word order).");
    }
    // 3. The text needs a final mark. A last line of capitalised words is a signature.
    const isLast = start + sentence.length === text.trimEnd().length;
    if (isLast && words.length >= 3 && !/[.!?:,]$/.test(sentence) && words.some((w) => /^\p{Ll}/u.test(w))) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "The sentence needs a full stop at the end.", [`${lastWord}.`]);
    }
  }

  // 4. Words that always carry an accent or cedilla, and words ending in -cao/-sao/-coes/-soes.
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const low = m[0].toLowerCase();
    let fix = ALWAYS_ACCENT[low] && ALWAYS_ACCENT[low] !== low ? ALWAYS_ACCENT[low] : null;
    if (!fix && /^.{2,}[cçs]ao$/.test(low)) fix = low.replace(/[cç]ao$/, "ção").replace(/sao$/, "são");
    if (!fix && /^.{2,}[cçs]oes$/.test(low)) fix = low.replace(/[cç]oes$/, "ções").replace(/soes$/, "sões");
    if (fix) add("rechtschreibung", m.index, m[0].length, "This word needs a written accent or cedilla. In Portuguese it is part of the spelling.", [keepCase(m[0], fix)]);
  }

  // 5. Days and months take a small letter (1990 Orthographic Agreement).
  for (const m of text.matchAll(CAPITAL_DATE)) {
    add("rechtschreibung", m.index, m[0].length, "Days and months are written with a small letter in Portuguese.", [m[0].toLowerCase()]);
  }

  // 6. Fixed errors of gender, contraction, pronoun hyphen and ser/estar.
  for (const [re, fix, msg] of FIXED) {
    for (const m of text.matchAll(re)) add("grammatik", m.index, m[0].length, msg, [keepCase(m[0], fix(m))]);
  }

  // 7. Brazilian vocabulary and the Brazilian progressive ("estou fazendo").
  for (const [re, fix, msg] of BR_WORDS) {
    for (const m of text.matchAll(re)) add("ausdruck", m.index, m[0].length, msg, [keepCase(m[0], fix)]);
  }
  for (const m of text.matchAll(/(?<!\p{L})(estou|estás|está|estamos|estão) \p{L}+(?:ando|endo|indo)(?!\p{L})/giu)) {
    add("ausdruck", m.index, m[0].length, "In Portugal the progressive is “estar a” + infinitive: “estou a trabalhar”, not “estou trabalhando” (Brazilian).");
  }

  // 8. "Eu" three times in a row: Portuguese verbs already say who it is.
  let run = 0;
  for (const s of sentences) {
    const sentence = s[0].trimStart();
    if (/^Eu(?!\p{L})/u.test(sentence)) {
      run++;
      if (run === 3) add("ausdruck", s.index + (s[0].length - sentence.length), 2, "Three sentences in a row start with “Eu”. The verb already says who it is, so Portuguese usually leaves it out: “Trabalho…”, not “Eu trabalho…”.");
    } else run = 0;
  }

  // 9. A message, email or letter needs a greeting and a sign-off.
  if (["nachricht", "email", "brief"].includes(task?.type)) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const greeting = lines.slice(0, 6).find((l) => GREETING.test(l));
    if (lines.length && !greeting) {
      add("ausdruck", 0, 0, "A greeting is missing at the start, e.g. “Olá, Catarina,” or “Exma. Senhora Dra. Antunes,”.");
    }
    const tail = lines.slice(-3).join(" ");
    if (lines.length > 1 && !SIGN_OFF.test(tail)) {
      add("ausdruck", text.trimEnd().length, 0, "A sign-off is missing at the end, e.g. “Um abraço,” or “Com os melhores cumprimentos,”.");
    }
    // 10. A comma goes before the person's name: "Olá, Catarina".
    if (greeting) {
      const lineAt = text.indexOf(greeting);
      const ola = greeting.match(/^Olá (?=\p{Lu})/u);
      if (ola) add("satzzeichen", lineAt + ola[0].length - 1, 1, "A comma goes before the person's name: “Olá, Catarina”.", [", "]);
    }
  }
  return out;
}

/** "(30–40 words)" or "(80–100 palavras)" in the task situation, or null. */
export function wordRange(task) {
  const m = (task?.situation ?? "").match(/(\d+)\s*[–-]\s*(\d+)\s*(words|palavras)/);
  return m ? { min: +m[1], max: +m[2] } : null;
}

export default definePlugin("writing", { languageTool: "pt-PT", ownRules, wordRange });
