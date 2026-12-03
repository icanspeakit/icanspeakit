// The die behind the dice tool and the dice speaking game (port of deutschacademy
// src/lib/wuerfelKern.js, df63ba22 … 3f95cfb8): fair numbers, the 3D turn and toss of one die
// (markup Wuerfel3D.astro, styles die.css), and the sounds (rattle, landing, the token's step).
// Recorded sounds: Kenney "Boardgame pack" (CC0) in each app's public/sounds/dice/; until they
// are loaded (or if they fail) a synthesized rattle plays. Everything goes through the games'
// volume (spieleEinstellungen.js volumeOut).
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { volumeOut } from "../spieleEinstellungen.js";

export const DAUER = 1100; // ms, matches the transition in die.css
// rotateX / rotateY that bring each face to the front (faces are placed in die.css).
const LAGE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 1–6, every face equally likely (rejection sampling on a crypto random). */
export function zufall() {
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= 4294967292);
  return (a[0] % 6) + 1;
}

/** Turn one die (.wf-wurf) to face n. `wurf: true` adds whole turns and the toss. */
export function dreheWuerfel(wurfEl, n, { wurf = true, index = 0 } = {}) {
  const die = wurfEl.querySelector("[data-wf-die]");
  const ruhig = still() || !wurf;
  const runden = Number(die.dataset.runden || 0) + (ruhig ? 0 : 2 + Math.floor(Math.random() * 2));
  die.dataset.runden = String(runden);
  const [x, y] = LAGE[n];
  // Whole turns on both axes, forward from the last throw, so it always tumbles.
  const transform = `rotateX(${x + 360 * runden}deg) rotateY(${y + 360 * (runden + (index % 2))}deg)`;
  if (!wurf) {
    die.style.transition = "none";
    die.style.transform = transform;
    void die.offsetWidth;
    die.style.transition = "";
    return;
  }
  if (!ruhig) {
    wurfEl.classList.remove("wf-toss");
    void wurfEl.offsetWidth; // restart the keyframes
    wurfEl.style.animationDelay = `${index * 0.04}s`;
    wurfEl.classList.add("wf-toss");
    setTimeout(() => wurfEl.classList.remove("wf-toss"), DAUER + 100);
  }
  die.style.transform = transform;
}

// ---- Sound ----
let ctx = null;
let rauschen = null;
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    rauschen = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const d = rauschen.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

/** One knock of a die on wood: a short filtered noise burst plus a low body tone. */
function klack(c, t, laut = 1, hoehe = 1) {
  const out = volumeOut(c);
  const src = c.createBufferSource();
  src.buffer = rauschen;
  src.playbackRate.value = 0.8 + Math.random() * 0.6;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = (1800 + Math.random() * 1800) * hoehe;
  bp.Q.value = 1.4;
  const g = c.createGain();
  g.gain.value = 0.55 * laut;
  src.connect(bp).connect(g).connect(out);
  src.start(t);

  const o = c.createOscillator();
  const og = c.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime((260 + Math.random() * 80) * hoehe, t);
  o.frequency.exponentialRampToValueAtTime(140 * hoehe, t + 0.06);
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.18 * laut, t + 0.004);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(og).connect(out);
  o.start(t);
  o.stop(t + 0.09);
}

// A short shake in the hand, then the die hitting the table. Loaded on first use.
const AUFNAHMEN = { schuetteln: "/sounds/dice/dieShuffle1.mp3", wurf: ["/sounds/dice/dieThrow1.mp3", "/sounds/dice/dieThrow2.mp3"] };
let puffer = null; // { schuetteln, wurf: [] } once decoded
let laedt = null;
function ladeAufnahmen(c) {
  if (puffer || laedt) return;
  const hole = (url) => fetch(withBase(url)).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, nein) => c.decodeAudioData(b, ok, nein)));
  laedt = Promise.all([hole(AUFNAHMEN.schuetteln), ...AUFNAHMEN.wurf.map(hole)])
    .then(([s, ...w]) => { puffer = { schuetteln: s, wurf: w }; })
    .catch(() => { laedt = null; });
}
/** Load the recordings early (call on the first touch), so the first throw has them. */
export function wuerfelTonVorladen() {
  const c = ac();
  if (c) ladeAufnahmen(c);
}
function spiele(c, buf, t, { laut = 1, von = 0, dauer, ausblenden = 0 } = {}) {
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = 0.94 + Math.random() * 0.12;
  const g = c.createGain();
  g.gain.setValueAtTime(laut, t);
  if (dauer && ausblenden) {
    g.gain.setValueAtTime(laut, t + dauer - ausblenden);
    g.gain.linearRampToValueAtTime(0.0001, t + dauer);
  }
  src.connect(g).connect(volumeOut(c));
  src.start(t, von, dauer);
}

/** The rattle of `anzahl` dice and one firm knock per die when they land. */
export function wurfTon(anzahl = 1) {
  try {
    const c = ac();
    if (!c) return;
    ladeAufnahmen(c);
    if (puffer) {
      // Shake in the hand while the die goes up, then the throw so its knocks fall on the
      // landing (58 % of the toss in die.css) and the small bounces after it.
      const t0 = c.currentTime + 0.01;
      spiele(c, puffer.schuetteln, t0, { laut: 0.8, von: 0.1, dauer: 0.42, ausblenden: 0.12 });
      for (let i = 0; i < Math.min(anzahl, 3); i++) {
        const w = puffer.wurf[(i + Math.floor(Math.random() * 2)) % puffer.wurf.length];
        spiele(c, w, t0 + 0.4 + i * 0.07, { laut: anzahl > 1 ? 0.75 : 1 });
      }
      return;
    }
    const t0 = c.currentTime;
    // Knocks that get sparser and quieter, as a die tumbles out; more dice, each a bit quieter.
    const leiser = 1 / Math.sqrt(anzahl);
    let t = 0.05;
    while (t < 0.85) {
      for (let i = 0; i < anzahl; i++) klack(c, t0 + t + Math.random() * 0.03, (0.35 + Math.random() * 0.35) * leiser);
      t += 0.06 + t * 0.18 + Math.random() * 0.05;
    }
    for (let i = 0; i < anzahl; i++) klack(c, t0 + DAUER / 1000 - 0.16 + i * 0.05, anzahl > 2 ? 0.75 : 1);
  } catch {
    // No sound is never worth an error.
  }
}

/** A token's step on the board: a light wooden tap, a little higher each step. */
export function schrittTon(nr = 0) {
  try {
    const c = ac();
    if (!c) return;
    klack(c, c.currentTime, 0.5, 1.3 + nr * 0.06);
  } catch { /* silent */ }
}

/** Arrived at the goal: a short rising fanfare. */
export function zielTon() {
  try {
    const c = ac();
    if (!c) return;
    const out = volumeOut(c);
    [523, 659, 784, 1047].forEach((f, i) => {
      const t = c.currentTime + i * 0.11;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (i === 3 ? 0.5 : 0.16));
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.55);
    });
  } catch { /* silent */ }
}

// ---- Settings shared by the tool and the game (sound on/off, how many dice) ----
export const EINSTELLUNG_KEY = "dice.settings";
export function liesEinstellung() {
  try { return JSON.parse(localStorage.getItem(EINSTELLUNG_KEY)) || {}; } catch { return {}; }
}
export function schreibEinstellung(s) {
  try { localStorage.setItem(EINSTELLUNG_KEY, JSON.stringify({ ...liesEinstellung(), ...s })); } catch { /* private mode */ }
}
