// A phone in a breakout-room game (port of deutschacademy src/lib/breakout/handy.js): Explain the
// word, Domino. URL: the course's phone page ?pin=<PIN>[&room=<n>]. Name → the teacher's page puts
// the phone into a room (or, with "the video call decides", the phone asks for its breakout-room
// number) → the room's game. The game plugs in through `spiel` (erklaerenSpiel.js,
// dominoSpiel.js) and decides the screens and the rules.
//
// Channels: the class `<prefix>:<course>:<pin>` (assignment, presence, a short summary per room for
// the teacher), one per room `<prefix>:<course>:<pin>:<r>` (the room's state). One leader per room
// writes the state (raum.js fuehrer); the others ask it with `bitte` or a game event. The course
// code keeps the five courses apart on one Supabase project.
// Kept per class in localStorage: id, name, room, the last state – a reload lands in the same seat.
// `&guest=<x>` (testing): a second identity in the same browser.
import course from "virtual:icanspeak/course";
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { makeId } from "@icanspeak/core/live/protocol.js";
import { kanal } from "./netz.js";
import { PIN_RE, raumNr, startStatus } from "./klasse.js";
import { cleanName, entferne, fuehrer, namenAktualisieren, neuerer, nimmAuf } from "./raum.js";

const NAME_KEY = "isk-bo-name"; // the name this phone gave last time (any breakout game)
export const MASK = { "data-private": "", "data-sentry-mask": "" };
export const maskCls = "ph-no-capture rr-mask";
const get = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// "skizze": Draw and guess's thinned drawing for the teacher's room card (only that game sends it).
export const KLASSEN_EVENTS = ["hallo", "zuteilung", "wunsch", "frage", "kurz", "ende", "skizze"];
export const RAUM_BASIS = ["frage", "stand", "bitte"];
/** The class channel / a room channel of one game, per course. */
export const klassenKanal = (prefix, pin) => `${prefix}:${course.code}:${pin}`;
/** Course-language content (words, tiles): marked with the course's language. */
export const kursLang = (props = {}) => ({ lang: course.code, dir: "ltr", ...props });

export function h(tag, props = {}, ...kids) {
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

/** The PIN from a typed code or a pasted link. */
const pinAus = (raw) => String(raw ?? "").replace(/\s+/g, "").match(/[1-9]\d{5}/)?.[0] ?? "";

/** No (valid) PIN in the link: ask for the code the teacher's screen shows. */
function pinForm(view, spiel) {
  const input = h("input", { class: "zrp-input zrp-pin", id: "bo-pin", type: "text", inputmode: "numeric", maxlength: "7", autocomplete: "off", enterkeyhint: "go", placeholder: "123 456" });
  const go = h("button", { type: "submit", class: "zr-btn zr-btn--main" }, t("bo.pin.go", "Join"));
  const check = () => setWaiting(go, pinAus(input.value) ? null : t("bo.pin.first", "Type the six-digit code first."), "#bo-pin");
  input.addEventListener("input", check);
  view.replaceChildren(h("form", { class: "zrp-name", onsubmit: (e) => {
    e.preventDefault();
    const pin = pinAus(input.value);
    if (!pin) return;
    const q = new URLSearchParams(location.search);
    q.set("pin", pin);
    location.search = q.toString();
  } }, h("h1", { class: "lq-title" }, spiel.titel), h("p", {}, t("bo.pin.text", "Type the code from your teacher's screen.")),
    h("label", { for: "bo-pin", class: "ws-feldname" }, t("bo.pin.label", "Code")), input, go));
  check();
}

export function mountHandy(root, spiel, pinRaw, rRaw) {
  const pin = String(pinRaw ?? "").replace(/\D/g, "");
  const view = h("div", { class: "zrp-view bo-handy" });
  root.replaceChildren(view);
  if (!PIN_RE.test(pin)) {
    pinForm(view, spiel);
    onUiText(() => pinForm(view, spiel));
    return;
  }
  const gast = new URLSearchParams(location.search).get("guest")?.replace(/\W/g, "").slice(0, 8) ?? "";
  const KEY = `isk-${spiel.prefix}-${course.code}.${pin}${gast ? `.${gast}` : ""}`;
  const ich = { id: makeId(), name: "", raum: null, at: Date.now(), ...(get(KEY) ?? {}) };
  if (!ich.name && !gast) { try { ich.name = cleanName(localStorage.getItem(NAME_KEY)); } catch {} }
  const speichereMich = () => put(KEY, { id: ich.id, name: ich.name, raum: ich.raum, at: ich.at, gewaehlt: ich.gewaehlt, wunschOk: ich.wunschOk });
  const wunschRaum = raumNr(rRaw) && ich.wunschOk !== raumNr(rRaw) ? raumNr(rRaw) : null;
  if (wunschRaum && ich.raum !== wunschRaum) { ich.raum = wunschRaum; ich.at = Date.now(); }

  let klasse = null, raumK = null, raumKNr = null;
  let wahl = false, raeume = 0, groesse = 4, ichWarte = false, ende = false, gewaehltAt = 0;
  let map = {};
  let einst = spiel.liesEinst({});
  let hier = [], raumDa = [];
  let stand = null;
  let bis = 0, phaseSig = "";
  let bereit = false, bereitT = 0;
  let nameForm = !ich.name;
  let verbunden = false, jeVerbunden = false, nichtDa = false;

  const schluessel = (s) => spiel.phasenSchluessel?.(s) ?? s.phase;
  const restMs = () => Math.max(0, bis - Date.now());
  const binFuehrer = () => !!stand && bereit && fuehrer(stand, hier, spiel.vorrang?.(stand) ?? null) === ich.id;
  const sek = () => Math.ceil(restMs() / 1000);
  const uhrText = () => { const s = sek(); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  // What the game sees and may do.
  const ctx = {
    h, t, MASK, maskCls, kursLang,
    get stand() { return stand; }, get hier() { return hier; }, get einst() { return einst; }, get groesse() { return groesse; },
    ich, restMs, sek, uhrText,
    binFuehrer, istIch: (id) => id === ich.id,
    nameVon: (id) => stand?.spieler.find((s) => s.id === id)?.name ?? "?",
    aendere: (neu) => aendere(neu),
    senden: (ev, p) => raumK?.senden(ev, p),
    klasseSenden: (ev, p) => klasse?.senden(ev, p),
    bitte: (was, extra = {}) => bitte(was, extra),
    draw: () => draw(),
    neuZeichnen: () => { zuletzt = ""; draw(); },
    merke: (k, v) => put(`${KEY}.${k}`, v),
    hole: (k) => get(`${KEY}.${k}`),
  };

  // ── State changes ────────────────────────────────────────────────────────────────────
  function nimm(neu, eigen = false) {
    if (!neu) return false;
    if (!eigen && (neuerer(stand, neu) !== neu || neu === stand)) return false;
    const alt = stand;
    stand = neu;
    const sig = schluessel(neu);
    if (sig !== phaseSig || !bis) { bis = Date.now() + neu.rest; phaseSig = sig; }
    spiel.nachStand?.(ctx, alt, neu);
    put(`${KEY}.stand`, { r: ich.raum, stand: neu });
    draw();
    return true;
  }
  /** Change, show and tell the room (only the leader does this). */
  function aendere(neu) {
    if (!neu || neu === stand) return;
    if (neu.phase !== "warten" && neu.phase !== "ende" && schluessel(neu) === phaseSig) neu = { ...neu, rest: restMs() };
    nimm(neu, true);
    raumK?.senden("stand", { stand: neu });
    kurzMelden();
  }
  let kurzT = 0, kurzLetzt = 0, kurzSig = "";
  function kurzMelden(sofort = false) {
    if (!stand || !klasse || !binFuehrer()) return;
    const sig = JSON.stringify({ ...spiel.kurzVon(stand), v: 0 });
    if (!sofort && sig === kurzSig) return;
    clearTimeout(kurzT);
    kurzT = setTimeout(() => { kurzSig = sig; kurzLetzt = Date.now(); klasse?.senden("kurz", { r: ich.raum, kurz: spiel.kurzVon(stand) }); }, sofort ? 0 : Math.max(0, kurzLetzt + 2500 - Date.now()));
  }

  // ── The leader's work (every half second) ────────────────────────────────────────────
  function pflege() {
    if (!stand || !binFuehrer()) return;
    const anwesend = raumDa.filter((p) => p.rolle === "s");
    let s = stand;
    for (const sp of s.spieler) {
      const r = map[sp.id];
      if (r && r !== ich.raum && sp.id !== ich.id) s = spiel.entferne?.(s, sp.id) ?? entferne(s, sp.id);
    }
    s = namenAktualisieren(nimmAuf(s, anwesend, spiel.neuerSpieler), anwesend);
    if (s.phase === "warten") {
      const st = startStatus({ spieler: s.spieler.filter((x) => hier.includes(x.id)), los: s.los, seit: s.seit }, groesse);
      if (st.bereit) s = spiel.start({ ...ctx, stand: s }) ?? s;
    } else if (s.phase !== "ende") {
      s = spiel.pflege({ ...ctx, stand: s }) ?? s;
    }
    if (s !== stand) aendere(s);
  }
  setInterval(() => { pflege(); spiel.takt?.(ctx); uhr(); }, 500);

  function bitte(was, extra = {}) {
    if (binFuehrer()) return erfuelle({ ...extra, was, id: ich.id });
    raumK?.senden("bitte", { ...extra, was, id: ich.id });
  }
  function erfuelle(p) {
    if (!stand || !binFuehrer()) return;
    if (p.was === "start" && stand.phase === "warten") {
      if (stand.spieler.filter((x) => hier.includes(x.id)).length >= 2) aendere(spiel.start({ ...ctx, stand: { ...stand, los: true } }) ?? stand);
      return;
    }
    if (p.was === "nochmal" && stand.phase === "ende") return aendere(spiel.nochmal(stand));
    const f = spiel.bitten?.[p.was];
    if (f) aendere(f(ctx, p) ?? stand);
  }

  // ── Channels ─────────────────────────────────────────────────────────────────────────
  const status = (ok, s) => {
    verbunden = ok;
    if (ok) { jeVerbunden = true; nichtDa = false; } else if (!jeVerbunden && s === "CHANNEL_ERROR") nichtDa = true;
    draw();
  };
  const klassenPraesenz = () => ({ rolle: "s", id: ich.id, name: ich.name, raum: ich.raum, at: ich.at });
  function verbinden() {
    if (klasse) { klasse.melde(klassenPraesenz()); raumWechsel(); draw(); return; }
    klasse = kanal(klassenKanal(spiel.prefix, pin), ich.id, KLASSEN_EVENTS, {
      status,
      verbunden: () => {
        if (wunschRaum) klasse.senden("wunsch", { id: ich.id, r: wunschRaum });
        klasse.senden("hallo", { id: ich.id });
      },
      zuteilung: (p) => {
        raeume = Number(p.raeume) || 0;
        if (Number(p.groesse) >= 2 && Number(p.groesse) <= 8) groesse = Number(p.groesse);
        einst = spiel.liesEinst(p.einst);
        spiel.vorbereiten?.(einst);
        wahl = p.wahl === true;
        ichWarte = Array.isArray(p.wartet) && p.wartet.includes(ich.id);
        map = p.map && typeof p.map === "object" ? p.map : {};
        const r = raumNr(map[ich.id], raeume || undefined);
        if (ich.gewaehlt) {
          if (r === ich.gewaehlt || !wahl) { ich.gewaehlt = null; speichereMich(); }
          else if (Date.now() - gewaehltAt < 6000) return;
          else if (r) { ich.gewaehlt = null; speichereMich(); }
        }
        if (wunschRaum && r === wunschRaum && ich.wunschOk !== r) { ich.wunschOk = r; speichereMich(); }
        if (wunschRaum && r !== wunschRaum && !map[ich.id]) return;
        if (r && r !== ich.raum) setzeRaum(r);
        else if (!r && ich.raum && !wunschRaum && !wahl) setzeRaum(null);
        else draw();
      },
      frage: () => { kurzMelden(true); spiel.klassenFrage?.(ctx); },
      ende: () => {
        ende = true;
        raumK?.schliessen(); raumK = null;
        klasse?.schliessen(); klasse = null;
        put(KEY, null); put(`${KEY}.stand`, null);
        spiel.aufraeumen?.(ctx);
        draw();
      },
    });
    klasse.melde(klassenPraesenz());
    raumWechsel();
    draw();
  }
  function setzeRaum(r) {
    if (r === ich.raum && raumK) return;
    ich.raum = r;
    ich.at = Date.now();
    speichereMich();
    klasse?.melde(klassenPraesenz());
    raumWechsel();
    draw();
  }
  function raumWechsel() {
    if (raumKNr === ich.raum && raumK) return;
    raumK?.schliessen();
    raumK = null;
    raumKNr = ich.raum;
    stand = null; bis = 0; phaseSig = ""; hier = []; raumDa = []; bereit = false;
    spiel.neuerRaum?.(ctx);
    if (!ich.raum) return;
    const gemerkt = get(`${KEY}.stand`);
    if (gemerkt?.r === ich.raum) nimm(spiel.liesStand(gemerkt.stand));
    const r = ich.raum;
    const spielEvents = Object.fromEntries(Object.entries(spiel.ereignisse ?? {}).map(([ev, f]) => [ev, (p) => { if (binFuehrer()) { const neu = f(ctx, p); if (neu) aendere(neu); } }]));
    // `empfang`: events every phone of the room handles (Draw and guess: the strokes, the answers).
    const alleEvents = Object.fromEntries(Object.entries(spiel.empfang ?? {}).map(([ev, f]) => [ev, (p) => { if (stand) f(ctx, p); }]));
    raumK = kanal(`${klassenKanal(spiel.prefix, pin)}:${r}`, ich.id, [...RAUM_BASIS, ...Object.keys(spiel.ereignisse ?? {}), ...Object.keys(spiel.empfang ?? {})], {
      verbunden: () => {
        raumK.senden("frage", { id: ich.id });
        clearTimeout(bereitT);
        bereitT = setTimeout(() => {
          if (ich.raum !== r) return;
          if (!stand) stand = spiel.neuerStand();
          bereit = true;
          draw();
        }, stand ? 700 : 1500);
      },
      frage: () => {
        if (!stand || !bereit) return;
        if (binFuehrer()) setTimeout(() => raumK?.senden("stand", { stand }), 100 + Math.random() * 300);
        spiel.beiFrage?.(ctx);
      },
      stand: (p) => nimm(spiel.liesStand(p.stand)),
      bitte: (p) => { if (typeof p.was === "string") erfuelle(p); },
      ...alleEvents,
      ...spielEvents,
      presence: (liste) => {
        raumDa = liste.filter((p) => p.rolle === "s" && typeof p.id === "string");
        hier = raumDa.map((p) => p.id);
        if (!hier.includes(ich.id)) hier.push(ich.id);
        draw();
      },
    });
    raumK.melde({ rolle: "s", id: ich.id, name: ich.name, at: ich.at });
  }
  setInterval(() => { if (klasse && !ich.raum) klasse.senden("hallo", { id: ich.id }); }, 5000);
  setInterval(() => { if (klasse && wahl && ich.gewaehlt) klasse.senden("wunsch", { id: ich.id, r: ich.gewaehlt }); }, 4000);
  function zoomWahl(r) {
    ich.gewaehlt = r;
    gewaehltAt = Date.now();
    speichereMich();
    klasse?.senden("wunsch", { id: ich.id, r });
    setzeRaum(r);
  }

  // ── View ─────────────────────────────────────────────────────────────────────────────
  function uhr() {
    view.querySelectorAll("[data-uhr]").forEach((e) => { e.textContent = e.dataset.uhr === "s" ? `${sek()} s` : uhrText(); e.dataset.low = String(sek() <= 10); });
    const w = view.querySelector("[data-warte]");
    if (w && stand?.phase === "warten") w.textContent = warteText();
    spiel.uhr?.(ctx, view);
  }
  function warteText() {
    const st = startStatus({ spieler: stand.spieler.filter((x) => hier.includes(x.id)), los: false, seit: stand.seit }, groesse);
    if (st.n < 2) return t("bo.wait.alone", "Waiting for your group …");
    return t("bo.wait.n", "{n} of {g} here. It starts when everyone is here – in {s} s at the latest.", { n: st.n, g: st.g, s: Math.ceil(st.rest / 1000) });
  }
  function kopf() {
    return h("div", { class: "ws-raumkopf" },
      h("b", { class: "ws-raumnr" }, t("bo.room.n", "Room {r}", { r: ich.raum })),
      h("span", {}, wahl ? t("bo.room.call", "You play in breakout room {r} of the video call.", { r: ich.raum }) : t("bo.room.go", "Go to breakout room {r} in the video call.", { r: ich.raum }), h("br"), h("small", { class: maskCls, ...MASK }, ich.name)),
      wahl ? h("button", { type: "button", class: "zr-btn zr-btn--quiet", onclick: () => { ich.raum = null; ich.gewaehlt = null; speichereMich(); klasse?.melde(klassenPraesenz()); raumWechsel(); draw(); } }, t("bo.room.other", "Other room?")) : null);
  }
  function leiste() {
    if (!stand?.spieler.length) return null;
    return h("ul", { class: "bo-leiste", "aria-label": t("bo.players", "Players") }, ...stand.spieler.map((s) => h("li", {
      class: [s.id === ich.id ? "is-me" : "", hier.includes(s.id) ? "" : "is-weg", spiel.istAktiv?.(stand, s.id) ? "is-aktiv" : ""].join(" ").trim(),
    }, spiel.markeVon?.(stand, s.id) ?? "", h("span", { class: maskCls, ...MASK }, s.name), h("b", {}, String(s.punkte)))));
  }

  // The screen is rebuilt only when what it shows changed (not under a tapping finger).
  let zuletzt = "";
  function draw() {
    const sig = JSON.stringify([nameForm, ende, verbunden, nichtDa, ich.raum, wahl, raeume, ichWarte, bereit, stand?.phase, stand?.spieler.length, stand && spiel.sig(ctx)]);
    if (sig === zuletzt) return klein();
    zuletzt = sig;
    voll();
    klein();
  }
  function klein() {
    const l = view.querySelector("[data-leiste]");
    if (l) l.replaceChildren(...[leiste()].filter(Boolean));
    const sb = view.querySelector("[data-start]");
    if (sb && stand) setWaiting(sb, stand.spieler.filter((x) => hier.includes(x.id)).length >= 2 ? null : t("bo.start.two", "You need at least two."));
    if (stand) spiel.klein?.(ctx, view);
    uhr();
  }
  function voll() {
    if (ende) {
      view.replaceChildren(h("h1", { class: "lq-title" }, t("bo.over", "The game is over")), h("p", {}, t("bo.thanks", "Thanks for playing, {name}!", { name: ich.name })));
      return;
    }
    if (nameForm) return drawName();
    const parts = [];
    if (nichtDa) parts.push(h("p", { class: "zrp-state zrp-state--lock", role: "status" }, t("zr.offline.phone", "Playing together doesn't work on this site yet.")));
    else if (!verbunden && klasse) parts.push(h("p", { class: "zrp-state zrp-state--lock", role: "status" }, t("zr.reconnect", "No connection. Trying again.")));
    if (!ich.raum) {
      parts.push(h("h1", { class: "lq-title" }, spiel.titel), h("p", { class: "bo-hallo" }, t("bo.hello", "Hello {name}!", { name: ich.name })));
      if (wahl && raeume >= 1) {
        parts.push(h("p", { class: "ws-wahl-frage" }, t("bo.which", "Which breakout room are you in?")),
          h("div", { class: "ws-raumwahl", role: "group", "aria-label": t("bo.which", "Which breakout room are you in?") }, ...Array.from({ length: raeume }, (_, i) => h("button", { type: "button", class: "ws-raumwahl-nr", onclick: () => zoomWahl(i + 1) }, h("small", {}, t("bo.room", "Room")), String(i + 1)))),
          h("p", { class: "ws-klein" }, t("bo.which.hint", "The number is at the top of the video call window (\"Breakout room 2\").")));
      } else if (ichWarte) {
        parts.push(h("p", {}, t("bo.late", "The others are already playing. Your teacher will put you into a room in a moment.")));
      } else if (!nichtDa) {
        parts.push(h("p", { class: "zrp-state", role: "status" }, klasse && verbunden ? t("bo.soon", "You'll be in your room in a moment.") : t("bo.connecting", "Connecting …")));
      }
      parts.push(h("button", { type: "button", class: "zr-btn zr-btn--quiet", onclick: () => { nameForm = true; draw(); } }, t("bo.name.change", "Change name")));
      view.replaceChildren(...parts);
      return;
    }
    parts.push(kopf(), h("div", { "data-leiste": "" }));
    if (!stand || !bereit) {
      if (!nichtDa) parts.push(h("p", { class: "zrp-state", role: "status" }, t("bo.connecting", "Connecting …")));
      view.replaceChildren(...parts);
      return;
    }
    if (stand.phase === "warten") {
      parts.push(h("h1", { class: "lq-title" }, spiel.titel),
        h("p", { class: "bo-regel" }, spiel.regel),
        h("p", { class: "zrp-state", role: "status", "data-warte": "" }, warteText()),
        spiel.wartenHinweis?.(ctx),
        h("button", { type: "button", class: "zr-btn zr-btn--main bo-gross", "data-start": "", onclick: () => bitte("start") }, t("bo.start", "Start now")));
    } else {
      parts.push(...spiel.ansicht(ctx));
    }
    view.replaceChildren(...parts.filter(Boolean));
    spiel.nachAnsicht?.(ctx, view);
  }
  function drawName() {
    const input = h("input", { class: "zrp-input", id: "bo-name", type: "text", maxlength: "16", autocomplete: "given-name", enterkeyhint: "go", value: ich.name, placeholder: t("bo.name.ph", "e.g. Ana") });
    const go = h("button", { type: "submit", class: "zr-btn zr-btn--main" }, t("bo.join", "Play"));
    const check = () => setWaiting(go, cleanName(input.value) ? null : t("bo.name.first", "Write your name first."), "#bo-name");
    input.addEventListener("input", check);
    view.replaceChildren(h("form", { class: "zrp-name", onsubmit: (e) => {
      e.preventDefault();
      const n = cleanName(input.value);
      if (!n) return;
      ich.name = n;
      if (!gast) { try { localStorage.setItem(NAME_KEY, n); } catch {} }
      speichereMich();
      nameForm = false;
      raumK?.melde({ rolle: "s", id: ich.id, name: ich.name, at: ich.at });
      verbinden();
    } }, h("h1", { class: "lq-title" }, spiel.titel), h("p", {}, spiel.intro),
      h("label", { for: "bo-name", class: "ws-feldname" }, t("bo.name.label", "Your name")), input, go,
      wunschRaum ? h("p", { class: "ws-klein" }, t("bo.room.n", "Room {r}", { r: wunschRaum })) : null));
    check();
    if (!ich.name) input.focus();
  }

  addEventListener("pagehide", speichereMich);
  onUiText(() => { zuletzt = ""; draw(); });
  if (ich.name) verbinden();
  else draw();
}
