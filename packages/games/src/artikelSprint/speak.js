// Bruno Kart: reads the right answer out after a miss ("el agua"). Where a question carries a
// recording (/audio/wortschatz/<audio>.mp3) it plays that; for everything else (questions.js sets no
// clip at the moment, a clip that does not load) the browser's voice for the course locale reads
// the text, a voice of the locale's country first. Silent while the game is muted.

import { applyVolume, speechVolume } from "../spieleEinstellungen.js";
import { isMuted } from "./sound.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import course from "virtual:icanspeak/course";

// The course locale's voice, its country first (es-ES, then any es voice).
const [LANG, REGION] = course.locale.split("-");
const VOICE_EXACT = new RegExp(`^${LANG}(-|_)${REGION}`, "i");
const VOICE_ANY = new RegExp(`^${LANG}(-|_)`, "i");

let clip = null;

function voice(text) {
  try {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = course.locale;
    u.rate = 0.9;
    u.volume = speechVolume();
    const v = synth.getVoices().find((x) => VOICE_EXACT.test(x.lang)) ?? synth.getVoices().find((x) => VOICE_ANY.test(x.lang));
    if (v) u.voice = v;
    synth.speak(u);
  } catch { /* no speech: the toast says it in writing */ }
}

/** Stops whatever is being read. */
export function stopSpeaking() {
  try { clip?.pause(); } catch {}
  clip = null;
  try { window.speechSynthesis?.cancel(); } catch {}
}

/** `{ audio, say }` of a question or a missed item. `force` plays even when muted (the listen button). */
export function speak({ audio, say } = {}, { force = false } = {}) {
  if (isMuted() && !force) return;
  stopSpeaking();
  if (!audio) return voice(say);
  let fell = false;
  const fallback = () => { if (!fell) { fell = true; voice(say); } };
  const a = applyVolume(new Audio(withBase(`/audio/wortschatz/${audio}.mp3`)));
  clip = a;
  a.addEventListener("error", fallback);
  a.play().catch(fallback);
}
