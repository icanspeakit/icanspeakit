// Guess my job (port of deutschacademy src/lib/berufeRaten/game.js, "Berufe-Raten"): the rules
// as pure functions, shared by every phone (main.js) and Node checks. No language in here: the
// course's words for "I am a …" come in as `stop` (src/data/berufe-raten.json → "stop").
//
// The game, as on paper: everybody writes a job (and where it is done) on a note and sticks it
// on the forehead of the next player. You see every note but your own. In turn you ask yes/no
// questions; a "yes" lets you ask again, a "no" passes the turn. Whoever guesses their own job
// is out of the round, in the order they got it.
//
// State is public and carries no job: the notes travel sealed (room.js). The host phone (the
// one in the room longest) applies actions with `apply()` and sends the new state to all.
//
// Main session (raum 0): the class joins before the breakout rooms. Only the teacher (presence
// `teacher: true`) acts there: a demo round (`demo`) puts a random note on the TEACHER's
// forehead (the screen shared in the video call shows "?", every phone shows the job and the
// class answers), and `breakout` sends every phone on to type its breakout room number.
//
// state = { v, round, phase: "lobby"|"write"|"play"|"end"|"breakout", mode: "schreiben"|"zufall",
//           order: [id], names: { id: { name, avatar } }, target: { writer: about },
//           written: [writer], turn: id|null, asked: { id: n }, done: [id],
//           guess: { id, text, k, ok: null|true|false } | null, k,
//           demo: bool, n: breakout rooms (phase "breakout") }

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;

export function emptyState() {
  return { v: 0, round: 0, phase: "lobby", mode: "schreiben", order: [], names: {}, target: {}, written: [], turn: null, asked: {}, done: [], guess: null, k: 0, demo: false, n: 0 };
}

function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Who writes whose note: each player the next one in the (shuffled) circle. */
export function deal(ids, rnd = Math.random) {
  const order = shuffle(ids, rnd);
  const target = {};
  order.forEach((id, i) => (target[id] = order[(i + 1) % order.length]));
  return { order, target };
}

/** The writer of `about`'s note. */
export const writerOf = (s, about) => Object.keys(s.target).find((w) => s.target[w] === about) ?? null;

/**
 * Who answers for `about` (checks a guess, shows the note at the end): the writer while in the
 * room, otherwise the first player in the circle who is here and is not `about`. Every phone
 * computes the same, so exactly one acts.
 */
export function deciderFor(s, about, presentIds) {
  const here = new Set(presentIds);
  const w = writerOf(s, about);
  if (w && here.has(w)) return w;
  return s.order.find((id) => id !== about && here.has(id)) ?? null;
}

/** The next player after `from` who still has to guess and is here. */
export function nextTurn(s, from, presentIds) {
  const here = new Set(presentIds);
  const open = s.order.filter((id) => !s.done.includes(id));
  if (!open.length) return null;
  const start = s.order.indexOf(from);
  for (let i = 1; i <= s.order.length; i++) {
    const id = s.order[(start + i + s.order.length) % s.order.length];
    if (open.includes(id) && here.has(id)) return id;
  }
  return open.find((id) => here.has(id)) ?? null;
}

/** The round is over when at most one player is left without their job (a demo round: when the teacher has it). */
const finished = (s) => s.order.filter((id) => !s.done.includes(id)).length <= (s.order.length > 1 ? 1 : 0);

/**
 * The host applies one action. Returns the new state, or null when the action changes nothing
 * (wrong phase, not your turn, an old guess …).
 * @param {object} s  current state
 * @param {{ id: string, a: string, [k: string]: unknown }} act
 * @param {{ players: { id, name, avatar, teacher? }[], rnd?: () => number }} ctx  players = present now
 */
export function apply(s, act, { players, rnd = Math.random }) {
  const ids = players.map((p) => p.id);
  const n = { ...s, v: s.v + 1 };
  const byTeacher = players.some((p) => p.id === act.id && p.teacher);
  switch (act.a) {
    case "mode":
      if (s.phase !== "lobby" && s.phase !== "end" && s.phase !== "breakout") return null;
      if (!["schreiben", "zufall"].includes(act.mode)) return null;
      return { ...n, mode: act.mode };
    case "start": {
      if (s.phase !== "lobby" && s.phase !== "end") return null;
      if (ids.length < MIN_PLAYERS) return null;
      const seated = ids.slice(0, MAX_PLAYERS);
      const { order, target } = deal(seated, rnd);
      const names = Object.fromEntries(players.filter((p) => seated.includes(p.id)).map((p) => [p.id, { name: p.name, avatar: p.avatar }]));
      return { ...n, round: s.round + 1, phase: "write", order, target, names, written: [], turn: null, asked: {}, done: [], guess: null, k: 0, demo: false };
    }
    case "demo": {
      // Main session: the teacher guesses, the first student here draws the note (random).
      if (!byTeacher || s.phase === "write" || s.phase === "play") return null;
      const writer = players.find((p) => !p.teacher);
      if (!writer) return null;
      const t = players.find((p) => p.id === act.id);
      return { ...n, round: s.round + 1, phase: "write", demo: true, order: [t.id], target: { [writer.id]: t.id },
        names: { [t.id]: { name: t.name, avatar: t.avatar } }, written: [], turn: null, asked: {}, done: [], guess: null, k: 0 };
    }
    case "breakout": {
      const rooms = Math.round(Number(act.n));
      if (!byTeacher || !(rooms >= 1 && rooms <= 30)) return null;
      return { ...n, phase: "breakout", n: rooms, turn: null, guess: null };
    }
    case "wrote": {
      if (s.phase !== "write" || !s.target[act.id] || s.written.includes(act.id) || act.round !== s.round) return null;
      const written = [...s.written, act.id];
      if (written.length < Object.keys(s.target).length) return { ...n, written };
      return { ...n, written, phase: "play", turn: s.order.find((id) => ids.includes(id)) ?? s.order[0] };
    }
    case "yes":
    case "no": {
      if (s.phase !== "play" || act.id !== s.turn) return null;
      const asked = { ...s.asked, [act.id]: (s.asked[act.id] ?? 0) + 1 };
      if (act.a === "yes") return { ...n, asked, guess: null };
      return { ...n, asked, guess: null, turn: nextTurn(s, s.turn, ids) };
    }
    case "guess": {
      if (s.phase !== "play" || act.id !== s.turn) return null;
      const text = String(act.text ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
      if (!text) return null;
      const asked = { ...s.asked, [act.id]: (s.asked[act.id] ?? 0) + 1 };
      return { ...n, asked, k: s.k + 1, guess: { id: act.id, text, k: s.k + 1, ok: null } };
    }
    case "verdict": {
      // From the guesser's decider (auto-check), or "That counts" from anyone but the guesser.
      const g = s.guess;
      if (s.phase !== "play" || !g || act.k !== g.k || act.id === g.id) return null;
      if (g.ok === true) return null;
      if (g.ok === false && act.ok !== true) return null;
      if (!act.ok) {
        return { ...n, guess: { ...g, ok: false }, turn: s.turn === g.id ? nextTurn(s, g.id, ids) : s.turn };
      }
      const done = s.done.includes(g.id) ? s.done : [...s.done, g.id];
      const after = { ...n, done, guess: { ...g, ok: true } };
      if (finished(after)) return { ...after, phase: "end", turn: null };
      // A right guess passes the turn on; an override after a "wrong" leaves it where it went.
      const turn = s.turn === g.id || done.includes(s.turn) ? nextTurn(after, g.id, ids) : s.turn;
      return { ...after, turn };
    }
    case "skip": {
      // The host moves on from a player who left (or anyone taps "Next person" when the turn hangs).
      if (s.phase !== "play") return null;
      if (ids.includes(s.turn) && act.id !== s.turn) return null;
      return { ...n, guess: null, turn: nextTurn(s, s.turn, ids) };
    }
    case "stop":
      if (s.phase !== "play" && s.phase !== "write") return null;
      return { ...n, phase: "end", turn: null };
    default:
      return null;
  }
}

/* ------------------------------------------------------------- guessing ---- */

/**
 * "I'm a doctor." → "doctor": lower case, accents folded (é = e, ç = c, ß = ss), punctuation and
 * the course's filler words (`stop`: "I", "am", "a", "soy", "un", "je", "suis" …) removed, spaces
 * and hyphens dropped. Upstream also cut German feminine endings; here both forms of a listed
 * job are on the note (`alts`), and the typo tolerance below catches médico/médica.
 * @param {string} raw
 * @param {string[]} [stop]  lower-case words to drop (course data)
 */
export function normJob(raw, stop = []) {
  let s = String(raw ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "");
  s = s.replace(/[’']/g, " ").replace(/[^\p{L}\s-]/gu, " ").replace(/-/g, " ");
  const drop = new Set(stop.map((w) => String(w).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")));
  return s.split(/\s+/).filter((w) => w && !drop.has(w)).join("");
}

function lev(a, b) {
  if (a === b) return 0;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/**
 * Is `guess` the job on `card`? Forgiving about articles, accents and one typo (two in long
 * words). The others can still say "That counts".
 * @param {{ beruf: string, alts?: string[] }} card
 * @param {string[]} [stop]
 */
export function guessMatches(guess, card, stop = []) {
  const g = normJob(guess, stop);
  if (g.length < 2) return false;
  return [card.beruf, ...(card.alts ?? [])].some((job) => {
    const j = normJob(job, stop);
    if (!j) return false;
    if (g === j) return true;
    const tol = j.length > 8 ? 2 : j.length > 4 ? 1 : 0;
    return lev(g, j) <= tol;
  });
}

/** A note as it may travel: job up to 40 characters, place up to 60. */
export function cleanCard(raw) {
  const beruf = String(raw?.beruf ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  const ort = String(raw?.ort ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const alts = Array.isArray(raw?.alts) ? raw.alts.map((a) => String(a).slice(0, 40)).slice(0, 3) : [];
  const e = typeof raw?.e === "string" ? raw.e.slice(0, 16) : "";
  return beruf ? { beruf, ort, alts, e } : null;
}

/** A random note from the list: the form (m/f) at random, both count when guessing. */
export function randomCard(list, rnd = Math.random) {
  const b = list[Math.floor(rnd() * list.length)];
  const fem = rnd() < 0.5;
  return { beruf: fem ? b.f : b.m, ort: b.ort, alts: [b.m, b.f].filter((x, i, a) => a.indexOf(x) === i), e: b.e };
}

/** Problems in a course's word file (src/data/berufe-raten.json); the page stops the build on any. */
export function checkData(d) {
  const err = [];
  if (!Array.isArray(d?.berufe) || d.berufe.length < 20) err.push("berufe: at least 20 jobs");
  for (const [i, b] of (d?.berufe ?? []).entries()) {
    if (!b?.m || !b?.f || !b?.ort || !b?.e) err.push(`berufe[${i}]: m, f, ort and e are needed`);
    if (`${b?.m}`.length > 40 || `${b?.f}`.length > 40 || `${b?.ort}`.length > 60) err.push(`berufe[${i}]: too long`);
    if (b?.m && !guessMatches(b.m, { beruf: b.f, alts: [b.m, b.f] }, d.stop)) err.push(`berufe[${i}]: "${b.m}" does not match itself`);
  }
  // No job may count as a right guess for another one (French acteur/facteur: one letter apart).
  const list = d?.berufe ?? [];
  for (let i = 0; i < list.length; i++) {
    for (let j = 0; j < list.length; j++) {
      if (i === j) continue;
      const b = list[j];
      for (const form of [list[i].m, list[i].f]) {
        if (guessMatches(form, { beruf: b.m, alts: [b.f] }, d.stop)) err.push(`berufe: "${form}" counts as "${b.m}"`);
      }
    }
  }
  if (!Array.isArray(d?.fragen) || d.fragen.length < 8) err.push("fragen: at least 8 questions");
  if (!Array.isArray(d?.antworten) || d.antworten.length < 3) err.push("antworten: at least 3 answers");
  if (!Array.isArray(d?.stop)) err.push("stop: list of filler words");
  return err;
}
