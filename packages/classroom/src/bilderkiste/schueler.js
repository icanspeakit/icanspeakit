// Picture box, the phone's side (the course's paths.phone?pin=…): shows the picture the teacher
// shows now. Tap it to enlarge. The picture is only kept in memory. Protocol: protocol.js. Port of
// deutschacademy src/lib/bilderkiste/schueler.js (03ee0271, 721faeea, da422281). UI strings bk.*
// come from the app's public/i18n/*.json (the English text here is the fallback).
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { LIVE_JOIN_PATH } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { channelName, PIN_RE, readBild, readId, zeigtOfPresence } from "./protocol.js";

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}

export function mountBilderkistePhone(root) {
  const pin = new URLSearchParams(location.search).get("pin");
  if (!PIN_RE.test(pin ?? "")) { location.replace(withBase(LIVE_JOIN_PATH)); return; }
  let soll = null; // id the teacher shows; "" = nothing; null = no teacher yet
  let id = "", data = "", zoom = false, tries = 0, askT = 0, connected = false;
  const sb = createBrowserSupabase();
  const ch = sb.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: "p" + Math.random().toString(36).slice(2, 10) } } });

  function frage() {
    clearTimeout(askT);
    if (!soll || soll === id || !connected || tries >= 8) return;
    tries++;
    ch.send({ type: "broadcast", event: "frage", payload: { id: soll } });
    askT = setTimeout(frage, 3500 + Math.random() * 1500);
  }
  function setSoll(next) {
    if (next === soll) return;
    soll = next; tries = 0;
    if (!soll) { id = ""; data = ""; zoom = false; } else if (soll !== id) { data = ""; id = ""; frage(); }
    draw();
  }

  ch.on("broadcast", { event: "hallo" }, ({ payload }) => setSoll(readId(payload?.id)));
  ch.on("broadcast", { event: "bild" }, ({ payload }) => {
    const b = readBild(payload);
    if (!b || b.id !== soll || b.id === id) return;
    id = b.id; data = b.data; clearTimeout(askT); draw();
  });
  ch.on("presence", { event: "sync" }, () => { const z = zeigtOfPresence(ch.presenceState()); if (z !== null) setSoll(z); });
  ch.subscribe((status) => {
    connected = status === "SUBSCRIBED";
    if (connected) { ch.track({ role: "student" }); frage(); }
    draw();
  });

  function draw() {
    const kids = [];
    if (data) {
      kids.push(h("button", { type: "button", class: "bkp-img", "aria-label": t("bk.zoom", "Enlarge the picture"), onclick: () => { zoom = true; draw(); } },
        h("img", { src: data, alt: t("bk.alt", "Picture from your teacher") })),
        h("p", { class: "bkp-small" }, t("bk.tapHint", "Tap the picture to enlarge it.")));
    } else {
      kids.push(h("p", { class: "bkp-wait", role: "status" },
        !connected ? t("bk.connecting", "Connecting …") : soll ? t("bk.loading", "Loading the picture …") : t("bk.wait", "Waiting for your teacher. The picture will appear here.")));
    }
    if (zoom && data) {
      kids.push(h("div", { class: "bkp-zoom", onclick: () => { zoom = false; draw(); } },
        h("img", { src: data, alt: t("bk.altLarge", "Picture from your teacher, large") }),
        h("button", { type: "button", class: "bkp-zoom-x", "aria-label": t("bk.close", "Close"), onclick: (e) => { e.stopPropagation(); zoom = false; draw(); } }, "×")));
    }
    root.replaceChildren(h("h1", { class: "bkp-title" }, t("bk.title", "Your teacher's picture")), ...kids);
  }
  draw();
  onUiText(draw);
}
