// Live üben, the phone's "My results": after the round, and after one's own hand-in, every
// learner sees their own answers in one list – wrong ones first with their answer, the solution,
// "Why?" and the "Why not …?" line for what they picked, then the open ones, then the right ones.
// Built from what this tab already holds (schueler.js: answers + wrong in sessionStorage);
// nothing goes to a server. "Save as PDF" is the phone's print dialog.
// Port of deutschacademy src/lib/liveUebung/ergebnisse.js (48b233f7 ff., ledger port-live-ueben-review).
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import classroom from "virtual:icanspeak/app/course/classroom.js";
import { whyNotFor } from "@icanspeak/learn/whyNot.js";
import { kontextOf } from "./kontext.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The item keys of one exercise, as schueler.js stores them after "ex/". */
function itemKeys(ex) {
  if (!ex) return [];
  if (ex.type === "fill" || ex.type === "mcgap") return (ex.items ?? []).map((_, i) => String(i));
  if (ex.type === "table") return (ex.rows ?? []).map((_, i) => String(i));
  if (ex.type === "match") return (ex.pairs ?? []).map((_, i) => String(i));
  if (ex.type === "build") return (ex.sentences ?? []).map((s) => String(s.id));
  if (ex.type === "story" || ex.type === "wordbank") return (ex.segments ?? []).filter((s) => s.blank !== undefined).map((s) => String(s.blank));
  return [];
}

function itemHtml(k, row, exNr, nr) {
  const lang = esc(classroom.lang);
  const mine = row.wrong?.g ?? "";
  const sentence = row.status === "falsch" && mine
    ? `${esc(k.before)} <s class="lu-res-mine">${esc(mine)}</s> <mark class="lu-res-gap">${esc(k.gap)}</mark> ${esc(k.after)}`
    : `${esc(k.before)} <mark class="lu-res-gap">${esc(k.gap)}</mark> ${esc(k.after)}`;
  // Same matching as the topic page (@icanspeak/learn whyNot.js): case, spaces, final full stop, quote style.
  const not = row.status === "falsch" ? whyNotFor(k.whyNot, mine)?.[1] ?? "" : "";
  const why = k.why || k.hint || k.rule;
  const icon = row.status === "richtig" ? "✓" : row.status === "falsch" ? "✗" : "–";
  return `<li class="lu-res-item is-${row.status}">
    <span class="lu-res-icon" aria-hidden="true">${icon}</span>
    <div>
      <p class="lu-res-s" lang="${lang}">${sentence}</p>
      ${row.status !== "richtig" && why ? `<p class="lu-res-why"><b>${esc(t("lu.e.why", "Why?"))}</b> <span lang="${lang}">${esc(why)}</span></p>` : ""}
      ${not ? `<p class="lu-res-not"><b>${esc(t("vp.whyNot", "Why not “{a}”?", { a: mine }))}</b> <span lang="${lang}">${esc(not)}</span></p>` : ""}
      ${row.status === "richtig" && why ? `<details class="lu-res-more"><summary>${esc(t("lu.e.why", "Why?"))}</summary><p lang="${lang}">${esc(why)}</p></details>` : ""}
      <p class="lu-res-w">${esc(t("lu.t.exN", "Exercise {n}", { n: exNr }))} · ${esc(t("lu.t.taskN", "task {n}", { n: nr }))}</p>
    </div>
  </li>`;
}

/**
 * Opens the sheet. exercises: data.exercises; picked(i): the teacher's choice;
 * answers: { "ex/item": ok }; wrong: { "ex/item": { g } }; topic: the topic's name.
 */
export function openErgebnisse({ exercises, picked, answers, wrong, name, topic = "" }) {
  const rows = [];
  exercises.forEach((ex, i) => {
    if (!picked(i)) return;
    itemKeys(ex).forEach((item, n) => {
      const k = kontextOf(ex, item, (g) => t("lu.e.gapN", "Gap {n}", { n: g }));
      if (!k) return;
      const key = `${i}/${item}`;
      const status = !(key in answers) ? "offen" : answers[key] ? "richtig" : "falsch";
      rows.push({ k, ex: i, n, status, wrong: wrong[key] });
    });
  });
  const by = (s) => rows.filter((r) => r.status === s);
  const right = by("richtig").length;
  const answered = right + by("falsch").length;
  const section = (s, title) => {
    const list = by(s);
    if (!list.length) return "";
    return `<section class="lu-res-sec lu-res-sec--${s}"><h3>${esc(title)} <small>${list.length}</small></h3>
      <ol>${list.map((r) => itemHtml(r.k, r, r.ex + 1, r.n + 1)).join("")}</ol></section>`;
  };

  document.querySelector(".lu-res")?.remove();
  const sheet = document.createElement("div");
  sheet.className = "lu-res";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-modal", "true");
  sheet.setAttribute("aria-label", t("lu.r.title", "My results"));
  sheet.innerHTML = `<div class="lu-res-card">
      <header class="lu-res-head">
        <div><h2>${esc(t("lu.r.title", "My results"))}</h2>
          <p>${name ? `<b>${esc(name)}</b> · ` : ""}${esc(t("lu.r.score", "{right} of {total} correct", { right, total: rows.length }))}</p>
          <p class="lu-res-meta"><span lang="${esc(classroom.lang)}">${esc(topic)}</span>${topic ? " · " : ""}${esc(new Date().toLocaleDateString(document.documentElement.lang || "en"))}</p></div>
        <span class="lu-res-btns">
          <button type="button" class="lu-btn lu-btn--main" data-lu-res-pdf>${esc(t("lu.r.pdf", "Save as PDF"))}</button>
          <button type="button" class="lu-btn" data-lu-res-x>${esc(t("lu.r.close", "Close"))}</button>
        </span>
      </header>
      <div class="lu-res-body">
        ${answered ? "" : `<p class="lu-res-empty">${esc(t("lu.r.none", "You haven't answered anything yet."))}</p>`}
        ${section("falsch", t("lu.r.wrong", "Not right yet"))}
        ${section("offen", t("lu.r.open", "Not answered"))}
        ${section("richtig", t("lu.r.right", "Correct"))}
      </div>
    </div>`;
  const close = () => { sheet.remove(); removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  sheet.querySelector("[data-lu-res-x]").addEventListener("click", close);
  // The phone's print dialog saves a PDF (Android "Save as PDF", iPhone "Share" → "Save to Files").
  // Nothing can be opened on paper: every "Why?" first.
  sheet.querySelector("[data-lu-res-pdf]").addEventListener("click", () => {
    sheet.querySelectorAll("details").forEach((d) => { d.open = true; });
    print();
  });
  sheet.addEventListener("click", (e) => { if (e.target === sheet) close(); });
  addEventListener("keydown", onKey);
  document.body.append(sheet);
  sheet.querySelector("[data-lu-res-x]").focus();
}
