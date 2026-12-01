// Picture box (Bilderkiste): the teacher pastes or drops pictures (a book page, a screenshot, a
// photo of the board) onto a big white canvas and shows one to the class at a time. Same idea as
// the writing board's book photo: a Supabase Realtime channel and nothing else, no table, no
// account, nothing stored on a server. Channel "bk:<pin>". The teacher's pictures stay in the
// browser (IndexedDB, see lehrkraft.js). Port of deutschacademy src/lib/bilderkiste/protocol.js
// (03ee0271, 721faeea, da422281).
//
// Events: teacher "bild" {id, data} (the shown picture), teacher "hallo" {id} (what is shown now,
// "" = nothing), phone "frage" {id} (asks for the picture it lacks). Presence of the teacher
// carries {role: "host", bild: id}. Every inbound picture goes through readBild (JPEG data URL only).
import { BILD_ID_RE, BILD_MAX, hashOf, readBild } from "../schreibtafel/protocol.js";
import { PIN_RE, makePin, pinFromInput } from "../liveUebung/protocol.js";

export { BILD_MAX, hashOf, readBild, PIN_RE, makePin, pinFromInput };
export const channelName = (pin) => `bk:${pin}`;
export const readId = (raw) => (typeof raw === "string" && BILD_ID_RE.test(raw) ? raw : "");

/** The id the teacher shows now, from a presence state ("" = nothing shown); null = no teacher in the room. */
export function zeigtOfPresence(state) {
  for (const list of Object.values(state ?? {})) {
    for (const p of Array.isArray(list) ? list : []) if (p?.role === "host") return readId(p.bild);
  }
  return null;
}
