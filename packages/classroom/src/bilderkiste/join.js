// The live PIN page finds a picture box too (an addition: upstream reaches the picture box only by
// its QR code; the teacher's page shows a PIN, so the PIN page should take it). Listens only.
import { channelName, zeigtOfPresence } from "./protocol.js";

/**
 * Calls `onFound()` once a picture box's teacher is on the channel of `pin`. Returns stop().
 * @param {any} supabase the browser client
 * @param {string} pin
 * @param {() => void} onFound
 */
export function watchBilderkiste(supabase, pin, onFound) {
  const ch = supabase.channel(channelName(pin), { config: { presence: { key: "" } } });
  let done = false;
  const stop = () => { if (done) return; done = true; supabase.removeChannel(ch); };
  ch.on("presence", { event: "sync" }, () => {
    if (done || zeigtOfPresence(ch.presenceState()) === null) return;
    stop();
    onFound();
  });
  ch.subscribe(() => {});
  return stop;
}
