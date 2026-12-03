// "Correct my text" on a writing task (/ecriture/[id]).
//
// Two checkers, one result:
//   1. Our own rules, in the browser: what only the task knows, plus what learners of French
//      get wrong all the time: the non-breaking space before ? ! : ;, missing accents on words
//      that always carry one (déjà, très, ça), capitals on days and months, the punctuation of a
//      greeting (a comma), a few fixed gender, contraction and elision errors (à le, je ai),
//      "je suis 30 ans", "je" at the start of every sentence, a greeting and sign-off, the
//      word count the task asks for.
//   2. LanguageTool (api.languagetool.org, language "fr"): spelling and a good share of
//      grammar. Only if BACKEND.languageTool is on, and it is OFF: this site sends nothing
//      anywhere. With it off the panel says these are basic checks, not a full correction.
//      Turning it on also needs schreiben.privacy in en.json to mention it again.
//
// Every finding lands in one of four groups: grammar, expression, punctuation, spelling.
// (The group keys are the old German ones; they are CSS classes and i18n keys.)

import { BACKEND } from "./backend.js";
import { getLang, onLangChange } from "./i18n.js";
import writing from "../course/writing.js";

const LT_URL = "https://api.languagetool.org/v2/check";
const COOLDOWN_MS = 6000; // a click every few seconds is plenty; LanguageTool allows 20/min

export const CATS = ["grammatik", "ausdruck", "satzzeichen", "rechtschreibung"];

// UI strings in the UI language. The findings stay English on purpose: English is the course's
// explanation language (the text they point at is French).
const T = {
  de: {
    button: "Text korrigieren", again: "Noch einmal korrigieren", busy: "Wird geprüft …",
    grammatik: "Grammatik", ausdruck: "Ausdruck", satzzeichen: "Satzzeichen", rechtschreibung: "Rechtschreibung",
    none: "Keine Fehler gefunden. Gut gemacht!", apply: "Korrektur übernehmen", applyAll: "Alle Korrekturen übernehmen",
    task: "Aufgabe", words: "{n} Wörter", wordsRange: "{n} Wörter — verlangt sind {min}–{max}.",
    ltDown: "Die Rechtschreibprüfung ist gerade nicht erreichbar. Unten stehen nur unsere eigenen Hinweise.",
    empty: "Schreib zuerst ein paar Sätze.", wait: "Einen Moment — gleich kannst du wieder prüfen.",
    points: "Hast du an alles gedacht?", hint: "Hinweis",
    ownOnly: "Das sind Basisprüfungen (geschütztes Leerzeichen vor ? ! : ;, Akzente, Großschreibung, Anrede, Länge), keine vollständige Korrektur. Vergleiche deinen Text auch mit dem Modelltext.",
    noneOwn: "Die Basisprüfungen haben nichts gefunden.",
  },
  en: {
    button: "Correct my text", again: "Correct again", busy: "Checking …",
    grammatik: "Grammar", ausdruck: "Expression", satzzeichen: "Punctuation", rechtschreibung: "Spelling",
    none: "No mistakes found. Well done!", apply: "Apply correction", applyAll: "Apply all corrections",
    task: "Task", words: "{n} words", wordsRange: "{n} words — the task asks for {min}–{max}.",
    ltDown: "The spelling check is not reachable right now. Only our own hints are shown below.",
    empty: "Write a few sentences first.", wait: "One moment — you can check again shortly.",
    points: "Did you cover everything?", hint: "Hint",
    ownOnly: "These are basic checks (a non-breaking space before ? ! : ;, accents, capitals, greeting, length), not a full correction. Compare your text with the model text too.",
    noneOwn: "The basic checks found nothing.",
  },
  // Spanish of Spain, tú (no French block: the course has no French interface).
  es: {
    button: "Corregir mi texto", again: "Corregir de nuevo", busy: "Comprobando …",
    grammatik: "Gramática", ausdruck: "Expresión", satzzeichen: "Puntuación", rechtschreibung: "Ortografía",
    none: "No hemos encontrado errores. ¡Muy bien!", apply: "Aplicar la corrección", applyAll: "Aplicar todas las correcciones",
    task: "Tarea", words: "{n} palabras", wordsRange: "{n} palabras — la tarea pide {min}–{max}.",
    ltDown: "El corrector ortográfico no está disponible ahora mismo. Abajo solo aparecen nuestras propias indicaciones.",
    empty: "Escribe primero unas cuantas frases.", wait: "Un momento: enseguida podrás volver a comprobarlo.",
    points: "¿Has pensado en todo?", hint: "Indicación",
    ownOnly: "Son comprobaciones básicas (espacio indivisible antes de ? ! : ;, acentos, mayúsculas, saludo, extensión), no una corrección completa. Compara también tu texto con el texto modelo.",
    noneOwn: "Las comprobaciones básicas no han encontrado nada.",
  },
  pt: {
    button: "Corrigir meu texto", again: "Corrigir de novo", busy: "Verificando …",
    grammatik: "Gramática", ausdruck: "Expressão", satzzeichen: "Pontuação", rechtschreibung: "Ortografia",
    none: "Nenhum erro encontrado. Muito bem!", apply: "Aplicar a correção", applyAll: "Aplicar todas as correções",
    task: "Tarefa", words: "{n} palavras", wordsRange: "{n} palavras — a tarefa pede {min}–{max}.",
    ltDown: "O corretor ortográfico não está disponível no momento. Abaixo estão apenas as nossas observações.",
    empty: "Escreva primeiro algumas frases.", wait: "Um momento: logo você poderá verificar de novo.",
    points: "Você pensou em tudo?", hint: "Observação",
    ownOnly: "Estas são verificações básicas (espaço inseparável antes de ? ! : ;, acentos, maiúsculas, saudação, extensão), não uma correção completa. Compare também o seu texto com o texto modelo.",
    noneOwn: "As verificações básicas não encontraram nada.",
  },
  it: {
    button: "Correggi il mio testo", again: "Correggi di nuovo", busy: "Controllo in corso …",
    grammatik: "Grammatica", ausdruck: "Espressione", satzzeichen: "Punteggiatura", rechtschreibung: "Ortografia",
    none: "Nessun errore trovato. Ottimo lavoro!", apply: "Applica la correzione", applyAll: "Applica tutte le correzioni",
    task: "Compito", words: "{n} parole", wordsRange: "{n} parole — il compito ne chiede {min}–{max}.",
    ltDown: "Il controllo ortografico non è raggiungibile in questo momento. Qui sotto trovi solo i nostri suggerimenti.",
    empty: "Prima scrivi qualche frase.", wait: "Un momento: tra poco puoi controllare di nuovo.",
    points: "Hai pensato a tutto?", hint: "Nota",
    ownOnly: "Questi sono controlli di base (spazio unificatore prima di ? ! : ;, accenti, maiuscole, saluto, lunghezza), non una correzione completa. Confronta il tuo testo anche con il testo modello.",
    noneOwn: "I controlli di base non hanno trovato nulla.",
  },
  uk: {
    button: "Виправити текст", again: "Перевірити ще раз", busy: "Перевіряємо …",
    grammatik: "Граматика", ausdruck: "Вираз", satzzeichen: "Розділові знаки", rechtschreibung: "Правопис",
    none: "Помилок не знайдено. Чудово!", apply: "Прийняти виправлення", applyAll: "Прийняти всі виправлення",
    task: "Завдання", words: "{n} слів", wordsRange: "{n} слів — потрібно {min}–{max}.",
    ltDown: "Перевірка правопису зараз недоступна. Нижче лише наші власні підказки.",
    empty: "Спершу напиши кілька речень.", wait: "Хвилинку — скоро можна перевірити знову.",
    points: "Ти про все подумав(-ла)?", hint: "Підказка",
  },
  ar: {
    button: "صحّح النص", again: "صحّح مرة أخرى", busy: "جارٍ التدقيق …",
    grammatik: "القواعد", ausdruck: "التعبير", satzzeichen: "علامات الترقيم", rechtschreibung: "الإملاء",
    none: "لم يتم العثور على أخطاء. أحسنت!", apply: "اعتمد التصحيح", applyAll: "اعتمد كل التصحيحات",
    task: "المهمة", words: "{n} كلمة", wordsRange: "{n} كلمة — المطلوب {min}–{max}.",
    ltDown: "التدقيق الإملائي غير متاح الآن. تظهر أدناه ملاحظاتنا فقط.",
    empty: "اكتب بعض الجمل أولًا.", wait: "لحظة — يمكنك التدقيق مجددًا بعد قليل.",
    points: "هل تناولت كل النقاط؟", hint: "ملاحظة",
  },
  tr: {
    button: "Metni düzelt", again: "Yeniden düzelt", busy: "Kontrol ediliyor …",
    grammatik: "Dil bilgisi", ausdruck: "Anlatım", satzzeichen: "Noktalama", rechtschreibung: "Yazım",
    none: "Hata bulunamadı. Tebrikler!", apply: "Düzeltmeyi uygula", applyAll: "Tüm düzeltmeleri uygula",
    task: "Görev", words: "{n} kelime", wordsRange: "{n} kelime — istenen {min}–{max}.",
    ltDown: "Yazım denetimine şu an ulaşılamıyor. Aşağıda yalnızca kendi ipuçlarımız var.",
    empty: "Önce birkaç cümle yaz.", wait: "Bir saniye — birazdan yeniden kontrol edebilirsin.",
    points: "Her şeyi düşündün mü?", hint: "İpucu",
  },
  ru: {
    button: "Исправить текст", again: "Проверить ещё раз", busy: "Проверяем …",
    grammatik: "Грамматика", ausdruck: "Выражение", satzzeichen: "Пунктуация", rechtschreibung: "Орфография",
    none: "Ошибок не найдено. Отлично!", apply: "Принять исправление", applyAll: "Принять все исправления",
    task: "Задание", words: "Слов: {n}", wordsRange: "Слов: {n} — в задании {min}–{max}.",
    ltDown: "Проверка орфографии сейчас недоступна. Ниже только наши собственные подсказки.",
    empty: "Сначала напиши пару предложений.", wait: "Секунду — скоро можно будет проверить снова.",
    points: "Ты обо всём подумал(а)?", hint: "Подсказка",
    ownOnly: "Это базовые проверки (неразрывный пробел перед ? ! : ;, диакритические знаки, заглавные буквы, обращение, объём), а не полная корректура. Сравни свой текст и с образцом.",
    noneOwn: "Базовые проверки ничего не нашли.",
  },
};
const t = (key, vars = {}) => {
  const s = (T[getLang()] ?? T.en)[key] ?? T.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
};

// ---- LanguageTool --------------------------------------------------------------------

/** Which of the four groups a LanguageTool match belongs to. issueType first — it is the
 *  finer signal — then the category for what it leaves open. */
function ltCat(m) {
  const it = m.rule?.issueType;
  const cat = m.rule?.category?.id ?? "";
  if (it === "misspelling" || cat === "TYPOS" || cat === "CASING" || cat === "COMPOUNDING") return "rechtschreibung";
  if (it === "typographical" || it === "whitespace" || cat === "PUNCTUATION" || cat === "TYPOGRAPHY" || /COMMA|PUNCT|WHITESPACE/.test(m.rule?.id ?? "")) return "satzzeichen";
  if (it === "grammar" || cat === "GRAMMAR" || cat === "CONFUSED_WORDS") return "grammatik";
  return "ausdruck";
}

async function languageTool(text) {
  const body = new URLSearchParams({ text, language: writing.languageTool, level: "default" });
  const res = await fetch(LT_URL, { method: "POST", body });
  if (!res.ok) throw new Error(`LanguageTool ${res.status}`);
  const j = await res.json();
  return j.matches
    // Gender-neutral wording hints are a style debate, not a learner's mistake.
    .filter((m) => m.rule?.category?.id !== "GENDER_NEUTRALITY")
    .map((m) => ({
      cat: ltCat(m),
      offset: m.offset,
      length: m.length,
      message: m.shortMessage && m.shortMessage.length > m.message.length / 2 ? m.shortMessage : m.message,
      replacements: m.replacements.slice(0, 3).map((r) => r.value),
      source: "lt",
    }));
}

// ---- Our own rules: this course's, in src/course/writing.js ---------------------------

const { ownRules } = writing;
export const { wordRange } = writing;

/** Overlapping findings: keep LanguageTool's where both flag the same place — it carries
 *  the better suggestion — and ours where only we saw it. */
function merge(lt, own) {
  const overlaps = (a, b) => a.length > 0 && b.length > 0 && a.offset < b.offset + b.length && b.offset < a.offset + a.length;
  return [...lt, ...own.filter((o) => !lt.some((l) => overlaps(l, o)))].sort((a, b) => a.offset - b.offset);
}

export async function korrigieren(text, task) {
  const own = ownRules(text, task);
  let lt = [];
  let ltDown = false;
  if (BACKEND.languageTool) {
    try { lt = await languageTool(text); } catch { ltDown = true; }
  }
  return { issues: merge(lt, own), ltDown };
}

// ---- The panel --------------------------------------------------------------------------

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Apply the first suggestion of each given finding, right to left so offsets stay valid. */
function applyAll(text, issues) {
  let out = text;
  for (const i of [...issues].filter((i) => i.replacements.length).sort((a, b) => b.offset - a.offset)) {
    out = out.slice(0, i.offset) + i.replacements[0] + out.slice(i.offset + i.length);
  }
  return out;
}

/**
 * @param {HTMLElement} root     the panel container (empty; filled here)
 * @param {HTMLTextAreaElement} area
 * @param {object} task          the task from schreiben.json
 */
export function mountKorrektur(root, area, task) {
  root.innerHTML = `
    <div class="skk-bar">
      <button type="button" class="sk-btn skk-go" data-skk-go></button>
      <span class="skk-status" data-skk-status aria-live="polite"></span>
    </div>
    <div class="skk-out" data-skk-out hidden></div>`;
  const go = root.querySelector("[data-skk-go]");
  const status = root.querySelector("[data-skk-status]");
  const out = root.querySelector("[data-skk-out]");
  let last = null; // { text, issues, ltDown }
  let lastAt = 0;
  let busy = false;

  const paintButton = () => { go.textContent = busy ? t("busy") : last ? t("again") : t("button"); go.disabled = busy; };

  function render() {
    if (!last) { out.hidden = true; return; }
    const { text, issues, ltDown } = last;
    const counts = Object.fromEntries(CATS.map((c) => [c, issues.filter((i) => i.cat === c).length]));
    // The text with every finding underlined in its group's colour.
    let marked = "";
    let pos = 0;
    issues.forEach((i, n) => {
      if (i.offset < pos || !i.length) return; // overlaps and insertions: the list has them
      marked += esc(text.slice(pos, i.offset));
      const bad = text.slice(i.offset, i.offset + i.length) || " ";
      marked += `<mark class="skk-m skk-${i.cat}" data-n="${n}" title="${esc(i.message)}">${esc(bad)}</mark>`;
      pos = i.offset + i.length;
    });
    marked += esc(text.slice(pos));

    const n = text.trim().split(/\s+/).filter(Boolean).length;
    const range = wordRange(task);
    const wordsLine = range ? t("wordsRange", { n, ...range }) : t("words", { n });
    const wordsOk = !range || (n >= range.min * 0.9 && n <= range.max * 1.2);

    out.innerHTML = `
      ${!BACKEND.languageTool ? `<p class="skk-note">${esc(t("ownOnly"))}</p>` : ltDown ? `<p class="skk-note">${esc(t("ltDown"))}</p>` : ""}
      <div class="skk-chips">${CATS.map((c) => `<span class="skk-chip skk-${c}${counts[c] ? "" : " is-zero"}"><b>${counts[c]}</b> ${esc(t(c))}</span>`).join("")}</div>
      ${issues.length ? `<div class="skk-text" lang="fr">${marked}</div>` : `<p class="skk-none">${esc(t(BACKEND.languageTool ? "none" : "noneOwn"))}</p>`}
      ${issues.length ? `<ol class="skk-list">${issues.map((i, k) => {
        const bad = text.slice(i.offset, i.offset + i.length);
        const fix = i.replacements[0];
        return `<li class="skk-item" data-n="${k}">
          <span class="skk-tag skk-${i.cat}">${esc(t(i.cat))}</span>
          <span class="skk-what" lang="fr">${bad.trim() ? `<s>${esc(bad)}</s>` : ""}${fix != null ? ` → <b>${esc(fix.trim() || fix)}</b>` : ""}</span>
          <span class="skk-msg" lang="en">${esc(i.message)}</span>
          ${fix != null ? `<button type="button" class="skk-apply" data-apply="${k}">${esc(t("apply"))}</button>` : ""}
        </li>`;
      }).join("")}</ol>
      ${issues.some((i) => i.replacements.length) ? `<p><button type="button" class="sk-btn skk-applyall" data-apply-all>${esc(t("applyAll"))}</button></p>` : ""}` : ""}
      <div class="skk-task">
        <p class="skk-task-h">${esc(t("task"))}</p>
        <p class="skk-words${wordsOk ? "" : " is-off"}">${esc(wordsLine)}</p>
        ${task?.points?.length ? `<p class="skk-task-q">${esc(t("points"))}</p><ul class="skk-points">${task.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
      </div>`;
    out.hidden = false;
  }

  function useText(next) {
    area.value = next;
    area.dispatchEvent(new Event("input", { bubbles: true }));
    last = null;
    render();
    paintButton();
    area.focus();
  }

  out.addEventListener("click", (e) => {
    const one = e.target.closest("[data-apply]");
    if (one && last) return useText(applyAll(last.text, [last.issues[+one.dataset.apply]]));
    if (e.target.closest("[data-apply-all]") && last) return useText(applyAll(last.text, last.issues));
    const m = e.target.closest(".skk-m");
    if (m) out.querySelector(`.skk-item[data-n="${m.dataset.n}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  go.addEventListener("click", async () => {
    const text = area.value;
    if (text.trim().split(/\s+/).filter(Boolean).length < 3) { status.textContent = t("empty"); return; }
    if (Date.now() - lastAt < COOLDOWN_MS) { status.textContent = t("wait"); return; }
    status.textContent = "";
    busy = true; lastAt = Date.now(); paintButton();
    try {
      const r = await korrigieren(text, task);
      last = { text, ...r };
      render();
      out.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } finally { busy = false; paintButton(); }
  });

  // Editing after a check makes the underlines point at the wrong letters; drop them.
  area.addEventListener("input", () => { if (last && area.value !== last.text) { last = null; render(); paintButton(); } });
  onLangChange(() => { paintButton(); render(); });
  paintButton();
}
