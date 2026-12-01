// Writing board, the phone's side (the course's paths.phone?pin=…). Port of deutschacademy
// src/lib/schreibtafel/schueler.js (650d83ce, 23c01ab1, 166009dc, ffac0427 …).
// The learner's name (an animal at first), the task with its prompt chips and the book photo,
// one big field; "Hand in" hands the text in, the teacher's correction comes back as marks on
// the own text, "Rewrite" opens the next version; "Self-check" brings the text back with the
// course's checklist. The text is saved on every change, so a reload or a dead spot loses
// nothing. Protocol: protocol.js. UI strings: `st.*` in the app's public/i18n/*.json.
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { LIVE_JOIN_PATH } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import course from "virtual:icanspeak/app/course/schreibtafel.js";
import {
  channelName, cleanName, cleanText, korrekturZuText, makeId, markenAnwenden, PIN_RE, raumOfPresence, readKorrektur,
  readBild, readRaum, SEND_MS, TEXT_MAX, zaehle,
} from "./protocol.js";
import { createTiernamen } from "./tiernamen.js";

const { tierVonName, zufallsTier } = createTiernamen(course.animals);
const NAME_KEY = "da-lu-name"; // the name a phone already gave in live practice
const ID_KEY = "da-lu-id";
const TIER_KEY = "da-st-tier"; // the default animal name of a phone that gave no real name yet
const CAT_EN = { grammatik: "Grammar", ausdruck: "Expression", satzzeichen: "Punctuation", rechtschreibung: "Spelling" };
const LANG = { lang: course.lang, dir: "ltr" };

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(e.dataset, v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}
const MASK = "ph-no-capture rr-mask";
const maskAttrs = { "data-private": "", "data-sentry-mask": "" };

export function mountSchreiben(root) {
  const pin = new URLSearchParams(location.search).get("pin");
  if (!PIN_RE.test(pin ?? "")) { location.replace(withBase(LIVE_JOIN_PATH)); return; }
  let id = get(ID_KEY);
  if (!id) { id = makeId(); put(ID_KEY, id); }
  const KEY = `da-st:${pin}`;

  // selbst: the last "Self-check" this phone followed; selbstAn: the checklist is showing.
  let L = { runde: 0, v: 0, text: "", ab: false, versionen: {}, korr: null, prev: null, alt: null, selbst: 0, selbstAn: false };
  try { Object.assign(L, JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch {}
  // A phone joins at once with an animal name (kept across reloads); the learner can replace
  // it with the real name (upstream 166009dc).
  let tier = cleanName(get(TIER_KEY));
  if (!tier || !tierVonName(tier)) { tier = zufallsTier(); put(TIER_KEY, tier); }
  let name = cleanName(get(NAME_KEY)) || tier;
  let nameForm = false;
  let raum = null; // { aufgabe, runde, offen, selbst, bild }
  let ch = null;
  let subscribed = false;
  let detail = null; // the tapped mark
  // The teacher's photo of the book page: the room only names it (raum.bild); the picture itself
  // comes as one broadcast on request, and stays in memory (it is the teacher's, not ours to keep).
  let bildData = "", bildId = "", bildZoom = false, bildT = 0, bildTries = 0;
  function bildFragen() {
    clearTimeout(bildT);
    if (!raum?.bild || bildId === raum.bild || bildTries >= 8) return;
    bildTries += 1;
    if (ch && subscribed) ch.send({ type: "broadcast", event: "bildfrage", payload: { id: raum.bild } });
    bildT = setTimeout(bildFragen, 3500 + Math.random() * 1500);
  }
  const save = () => put(KEY, JSON.stringify(L));

  const area = h("textarea", {
    class: "stp-area ph-no-capture rr-mask", id: "stp-area", ...LANG, spellcheck: "false", autocorrect: "off", autocapitalize: "sentences",
    autocomplete: "off", enterkeyhint: "enter", maxlength: String(TEXT_MAX), "data-private": "", "data-sentry-mask": "", "aria-labelledby": "stp-field-l",
  });
  area.value = L.text;

  // ── Channel ────────────────────────────────────────────────────────────────────────────
  let sendT = 0, helloT = 0, retryT = 0, tries = 0;
  function payload() { return { id, name, runde: L.runde, v: L.v, text: L.text, ab: L.ab, k: L.korr?.c ?? "" }; }
  function sendNow() {
    clearTimeout(sendT);
    if (!ch || !subscribed || !name || !L.runde) return;
    ch.send({ type: "broadcast", event: "stand", payload: payload() });
  }
  const queue = () => { clearTimeout(sendT); sendT = setTimeout(sendNow, SEND_MS); };
  // On "hallo" every phone answers with its whole state, spread over a second so 30 phones do not burst.
  const answerLater = () => { clearTimeout(helloT); helloT = setTimeout(sendNow, 100 + Math.random() * 1100); };

  function setRaum(r) {
    if (!r) return;
    if (L.runde && r.runde < L.runde) return;
    if (r.runde > L.runde) {
      // A new task: this phone starts clean (the old texts stay with the teacher).
      L = { runde: r.runde, v: 0, text: "", ab: false, versionen: {}, korr: L.korr, prev: null, alt: null, selbst: 0, selbstAn: false };
      area.value = "";
      detail = null;
    }
    // "Self-check": a handed-in text opens again as the next version, with the checklist above
    // it; a phone still writing just gets the checklist.
    if (r.selbst > (L.selbst ?? 0)) {
      L.selbst = r.selbst;
      if (r.offen && L.text.trim()) {
        L.selbstAn = true;
        L.selbstHaken = {};
        if (L.ab) neueVersion();
      }
    }
    const same = raum && JSON.stringify([raum.aufgabe, raum.runde, raum.offen, raum.selbst, raum.bild]) === JSON.stringify([r.aufgabe, r.runde, r.offen, r.selbst, r.bild]);
    raum = r;
    if (!r.bild) { bildData = bildId = ""; bildZoom = false; clearTimeout(bildT); }
    else if (bildId !== r.bild) { bildData = ""; bildTries = 0; bildFragen(); }
    save();
    if (!same) draw(); // the same room announced again must not rebuild the page under a typing hand
    queue();
  }

  function connect() {
    clearTimeout(retryT);
    if (ch) { try { createBrowserSupabase().removeChannel(ch); } catch {} ch = null; }
    subscribed = false;
    const sb = createBrowserSupabase();
    const mine = (ch = sb.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: id } } }));
    ch.on("broadcast", { event: "hallo" }, ({ payload: p }) => { const r = readRaum(p); if (r) { setRaum(r); answerLater(); } });
    ch.on("broadcast", { event: "bild" }, ({ payload: p }) => {
      const b = readBild(p);
      if (!b || !raum || b.id !== raum.bild || b.id === bildId) return;
      bildData = b.data; bildId = b.id; clearTimeout(bildT); draw();
    });
    ch.on("broadcast", { event: "korrektur" }, ({ payload: p }) => onKorrektur(readKorrektur(p)));
    ch.on("presence", { event: "sync" }, () => { const r = raumOfPresence(ch.presenceState()); if (r) setRaum(r); });
    ch.subscribe(async (status) => {
      // A channel that connect() already replaced still reports CLOSED: ignoring it ends the
      // loop that rebuilt the page (and the text field) every few seconds on phones (650d83ce).
      if (ch !== mine) return;
      const war = subscribed;
      subscribed = status === "SUBSCRIBED";
      if (subscribed) {
        tries = 0;
        if (name) await ch.track({ role: "student", at: Date.now() });
        answerLater();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        // After a dead spot: rejoin spread over a few seconds, longer each time, so a whole
        // class coming back at once does not hit the join limit together.
        clearTimeout(retryT);
        tries += 1;
        retryT = setTimeout(connect, Math.min(15000, 1000 * tries + Math.random() * 3000));
      }
      if (subscribed !== war) draw();
    });
  }
  addEventListener("online", () => { if (!subscribed) connect(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && !subscribed) connect(); });

  function onKorrektur(k) {
    if (!k || k.an !== id || k.runde !== L.runde) return;
    // New praise: a short pop-up, not again for the same correction.
    if (k.lob && k.c !== L.korr?.c && k.lob !== L.korr?.lob) lobFeier(k.lob);
    const text = k.v === L.v ? L.text : L.versionen[k.v];
    if (typeof text !== "string") return;
    const z = korrekturZuText(k, text);
    if (z.art === "passt") {
      if (k.v === L.v) { L.korr = k; L.alt = null; }
      else { L.prev = { v: k.v, text, marken: z.marken, notiz: k.notiz, lob: k.lob }; L.korr = k; }
    } else {
      // Written on another text (older or edited since): kept apart, no marks on this one.
      L.alt = { notiz: k.notiz, lob: k.lob };
      L.korr = k;
    }
    detail = null;
    save();
    draw();
    sendNow();
  }

  /** The praise as a pop-up with a small, short burst of confetti (about one second). */
  function lobFeier(text) {
    document.querySelector(".stp-feier")?.remove();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const box = h("div", { class: "stp-feier", role: "status", "aria-live": "polite" },
      h("p", { class: "stp-feier-t", ...LANG }, text));
    if (!still) {
      const colors = ["#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6"];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
        const d = 70 + Math.random() * 70;
        box.append(h("i", { class: "stp-konf", style: `--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d - 30)}px;--r:${Math.round(Math.random() * 360)}deg;background:${colors[i % colors.length]};animation-delay:${Math.round(Math.random() * 80)}ms` }));
      }
    }
    document.body.append(box);
    navigator.vibrate?.(30);
    setTimeout(() => box.classList.add("is-weg"), 1500);
    setTimeout(() => box.remove(), 1900);
  }

  // ── Actions ────────────────────────────────────────────────────────────────────────────
  function abgeben() {
    if (!L.text.trim()) return;
    L.ab = true;
    L.selbstAn = false;
    L.versionen[L.v] = L.text;
    detail = null;
    save();
    sendNow();
    draw();
  }
  /** The handed-in text becomes an older version; the same text opens again for editing. */
  function neueVersion() {
    const z = korrekturZuText(L.korr, L.text);
    if (z.art === "passt" && L.korr.v === L.v) L.prev = { v: L.v, text: L.text, marken: z.marken, notiz: L.korr.notiz, lob: L.korr.lob };
    L.versionen[L.v] = L.text;
    L.v += 1;
    L.ab = false;
    detail = null;
  }
  function ueberarbeiten() {
    neueVersion();
    save();
    sendNow();
    draw();
    area.focus();
  }
  function zurueck() { L.ab = false; save(); sendNow(); draw(); area.focus(); }

  area.addEventListener("input", () => {
    L.text = cleanText(area.value);
    save();
    drawMeta();
    queue();
  });

  // The on-screen keyboard must not cover the field: the bar rides above it, the field scrolls into view.
  const vv = window.visualViewport;
  const kb = () => {
    const gap = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
    root.style.setProperty("--st-kb", `${Math.round(gap)}px`);
    document.documentElement.style.setProperty("--st-kb", `${Math.round(gap)}px`);
    if (gap > 80 && document.activeElement === area) setTimeout(() => area.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
  };
  vv?.addEventListener("resize", kb);
  vv?.addEventListener("scroll", kb);

  // ── View ───────────────────────────────────────────────────────────────────────────────
  const view = h("div", { class: "stp-view" });
  root.append(view);
  let metaEl, handBtn, nameInput;

  function rangeText(a) {
    if (!a.einheit || !(a.min || a.max)) return "";
    return a.min && a.max && a.min !== a.max ? `${a.min}–${a.max}` : String(a.min ?? a.max);
  }
  function drawMeta() {
    if (!metaEl || !raum) return;
    const a = raum.aufgabe;
    const n = zaehle(L.text, a.einheit ?? "woerter");
    const unit = (a.einheit ?? "woerter") === "saetze" ? t("st.n.saetze", "{n} sentences", { n }) : t("st.n.woerter", "{n} words", { n });
    const r = rangeText(a);
    const off = a.einheit && ((a.min && n < a.min) || (a.max && n > a.max));
    metaEl.replaceChildren(h("span", { class: off ? "is-off" : "" }, unit, r ? ` · ${t("st.of", "asked for: {range}", { range: r })}` : ""), h("span", {}, `${L.text.length}/${TEXT_MAX}`));
    if (handBtn) setWaiting(handBtn, L.text.trim() ? null : t("st.handin.empty", "Write a sentence first."), "#stp-area");
  }

  function textWithMarks(text, marken, onTap) {
    return h("div", { class: `stp-text ${MASK}`, ...LANG, ...maskAttrs }, ...markenAnwenden(text, marken).map((s) => {
      if (!s.marke) return s.text;
      return h("span", {
        class: `st-m st-m--${s.marke.kat}`, tabindex: "0", role: "button",
        onclick: () => onTap(s.marke), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTap(s.marke); } },
      }, s.text);
    }));
  }
  const detailBox = (m) => h("div", { class: `stp-detail stp-detail--${m.kat}`, role: "status" },
    h("b", {}, t(`st.cat.${m.kat}`, CAT_EN[m.kat])),
    m.fix ? h("p", {}, `${t("st.right", "Correct:")} `, h("b", LANG, m.fix)) : null,
    m.hinweis ? h("p", { lang: "en" }, m.hinweis) : null);
  const noteBlock = (notiz, lob) => (notiz || lob) ? h("div", { class: "stp-note" },
    lob ? h("p", { class: "stp-lob", ...LANG }, lob) : null,
    notiz ? [h("small", {}, t("st.note", "Note from your teacher")), h("p", LANG, notiz)] : null) : null;

  function draw() {
    handBtn = metaEl = null;
    if (nameForm) {
      // The field outlives a redraw (the dictionary arriving would otherwise wipe what is typed).
      const input = (nameInput ??= h("input", { class: "st-in", id: "stp-name", type: "text", maxlength: "24", autocomplete: "nickname", enterkeyhint: "go", value: name === tier ? "" : name }));
      input.setAttribute("aria-label", t("st.name.label", "Your name"));
      const go = h("button", { type: "submit", class: "st-btn st-btn--main" }, t("st.name.go", "Continue"));
      const check = () => setWaiting(go, input.value.trim() ? null : t("st.name.first", "Write your name first."), "#stp-name");
      input.oninput = check;
      view.replaceChildren(h("form", { class: "stp-name", onsubmit: (e) => {
        e.preventDefault();
        const n = cleanName(input.value);
        if (!n) return;
        name = n; put(NAME_KEY, n); nameForm = false; nameInput = null; draw();
        sendNow();
      } },
        h("h1", { class: "lq-title" }, t("st.title", "Writing board")),
        h("p", {}, t("st.name.lead", "What's your name? Your teacher sees it.")),
        h("label", { for: "stp-name" }, t("st.name.label", "Your name")), input, go,
        h("button", { type: "button", class: "st-btn", onclick: () => { nameForm = false; nameInput = null; draw(); } }, t("st.name.cancel", "Cancel"))));
      check();
      input.focus();
      return;
    }
    // Who the teacher sees, with a way to put the real name instead of the animal.
    const tv = tierVonName(name);
    const wer = h("p", { class: "stp-who" },
      h("span", {}, t("st.name.you", "You are:"), " ", h("b", { class: MASK, ...maskAttrs, ...(tv ? LANG : {}) }, tv ? `${tv.emoji} ${name}` : name)),
      h("button", { type: "button", class: "stp-who-btn", onclick: () => { nameForm = true; draw(); } }, tv ? t("st.name.real", "Enter your real name") : t("st.name.change", "Change name")));
    if (!raum) {
      view.replaceChildren(h("h1", { class: "lq-title" }, t("st.title", "Writing board")), wer, h("p", { class: "stp-state", role: "status" }, subscribed ? t("st.wait", "Waiting for your teacher …") : t("st.connecting", "Connecting …")));
      return;
    }
    const a = raum.aufgabe;
    const gesperrt = !raum.offen;
    const parts = [wer];
    parts.push(a.frei
      ? h("div", { class: "stp-task" }, h("small", {}, t("st.free", "Free writing")), h("p", {}, t("st.free.prompt", "Write whatever you like.")), a.text ? h("p", {}, t("st.free.topic", "Topic:"), " ", h("span", LANG, a.text)) : null)
      : h("div", { class: "stp-task" }, h("small", {}, t("st.task", "Task")), h("p", LANG, a.text)));
    if (raum.bild) {
      parts.push(bildData
        ? h("button", { type: "button", class: "stp-foto", "aria-label": t("st.foto.zoom", "Enlarge the photo from the book"), onclick: () => { bildZoom = true; draw(); } },
          h("img", { src: bildData, alt: t("st.foto", "Photo from the book") }))
        : h("p", { class: "stp-state", role: "status" }, t("st.foto.lade", "Loading the photo from the book …")));
    }
    if (bildZoom && bildData) {
      parts.push(h("div", { class: "stp-zoom", role: "dialog", "aria-modal": "true", "aria-label": t("st.foto", "Photo from the book"), onclick: () => { bildZoom = false; draw(); } },
        h("img", { src: bildData, alt: "" }),
        h("button", { type: "button", class: "stp-zoom-x", "aria-label": t("st.foto.close", "Close") }, "×")));
    }
    if (!subscribed) parts.push(h("p", { class: "stp-state stp-state--lock", role: "status" }, t("st.offline", "No connection. Your text stays saved on your phone.")));

    if (L.ab) {
      const z = korrekturZuText(L.korr, L.text);
      if (z.art === "passt" && L.korr.v === L.v) {
        parts.push(h("p", { class: "stp-state stp-state--ok", role: "status" }, t("st.back.title", "Your teacher has corrected your text.")));
        parts.push(noteBlock(L.korr.notiz, L.korr.lob));
        parts.push(textWithMarks(L.text, z.marken, (m) => { detail = m; draw(); }));
        if (z.marken.length) parts.push(h("p", { class: "st-small" }, t("st.tapmark", "Tap a mark to see what is meant.")));
        if (detail) parts.push(detailBox(detail));
        parts.push(h("div", { class: "stp-bar" }, gesperrt ? h("p", { class: "st-small" }, t("st.locked", "Your teacher has closed the writing.")) : h("button", { type: "button", class: "st-btn st-btn--main", onclick: ueberarbeiten }, t("st.rewrite", "Rewrite"))));
      } else {
        parts.push(h("p", { class: "stp-state", role: "status" }, t("st.handed", "Handed in. Your teacher is looking at your text.")));
        if (L.alt) parts.push(noteBlock(L.alt.notiz, L.alt.lob));
        parts.push(h("div", { class: `stp-text ${MASK}`, ...LANG, ...maskAttrs }, L.text));
        parts.push(h("div", { class: "stp-bar" }, gesperrt ? h("p", { class: "st-small" }, t("st.locked", "Your teacher has closed the writing.")) : h("button", { type: "button", class: "st-btn", onclick: zurueck }, t("st.change", "Change it after all"))));
      }
    } else {
      if (L.prev) {
        parts.push(h("details", { class: "stp-old", open: "" }, h("summary", {}, t("st.old", "Your text with marks")),
          noteBlock(L.prev.notiz, L.prev.lob),
          textWithMarks(L.prev.text, L.prev.marken, (m) => { detail = m; draw(); }),
          detail ? detailBox(detail) : null));
      }
      if (L.alt) parts.push(noteBlock(L.alt.notiz, L.alt.lob));
      if (gesperrt) parts.push(h("p", { class: "stp-state stp-state--lock", role: "status" }, t("st.locked", "Your teacher has closed the writing.")));
      if (a.hilfen.length && !gesperrt) {
        parts.push(h("div", { class: "stp-chips", ...LANG, role: "group", "aria-label": t("st.help", "Prompts: tap to insert") },
          ...a.hilfen.map((x) => h("button", { type: "button", class: "stp-chip", onpointerdown: (e) => e.preventDefault(), onclick: () => insert(x) }, x))));
      }
      if (L.selbstAn && !gesperrt) parts.push(selbstBox());
      parts.push(h("label", { id: "stp-field-l", for: "stp-area", class: "st-small" }, t("st.field", "Your text")));
      area.readOnly = gesperrt;
      parts.push(area);
      if (!gesperrt && course.keys.length) parts.push(h("div", { class: "stp-keys", role: "group", "aria-label": t("st.keys", "Special letters") },
        ...course.keys.map((k) => h("button", { type: "button", class: "stp-key", tabindex: "-1", ...LANG, onpointerdown: (e) => e.preventDefault(), onclick: () => insert(k, false) }, k))));
      metaEl = h("div", { class: "stp-meta", "aria-live": "off" });
      parts.push(metaEl);
      handBtn = h("button", { type: "button", class: "st-btn st-btn--main", onclick: abgeben }, L.selbstAn ? t("st.selbst.done", "Done checking") : t("st.handin", "Hand in"));
      if (!gesperrt) parts.push(h("div", { class: "stp-bar" }, handBtn));
    }
    // Rebuilding moves the field: keep focus and caret, or the next keystrokes would go nowhere.
    const had = document.activeElement === area;
    const sel = [area.selectionStart, area.selectionEnd];
    view.replaceChildren(...parts);
    if (had && area.isConnected && !area.readOnly) { area.focus({ preventScroll: true }); try { area.setSelectionRange(...sel); } catch {} }
    drawMeta();
  }

  // The self-check list (the course's `selbst`): no hints on the text, only what to look at.
  // The ticks are for the learner alone (kept on the phone, never sent).
  function selbstBox() {
    const done = (L.selbstHaken ??= {});
    return h("div", { class: "stp-selbst", role: "group", "aria-labelledby": "stp-selbst-h" },
      h("b", { id: "stp-selbst-h" }, t("st.selbst.title", "Check your text yourself")),
      h("p", {}, t("st.selbst.lead", "Read it again slowly. Check:")),
      h("ul", {}, ...course.selbst.map(([k, en]) => {
        const box = h("input", { type: "checkbox", id: `stp-s-${k}`, onchange: (e) => { done[k] = e.target.checked; save(); } });
        box.checked = !!done[k];
        return h("li", {}, box, h("label", { for: `stp-s-${k}` }, t(`st.selbst.${k}`, en)));
      })));
  }

  function insert(s, spaced = true) {
    if (area.readOnly) return;
    const a = area.selectionStart ?? area.value.length, b = area.selectionEnd ?? a;
    const before = area.value.slice(0, a), after = area.value.slice(b);
    const pre = spaced && before && !/[\s(„«¿¡"]$/.test(before) ? " " : "";
    const add = pre + s + (spaced && !/^[\s.,!?]/.test(after) ? " " : "");
    area.value = (before + add + after).slice(0, TEXT_MAX);
    const pos = Math.min(TEXT_MAX, before.length + add.length);
    area.focus({ preventScroll: true });
    area.setSelectionRange(pos, pos);
    area.dispatchEvent(new Event("input", { bubbles: true }));
  }

  addEventListener("pagehide", () => { save(); sendNow(); });
  onUiText(() => draw());
  draw();
  connect();
}
