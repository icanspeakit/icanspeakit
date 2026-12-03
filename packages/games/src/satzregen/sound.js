// Regi's Sentence Rain: sounds and the music loop, all made with WebAudio (no files).
// Port of deutschacademy src/lib/satzregen/sound.js (port-satzregen-polish).
//   move    soft tick (a pencil tap)          drop   paper thump
//   clear   chime, a step higher per streak    stone  stone crunch
//   hold    paper slide                        radier rubbing
//   level   two rising notes                   danger heartbeat-like double tick
//   over    falling three notes
// The music is Brazilian funk with jazz colours: 808 kick in the 3-3-2 tamborzão groove, clap,
// tom, swung hats, jazz-chord stabs, a bass line and a lead on the Korobeiniki tune (Russian folk
// song, public domain). It runs a little faster with each speed level and ducks while a sentence
// is read. One mute switch for everything; it is remembered (satzregen.mute, try/catch). The
// shared game volume (spieleEinstellungen.js) sits behind the master gain.
import { volumeOut } from "../spieleEinstellungen.js";

const MUTE_KEY = "satzregen.mute";

export function makeSound() {
  let ac = null;
  let master = null;
  let musicGain = null;
  let noiseBuf = null;
  let muted = false;
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {}

  function ctx() {
    if (!ac) {
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = muted ? 0 : 1;
        master.connect(volumeOut(ac));
        musicGain = ac.createGain();
        musicGain.gain.value = 0.32;
        musicGain.connect(master);
      } catch {
        return null;
      }
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }

  function noise(at, dur, gain, freq, type = "bandpass", q = 0.8, out = null) {
    const c = ctx();
    if (!c) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    const t = c.currentTime + at;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(out || master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function tone(at, freq, dur, type = "sine", gain = 0.12, slide = null, out = null) {
    const c = ctx();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out || master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]; // C D E G A C

  const sfx = {
    move: () => noise(0, 0.035, 0.12, 3200, "highpass", 0.5),
    drop: () => {
      noise(0, 0.12, 0.35, 380, "lowpass", 0.7);
      tone(0, 120, 0.12, "sine", 0.18, 70);
    },
    clear: (combo = 1) => {
      const k = Math.min(combo - 1, 3);
      [0, 2, 4].forEach((n, i) => tone(i * 0.07, NOTES[(n + k) % NOTES.length] * (n + k >= NOTES.length ? 2 : 1), 0.45, "triangle", 0.11));
      tone(0.21, NOTES[5] * (k > 1 ? 1.5 : 1), 0.6, "sine", 0.07);
    },
    stone: () => {
      noise(0, 0.32, 0.4, 260, "lowpass", 1.2);
      noise(0.04, 0.22, 0.25, 900, "bandpass", 2);
      tone(0, 98, 0.35, "square", 0.05, 60);
    },
    hold: () => noise(0, 0.18, 0.12, 1800, "bandpass", 0.6),
    no: () => tone(0, 220, 0.09, "square", 0.04),
    radier: () => {
      for (let i = 0; i < 5; i++) noise(i * 0.07, 0.06, 0.18, 1400 + (i % 2) * 600, "bandpass", 1.5);
    },
    level: () => {
      tone(0, 659.25, 0.18, "triangle", 0.1);
      tone(0.12, 987.77, 0.35, "triangle", 0.1);
    },
    danger: () => {
      tone(0, 70, 0.09, "sine", 0.22);
      tone(0.14, 66, 0.09, "sine", 0.16);
    },
    over: () => [523.25, 415.3, 329.63].forEach((f, i) => tone(i * 0.22, f, 0.5, "triangle", 0.1)),
  };

  /* --------------------------------------------------------------- music ---- */
  // 16 sixteenth steps per bar at ~128 BPM, odd steps swung a little late.
  //   kick  x..x....x..x....  (3-3-2 tamborzão)     clap  ....x.......x...
  //   tom   ..x...x...x.x..x                         hats  every 8th, ghost 16ths
  // Over it an eight-bar lead on the Korobeiniki tune, with jazz chords (m9, 7♯9, maj9) as soft
  // Rhodes-like stabs and a walking-ish bass.
  const KICK = [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0];
  const CLAP = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
  const TOM = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1];
  const STAB = [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0];
  const BASSLINE = [[0, 0], [3, 0], [6, 7], [8, 0], [11, 12], [14, 10]]; // [step, semitones over root]
  // per bar: chord voicing (MIDI), bass root (MIDI), melody [step, MIDI, length in steps]
  const SONG = [
    { ch: [60, 64, 67, 71], root: 45, mel: [[0, 76, 4], [4, 71, 2], [6, 72, 2], [8, 74, 4], [12, 72, 2], [14, 71, 2]] }, // Am9
    { ch: [60, 64, 67, 71], root: 45, mel: [[0, 69, 4], [4, 69, 2], [6, 72, 2], [8, 76, 4], [12, 74, 2], [14, 72, 2]] }, // Am9
    { ch: [56, 62, 67], root: 40, mel: [[0, 71, 6], [6, 72, 2], [8, 74, 4], [12, 76, 4]] }, // E7♯9
    { ch: [60, 64, 67, 71], root: 45, mel: [[0, 72, 4], [4, 69, 4], [8, 69, 6]] }, // Am9
    { ch: [53, 57, 60, 64], root: 38, mel: [[2, 74, 4], [6, 77, 2], [8, 81, 4], [12, 79, 2], [14, 77, 2]] }, // Dm9
    { ch: [52, 55, 59, 62], root: 36, mel: [[0, 76, 6], [6, 72, 2], [8, 76, 4], [12, 74, 2], [14, 72, 2]] }, // Cmaj9
    { ch: [56, 62, 67], root: 40, mel: [[0, 71, 4], [4, 71, 2], [6, 72, 2], [8, 74, 4], [12, 76, 4]] }, // E7♯9
    { ch: [60, 64, 67, 71], root: 45, mel: [[0, 72, 4], [4, 69, 4], [8, 69, 4]] }, // Am9
  ];
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const STEP_S = 60 / 128 / 4;
  let step = 0;
  let bar = 0;
  let timer = 0;
  let speed = 1;
  let playing = false;
  function hit() {
    const out = musicGain;
    const part = SONG[bar % SONG.length];
    const len = (n) => (n * STEP_S) / speed;
    if (KICK[step]) tone(0, 160, 0.22, "sine", 0.5, 42, out); // 808 punch
    if (CLAP[step]) [0, 0.012, 0.024].forEach((d) => noise(d, 0.09, 0.24, 1400, "bandpass", 1.1, out));
    if (TOM[step]) {
      tone(0, 240, 0.12, "triangle", 0.12, 150, out);
      noise(0, 0.03, 0.06, 2500, "bandpass", 2, out);
    }
    noise(0, step % 2 ? 0.025 : 0.045, step % 2 ? 0.035 : 0.08, 8000, "highpass", 0.7, out); // hats
    for (const [at, iv] of BASSLINE) if (at === step) tone(0, hz(part.root + iv), len(2.5), "triangle", 0.16, null, out);
    if (STAB[step]) part.ch.forEach((m, i) => tone(i * 0.008, hz(m), len(2.5), "sine", 0.035, null, out)); // Rhodes-ish
    for (const [at, m, n] of part.mel)
      if (at === step) {
        tone(0, hz(m), len(n) * 0.9, "triangle", 0.075, null, out);
        tone(0, hz(m) * 2, len(n) * 0.5, "sine", 0.018, null, out); // a little shine on top
      }
  }
  function tick() {
    if (!playing) return;
    if (!muted && ctx()) hit();
    const odd = step % 2 === 1;
    step = (step + 1) % 16;
    if (!step) bar++;
    const d = STEP_S / speed;
    timer = setTimeout(tick, 1000 * d * (odd ? 0.82 : 1.18)); // swing
  }

  return {
    play(name, arg) {
      if (muted) return;
      try {
        sfx[name]?.(arg);
      } catch {}
    },
    musicStart() {
      if (playing) return;
      playing = true;
      step = 0;
      bar = 0;
      if (!muted) ctx();
      tick();
    },
    musicStop() {
      playing = false;
      clearTimeout(timer);
    },
    /** Speed level 1 → normal, each level ~4 % faster, at most 1.3× (funk stays a groove). */
    musicSpeed(level) {
      speed = Math.min(1.3, 1 + (level - 1) * 0.04);
    },
    duck(on) {
      if (!musicGain || !ac) return;
      musicGain.gain.setTargetAtTime(on ? 0.1 : 0.32, ac.currentTime, 0.08);
    },
    get muted() {
      return muted;
    },
    setMuted(m) {
      muted = m;
      try {
        localStorage.setItem(MUTE_KEY, m ? "1" : "0");
      } catch {}
      if (m && master && ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.02);
      if (!m && ctx()) master.gain.setTargetAtTime(1, ac.currentTime, 0.02);
    },
  };
}
