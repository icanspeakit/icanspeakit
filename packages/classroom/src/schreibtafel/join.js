// The live PIN page (the app's LIVE_JOIN_PATH page) finds writing boards too (upstream /live asks
// both channels, lu:<pin> and st:<pin>; whichever has a teacher first wins). Live practice keeps
// its own channel: this only adds a second, listening one. Pure apart from the client passed in.
import { channelName, raumOfPresence } from "./protocol.js";

/**
 * Listens on the writing board's channel of `pin` (no track: the phone does not show up on the
 * board) and calls `onFound()` once a board's teacher is there. Returns stop().
 * @param {any} supabase the browser client
 * @param {string} pin
 * @param {() => void} onFound
 */
export function watchTafel(supabase, pin, onFound) {
  const ch = supabase.channel(channelName(pin), { config: { presence: { key: "" } } });
  let done = false;
  const stop = () => { if (done) return; done = true; supabase.removeChannel(ch); };
  ch.on("presence", { event: "sync" }, () => {
    if (done || !raumOfPresence(ch.presenceState())) return;
    stop();
    onFound();
  });
  ch.subscribe(() => {});
  return stop;
}
