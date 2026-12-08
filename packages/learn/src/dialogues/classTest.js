// Class test for the dialogues (port of deutschacademy src/lib/textanalyse/klassentest.js, the
// part the dialogues use): the teacher shows a QR code and a PIN, every phone gets the same
// shuffled dialogue in the Gaps mode and fills the gaps without feedback; the board shows per
// person and gap right/wrong. At the end (button or time up) the phones see their score and the
// answers, if the teacher wants that.
//
// Like Live practice only a Supabase Realtime channel (dlg:<PIN>): no table, nothing stored.
// The look comes from live-uebung.css (lu-*). Offline (the backend stand-in) the channel never
// connects: the panel shows the code and nobody arrives.
//
//   Teacher:  const kt = openClassTest(ctx); kt.show(); kt.update()  (dialogue changed)
//   Phone:    const s = joinClassTest(pin, ctx); s.send(answers, done)
//
// The reading analysis (components/ReadingAnalysis.astro, port-textanalyse) uses it too, like
// upstream: ctx.channel "ta" (own room, channel ta:<PIN>), info().note / info().legend for its
// own texts, and answers as { r, b } where b = evidence found (true/false/null, shown as B).
import QRCode from "qrcode";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { makeId, makePin } from "@icanspeak/core/live/protocol.js";
import { setWaiting } from "@icanspeak/ui/notReady.js";
import "@icanspeak/ui/styles/live-uebung.css";
import "./classTest.css";

export const PIN_RE = /^[1-9][0-9]{5}$/;
const channel = (pin, kind = "dlg") => `${kind}:${pin}`;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cleanName = (raw) => String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
export function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
const MINUTES = [0, 5, 10, 15, 20];
const ROOM_KEY = "isi-dlg-room";
const ROOM_MS = 4 * 60 * 60 * 1000;

function keptPin() {
  try {
    const r = JSON.parse(localStorage.getItem(ROOM_KEY) ?? "null");
    if (r && PIN_RE.test(r.pin) && Date.now() - r.at < ROOM_MS) return r.pin;
  } catch {}
  return null;
}

/** A test state from someone else's message → clean. */
export function testOf(raw) {
  const x = raw && typeof raw === "object" ? raw : {};
  return {
    run: typeof x.run === "string" ? x.run : "",
    on: x.on === true,
    over: x.over === true,
    min: MINUTES.includes(x.min) ? x.min : 0,
    endsAt: Number.isFinite(x.endsAt) ? x.endsAt : null,
    show: x.show !== false,
  };
}
const evidenceFlag = (b) => (b === true ? true : b === false ? false : null);
const answersOf = (raw, n) => (Array.isArray(raw) ? raw.slice(0, n).map((a) => (a && typeof a === "object" ? { r: a.r === true, b: evidenceFlag(a.b) } : null)) : []);

// ------------------------------------------------------------------------------- Teacher ----
/**
 * @param {{ info: () => { topic: string, level: string, title: string, questions: string[], extra?: object,
 *                          note?: string, legend?: string },
 *           link: (pin: string) => string, channel?: string }} ctx
 */
export function openClassTest(ctx) {
  let open = null;
  return {
    show() { (open ??= room()).then((r) => r.show()); },
    update() { open?.then((r) => r.update()); },
  };

  async function room() {
    const pin = keptPin() ?? makePin();
    try { localStorage.setItem(ROOM_KEY, JSON.stringify({ pin, at: Date.now() })); } catch {}
    let test = { run: makeId(), on: false, over: false, min: 10, endsAt: null, show: true };
    const people = new Map(); // id → { name, a: [], done, at }
    let online = new Set();
    const linkOf = () => location.origin + ctx.link(pin);

    const panel = document.createElement("div");
    panel.className = "lu-panel dlg-kt";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", t("dlg.classTest", "Class test"));
    panel.innerHTML = `
      <header class="lu-head">
        <span class="lu-live" data-kt-live aria-hidden="true"></span>
        <div class="lu-head-t"><b>${esc(t("dlg.classTest", "Class test"))}</b><span data-kt-title></span></div>
        <span class="lu-htimer" data-kt-clock hidden></span>
        <button type="button" class="lu-btn lu-btn--main" data-kt-start>${esc(t("dlg.kt.start", "Start test"))}</button>
        <button type="button" class="lu-btn lu-btn--end" data-kt-end hidden>${esc(t("dlg.kt.end", "End test"))}</button>
        <button type="button" class="lu-btn" data-kt-new hidden>${esc(t("dlg.kt.new", "New test"))}</button>
        <button type="button" class="lu-x" data-kt-close aria-label="${esc(t("dlg.kt.collapse", "Collapse"))}" title="${esc(t("dlg.kt.collapse", "Collapse"))}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      </header>
      <div class="lu-body">
        <aside class="lu-join">
          <div class="lu-qr" data-kt-qr aria-hidden="true"></div>
          <p class="lu-join-how">${esc(t("dlg.kt.how", "On a phone: scan the code. On a computer: open the link."))}</p>
          <p class="lu-url" data-kt-url></p>
          <div class="lu-copyrow"><button type="button" class="lu-btn" data-kt-copy>${esc(t("dlg.kt.copy", "Copy link"))}</button></div>
          <p class="lu-pin"><span>PIN</span> <b>${pin.slice(0, 3)} ${pin.slice(3)}</b></p>
        </aside>
        <section class="lu-board" aria-live="polite">
          <p class="lu-count" data-kt-count></p>
          <section class="lu-test is-on" data-kt-settings>
            <div class="lu-test-head"><span class="lu-pick-step" aria-hidden="true">1</span><span class="lu-pick-h"><b>${esc(t("dlg.kt.settings", "Settings"))}</b><span>${esc(t("dlg.kt.settingsHint", "They apply once you start."))}</span></span></div>
            <div class="lu-test-body">
              <div class="lu-test-min" role="radiogroup" aria-label="${esc(t("dlg.kt.time", "Time"))}" data-kt-min></div>
              <label class="dlg-kt-check"><input type="checkbox" data-kt-show checked /> ${esc(t("dlg.kt.showEnd", "Show the score and the answers on the phones at the end"))}</label>
              <p class="dlg-kt-hint" data-kt-note></p>
            </div>
          </section>
          <div class="lu-table-wrap" data-kt-board></div>
        </section>
      </div>`;
    document.body.append(panel);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "lu-chip";
    chip.hidden = true;
    chip.innerHTML = `<span class="lu-live" aria-hidden="true"></span> ${esc(t("dlg.classTest", "Class test"))}`;
    document.body.append(chip);
    const $ = (s) => panel.querySelector(s);

    function head() {
      const i = ctx.info();
      $("[data-kt-title]").textContent = `${i.level} · ${i.title}`;
      $("[data-kt-note]").textContent = i.note ?? t("dlg.kt.note", "Every phone gets exactly this dialogue (same names and lines) in the Gaps mode. They see the answers only after the end.");
      const link = linkOf();
      $("[data-kt-url]").innerHTML = esc(link.replace(/^https?:\/\//, "")).replace("?", "<wbr>?");
      QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then((svg) => { $("[data-kt-qr]").innerHTML = svg; }).catch(() => {});
    }
    function settings() {
      $("[data-kt-settings]").hidden = test.on || test.over;
      $("[data-kt-min]").innerHTML = MINUTES.map((m) => `<button type="button" class="lu-test-m" role="radio" aria-checked="${m === test.min}" data-m="${m}">${esc(m ? t("dlg.kt.min", "{m} min", { m }) : t("dlg.kt.noTime", "No time limit"))}</button>`).join("");
      $("[data-kt-start]").hidden = test.on || test.over;
      $("[data-kt-end]").hidden = !test.on;
      $("[data-kt-new]").hidden = !test.over;
      $("[data-kt-live]").classList.toggle("lu-live--wait", !test.on);
      setWaiting($("[data-kt-start]"), people.size || online.size ? "" : t("dlg.kt.nobodyYet", "Nobody is here yet. The class scans the code first."));
    }
    $("[data-kt-min]").addEventListener("click", (e) => {
      const b = e.target.closest("[data-m]");
      if (!b) return;
      test.min = Number(b.dataset.m);
      settings();
      send();
    });
    $("[data-kt-show]").addEventListener("change", (e) => { test.show = e.target.checked; send(); });

    function board() {
      const i = ctx.info();
      const n = i.questions.length;
      const rows = [...people.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
      const submitted = rows.filter(([, p]) => p.done).length;
      $("[data-kt-count]").textContent = rows.length
        ? (test.on || test.over
          ? t("dlg.kt.countRun", "{n} in the room · {k} submitted", { n: rows.length, k: submitted })
          : t("dlg.kt.countWait", "{n} in the room · waiting for the start", { n: rows.length }))
        : t("dlg.kt.empty", "Nobody here yet. Scan the code or open the link.");
      if (!rows.length) { $("[data-kt-board]").innerHTML = ""; return; }
      const right = t("dlg.kt.right", "correct"), wrong = t("dlg.kt.wrong", "wrong");
      const headRow = i.questions.map((f, k) => `<th scope="col" title="${esc(f)}">${k + 1}</th>`).join("");
      const body = rows.map(([id, p]) => {
        const cells = Array.from({ length: n }, (_, k) => {
          const a = p.a[k];
          if (!a) return `<td class="lu-cell lu-cell--leer"><span class="lu-cell-n">·</span></td>`;
          const visible = test.on || test.over;
          const ev = a.b === true ? "<sup>B</sup>" : "";
          return `<td class="lu-cell ${a.r ? "lu-cell--gut" : "lu-cell--schwach"}" title="${esc(a.r ? right : wrong)}"><span class="lu-cell-n">${visible ? (a.r ? "✓" : "✗") : "·"}${ev}</span></td>`;
        }).join("");
        const r = p.a.filter((a) => a?.r).length;
        return `<tr class="${online.has(id) ? "" : "dlg-kt-gone"}"><th scope="row">${esc(p.name)}${p.done ? ` <small class="lu-ab">✓ ${esc(t("dlg.kt.submitted", "submitted"))}</small>` : ""}</th>${cells}<td class="lu-sum"><b>${r}</b>/${n}</td></tr>`;
      }).join("");
      const rate = Array.from({ length: n }, (_, k) => {
        const there = rows.map(([, p]) => p.a[k]).filter(Boolean);
        if (!there.length) return `<td class="lu-cell lu-cell--leer"></td>`;
        const pr = Math.round((there.filter((a) => a.r).length / there.length) * 100);
        return `<td class="lu-cell ${pr >= 80 ? "lu-cell--gut" : pr >= 50 ? "lu-cell--mittel" : "lu-cell--schwach"}"><span class="lu-cell-n">${pr} %</span></td>`;
      }).join("");
      $("[data-kt-board]").innerHTML = `<table class="lu-table"><thead><tr><th scope="col">${esc(t("dlg.kt.name", "Name"))}</th>${headRow}<th scope="col">${esc(t("dlg.kt.points", "Points"))}</th></tr></thead>
        <tbody>${body}</tbody><tfoot><tr><th scope="row">${esc(t("dlg.kt.correct", "Correct"))}</th>${rate}<td></td></tr></tfoot></table>
        <p class="lu-legend">${esc(i.legend ?? t("dlg.kt.legend", "Columns = gaps (point at a number to see the line). The last row shows which gap the class finds hardest: good for going over it together."))}</p>`;
    }

    // ---- channel -----------------------------------------------------------------------
    const supabase = createBrowserSupabase();
    const ch = supabase.channel(channel(pin, ctx.channel), { config: { broadcast: { self: false }, presence: { key: "host" } } });
    const hostState = () => { const i = ctx.info(); return { ...(i.extra ?? {}), topic: i.topic, level: i.level, title: i.title, test, at: Date.now() }; };
    const send = () => { ch.track(hostState())?.catch?.(() => {}); ch.send({ type: "broadcast", event: "hello", payload: hostState() })?.catch?.(() => {}); };
    ch.on("broadcast", { event: "state" }, ({ payload: p }) => {
      if (!p || typeof p.id !== "string" || p.run !== test.run) return;
      people.set(p.id, { name: cleanName(p.name) || "?", a: answersOf(p.a, ctx.info().questions.length), done: p.done === true, at: Date.now() });
      board();
      settings();
      if (test.on && online.size && [...online].every((id) => people.get(id)?.done)) finish();
    });
    ch.on("presence", { event: "sync" }, () => {
      online = new Set(Object.keys(ch.presenceState()).filter((k) => k !== "host"));
      for (const id of online) {
        const pr = ch.presenceState()[id]?.[0];
        if (!people.has(id) && pr?.name) people.set(id, { name: cleanName(pr.name), a: [], done: false, at: Date.now() });
      }
      board();
      settings();
    });
    ch.subscribe((status) => { if (status === "SUBSCRIBED") send(); });

    // ---- flow --------------------------------------------------------------------------
    let timer = null;
    function tick() {
      const el = $("[data-kt-clock]");
      el.hidden = !(test.on && test.endsAt);
      if (!test.on || !test.endsAt) return;
      const rest = test.endsAt - Date.now();
      el.textContent = `⏱ ${clock(rest)}`;
      chip.innerHTML = `<span class="lu-live" aria-hidden="true"></span> ${esc(t("dlg.classTest", "Class test"))} · ${clock(rest)}`;
      if (rest <= 0) finish();
    }
    function start() {
      if (test.on) return;
      test = { ...test, on: true, over: false, endsAt: test.min ? Date.now() + test.min * 60000 : null };
      for (const p of people.values()) { p.a = []; p.done = false; }
      send();
      settings();
      board();
      clearInterval(timer);
      timer = setInterval(tick, 1000);
      tick();
    }
    function finish() {
      if (!test.on) return;
      test = { ...test, on: false, over: true };
      clearInterval(timer);
      tick();
      send();
      ch.send({ type: "broadcast", event: "end", payload: hostState() })?.catch?.(() => {});
      settings();
      board();
      chip.innerHTML = `<span class="lu-live lu-live--wait" aria-hidden="true"></span> ${esc(t("dlg.kt.chipResult", "Class test · result"))}`;
    }
    const fresh = () => {
      test = { run: makeId(), on: false, over: false, min: test.min, endsAt: null, show: test.show };
      for (const p of people.values()) { p.a = []; p.done = false; }
    };
    $("[data-kt-start]").addEventListener("click", (e) => { if (e.currentTarget.getAttribute("aria-disabled") !== "true") start(); });
    $("[data-kt-end]").addEventListener("click", finish);
    $("[data-kt-new]").addEventListener("click", () => { fresh(); send(); settings(); board(); });
    $("[data-kt-copy]").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(linkOf());
        btn.textContent = `✓ ${t("dlg.kt.copied", "Copied")}`;
        setTimeout(() => (btn.textContent = t("dlg.kt.copy", "Copy link")), 1600);
      } catch { setWaiting(btn, t("dlg.kt.copyFail", "Copying doesn't work here. Take the link under the code.")); }
    });
    $("[data-kt-close]").addEventListener("click", () => { panel.hidden = true; chip.hidden = false; });
    chip.addEventListener("click", () => { panel.hidden = false; chip.hidden = true; });
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { panel.hidden = true; chip.hidden = false; } });

    head();
    settings();
    board();
    return {
      show() { panel.hidden = false; chip.hidden = true; },
      // Another dialogue chosen: before the start the phones follow, during the test they don't.
      update() {
        if (test.on) return;
        head();
        if (test.over) { fresh(); settings(); }
        board();
        send();
      },
    };
  }
}

// --------------------------------------------------------------------------------- Phone ----
/**
 * @param {string} pin
 * @param {{ heading: string, differs: (h: object) => boolean, follow: (h: object) => void, onName?: (name: string) => void, channel?: string,
 *           onHost: (h: object) => void, onStart: (h: object) => void, onEnd: (h: object) => void }} ctx
 */
export function joinClassTest(pin, ctx) {
  const ID_KEY = `isi-dlg-id:${pin}`;
  let id = null, name = "";
  try { const m = JSON.parse(sessionStorage.getItem(ID_KEY) ?? "null"); if (m?.id) { id = m.id; name = m.name || ""; } } catch {}
  id ??= makeId();
  let run = "", last = { a: [], done: false }, ch = null, started = "";
  const remember = () => { try { sessionStorage.setItem(ID_KEY, JSON.stringify({ id, name })); } catch {} };

  function askName() {
    return new Promise((resolve) => {
      const sheet = document.createElement("div");
      sheet.className = "lu-ask";
      sheet.innerHTML = `<form class="lu-ask-card" novalidate>
          <p class="lu-ask-eyebrow"><span class="lu-live" aria-hidden="true"></span> ${esc(t("dlg.classTest", "Class test"))}</p>
          <h2>${esc(ctx.heading)}</h2>
          <label for="dlg-kt-name">${esc(t("dlg.kt.askName", "What's your name?"))}</label>
          <input id="dlg-kt-name" autocomplete="given-name" maxlength="24" value="${esc(name)}" />
          <p class="lu-ask-note">${esc(t("dlg.kt.nameNote", "Your name appears on the board with your answers. It doesn't have to be your real name. Nothing is stored on our servers."))}</p>
          <button type="submit" class="lu-btn lu-btn--main" data-kt-go>${esc(t("dlg.kt.join", "Join"))}</button>
        </form>`;
      document.body.append(sheet);
      const inp = sheet.querySelector("input");
      const go = sheet.querySelector("[data-kt-go]");
      const check = () => setWaiting(go, cleanName(inp.value) ? "" : t("dlg.kt.nameFirst", "Write your name first."), "#dlg-kt-name");
      inp.addEventListener("input", check);
      check();
      sheet.querySelector("form").addEventListener("submit", (e) => {
        e.preventDefault();
        const n = cleanName(inp.value);
        if (!n) return;
        sheet.remove();
        resolve(n);
      });
      setTimeout(() => inp.focus(), 50);
    });
  }

  function state() {
    if (!ch || !run) return;
    ch.send({ type: "broadcast", event: "state", payload: { id, name, run, a: last.a, done: last.done } })?.catch?.(() => {});
  }
  function host(h) {
    if (!h || typeof h !== "object") return;
    const test = testOf(h.test);
    // Before the start the phone follows the teacher's dialogue.
    if (!test.on && !test.over && typeof h.topic === "string" && typeof h.level === "string" && ctx.differs(h)) {
      ctx.follow(h);
      return;
    }
    if (test.run !== run) { run = test.run; last = { a: [], done: false }; started = ""; }
    ctx.onHost({ ...h, test });
    if (test.on && started !== run) { started = run; ctx.onStart({ ...h, test }); }
    if (test.over) ctx.onEnd({ ...h, test });
    state();
  }

  (async () => {
    if (!name) { name = await askName(); remember(); }
    ctx.onName?.(name);
    const supabase = createBrowserSupabase();
    ch = supabase.channel(channel(pin, ctx.channel), { config: { broadcast: { self: false }, presence: { key: id } } });
    ch.on("broadcast", { event: "hello" }, ({ payload }) => host(payload));
    ch.on("broadcast", { event: "end" }, ({ payload }) => host(payload));
    ch.on("presence", { event: "sync" }, () => host(ch.presenceState().host?.[0]));
    ch.subscribe(async (status) => { if (status === "SUBSCRIBED") await ch.track({ name }); });
  })();

  return {
    get name() { return name; },
    /** @param {Array<boolean | { r: boolean, b?: boolean | null } | null>} answers  per question: right, wrong or not yet (with evidence) */
    send(answers, done) {
      last = { a: answers.map((a) => (a == null ? null : typeof a === "object" ? { r: a.r === true, b: evidenceFlag(a.b) } : { r: a === true })), done: !!done };
      state();
    },
  };
}
