// Shared pieces of the dialogue games (Lindenau, Knigge-Simulator).
//
// Speech: a line's own clip (Azure, made by a scripts/generate-*-audio.mjs); the browser voice
// when the clip is missing or cannot play; quiet if there is neither. `npc`: a person's line –
// the game's onTalk(true/false) lets their head talk along.
//
// The browser voice is the course locale's (course.locale, "es-ES"): that exact locale first,
// then any voice of the language. Switches (src/course/games.js): features.strictVoice (French):
// never another language's voice, stay quiet instead (a voice of another language reading the course language teaches the wrong
// sounds). features.voiceClipNoBase (English): the clip URL is audioUrl() as it is, without
// withBase() around it (the same on the website, where audioUrl() already adds the base).
import course from "virtual:icanspeak/course";
import games from "virtual:icanspeak/app/course/games.js";
import { applyVolume, speechVolume } from "./spieleEinstellungen.js";
import { audioUrl } from "virtual:icanspeak/app/lib/audioSource.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";

const LOCALE = course.locale;
const EXACT = LOCALE.toLowerCase();
const LANG = course.code;
const STRICT = !!games.features.strictVoice;
const clipUrl = games.features.voiceClipNoBase ? (p) => audioUrl(p) : (p) => withBase(audioUrl(p));

let deVoice; // the course-language browser voice (name kept from the German original)
if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.addEventListener?.("voiceschanged", () => { deVoice = undefined; });
}
const isCourseVoice = (v, exact) => {
  const l = (v.lang ?? "").toLowerCase().replace("_", "-");
  return exact ? l.startsWith(EXACT) : l === LANG || l.startsWith(LANG + "-");
};

/** A French line for the screen: the no-break space French print puts before ? ! : ; and
 *  inside « ». The data keeps plain spaces (tiles, matching); English never has a space there. */
export const frSpace = (s) => String(s ?? "").replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ");

function pickVoice(all) {
  if (STRICT) return all.find((v) => isCourseVoice(v, true)) || all.find((v) => isCourseVoice(v, false)) || null;
  return all.find((v) => v.lang?.toLowerCase().replace("_", "-").startsWith(EXACT)) || all.find((v) => v.lang?.toLowerCase().startsWith(LANG)) || null;
}

/** @param {(clip: string) => string} clipPath where a clip id's mp3 lives */
export function createVoice(clipPath) {
  let current = null;
  let onTalk = () => {};

  function speak(text, npc = false) {
    const s = window.speechSynthesis;
    if (!s) return;
    if (STRICT) {
      const all = s.getVoices();
      if (deVoice === undefined && all.length) deVoice = pickVoice(all);
      s.cancel();
      // Voices listed, none of the course language: stay quiet rather than read it with another language's sounds.
      if (all.length && !deVoice) { if (npc) onTalk(false); return; }
    } else {
      if (deVoice === undefined) deVoice = pickVoice(s.getVoices());
      s.cancel();
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE;
    if (deVoice) u.voice = deVoice;
    u.rate = 0.9;
    u.volume = speechVolume();
    if (npc) {
      u.onstart = () => onTalk(true);
      u.onend = u.onerror = () => onTalk(false);
    }
    s.speak(u);
  }

  function say(clip, text, npc = false) {
    current?.pause();
    current = null;
    window.speechSynthesis?.cancel();
    onTalk(false);
    if (!clip) return speak(text, npc);
    const a = applyVolume(new Audio(clipUrl(clipPath(clip))));
    current = a;
    let fell = false;
    const fallback = () => {
      if (fell || current !== a) return;
      fell = true;
      speak(text, npc);
    };
    if (npc) {
      a.addEventListener("playing", () => current === a && onTalk(true));
      for (const ev of ["ended", "pause"]) a.addEventListener(ev, () => onTalk(false));
    }
    a.addEventListener("error", fallback, { once: true });
    // NotAllowedError = no tap before it (autoplay rule): nothing to fall back to either.
    a.play().catch((e) => { if (e?.name !== "NotAllowedError") fallback(); });
  }

  return {
    say,
    speak,
    setOnTalk(fn) { onTalk = fn; },
    /** Holds the line (pause screen) … */
    pause() { current?.pause(); window.speechSynthesis?.pause?.(); },
    /** … and goes on with it. */
    resume() {
      if (current && !current.ended) current.play().catch(() => {});
      window.speechSynthesis?.resume?.();
    },
    stop() { current?.pause(); current = null; window.speechSynthesis?.cancel(); onTalk(false); },
  };
}
