// Hamstis Nussnacht: the night tune – light, a little spooky, with a tuk-tuk techno twist.
// WebAudio only, no files. Scheduled a little ahead on the audio clock (like Article Sprint's
// engine in artikelSprint/music.js) so it doesn't stutter when a frame is late.
//
//   kick    soft four-on-the-floor               engine  tuk-tuk putter: x.xx on the root
//   ching   Thai finger cymbals: ching on 2 and 4 (open), chap on the off-beats (closed)
//   khaen   quiet reedy drone (root + fifth)     ranat   Thai xylophone lead, D minor pentatonic
// The chords sit on D with a Phrygian E♭ bar (the spooky step), D–E♭–D–C. It gets faster every
// minute: 108 BPM at dusk, 138 in the Endgegner wave, where the ranat doubles at the octave and
// the engine putters on every sixteenth. Calm (level-up choice): only drone and cymbals.
//
// It plays through the games' shared AudioContext (artikelSprint/sound.js) and the shared volume
// (spieleEinstellungen.js volumeOut); main.js switches it with the games' sound switch.
import { audio } from "../artikelSprint/sound.js";
import { volumeOut } from "../spieleEinstellungen.js";

const LOOK = 0.12; // seconds scheduled ahead
const TICK = 25; // ms between scheduler runs
const VOLUME = 0.5;
const BPM = [108, 138];

const ROOTS = [38, 39, 38, 36]; // D2 E♭2 D2 C2, one bar each
const DRONE = [[50, 57], [51, 58], [50, 57], [48, 55]];
// Ranat lead in eighths (8 a bar), 0 = rest
const LEAD_A = [
  [74, 0, 77, 79, 81, 0, 79, 77],
  [75, 0, 74, 0, 75, 77, 75, 0],
  [81, 0, 84, 81, 79, 0, 77, 79],
  [77, 0, 74, 72, 74, 0, 0, 0],
];
const LEAD_B = [
  [86, 0, 84, 81, 84, 0, 81, 79],
  [75, 77, 75, 74, 0, 0, 70, 0],
  [74, 77, 79, 81, 84, 81, 79, 77],
  [79, 0, 77, 0, 74, 0, 0, 0],
];
const SONG = [null, LEAD_A, LEAD_B, LEAD_A, LEAD_B];
const ENGINE = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1];

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function makeMusic() {
  let master = null;
  let noiseBuf = null;
  let timer = 0;
  let step = 0;
  let next = 0;
  let bpm = BPM[0];
  let turbo = false;
  let calm = false;
  let muted = false;

  function setup(c) {
    if (master) return;
    master = c.createGain();
    master.gain.value = 0;
    master.connect(volumeOut(c));
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function osc(c, t, freq, dur, { type = "sine", gain = 0.04, attack = 0.006, cutoff = 0, q = 0.7, bend = 0 } = {}) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq * (bend ? 2 ** (bend / 12) : 1), t);
    if (bend) o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = o.connect(g);
    if (cutoff) {
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = cutoff;
      f.Q.value = q;
      out = out.connect(f);
    }
    out.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function hiss(c, t, dur, gain, freq, type = "highpass") {
    const s = c.createBufferSource();
    s.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  function kick(c, t) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.2);
  }

  // finger cymbals: two inharmonic partials over a breath of noise
  function ching(c, t, open) {
    const dur = open ? 0.35 : 0.05;
    osc(c, t, 3150, dur, { type: "sine", gain: open ? 0.018 : 0.012, attack: 0.002 });
    osc(c, t, 4730, dur * 0.8, { type: "sine", gain: open ? 0.012 : 0.008, attack: 0.002 });
    hiss(c, t, open ? 0.08 : 0.03, open ? 0.03 : 0.02, 7500);
  }

  // xylophone: a struck sine with a faint high partial
  function ranat(c, t, m, len) {
    osc(c, t, hz(m), Math.max(0.25, len * 3), { gain: 0.045, attack: 0.003 });
    osc(c, t, hz(m) * 3.9, 0.08, { gain: 0.01, attack: 0.002 });
  }

  function play16(c, n, t, len) {
    const bar = Math.floor(n / 16);
    const pos = n % 16;
    const ci = bar % 4;
    const phrase = calm ? null : SONG[Math.floor(bar / 4) % SONG.length];

    // khaen drone, one long breath per bar
    if (pos === 0) for (const m of DRONE[ci]) osc(c, t, hz(m), len * 16, { type: "sawtooth", gain: 0.009, attack: 0.25, cutoff: 900 });

    // cymbals keep the night ticking, even when calm
    if (pos === 4 || pos === 12) ching(c, t, true);
    else if (pos % 4 === 2) ching(c, t, false);
    if (calm) return;

    if (pos % 4 === 0) kick(c, t);

    // tuk-tuk engine: short filtered square on the root, a slight pitch dip like a two-stroke
    if (ENGINE[pos] || turbo) {
      const accent = pos % 4 === 0;
      osc(c, t, hz(ROOTS[ci] + (pos % 8 === 6 ? 12 : 0)), len * 0.7, { type: "square", gain: accent ? 0.05 : 0.032, cutoff: accent ? 700 : 480, q: 4, bend: 0.6 });
    }

    if (phrase && pos % 2 === 0) {
      const m = phrase[ci][pos / 2];
      if (m) {
        ranat(c, t, m, len);
        if (turbo) ranat(c, t + len * 0.5, m + 12, len); // octave roll in the Endgegner wave
      }
    }

    // a tiny tuk-tuk horn at the end of phrase B
    if (phrase === LEAD_B && ci === 3 && (pos === 12 || pos === 14)) {
      osc(c, t, pos === 12 ? 660 : 523, len * 1.2, { type: "square", gain: 0.012, cutoff: 1800 });
    }
  }

  function schedule() {
    const c = audio();
    if (!c || !master) return;
    const len = 60 / bpm / 4;
    if (next < c.currentTime) next = c.currentTime + 0.05; // after a stall, don't play catch-up
    while (next < c.currentTime + LOOK) {
      play16(c, step, next, len);
      step += 1;
      next += len;
    }
  }

  function fade(to, secs) {
    const c = audio();
    if (!c || !master) return;
    const g = master.gain;
    g.cancelScheduledValues(c.currentTime);
    g.setValueAtTime(g.value, c.currentTime);
    g.linearRampToValueAtTime(to, c.currentTime + secs);
  }

  function drive(level, warp, still) {
    bpm = BPM[0] + (BPM[1] - BPM[0]) * Math.min(1, Math.max(0, level));
    turbo = !!warp;
    calm = !!still;
  }

  return {
    play({ restart = false } = {}) {
      const c = audio();
      if (!c) return;
      setup(c);
      if (restart) step = 0;
      next = c.currentTime + 0.05;
      clearInterval(timer);
      timer = setInterval(schedule, TICK);
      schedule();
      fade(muted ? 0 : VOLUME, 0.15);
    },
    stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = 0;
      fade(0, 0.25);
    },
    /** minute 0–10; the Endgegner wave turns Turbo on */
    minute(n, endgegner) { drive(n / 10, endgegner, false); },
    /** quiet during a level-up choice: only drone and cymbals */
    calm(on, n, endgegner) { drive(n / 10, endgegner, on); },
    setMuted(on) {
      muted = !!on;
      if (timer) fade(muted ? 0 : VOLUME, 0.1);
    },
  };
}
