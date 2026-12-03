// The board of the dice speaking game (port of deutschacademy src/lib/wuerfelspiel/brett.js,
// df63ba22 … 3f95cfb8). It only draws and animates a state (regeln.js); what a button does is up
// to the caller (on.wuerfeln, on.weiter, on.nochmal, on.anderes, on.umbenennen). One screen for
// now: the breakout-room hooks of upstream (who is here, the courtesy wait) come with that item.
// Topic texts are learning content in the course language (lang = course code); the frame
// around them is UI text (t(), keys dg.* in public/i18n).
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { DAUER, still, dreheWuerfel, wurfTon, schrittTon, zielTon } from "./kern.js";
import { FELDER, partner } from "./regeln.js";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
// The fifth player's disc (and any beyond the mascots): icanspeak colours.
export const FARBEN = ["#172a6e", "#e8603c", "#2f80c9", "#c99500", "#3f9b6e"];
const KARTE_LESEZEIT = 2500;

/**
 * root: the page's <main>; themen: the course's topics; figuren: mascot ids;
 * zahlwort: number words 0–30 in the course language; lang: course code; ton(): sound on?
 */
export function createBrett(root, { themen, figuren, zahlwort = [], lang = "", ton = () => true, on = {} }) {
  const $ = (sel) => root.querySelector(sel);
  const svgVon = Object.fromEntries(figuren.map((f) => [f, root.querySelector(`template[data-figur-svg="${f}"]`)?.innerHTML ?? ""]));
  const brett = $("[data-ws-brett]");
  const dranEl = $("[data-ws-dran]");
  const karteHg = $("[data-ws-karte]");
  const karte = $("[data-ws-karte-inhalt]");
  const wurfBtn = $("[data-ws-wurf]");
  const wuerfelBtn = $("[data-ws-wuerfel]");
  const wurfEl = wuerfelBtn.querySelector("[data-wf-wurf]");
  const L = (s) => `<span lang="${esc(lang)}">${esc(s)}</span>`;

  let stand = null;
  let tokens = [];
  let gebaut = "";
  let laeuft = false;
  let karteFuer = "";
  let karteSeit = 0;
  let karteTimer = 0;

  const thema = () => themen.find((x) => x.id === stand.thema) ?? themen[0];
  const feldTyp = (k) => thema().fields[(k - 1) % 6];
  const spalten = () => (brett.clientWidth >= 640 ? 8 : 5);
  const sig = (st) => st.thema + "|" + st.spieler.map((s) => s.id + ":" + s.name).join(",");

  /** A player's picture: the four mascots first, then a coloured disc with the initial. */
  function bild(i) {
    if (i < figuren.length && svgVon[figuren[i]]) return svgVon[figuren[i]];
    const s = stand.spieler[i];
    const farbe = FARBEN[i % FARBEN.length];
    const b = esc((s?.name || "?").slice(0, 1).toUpperCase());
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="${farbe}" stroke="#fff" stroke-width="4"/><text x="32" y="42" text-anchor="middle" font-size="28" font-weight="700" fill="#fff" font-family="inherit">${b}</text></svg>`;
  }

  function baue() {
    const th = thema();
    brett.innerHTML = "";
    for (let k = 0; k < FELDER; k++) {
      const f = document.createElement("div");
      f.className = "ws-feld";
      f.dataset.feld = String(k);
      if (k === 0) {
        f.classList.add("ws-feld--start");
        f.innerHTML = `<span class="ws-feld-emoji" aria-hidden="true">🚩</span><small>${esc(t("dg.start", "Start"))}</small>`;
      } else if (k === FELDER - 1) {
        f.classList.add("ws-feld--ziel");
        f.innerHTML = `<span class="ws-feld-emoji" aria-hidden="true">🏆</span><small>${esc(t("dg.finish", "Finish"))}</small>`;
      } else {
        const typ = feldTyp(k);
        f.classList.add(`ws-feld--t${(k - 1) % 6}`);
        f.innerHTML = `<span class="ws-feld-nr">${k}</span><span class="ws-feld-emoji" role="img" aria-label="${esc(typ.title)}" lang="${esc(lang)}">${typ.emoji}</span>`;
      }
      brett.append(f);
    }
    tokens = stand.spieler.map((_, i) => {
      const el = document.createElement("span");
      el.className = "ws-token";
      el.dataset.token = String(i);
      el.innerHTML = `<span class="ws-token-hop">${bild(i)}</span>`;
      el.setAttribute("aria-hidden", "true");
      brett.append(el);
      return el;
    });
    $("[data-ws-thema-name]").innerHTML = `<span aria-hidden="true">${th.emoji}</span> ${L(th.title)}`;
    gebaut = sig(stand);
    lege();
  }

  /** Every field in its grid cell (snake rows), every token on its field. */
  function lege() {
    if (!stand) return;
    const c = spalten();
    brett.style.setProperty("--ws-spalten", String(c));
    brett.querySelectorAll(".ws-feld").forEach((f) => {
      const k = Number(f.dataset.feld);
      const reihe = Math.floor(k / c);
      const spalte = reihe % 2 ? c - 1 - (k % c) : k % c;
      f.style.gridRow = String(reihe + 1);
      f.style.gridColumn = String(spalte + 1);
    });
    stand.spieler.forEach((_, i) => setzeToken(i, false));
  }

  function setzeToken(i, sanft = true) {
    const s = stand.spieler[i];
    const feld = brett.querySelector(`[data-feld="${s.pos}"]`);
    const el = tokens[i];
    if (!feld || !el) return;
    // Tokens sharing a field sit side by side instead of on top of each other.
    const gleich = stand.spieler.map((x, j) => (x.pos === s.pos ? j : -1)).filter((j) => j >= 0);
    const platz = gleich.indexOf(i);
    const n = gleich.length;
    const proReihe = n > 4 ? 3 : 2;
    const groesse = feld.offsetWidth * (n > 4 ? 0.36 : n > 1 ? 0.5 : 0.62);
    const schritt = feld.offsetWidth * (n > 4 ? 0.3 : 0.42);
    const reihen = Math.ceil(n / proReihe);
    const dx = n > 1 ? ((platz % proReihe) - (proReihe - 1) / 2) * schritt : 0;
    const dy = n > 2 ? (Math.floor(platz / proReihe) - (reihen - 1) / 2) * schritt : n > 1 ? feld.offsetHeight * 0.08 : 0;
    el.style.transition = sanft ? "" : "none";
    el.style.width = el.style.height = `${groesse}px`;
    el.style.left = `${feld.offsetLeft + feld.offsetWidth / 2 - groesse / 2 + dx}px`;
    el.style.top = `${feld.offsetTop + feld.offsetHeight / 2 - groesse / 2 + dy}px`;
    el.style.zIndex = String(i === stand.dran ? 3 : 2);
    if (!sanft) { void el.offsetWidth; el.style.transition = ""; }
  }

  const darf = () => !!stand?.spieler[stand.dran] && stand.sieger === null && stand.karte === null;

  function zeigeDran() {
    const s = stand.spieler[stand.dran];
    if (!s) return;
    const b = partner(stand);
    const th = thema();
    const rollen = b ? ` <small>(${L(th.roles.a)} · ${esc(b.name)}: ${L(th.roles.b)})</small>` : "";
    dranEl.innerHTML = `<span class="ws-dran-bild">${bild(stand.dran)}</span><span>${t("dg.turn", "{name}'s turn", { name: `<b>${esc(s.name)}</b>` })}${rollen}</span>`;
    tokens.forEach((el, i) => el.classList.toggle("ws-token--dran", i === stand.dran));
    setWaiting(wurfBtn, darf() ? "" : t("dg.cardOpen", "Finish the card first"));
  }

  function zeigeKarte(k) {
    const th = thema();
    const typ = feldTyp(k);
    const ai = stand.dran;
    const a = stand.spieler[ai];
    const b = partner(stand);
    const bi = b ? stand.spieler.indexOf(b) : -1;
    const liste = (xs) => `<ul lang="${esc(lang)}">${xs.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    karte.innerHTML = `
      <div class="ws-karte-kopf ws-feld--t${(k - 1) % 6}">
        <span class="ws-karte-emoji" aria-hidden="true">${typ.emoji}</span>
        <div><small>${esc(t("dg.field", "Field {n}", { n: k }))}</small><h2 id="ws-karte-titel" lang="${esc(lang)}">${esc(typ.title)}</h2></div>
      </div>
      <div class="ws-rolle">
        <span class="ws-rolle-bild">${bild(ai)}</span>
        <div><small>${esc(a.name)} · ${L(th.roles.a)}</small><p lang="${esc(lang)}">${esc(typ.a)}</p></div>
      </div>
      <div class="ws-rolle">
        <span class="ws-rolle-bild">${b ? bild(bi) : ""}</span>
        <div><small>${b ? esc(b.name) : esc(t("dg.someone", "someone"))} · ${L(th.roles.b)}</small><p lang="${esc(lang)}">${esc(typ.b)}</p></div>
      </div>
      <details class="ws-redemittel">
        <summary>${esc(t("dg.phrases", "Useful phrases"))}</summary>
        <div class="ws-redemittel-spalten">
          <div><b>${L(th.roles.a)}</b>${liste(typ.phrases.a)}</div>
          <div><b>${L(th.roles.b)}</b>${liste(typ.phrases.b)}</div>
        </div>
      </details>
      <button type="button" class="ws-los" data-ws-weiter>${esc(t("dg.done", "Done – next"))}</button>`;
    karteSeit = Date.now();
    oeffne();
    karte.querySelector("[data-ws-weiter]").addEventListener("click", () => { if (!karteGrund()) on.weiter?.(); });
    // A short reading time, so a second tap on "Roll" does not land on "Done – next".
    pruefeKarte();
    clearTimeout(karteTimer);
    karteTimer = setTimeout(pruefeKarte, KARTE_LESEZEIT + 50);
  }

  function karteGrund() {
    if (!stand || stand.karte === null) return "";
    return Date.now() - karteSeit < KARTE_LESEZEIT ? t("dg.readFirst", "Read the task first") : "";
  }
  function pruefeKarte() {
    const b = karte.querySelector("[data-ws-weiter]");
    if (b) setWaiting(b, karteGrund());
  }

  function zeigeSieg() {
    const i = stand.sieger;
    const s = stand.spieler[i];
    karte.innerHTML = `
      <div class="ws-sieg">
        <span class="ws-sieg-bild">${bild(i)}</span>
        <h2 id="ws-karte-titel">${esc(t("dg.win", "{name} has reached the finish!", { name: s.name }))}</h2>
        <p>${esc(t("dg.win.text", "Well spoken, everyone. Another round, with the roles swapped?"))}</p>
      </div>
      <button type="button" class="ws-los" data-ws-nochmal>${esc(t("dg.again", "Play again"))}</button>
      ${on.anderes ? `<button type="button" class="ws-neu ws-neu--breit" data-ws-anderes>${esc(t("dg.other", "Another topic"))}</button>` : ""}`;
    oeffne();
    karte.querySelector("[data-ws-nochmal]").addEventListener("click", () => on.nochmal?.());
    karte.querySelector("[data-ws-anderes]")?.addEventListener("click", () => on.anderes?.());
  }

  function oeffne() {
    karteHg.hidden = false;
    requestAnimationFrame(() => karteHg.classList.add("ws-offen"));
    karte.querySelector("button")?.focus({ preventScroll: true });
  }
  function schliesse() {
    karteHg.classList.remove("ws-offen");
    karteHg.hidden = true;
    karteFuer = "";
  }

  /** The players under the board, each name editable (nobody typed one, a typo). */
  const leiste = $("[data-ws-leiste]");
  function zeigeLeiste() {
    if (!leiste) return;
    if (document.activeElement?.closest?.("[data-ws-leiste]")) return; // not under someone typing
    leiste.innerHTML = stand.spieler.map((s, i) => {
      const name = on.umbenennen
        ? `<input type="text" maxlength="14" value="${esc(s.name)}" aria-label="${esc(t("dg.nameAria", "Name of person {n}", { n: i + 1 }))}" data-ws-name="${i}" autocomplete="off" enterkeyhint="done">`
        : `<span>${esc(s.name)}</span>`;
      return `<li class="${i === stand.dran ? "ws-leiste--dran" : ""}"><span class="ws-leiste-bild">${bild(i)}</span>${name}</li>`;
    }).join("");
    const hinweis = $("[data-ws-leiste-hinweis]");
    if (hinweis) hinweis.hidden = !on.umbenennen;
  }
  leiste?.addEventListener("change", (e) => {
    const f = e.target.closest("[data-ws-name]");
    if (!f) return;
    const i = Number(f.dataset.wsName);
    const name = f.value.replace(/\s+/g, " ").trim().slice(0, 14);
    if (!name) { f.value = stand.spieler[i]?.name ?? ""; return; }
    f.blur();
    on.umbenennen?.(i, name);
  });
  leiste?.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[data-ws-name]")) e.target.blur(); });
  leiste?.addEventListener("focusout", () => setTimeout(() => { if (stand && !leiste.contains(document.activeElement)) zeigeLeiste(); }, 0));

  /** Show a state as it is, without animation (start, reload). */
  function zeige(neu) {
    stand = neu;
    if (sig(stand) !== gebaut) baue();
    else stand.spieler.forEach((_, i) => setzeToken(i));
    zeigeDran();
    zeigeLeiste();
    const k = stand.sieger !== null ? "sieg" : stand.karte !== null ? `k${stand.karte}:${stand.dran}` : "";
    if (k !== karteFuer) {
      if (!k) schliesse();
      else if (k === "sieg") zeigeSieg();
      else zeigeKarte(stand.karte);
      karteFuer = k;
    }
  }

  /** Play a roll of n from `vorher` to `nachher`: the die, the token hopping, then the card. */
  let lauf = 0;
  async function spieleWurf(vorher, nachher, n) {
    if (laeuft) { lauf += 1; laeuft = false; root.classList.remove("ws-rollt"); zeige(nachher); return; }
    if (!vorher || vorher.spieler.length !== nachher.spieler.length) { zeige(nachher); return; }
    if (sig(vorher) !== gebaut) zeige(vorher);
    const meinLauf = ++lauf;
    laeuft = true;
    stand = vorher;
    root.classList.add("ws-rollt");
    dreheWuerfel(wurfEl, n);
    if (ton()) wurfTon(1);
    await pause(still() ? 150 : DAUER + 80);
    if (meinLauf !== lauf) return;
    const i = vorher.dran;
    const s = { ...vorher.spieler[i] };
    stand = { ...vorher, spieler: vorher.spieler.map((x, j) => (j === i ? s : x)) };
    const ziel = nachher.spieler[i]?.pos ?? s.pos;
    const wort = zahlwort[n] ? ` (${L(zahlwort[n])})` : "";
    dranEl.lastElementChild.innerHTML = `${t("dg.rolls", "{name} rolls", { name: `<b>${esc(s.name)}</b>` })} <span class="ws-gewuerfelt">${n}${wort}</span>`;
    while (s.pos < ziel) {
      const tok = tokens[i];
      if (meinLauf !== lauf || !tok) return;
      s.pos += 1;
      tok.classList.remove("ws-hopst");
      void tok.offsetWidth;
      tok.classList.add("ws-hopst");
      stand.spieler.forEach((_, j) => setzeToken(j));
      if (ton()) schrittTon(s.pos % 6);
      await pause(still() ? 60 : 260);
    }
    if (meinLauf !== lauf) return;
    tokens[i]?.classList.remove("ws-hopst");
    root.classList.remove("ws-rollt");
    laeuft = false;
    if (nachher.sieger !== null && ton()) zielTon();
    zeige(nachher);
  }

  // ---- Wiring ----
  const roll = () => {
    if (laeuft || !stand || !darf()) return;
    on.wuerfeln?.();
  };
  wurfBtn.addEventListener("click", roll);
  wuerfelBtn.addEventListener("click", roll);
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.repeat || root.dataset.screen !== "spiel" || !karteHg.hidden) return;
    if (e.target instanceof HTMLElement && e.target.closest("button, input, textarea, select, a, summary")) return;
    e.preventDefault();
    roll();
  });
  let warte = 0;
  new ResizeObserver(() => {
    if (!stand || root.dataset.screen !== "spiel") return;
    cancelAnimationFrame(warte);
    warte = requestAnimationFrame(lege);
  }).observe(brett);

  return {
    zeige,
    spieleWurf,
    /** Repaint the UI texts after a language switch. */
    auffrischen: () => { if (stand && !laeuft) { gebaut = ""; karteFuer = ""; zeige(stand); } },
    laeuft: () => laeuft,
    stand: () => stand,
    schliesse,
  };
}
