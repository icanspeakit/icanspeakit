// Guess my job: the room (port of deutschacademy src/lib/berufeRaten/room.js). Supabase Realtime
// (presence + broadcast) on the public key, no table. Made for a class that is NOT in one room:
// every learner at home on their own phone or laptop, talking in a video call; this page is the
// notes on the foreheads. Nobody is the server: the player in the room longest (smallest `at`)
// keeps the state, so the room survives the creator leaving.
//
// Channel `berufe:<course>:<PIN>-<room>` (one class PIN, one channel per breakout room; the
// course code keeps the five courses apart on one Supabase project). Presence:
// { id, name, avatar, at, pub: { x, y }, teacher? } — pub is the phone's ECDH key (../hochstapler/crypto.js).
//
//   host → all  state  the public state (game.js), every change and every BEAT_MS
//   any  → host act    { id, a, … }                  an action, see game.js apply()
//   any  → all  card   { from, round, about, to, box }  a note about `about`, sealed for `to`
//                       alone (AAD "card|round|about|to"); never sent to `about` itself
//   any  → all  want   { id, round }                 "I (re)joined: send me the notes"
//   any  → all  show   { round, about, card }        a guessed note, in clear: the round is over for it
//
// Why sealed: a broadcast reaches every phone, and a learner with the browser's network tab
// open would read their own note. Sealed per reader, the note about you never reaches you in a
// form you can open.
//
// The course sites run the offline stand-in for Supabase (src/lib/backend.js) until Edgar turns
// realtime on: the channel then reports CHANNEL_ERROR and the page says the game cannot connect yet.
import course from "virtual:icanspeak/course";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { cleanName, makeId, makePin } from "@icanspeak/core/live/protocol.js";
import { loadKeys, makeKeys, pairKeys, seal, unseal } from "../hochstapler/crypto.js";

export { cleanName, makePin };
export const BEAT_MS = 4000;
const CARD_BYTES = 320;

/** The PIN from a typed code or a pasted link: six digits, not starting with 0. */
export function readPin(raw) {
  const m = String(raw ?? "").match(/[1-9]\d{5}/);
  return m ? m[0] : "";
}

/** Breakout rooms: one class PIN, one channel per room number (1–30); 0 = the main session,
 *  where the class waits and watches the demo round before the breakout rooms open. */
export const PLENUM = 0;
export const MAX_RAEUME = 30;
export const readRaum = (raw) => {
  const n = parseInt(String(raw ?? "").replace(/\D/g, ""), 10);
  return n >= 1 && n <= MAX_RAEUME ? n : 0;
};
export const roomKey = (pin, raum) => `${pin}-${raum}`;
const channelOf = (key) => `berufe:${course.code}:${key}`;

/**
 * The teacher's overview: listens to rooms 1…n of a class without joining them (no presence of
 * its own, so no player sees the teacher, and no note is ever sealed for the teacher).
 * @param {(raum: number, info: { players?: object[], state?: object }) => void} onRoom
 */
export function watchRooms(pin, n, onRoom) {
  const supabase = createBrowserSupabase();
  const chans = [];
  for (let raum = 1; raum <= n; raum++) {
    const ch = supabase.channel(channelOf(roomKey(pin, raum)), { config: { broadcast: { self: false } } });
    ch.on("presence", { event: "sync" }, () => {
      const players = Object.values(ch.presenceState()).map((m) => m[m.length - 1]).filter((p) => p?.id).sort((a, b) => a.at - b.at);
      onRoom(raum, { players });
    });
    ch.on("broadcast", { event: "state" }, ({ payload }) => onRoom(raum, { state: payload }));
    ch.subscribe();
    chans.push(ch);
  }
  return () => chans.forEach((c) => supabase.removeChannel(c));
}

const seatKey = (pin) => `isk-berufe-seat-${pin}`;

function loadSeat(pin) {
  try { return JSON.parse(sessionStorage.getItem(seatKey(pin)) || "null"); } catch { return null; }
}
function saveSeat(pin, seat) {
  try { sessionStorage.setItem(seatKey(pin), JSON.stringify(seat)); } catch {}
}

/**
 * Joins (or opens) room `pin` (the roomKey: "<PIN>-<room>").
 * @param {{ pin: string, name: string, avatar: string, teacher?: boolean,
 *   onPlayers(list): void, onState(s): void, onAct(act): void, onCard(about, card, from, round): void,
 *   onWant(id, round): void, onShow(about, card, round): void, onStatus(s: "live"|"error"): void }} o
 */
export async function joinRoom(o) {
  const { pin } = o;
  const old = loadSeat(pin);
  const keys = old?.jwk ? await loadKeys(old.jwk).catch(() => null) : null;
  const k = keys ?? (await makeKeys());
  const me = { id: old?.id ?? makeId(), name: cleanName(o.name), avatar: o.avatar, at: old?.at ?? Date.now(), pub: k.pub, ...(o.teacher ? { teacher: true } : {}) };
  saveSeat(pin, { id: me.id, at: me.at, jwk: k.jwk });

  const supabase = createBrowserSupabase();
  const ch = supabase.channel(channelOf(pin), { config: { broadcast: { self: false }, presence: { key: me.id } } });
  let players = [];
  let closed = false;
  const pairs = new Map(); // `${otherId}|${forId}|${x}` → Promise<{ aes }>

  /** The key between me and `other`, for notes addressed to `forId` (one of the two). */
  function pairWith(other, forId) {
    const key = `${other.id}|${forId}|${other.pub?.x}`;
    if (!pairs.has(key)) pairs.set(key, pairKeys(k.priv, other.pub, pin, forId));
    return pairs.get(key);
  }

  ch.on("presence", { event: "sync" }, () => {
    players = Object.values(ch.presenceState())
      .map((metas) => metas[metas.length - 1])
      .filter((p) => p?.id && p.pub)
      .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    o.onPlayers(players);
  });
  ch.on("broadcast", { event: "state" }, ({ payload }) => o.onState(payload));
  ch.on("broadcast", { event: "act" }, ({ payload }) => o.onAct(payload));
  ch.on("broadcast", { event: "want" }, ({ payload }) => payload?.id && o.onWant(payload.id, payload.round));
  ch.on("broadcast", { event: "show" }, ({ payload }) => payload?.about && o.onShow(payload.about, payload.card, payload.round));
  ch.on("broadcast", { event: "card" }, async ({ payload: p }) => {
    if (!p || p.to !== me.id || p.about === me.id) return;
    const from = players.find((x) => x.id === p.from);
    if (!from) return;
    const { aes } = await pairWith(from, me.id);
    const card = await unseal(aes, p.box, `card|${p.round}|${p.about}|${me.id}`);
    if (card) o.onCard(p.about, card, p.from, p.round);
  });
  ch.subscribe(async (status) => {
    if (closed) return;
    if (status === "SUBSCRIBED") {
      await ch.track(me);
      o.onStatus("live");
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      o.onStatus("error");
    }
  });

  const send = (event, payload) => !closed && ch.send({ type: "broadcast", event, payload });

  return {
    pin,
    me,
    get players() { return players; },
    isHost: () => players[0]?.id === me.id,
    state: (s) => send("state", s),
    act: (a) => send("act", { ...a, id: a.id ?? me.id }),
    want: (round) => send("want", { id: me.id, round }),
    show: (round, about, card) => send("show", { round, about, card }),
    /** Seals the note about `about` for every player here except `about` (or only for `onlyTo`). */
    async card(round, about, card, onlyTo = null) {
      const to = players.filter((p) => p.id !== about && p.id !== me.id && (!onlyTo || p.id === onlyTo));
      await Promise.all(to.map(async (p) => {
        const { aes } = await pairWith(p, p.id);
        const box = await seal(aes, card, `card|${round}|${about}|${p.id}`, CARD_BYTES);
        send("card", { from: me.id, round, about, to: p.id, box });
      }));
    },
    leave() {
      if (closed) return;
      closed = true;
      try { sessionStorage.removeItem(seatKey(pin)); } catch {}
      supabase.removeChannel(ch);
    },
  };
}
