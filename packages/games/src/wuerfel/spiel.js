// The dice speaking game on one screen: one phone between two, or the projector (port of
// deutschacademy src/lib/wuerfelspiel.js, df63ba22 … 3f95cfb8). 1–5 players take turns: roll,
// the token hops along, the field's card gives both roles a task plus phrases to tap open.
// The state stays in localStorage, so a reload or a closed tab continues the game.
// Upstream's ?klasse / ?raum (breakout rooms) and the teacher switch come with a later item.
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { zufall, dreheWuerfel, wuerfelTonVorladen, liesEinstellung, schreibEinstellung } from "./kern.js";
import { createBrett } from "./brett.js";
import { MAX_SPIELER, neuerStand, liesStand, wurf, weiter, nochmal } from "./regeln.js";

const KEY = "dicegame.state";

function lies(key) {
  try { return JSON.parse(localStorage.getItem(key)) || null; } catch { return null; }
}
function schreib(key, wert) {
  try {
    if (wert === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(wert));
  } catch { /* private mode */ }
}

/** The sound switch, shared with the dice tool's setting. Returns () => on? */
function tonSchalter(root) {
  const tonBtn = root.querySelector("[data-ws-ton]");
  let ton = liesEinstellung().ton !== false;
  const zeige = () => {
    tonBtn.setAttribute("aria-pressed", String(ton));
    tonBtn.setAttribute("aria-label", ton ? t("dice.soundOff", "Sound off") : t("dice.soundOn", "Sound on"));
  };
  tonBtn.addEventListener("click", () => {
    ton = !ton;
    zeige();
    schreibEinstellung({ ton });
  });
  zeige();
  onUiText(zeige);
  return () => ton;
}

export function mountWuerfelspiel(root) {
  const { themen, figuren, namen, zahlwort, lang } = JSON.parse(root.querySelector("[data-ws-data]").textContent);
  const $ = (sel) => root.querySelector(sel);
  const setup = $("[data-ws-setup]");
  const spielEl = $("[data-ws-spiel]");
  const wurfEl = root.querySelector("[data-ws-wuerfel] [data-wf-wurf]");
  dreheWuerfel(wurfEl, zufall(), { wurf: false });
  // Audio may only start after a touch: load the recorded die sounds on the first one.
  root.addEventListener("pointerdown", wuerfelTonVorladen, { once: true });
  const ton = tonSchalter(root);

  let stand = null;
  const speichern = () => schreib(KEY, stand);
  const brett = createBrett(root, {
    themen,
    figuren,
    zahlwort,
    lang,
    ton,
    on: {
      wuerfeln: () => {
        const vorher = stand;
        const n = zufall();
        stand = wurf(stand, n);
        speichern();
        brett.spieleWurf(vorher, stand, n);
      },
      weiter: () => { stand = weiter(stand); speichern(); brett.zeige(stand); $("[data-ws-wurf]").focus(); },
      nochmal: () => { stand = nochmal(stand); speichern(); brett.zeige(stand); },
      anderes: () => $("[data-ws-neu]").click(),
      umbenennen: (i, name) => {
        stand = { ...stand, v: stand.v + 1, spieler: stand.spieler.map((s, j) => (j === i ? { ...s, name } : s)) };
        speichern();
        brett.zeige(stand);
      },
    },
  });
  onUiText(() => brett.auffrischen());

  // ---- Setup ----
  let wahlThema = themen[0].id;
  let wahlAnzahl = 2;
  const themenBox = $("[data-ws-themen]");
  const waehle = (id) => {
    wahlThema = id;
    themenBox.querySelectorAll("[data-thema]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.thema === id)));
  };
  themenBox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-thema]");
    if (b) waehle(b.dataset.thema);
  });
  // ?topic=<id>: that topic is chosen.
  const vorThema = new URLSearchParams(location.search).get("topic");
  if (themen.some((x) => x.id === vorThema)) waehle(vorThema);

  // How many: a number field 1–5 with − and +; the name rows follow it.
  const anzahlFeld = $("[data-ws-anzahl-feld]");
  const setzeAnzahl = (n, feldAuch = true) => {
    wahlAnzahl = Math.min(MAX_SPIELER, Math.max(1, Math.round(Number(n)) || 1));
    if (feldAuch) anzahlFeld.value = String(wahlAnzahl);
    root.querySelectorAll("[data-figur-zeile]").forEach((li, i) => { li.hidden = i >= wahlAnzahl; });
  };
  $("[data-ws-anzahl]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-schritt]");
    if (b) setzeAnzahl(wahlAnzahl + Number(b.dataset.schritt));
  });
  // While typing, an empty field stays empty; the number is set right when it is a number.
  anzahlFeld.addEventListener("input", () => {
    if (anzahlFeld.value !== "") setzeAnzahl(anzahlFeld.value, Number(anzahlFeld.value) > MAX_SPIELER || Number(anzahlFeld.value) < 1);
  });
  anzahlFeld.addEventListener("change", () => setzeAnzahl(anzahlFeld.value));

  $("[data-ws-start]").addEventListener("click", () => {
    stand = neuerStand(wahlThema);
    setzeAnzahl(anzahlFeld.value === "" ? wahlAnzahl : anzahlFeld.value);
    stand.spieler = Array.from({ length: wahlAnzahl }, (_, i) => {
      const name = root.querySelector(`[data-figur-name="${i}"]`).value.replace(/\s+/g, " ").trim().slice(0, 14);
      return { id: figuren[i] ?? `p${i + 1}`, name: name || namen[i] || t("dg.person", "Person {n}", { n: i + 1 }), pos: 0 };
    });
    speichern();
    starte();
  });
  $("[data-ws-neu]").addEventListener("click", () => {
    if (brett.laeuft()) return;
    schreib(KEY, null);
    stand = null;
    brett.schliesse();
    root.dataset.screen = "setup";
    spielEl.hidden = true;
    setup.hidden = false;
    $("[data-ws-fortsetzen]").hidden = true;
  });

  function starte() {
    root.dataset.screen = "spiel";
    setup.hidden = true;
    spielEl.hidden = false;
    brett.zeige(stand);
  }

  // A game from before: a reload or "back" continues it; opening the page fresh offers it as a
  // button above the setup (upstream 2026-11-18: the saved game must not hide the choice).
  const alt = liesStand(lies(KEY), themen.map((x) => x.id));
  if (alt) {
    const art = performance.getEntriesByType?.("navigation")[0]?.type;
    if (art === "reload" || art === "back_forward") {
      stand = alt;
      starte();
    } else {
      const knopf = $("[data-ws-fortsetzen]");
      const titel = themen.find((x) => x.id === alt.thema)?.title;
      knopf.querySelector("small").textContent = [titel, alt.spieler.map((s) => s.name).join(", ")].filter(Boolean).join(" · ");
      knopf.hidden = false;
      knopf.addEventListener("click", () => { stand = alt; starte(); });
    }
  }
}
