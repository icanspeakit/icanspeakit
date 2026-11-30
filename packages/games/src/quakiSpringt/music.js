// Quaki springt: the music, synthesised (WebAudio on the games' shared context, no files).
// Jazzy techno house with an arcade edge: four-on-the-floor kick, shuffled hats, a clap on 2 and
// 4, a syncopated house bass, Rhodes-like jazz chords (ii–V–I–vi with 9ths and 13ths) as stabs,
// and a square-wave arpeggio on top, like an old climbing game in a club. All our own patterns.
// Each level has its own key and a little more tempo – the tower gets faster as he climbs.
// Switching level crossfades on the next bar.

import { volumeOut } from "../spieleEinstellungen.js";
import { audio, isMuted } from "../artikelSprint/sound.js";

// Chords as MIDI notes (voicing without the root; the bass plays the root).
const TRACKS = [
  { bpm: 120, roots: [38, 43, 36, 45], chords: [[53, 57, 60, 64], [53, 57, 59, 64], [52, 55, 59, 62], [55, 60, 64, 67]] }, // A1 C major: Dm9 G13 Cmaj9 Am9
  { bpm: 122, roots: [41, 46, 39, 36], chords: [[56, 60, 63, 67], [56, 60, 62, 67], [55, 58, 62, 65], [58, 63, 67, 70]] }, // A2 E♭ major: Fm9 B♭13 E♭maj9 Cm9
  { bpm: 124, roots: [45, 38, 43, 40], chords: [[55, 59, 60, 64], [54, 57, 60, 64], [54, 57, 59, 62], [55, 59, 62, 66]] }, // B1 G major: Am9 D9 Gmaj9 Em9
  { bpm: 126, roots: [39, 44, 37, 46], chords: [[54, 58, 61, 65], [54, 58, 60, 65], [53, 56, 60, 63], [56, 61, 65, 68]] }, // B2 D♭ major: E♭m9 A♭13 D♭maj9 B♭m9
  { bpm: 128, roots: [43, 36, 41, 38], chords: [[58, 62, 65, 69], [58, 62, 64, 69], [57, 60, 64, 67], [60, 65, 69, 72]] }, // C1 F major: Gm9 C13 Fmaj9 Dm9
];

// One bar = 16 sixteenths. 1 = hit.
const KICK = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const CLAP = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
const HAT = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]; // open hat on the off-beats
const TICK = [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0]; // closed hats in between
// Bass: semitones above the bar's root (null = rest). House bounce with a jazzy walk-up.
const BASS = [
  [0, null, null, 12, null, null, 0, null, null, 0, null, 12, null, 10, null, 7],
  [0, null, null, 12, null, null, 0, null, 3, null, 5, null, 7, null, 10, null],
];
// Chord stabs: where the Rhodes hits (16ths) and how long it rings (in 16ths).
const STABS = [[3, 2], [6, 1], [10, 3], [14, 1]];
// Arp: chord tone index (0–3, +4 = octave up), null = rest. Two phrases, alternating every 4 bars.
const ARP = [
  [0, 1, 2, 3, 6, 3, 2, 1, 0, 1, 2, 3, 6, 7, 6, 3],
  [7, null, 6, null, 3, 2, null, 3, null, 2, 1, null, 0, null, 2, null],
];

const LOOK = 0.15;
const VOLUME = 0.3;
const SWING = 0.12; // the late 16ths come this share of a 16th later
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

export function createMusic() {
  let master = null;
  let bus = null;
  let noise = null;
  let timer = 0;
  let level = 0;
  let want = 0; // level to switch to on the next bar
  let step = 0; // sixteenths since start
  let next = 0;

  function setup(c) {
    if (master) return;
    master = c.createGain();
    master.gain.value = 0;
    // a gentle glue compressor, so kick and stabs sit together at low volume
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.attack.value = 0.01;
    comp.release.value = 0.2;
    bus = c.createGain();
    bus.connect(comp).connect(master).connect(volumeOut(c));
    const len = Math.floor(c.sampleRate * 0.5);
    noise = c.createBuffer(1, len, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  const env = (g, t, peak, a, dec) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  };

  function kick(c, t) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    env(g, t, 0.9, 0.002, 0.28);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.32);
  }

  function hiss(c, t, { type = "highpass", freq = 8000, q = 0.7, peak = 0.12, dec = 0.04 } = {}) {
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    env(g, t, peak, 0.001, dec);
    src.connect(f).connect(g).connect(bus);
    src.start(t);
    src.stop(t + dec + 0.05);
  }

  function clap(c, t) {
    // three quick bursts, the way a hand clap smears
    for (const d of [0, 0.011, 0.022]) hiss(c, t + d, { type: "bandpass", freq: 1400, q: 1.2, peak: 0.28, dec: d === 0.022 ? 0.14 : 0.02 });
  }

  function bass(c, t, m, dur) {
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = "sawtooth";
    o.frequency.value = hz(m);
    f.type = "lowpass";
    f.Q.value = 6;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(160, t + dur);
    env(g, t, 0.32, 0.005, dur);
    o.connect(f).connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function rhodes(c, t, notes, dur) {
    // sine + a soft bell partial, with a quick tremolo: an electric piano in a few lines
    for (const m of notes) {
      const g = c.createGain();
      env(g, t, 0.05, 0.004, dur);
      const trem = c.createGain();
      trem.gain.value = 1;
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.value = 0.25;
      lfo.connect(depth).connect(trem.gain);
      for (const [mul, vol] of [[1, 1], [4, 0.12]]) {
        const o = c.createOscillator();
        const v = c.createGain();
        o.type = "sine";
        o.frequency.value = hz(m) * mul;
        v.gain.value = vol;
        o.connect(v).connect(g);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
      g.connect(trem).connect(bus);
      lfo.start(t);
      lfo.stop(t + dur + 0.1);
    }
  }

  function arp(c, t, m) {
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = "square";
    o.frequency.value = hz(m);
    f.type = "lowpass";
    f.frequency.value = 2600;
    env(g, t, 0.035, 0.003, 0.11);
    o.connect(f).connect(g).connect(bus);
    o.start(t);
    o.stop(t + 0.16);
  }

  function schedule() {
    const c = audio();
    if (!c || !master) return;
    const six = 60 / (TRACKS[level] ?? TRACKS[0]).bpm / 4;
    if (next < c.currentTime) next = c.currentTime + 0.05;
    while (next < c.currentTime + LOOK) {
      const pos = step % 16;
      if (pos === 0 && want !== level) level = want; // new level on the bar
      const tr = TRACKS[level] ?? TRACKS[0];
      const bar = Math.floor(step / 16);
      const ci = bar % 4;
      const t = next + (pos % 2 ? SWING * six : 0);
      // the first bar of a level is drums only, then everything comes in
      const full = step >= 16;
      if (KICK[pos]) kick(c, t);
      if (CLAP[pos] && full) clap(c, t);
      if (HAT[pos]) hiss(c, t, { freq: 7000, peak: 0.07, dec: 0.12 });
      if (TICK[pos]) hiss(c, t, { freq: 9000, peak: 0.035, dec: 0.025 });
      const b = BASS[Math.floor(bar / 2) % 2][pos];
      if (b != null && full) bass(c, t, tr.roots[ci] + b, six * 1.6);
      for (const [p, len] of STABS) if (p === pos && full) rhodes(c, t, tr.chords[ci], six * len * 1.4);
      // the arp sits out every other 8 bars: room to breathe
      const a = ARP[Math.floor(bar / 4) % 2][pos];
      if (a != null && bar % 16 >= 8) {
        const ch = tr.chords[ci];
        arp(c, t, ch[a % 4] + 12 * (1 + Math.floor(a / 4)));
      }
      step++;
      next += six;
    }
  }

  function fade(to, secs) {
    const c = audio();
    if (!c || !master) return;
    const t = c.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(to, t + secs);
  }

  return {
    play(lv = level) {
      const c = audio();
      if (!c) return;
      setup(c);
      level = want = lv;
      if (!timer) {
        step = 0;
        next = c.currentTime + 0.1;
        timer = setInterval(schedule, 40);
      }
      fade(isMuted() ? 0 : VOLUME, 0.6);
    },
    /** A new level: the next bar switches key and tempo. */
    level(lv) {
      want = lv;
    },
    stop() {
      fade(0, 0.4);
      clearInterval(timer);
      timer = 0;
    },
    syncMute() { if (timer) fade(isMuted() ? 0 : VOLUME, 0.2); },
  };
}
