// Live Connect (port of deutschacademy src/lib/verbinden/live.js, 1841545b/7809d8f7): the class
// draws the lines of one pack on their phones while the teacher watches a board. Like Live
// practice it is a Supabase Realtime channel and nothing else: no table, no account, nothing
// stored. Self-reported, so it shows who is where.
//
//   Teacher  the game page → "Live with the class" (header of the round): PIN, a board with one
//            row per phone and one cell per round (lines right / pairs). The QR code stays hidden
//            until "Show QR code".
//   Phone    <game page>?pack=…&seed=…&live=<PIN>: the same rounds (same seed), asks for a name,
//            reports after every "Check".
//
// Channel `lv:<pin>`. Phones broadcast "stand" { id, name, runde, richtig, gesamt, fertig,
// versuche }; the teacher broadcasts "hallo" (a reloaded teacher tab asks everyone to resend)
// and "ende". The PIN is kept in sessionStorage so a reload keeps the room.
//
// The course sites run the offline stand-in for Supabase (src/lib/backend.js) until Edgar turns
// realtime on: the channel then reports CHANNEL_ERROR, and the board says that live is not
// available yet instead of waiting for phones that can never arrive.
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { cleanName, makeId, makePin } from "@icanspeak/core/live/protocol.js";

const PIN_RE = /^[1-9][0-9]{5}$/;
const channelOf = (pin) => `lv:${pin}`;
const PIN_KEY = "isk-vb-live-pin";
const NAME_KEY = "isk-vb-live-name";
const ID_KEY = "isk-vb-live-id";

/** Right share of a round → the cell's colour band (as Live practice). */
const band = (right, total) => {
  if (!total) return "leer";
  const q = right / total;
  return q >= 0.8 ? "gut" : q >= 0.5 ? "mittel" : "schwach";
};

const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
};
const store = (kind, key, val) => {
  try {
    const s = kind === "s" ? sessionStorage : localStorage;
    if (val === undefined) return s.getItem(key);
    if (val === null) s.removeItem(key);
    else s.setItem(key, val);
  } catch {}
  return null;
};
const showPin = (pin) => `${pin.slice(0, 3)} ${pin.slice(3)}`;

/**
 * @param root    the page's #vb element
 * @param opts    params(): { pack, niveau, thema, seed } of the round on screen; runden: rounds per pack;
 *                t: UI text; seite: the absolute URL of the game page; qr(text) → Promise<svg string> (optional,
 *                the course page hands in the qrcode library)
 * @returns       { melde(stand) } — a no-op unless this page is a phone in a live room
 */
export function mountLive(root, { params, runden, t, seite, qr }) {
  const livePin = new URLSearchParams(location.search).get("live");
  if (PIN_RE.test(livePin ?? "")) return mountPhone(livePin, { t });
  mountHost(root, { params, runden, t, seite, qr });
  return { melde() {} };
}

/* ------------------------------------------------------------------ phone -- */

function mountPhone(pin, { t }) {
  const id = store("l", ID_KEY) || makeId();
  store("l", ID_KEY, id);
  let name = cleanName(store("l", NAME_KEY) ?? "");
  const staende = {}; // runde → last payload, resent when a teacher tab says hallo
  let ch = null;
  let joined = false;

  const bar = h("div", { class: "vl-bar", role: "status" });
  const paintBar = () => {
    bar.textContent = "";
    bar.append(h("span", { class: "vl-dot", "aria-hidden": "true" }), h("span", {}, t("vb.lv.dabei", "Live with the class"), name ? ` · ${name}` : ""));
  };

  const send = (payload) => ch?.send({ type: "broadcast", event: "stand", payload: { id, name, ...payload } }).catch(() => {});
  const join = () => {
    const supabase = createBrowserSupabase();
    ch = supabase.channel(channelOf(pin), { config: { broadcast: { self: false }, presence: { key: id } } });
    ch.on("broadcast", { event: "hallo" }, () => {
      for (const s of Object.values(staende)) send(s);
    });
    ch.on("broadcast", { event: "ende" }, () => {
      bar.classList.add("is-ende");
      bar.textContent = t("vb.lv.ende", "The teacher has ended live mode.");
    });
    ch.subscribe(async (status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        bar.classList.add("is-ende");
        bar.textContent = t("vb.lv.offline", "Live mode is not available on this site yet. You can still play on your own.");
        return;
      }
      if (status !== "SUBSCRIBED") return;
      joined = true;
      await ch.track({ name });
      for (const s of Object.values(staende)) send(s);
    });
  };

  const start = () => {
    document.body.prepend(bar);
    paintBar();
    join();
  };

  if (name) start();
  else {
    const input = h("input", { type: "text", maxlength: "24", autocomplete: "nickname", "aria-label": t("vb.lv.name", "Your name") });
    const go = () => {
      name = cleanName(input.value);
      if (!name) {
        input.focus();
        return;
      }
      store("l", NAME_KEY, name);
      card.remove();
      start();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") go();
    });
    const card = h("div", { class: "vl-name", role: "dialog", "aria-modal": "true", "aria-label": t("vb.lv.name", "Your name") },
      h("div", { class: "vl-name-box" },
        h("b", {}, t("vb.lv.willkommen", "You're live with your class")),
        h("label", {}, t("vb.lv.name", "Your name"), input),
        h("button", { type: "button", class: "vb-btn vb-btn--primary", onclick: go }, t("vb.lv.los", "Let's go"))));
    document.body.append(card);
    input.focus();
  }

  return {
    melde(stand) {
      staende[stand.runde] = stand;
      if (joined) send(stand);
    },
  };
}

/* ------------------------------------------------------------------- host -- */

function mountHost(root, { params, runden, t, seite, qr }) {
  const toggle = root.querySelector("[data-live-an]");
  const box = root.querySelector("[data-livebox]");
  if (!toggle || !box) return;

  let pin = null;
  let ch = null;
  let qrOpen = false;
  let offline = false;
  const phones = new Map(); // id → { name, runden: { n: { richtig, gesamt, fertig } } }
  let online = new Set();

  const linkFor = () => {
    const p = params();
    const q = new URLSearchParams();
    if (p.pack) q.set("pack", p.pack);
    if (p.niveau) q.set("niveau", p.niveau);
    if (p.thema) q.set("thema", p.thema);
    if (p.seed) q.set("seed", p.seed);
    q.set("live", pin);
    return `${seite}?${q}`;
  };

  function paint() {
    box.textContent = "";
    if (!pin) {
      box.hidden = true;
      toggle.setAttribute("aria-pressed", "false");
      return;
    }
    box.hidden = false;
    toggle.setAttribute("aria-pressed", "true");
    const link = linkFor();
    const qrEl = h("div", { class: "vl-qr", "aria-hidden": "true" });
    if (qrOpen && qr) qr(link).then((svg) => { qrEl.innerHTML = svg; }).catch(() => {}); // generated by the qrcode library from our own link
    const rows = [...phones.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
    const total = (r) => Object.values(r.runden).reduce((n, c) => ({ richtig: n.richtig + c.richtig, gesamt: n.gesamt + c.gesamt }), { richtig: 0, gesamt: 0 });
    const board = offline
      ? h("p", { class: "vl-leer is-warn", role: "status" }, t("vb.lv.offlineHost", "Live mode is not available on this site yet: phones can't connect. Share the link anyway and everyone plays the same rounds on their own."))
      : rows.length
        ? h("div", { class: "vl-board", role: "table", "aria-label": t("vb.lv.tafel", "Who is where?") },
            rows.map(([pid, r]) => {
              const sum = total(r);
              return h("div", { class: `vl-row${online.has(pid) ? "" : " is-off"}`, role: "row" },
                h("span", { class: "vl-name-c", role: "cell" }, r.name || "?"),
                h("span", { class: "vl-cells", role: "cell" },
                  Array.from({ length: runden }, (_, i) => {
                    const c = r.runden[i];
                    return h("i", { class: `vl-cell vl-${c ? band(c.richtig, c.gesamt) : "leer"}${c?.fertig ? " is-fertig" : ""}`, title: c ? `${i + 1}: ${c.richtig}/${c.gesamt}` : `${i + 1}` });
                  })),
                h("span", { class: "vl-sum", role: "cell" }, sum.gesamt ? `${sum.richtig}/${sum.gesamt}` : "–"));
            }))
        : h("p", { class: "vl-leer" }, t("vb.lv.niemand", "Nobody here yet. The class opens the link or scans the code."));
    box.append(
      h("div", { class: "vl-kopf" },
        h("span", { class: "vl-pin" }, "PIN ", h("b", {}, showPin(pin))),
        h("span", { class: "vl-n" }, t("vb.lv.da", "{n} here", { n: online.size })),
        qr ? h("button", { type: "button", class: "vb-druck", "aria-expanded": String(qrOpen), onclick: () => { qrOpen = !qrOpen; paint(); } }, qrOpen ? t("vb.lv.qrZu", "Hide QR code") : t("vb.lv.qrAuf", "Show QR code")) : null,
        h("button", { type: "button", class: "vb-druck", onclick: async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(link); b.textContent = t("vb.lv.kopiert", "Copied"); } catch {} } }, t("vb.lv.link", "Copy link")),
        h("button", { type: "button", class: "vb-druck", onclick: stop }, t("vb.lv.beenden", "End live mode"))),
      ...(qrOpen ? [h("div", { class: "vl-qrbox" }, qrEl, h("p", { class: "vl-small" }, t("vb.lv.scan", "On the phone: scan the code or open the link. Everyone gets the same rounds."), " ", h("b", {}, link)))] : []),
      board);
  }

  function start() {
    pin = store("s", PIN_KEY);
    if (!PIN_RE.test(pin ?? "")) {
      pin = makePin();
      store("s", PIN_KEY, pin);
    }
    offline = false;
    const supabase = createBrowserSupabase();
    ch = supabase.channel(channelOf(pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
    ch.on("broadcast", { event: "stand" }, ({ payload: p }) => {
      if (!p || typeof p.id !== "string" || p.id.length > 40) return;
      const r = phones.get(p.id) ?? { name: "", runden: {} };
      r.name = cleanName(p.name);
      const n = Number(p.runde);
      const gesamt = Number(p.gesamt);
      if (Number.isInteger(n) && n >= 0 && n < 50 && gesamt > 0 && gesamt < 100) {
        r.runden[n] = { richtig: Math.max(0, Math.min(gesamt, Number(p.richtig) || 0)), gesamt, fertig: !!p.fertig };
      }
      phones.set(p.id, r);
      paint();
    });
    ch.on("presence", { event: "sync" }, () => {
      const st = ch.presenceState();
      online = new Set(Object.keys(st).filter((k) => k !== "host"));
      for (const k of online) {
        const nm = cleanName(st[k]?.[0]?.name);
        if (nm && !phones.has(k)) phones.set(k, { name: nm, runden: {} });
      }
      paint();
    });
    ch.subscribe(async (status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        offline = true;
        paint();
        return;
      }
      if (status !== "SUBSCRIBED") return;
      await ch.track({ role: "host", at: Date.now() });
      ch.send({ type: "broadcast", event: "hallo", payload: {} }).catch(() => {});
    });
    paint();
  }

  async function stop() {
    try {
      await ch?.send({ type: "broadcast", event: "ende", payload: {} });
    } catch {}
    try {
      await ch?.unsubscribe();
    } catch {}
    ch = null;
    pin = null;
    phones.clear();
    online = new Set();
    store("s", PIN_KEY, null);
    paint();
  }

  toggle.addEventListener("click", () => {
    if (pin) stop();
    else start();
  });
  if (PIN_RE.test(store("s", PIN_KEY) ?? "")) start(); // a reload keeps the room
  else paint();
}
