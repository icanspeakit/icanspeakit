// The dice tool: one to five dice (port of deutschacademy src/lib/wuerfel.js). The die itself
// (turn, toss, sound) is kern.js, shared with the dice game; this file is the page: how many,
// sound on/off, the result with the number word of the course language (data-numbers).
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { enhanceSwitch } from "virtual:icanspeak/app/lib/segSwitch.js";
import { DAUER, still, zufall, dreheWuerfel, wurfTon, wuerfelTonVorladen, liesEinstellung, schreibEinstellung } from "./kern.js";

const MAX = 5;

export function mountWuerfel(root) {
  const zahlwort = JSON.parse(root.dataset.numbers || "[]");
  const lang = root.dataset.lang || "";
  const s = liesEinstellung();
  let anzahl = Number.isInteger(s.anzahl) && s.anzahl >= 1 && s.anzahl <= MAX ? s.anzahl : 1;
  let ton = s.ton !== false;
  let laeuft = false;
  const wuerfe = [...root.querySelectorAll("[data-wf-wurf]")];
  const ergebnis = root.querySelector("[data-wf-ergebnis]");
  const anzahlBox = root.querySelector("[data-wf-anzahl]");
  const tonBtn = root.querySelector("[data-wf-ton]");
  const losBtn = root.querySelector("[data-wf-los]");

  function zeigeAnzahl() {
    root.dataset.anzahl = String(anzahl);
    wuerfe.forEach((w, i) => { w.hidden = i >= anzahl; });
    anzahlBox.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.n) === anzahl)));
  }
  function zeigeTon() {
    tonBtn.setAttribute("aria-pressed", String(ton));
    tonBtn.setAttribute("aria-label", ton ? t("dice.soundOff", "Sound off") : t("dice.soundOn", "Sound on"));
  }

  function wuerfeln() {
    if (laeuft) return;
    laeuft = true;
    root.classList.add("wf-rollt");
    ergebnis.classList.remove("wf-da");
    const zahlen = Array.from({ length: anzahl }, zufall);
    zahlen.forEach((n, i) => dreheWuerfel(wuerfe[i], n, { index: i }));
    if (ton) wurfTon(anzahl);
    setTimeout(() => {
      root.classList.remove("wf-rollt");
      const summe = zahlen.reduce((a, b) => a + b, 0);
      const wort = `<span lang="${lang}">${zahlwort[summe] ?? ""}</span>`;
      ergebnis.innerHTML = anzahl === 1
        ? `<b>${summe}</b>${wort}`
        : `<small>${zahlen.join(" + ")} =</small><b>${summe}</b>${wort}`;
      ergebnis.classList.add("wf-da");
      laeuft = false;
    }, still() ? 150 : DAUER);
  }

  anzahlBox.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-n]");
    if (!b || laeuft) return;
    anzahl = Number(b.dataset.n);
    zeigeAnzahl();
    schreibEinstellung({ anzahl, ton });
  });
  tonBtn.addEventListener("click", () => {
    ton = !ton;
    zeigeTon();
    schreibEinstellung({ anzahl, ton });
  });
  root.querySelector("[data-wf-tisch]").addEventListener("click", wuerfeln);
  losBtn.addEventListener("click", wuerfeln);
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.repeat) return;
    if (e.target instanceof HTMLElement && e.target.closest("button, input, textarea, select, a")) return;
    e.preventDefault();
    wuerfeln();
  });

  zeigeAnzahl();
  zeigeTon();
  onUiText(zeigeTon);
  // Start on random faces, without animation.
  wuerfe.forEach((w, i) => dreheWuerfel(w, zufall(), { wurf: false, index: i }));
  enhanceSwitch(anzahlBox);
  // Audio may only start after a touch: load the recorded die sounds on the first one.
  root.addEventListener("pointerdown", wuerfelTonVorladen, { once: true });
}
