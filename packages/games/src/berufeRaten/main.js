// Guess my job: the whole page (port of deutschacademy src/lib/berufeRaten/main.js). Rules
// game.js, transport room.js. UI text through the app's uiText (br.* keys in public/i18n);
// the course's jobs, questions and answers come from the page (#br-data, src/data/berufe-raten.json).
//
// Made for online classes in a video call: the teacher opens a class (one PIN) and posts ONE link
// in the chat while everyone is still in the main session. Learners join with their name only
// (room 0). The teacher explains with a demo round: the note is on the teacher's forehead, the
// shared screen shows "?", the phones show the job, the class answers. Then "Off to the breakout
// rooms": every phone asks for its breakout room number, each room is its own game, and the
// teacher's tab turns into an overview of all rooms (plus who is still in the main session). A
// group without a teacher opens its own room (room 1).
import course from "virtual:icanspeak/course";
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { track } from "virtual:icanspeak/app/lib/track.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { avatarSrc, drawAnimal, animalOf } from "virtual:icanspeak/app/lib/liveQuiz/names.js";
import { apply, cleanCard, deciderFor, emptyState, guessMatches, MAX_PLAYERS, MIN_PLAYERS, randomCard } from "./game.js";
import { BEAT_MS, cleanName, joinRoom, makePin, PLENUM, readPin, readRaum, roomKey, watchRooms } from "./room.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const L = ` lang="${esc(course.code)}"`; // course-language content (jobs, questions, answers)
const avSrc = (animal) => { const s = avatarSrc(animal); return s ? withBase(s) : null; };
const av = (animal, cls = "br-av") => {
  const src = avSrc(animal);
  return src ? `<img class="${cls}" src="${src}" alt="" width="48" height="48" />` : `<span class="${cls} br-av--none" aria-hidden="true">🙂</span>`;
};
const TEACHER_KEY = "isk-berufe-klasse";
const NAME_KEY = "isk-berufe-name";
const ME_KEY = "isk-berufe-ich"; // { pin, raum, name, avatar, mode }: back into the same room after a reload
const fragen = (n) => (n === 1 ? t("br.q1", "1 question") : t("br.qn", "{n} questions", { n }));
const personen = (n) => (n === 1 ? t("br.here1", "1 person is here") : t("br.hereN", "{n} people are here", { n }));

export function mountBerufeRaten(root) {
  const data = JSON.parse(document.getElementById("br-data")?.textContent || "{}");
  const stop = data.stop ?? [];
  const ph = data.ph ?? {};
  const view = root.querySelector("[data-view]");
  const url = new URL(location.href);
  const pageUrl = `${location.origin}${location.pathname}`;

  /* ------------------------------------------------------------ state ---- */
  let room = null;      // joinRoom() handle
  let raum = 0;
  let pin = "";
  let S = emptyState(); // last public state
  let cards = {};       // about → note, for S.round (never my own until shown)
  let shown = {};       // about → note revealed after a right guess / at the end
  let myNote = null;    // { about, card } the note I wrote this round
  let wantAt = 0;
  let verdictK = 0;
  let guessOpen = false;
  let draft = { beruf: "", ort: "" };
  let beat = null;
  let stopWatch = null;
  let startedAt = 0;
  const filled = new Set(); // "round|writer": notes I wrote for a writer who left
  let teacher = false;     // this tab is the teacher's
  let rooms = {};          // breakout overview: raum → { players, state }
  let watching = 0;        // how many rooms the overview listens to
  let lastHtml = "";
  let classMode = null;    // the note mode the teacher chose in the main session: fixed in the room
  let offline = false;     // the realtime channel can't connect (offline stand-in)

  const present = () => (room?.players ?? []).map((p) => p.id);
  const meId = () => room?.me.id;
  const nameOf = (id) => S.names[id]?.name ?? room?.players.find((p) => p.id === id)?.name ?? "?";
  const animalOfId = (id) => S.names[id]?.avatar ?? room?.players.find((p) => p.id === id)?.avatar;

  /* ------------------------------------------------------------- start ---- */
  function screenStart() {
    const qPin = readPin(url.searchParams.get("pin"));
    const qRaum = readRaum(url.searchParams.get("room"));
    const saved = (() => { try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; } })();
    const pick = saved ? { name: saved, animal: animalOf(saved) } : drawAnimal();
    const pickSrc = avSrc(pick.animal);
    root.dataset.screen = "start";
    delete root.dataset.rolle;
    delete root.dataset.ort;
    view.innerHTML = `
      <section class="br-card br-join">
        <h2 class="br-h2">${qPin ? t("br.join", "Join the game") : t("br.joinGroup", "Play with your group")}</h2>
        <form data-join novalidate class="br-form">
          <label class="br-field"><span>${t("br.pin", "Game PIN")}</span>
            <input name="pin" inputmode="numeric" maxlength="7" autocomplete="off" placeholder="123456" value="${esc(qPin)}" class="br-pin" /></label>
          <label class="br-field"><span>${t("br.room", "Breakout room")} <small>${t("br.roomHint", "(only if you are already in one – otherwise leave it empty)")}</small></span>
            <input name="raum" inputmode="numeric" maxlength="2" autocomplete="off" placeholder="–" value="${qRaum || ""}" class="br-pin br-pin--raum" /></label>
          <label class="br-field"><span>${t("br.name", "Your name")}</span>
            <span class="br-name-row">
              <img class="br-av" data-name-av src="${pickSrc ?? ""}" alt="" width="48" height="48" ${pickSrc ? "" : "hidden"} />
              <input name="name" maxlength="16" autocomplete="given-name" value="${esc(pick.name)}" />
              <button type="button" class="br-icon" data-dice aria-label="${esc(t("br.dice", "Another animal name"))}">🎲</button>
            </span></label>
          <p class="br-error" data-err role="alert"></p>
          <button type="submit" class="br-btn br-btn--primary br-btn--block" data-go>${t("br.go", "Let's go")}</button>
        </form>
      </section>
      ${qPin ? "" : `
      <div class="br-or"><span>${t("br.or", "or")}</span></div>
      <div class="br-modes">
        <button type="button" class="br-mode" data-own><b>👥 ${t("br.own", "Open a new group")}</b><small>${t("br.ownHint", "Without a teacher: you get a link for the chat.")}</small></button>
        <button type="button" class="br-mode" data-teacher><b>🧑‍🏫 ${t("br.teacherMode", "For teachers: a class in a video call")}</b><small>${t("br.teacherModeHint", "Explain and show it to everyone first, then off to the breakout rooms. You see every group.")}</small></button>
      </div>`}`;
    const form = view.querySelector("[data-join]");
    const err = view.querySelector("[data-err]");
    let animal = pick.animal;
    view.querySelector("[data-dice]").onclick = () => {
      const d = drawAnimal(form.name.value);
      form.name.value = d.name;
      animal = d.animal;
      const img = view.querySelector("[data-name-av]");
      img.src = avSrc(d.animal) ?? "";
      img.hidden = !avSrc(d.animal);
    };
    form.name.oninput = () => (animal = animalOf(form.name.value) ?? animal);
    form.onsubmit = (e) => {
      e.preventDefault();
      const p = readPin(form.pin.value);
      const r = readRaum(form.raum.value);
      const n = cleanName(form.name.value);
      if (!p) return (err.textContent = t("br.errPin", "The PIN has six digits."));
      if (!n) return (err.textContent = t("br.errName", "What's your name?"));
      try { localStorage.setItem(NAME_KEY, n); } catch {}
      enter(p, r, n, animalOf(n) ?? animal);
    };
    view.querySelector("[data-own]")?.addEventListener("click", () => {
      form.pin.value = makePin();
      form.raum.value = "1";
      form.requestSubmit();
    });
    view.querySelector("[data-teacher]")?.addEventListener("click", () => openClass());
  }

  /* ----------------------------------------------------------- teacher ---- */
  function openClass() {
    let klasse = null;
    try { klasse = JSON.parse(sessionStorage.getItem(TEACHER_KEY) || "null"); } catch {}
    if (!klasse?.pin) {
      klasse = { pin: makePin() };
      try { sessionStorage.setItem(TEACHER_KEY, JSON.stringify(klasse)); } catch {}
      track("berufe_raten_klasse", { kurs: course.code });
    }
    enter(klasse.pin, PLENUM, t("br.teacher", "Teacher"), null, true);
  }

  /** Back to the start screen: out of the room (the teacher's class PIN stays for this tab). */
  function leaveToStart() {
    clearInterval(beat);
    room?.leave();
    room = null;
    stopWatch?.(); stopWatch = null; watching = 0;
    try { sessionStorage.removeItem(ME_KEY); } catch {}
    lastHtml = "";
    teacher = false;
    offline = false;
    S = emptyState();
    screenStart();
  }

  // Entering from the start screen adds a history entry, so the browser's back button (and the
  // "← Back" in the bar) comes back here instead of leaving the page.
  let pushed = false;
  window.addEventListener("popstate", () => {
    const q = new URLSearchParams(location.search);
    if (room && !q.has("pin") && !q.has("teacher")) { pushed = false; leaveToStart(); }
  });

  const classLink = () => `${pageUrl}?pin=${pin}`;
  const classMsg = () => t("br.chatMsg", "Guess my job: open {link} on your phone and type your name. PIN: {pin}", { link: classLink(), pin });
  const studentsHere = () => room.players.filter((p) => !p.teacher);

  function teacherPlenumHtml() {
    const students = studentsHere();
    const after = S.phase === "end" && S.demo;
    const c = shown[meId()];
    return `
      ${after ? `<section class="br-card br-center"><h2 class="br-h2">${S.done.length ? t("br.rightGuess", "Guessed it!") : t("br.demoOver", "Demo round over")}</h2>${c ? `<div class="br-bignote">${noteHtml(c, { done: true })}</div>` : ""}<p class="br-muted">${fragen(S.asked[meId()] ?? 0)}</p></section>` : ""}
      <section class="br-card">
        <p class="br-filmlink"><a href="#br-film-lehrkraft" data-film>▶ ${t("br.filmLink", "New here? See how it works")}</a></p>
        <h2 class="br-h2">${t("br.t1", "1 · Link in the video call chat")}</h2>
        <div class="br-linkrow">
          <input class="br-link" readonly value="${esc(classLink())}" aria-label="${esc(t("br.linkLabel", "Link for the class"))}" data-select />
          <button type="button" class="br-btn br-btn--primary" data-copy-link="${esc(classLink())}">${t("br.copyLink", "Copy link")}</button>
        </div>
        <p class="br-muted">PIN <span class="br-pinbig">${esc(pin)}</span></p>
        <details class="br-fulltext"><summary>${t("br.chatText", "Ready-made text for the chat")}</summary>
          <p class="br-msg">${esc(classMsg())}</p>
          <button type="button" class="br-btn br-btn--ghost" data-copy-link="${esc(classMsg())}">${t("br.copyText", "Copy text")}</button>
        </details>
        <p class="br-muted"><b>${personen(students.length)}</b></p>
        ${students.length ? `<ul class="br-joined">${students.map((p) => `<li>${av(p.avatar, "br-av br-av--s")}${esc(p.name)}</li>`).join("")}</ul>` : ""}
      </section>
      <section class="br-card">
        <h2 class="br-h2">${t("br.t2", "2 · Notes in the groups")}</h2>
        ${modeSegHtml()}
        <p class="br-muted">${S.mode === "zufall" ? t("br.modeRandomLong", "Everyone gets a job from our list ({n} jobs). Quicker.", { n: data.berufe?.length ?? 0 }) : t("br.modeWriteLong", "Everyone writes a job and a workplace for the next person – more writing, more fun. 🎲 helps when nobody has an idea.")}</p>
      </section>
      <section class="br-card">
        <h2 class="br-h2">${t("br.t3", "3 · Show how it works")}</h2>
        <p class="br-muted">${t("br.t3Hint", "Share your screen. You get a random job: you see “?”, the class sees it on their phones. Ask yes/no questions and the class answers.")}</p>
        <button type="button" class="br-btn br-btn--primary br-btn--block" data-demo>▶ ${after ? t("br.demoAgain", "Another demo round") : t("br.demoStart", "Start a demo round")}</button>
      </section>
      ${breakoutCardHtml(false)}`;
  }

  function modeSegHtml() {
    return `<div class="br-seg" data-mode>
          <button type="button" data-v="schreiben" aria-pressed="${S.mode !== "zufall"}">✍️ ${t("br.modeWrite", "Write your own")}</button>
          <button type="button" data-v="zufall" aria-pressed="${S.mode === "zufall"}">🎲 ${t("br.modeRandom", "Random")}</button>
        </div>`;
  }

  function breakoutCardHtml(again) {
    const students = studentsHere().length;
    const suggest = Math.max(2, Math.min(12, Math.round(students / 3) || 4));
    const pick = again && S.n ? S.n : suggest;
    return `
      <section class="br-card">
        <h2 class="br-h2">${again ? t("br.roomsChange", "Change the number of rooms") : t("br.t4", "4 · Off to the breakout rooms")}</h2>
        <p class="br-muted">${t("br.roomsHow", "How many breakout rooms are you opening in the video call? 2–4 people per room is best.")}${students && !again ? ` ${t("br.roomsSuggest", "(for {n} people: about {r})", { n: students, r: suggest })}` : ""}</p>
        <div class="br-seg" data-count>${[2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => `<button type="button" data-v="${n}" aria-pressed="${n === pick}">${n}</button>`).join("")}</div>
        <button type="button" class="br-btn ${again ? "br-btn--ghost" : "br-btn--primary"} br-btn--block" data-breakout>${again ? t("br.apply", "Apply") : t("br.roomsStart", "Start the breakout rooms")}</button>
        ${again ? "" : `<p class="br-muted">${t("br.roomsNext", "Every phone then asks for its room number. Open the rooms in the video call at the same time.")}</p>`}
      </section>`;
  }

  function teacherOverviewHtml() {
    const still = studentsHere();
    return `
      <section class="br-card">
        <h2 class="br-h2">${t("br.rooms", "Breakout rooms")}</h2>
        <p class="br-muted">${t("br.roomsInfo", "Each group starts on its own. You see who is where and who has already guessed their job – but not the notes.")}</p>
        ${still.length ? `<p class="br-warn">${t("br.noRoomYet", "Not in a room yet:")} ${still.map((p) => esc(p.name)).join(", ")}</p>` : ""}
      </section>
      <section class="br-rooms">${Array.from({ length: S.n }, (_, i) => `<article class="br-room">${roomSummary(i + 1, rooms[i + 1] ?? {})}</article>`).join("")}</section>
      <section class="br-card">
        <h2 class="br-h2">${t("br.backMain", "Back to the main session?")}</h2>
        <p class="br-muted">${t("br.backMainHint", "Whoever is still in the main session sees the new demo round.")}</p>
        <button type="button" class="br-btn br-btn--ghost br-btn--block" data-demo>▶ ${t("br.demoNew", "New demo round")}</button>
      </section>
      ${breakoutCardHtml(true)}
      <button type="button" class="br-btn br-btn--ghost br-btn--block" data-new-class>${t("br.newClass", "Open a new class")}</button>`;
  }

  /** The overview listens to rooms 1…S.n while the class is in breakout. */
  function syncWatch() {
    const want = teacher && S.phase === "breakout" ? S.n : 0;
    if (want === watching) return;
    stopWatch?.();
    stopWatch = null;
    rooms = {};
    watching = want;
    if (want) stopWatch = watchRooms(pin, want, (r, upd) => { rooms[r] = { ...rooms[r], ...upd }; render(); });
  }

  function studentPlenumHtml() {
    const after = S.phase === "end" && S.demo;
    const tg = S.order[0];
    const c = after ? cards[tg] ?? shown[tg] : null;
    return `
      <section class="br-card br-center">
        ${after
          ? `<h2 class="br-h2">${S.done.length ? t("br.right", "Right!") : t("br.over", "Over!")}</h2>${c ? `<div class="br-bignote">${noteHtml(c, { done: true })}</div>` : ""}<p class="br-muted">${t("br.soonYou", "Soon you play yourselves – in small groups.")}</p>`
          : `<h2 class="br-h2">${t("br.youreIn", "You're in! 🎉")}</h2><p>${t("br.teacherExplains", "Your teacher is explaining the game now. Keep this page open.")}</p>`}
        <p class="br-muted">${personen(studentsHere().length)}</p>
      </section>
      ${rulesHtml()}`;
  }

  function chooseRoomHtml() {
    return `
      <section class="br-card">
        <h2 class="br-h2">${t("br.offToRooms", "Off to the breakout rooms!")}</h2>
        <p>${t("br.whichRoom", "Which breakout room are you in? The number is at the top of your video call, e.g. “Breakout Room 3”.")}</p>
        <form data-choose novalidate>
          <div class="br-seg br-seg--rooms">${Array.from({ length: S.n }, (_, i) => `<button type="submit" value="${i + 1}">${i + 1}</button>`).join("")}</div>
        </form>
        <p class="br-muted">${t("br.notInYet", "Not in yet? Wait until the call moves you into your room, then tap the number.")}</p>
      </section>`;
  }

  function roomSummary(r, { players = [], state }) {
    const phase = state?.phase ?? "lobby";
    const label = { lobby: t("br.ph.lobby", "waiting"), write: t("br.ph.write", "writing notes"), play: t("br.ph.play", "playing"), end: t("br.ph.end", "finished") }[phase] ?? phase;
    const done = state?.done ?? [];
    const list = players.length
      ? `<ul class="br-room-list">${players.map((p) => `<li>${av(p.avatar, "br-av br-av--s")}<span>${esc(p.name)}</span>${done.includes(p.id) ? ` <b class="br-ok">✓ ${done.indexOf(p.id) + 1}.</b>` : state?.turn === p.id ? ` <i>${t("br.asking", "asking")}</i>` : ""}</li>`).join("")}</ul>`
      : `<p class="br-muted">${t("br.nobody", "nobody here yet")}</p>`;
    return `<h3>${t("br.roomN", "Room {n}", { n: r })} <small class="br-tag br-tag--${phase}">${label}${state?.round > 1 ? ` · ${t("br.roundN", "Round {n}", { n: state.round })}` : ""}</small></h3>${list}`;
  }

  /* -------------------------------------------------------------- room ---- */
  async function enter(p, r, name, animal, asTeacher = false, opts = {}) {
    const fromStart = root.dataset.screen === "start" && !room;
    room?.leave();
    room = null;
    pin = p;
    raum = r;
    teacher = asTeacher;
    offline = false;
    classMode = opts.mode ?? null;
    if (!asTeacher) try { sessionStorage.setItem(ME_KEY, JSON.stringify({ pin: p, raum: r, name, avatar: animal, mode: classMode })); } catch {}
    S = { ...emptyState(), mode: classMode ?? "schreiben" };
    cards = {}; shown = {}; myNote = null; guessOpen = false; lastHtml = "";
    root.dataset.screen = "wait";
    view.innerHTML = `<section class="br-card"><p class="br-muted" role="status">${r ? t("br.connectingRoom", "Connecting to room {n} …", { n: r }) : t("br.connecting", "Connecting to the class …")}</p></section>`;
    const to = asTeacher ? "?teacher" : r ? `?pin=${p}&room=${r}` : `?pin=${p}`;
    if (fromStart && !pushed) { history.pushState(null, "", to); pushed = true; }
    else history.replaceState(null, "", to);
    room = await joinRoom({
      pin: roomKey(p, r), name, avatar: animal, teacher: asTeacher,
      onPlayers: () => { hostDuties(); render(); },
      onState: (s) => takeState(s),
      onAct: (a) => { if (room.isHost()) hostApply(a); },
      onCard: (about, card, _from, round) => {
        if (round !== S.round || about === meId()) return;
        const c = cleanCard(card);
        if (c) { cards[about] = c; render(); }
      },
      onWant: (id, round) => {
        if (round !== S.round) return;
        for (const [about, c] of Object.entries(cards)) if (about !== id) room.card(S.round, about, c, id);
      },
      onShow: (about, card, round) => {
        if (round !== S.round) return;
        const c = cleanCard(card);
        if (c) { shown[about] = c; if (about !== meId()) cards[about] = c; render(); }
      },
      onStatus: (st) => {
        if (st === "error") {
          offline = true;
          lastHtml = "";
          view.innerHTML = `<div class="br-bar"><button type="button" class="br-back" data-leave>← ${t("br.back", "Back")}</button></div>
            <section class="br-card"><p class="br-error" role="alert">${t("br.offline", "Playing together doesn't work on this site yet: phones can't connect to each other. Please try again later.")}</p></section>`;
          view.querySelector("[data-leave]")?.addEventListener("click", leaveBtn);
        } else render();
      },
    });
    clearInterval(beat);
    beat = setInterval(() => { if (room?.isHost()) room.state(S); hostDuties(); followUp(); render(); }, BEAT_MS);
  }

  function takeState(s) {
    if (!s || typeof s !== "object") return;
    if (s.round < S.round || (s.round === S.round && s.v < S.v)) return;
    if (s.round !== S.round) { cards = {}; shown = {}; myNote = null; guessOpen = false; draft = { beruf: "", ort: "" }; }
    const wasPhase = S.phase;
    S = s;
    if (S.phase === "end" && wasPhase === "play") endTracked();
    followUp();
    syncWatch();
    render();
  }

  /** Host: apply an action (own or from the channel) and send the new state. */
  function hostApply(act) {
    const n = apply(S, act, { players: room.players });
    if (!n) return;
    const startRound = n.round !== S.round;
    takeState(n);
    room.state(n);
    if (startRound) track("berufe_raten_start", { kurs: course.code, players: n.order.length, mode: n.mode, round: n.round });
  }

  function act(a) {
    const full = { ...a, id: a.id ?? meId() };
    if (room.isHost()) hostApply(full);
    else room.act(full);
  }

  /** What the host does on its own: keep the turn with someone who is here. */
  function hostDuties() {
    if (!room?.isHost()) return;
    const here = present();
    if (S.phase === "lobby" && S.v === 0 && here.length) { S = { ...S, v: 1 }; room.state(S); }
    if (S.phase === "play" && S.turn && !here.includes(S.turn)) hostApply({ a: "skip", id: meId() });
  }

  /** Every phone: notes I owe, verdicts I give, notes I show, notes I miss. */
  function followUp() {
    if (!room) return;
    const me = meId();
    const here = present();
    // Random mode: my note is drawn and sent at once.
    if (S.phase === "write" && (S.mode === "zufall" || S.demo) && S.target[me] && !S.written.includes(me) && !myNote) {
      submitNote(randomCard(data.berufe));
    }
    // A writer left during writing: the one who answers for that player writes a random note.
    if (S.phase === "write") {
      for (const w of Object.keys(S.target)) {
        if (S.written.includes(w) || here.includes(w) || filled.has(`${S.round}|${w}`)) continue;
        const about = S.target[w];
        if (deciderFor(S, about, here) !== me || about === me) continue;
        const c = randomCard(data.berufe);
        filled.add(`${S.round}|${w}`);
        cards[about] = c;
        room.card(S.round, about, c);
        act({ a: "wrote", id: w, round: S.round });
      }
    }
    // Check a guess about someone I answer for.
    const g = S.guess;
    if (S.phase === "play" && g && g.ok === null && g.k !== verdictK && deciderFor(S, g.id, here) === me && cards[g.id]) {
      verdictK = g.k;
      act({ a: "verdict", k: g.k, ok: guessMatches(g.text, cards[g.id], stop) });
    }
    // Show notes that are guessed (or all at the end).
    if (S.phase === "play" || S.phase === "end") {
      const open = S.phase === "end" ? S.order : S.done;
      for (const about of open) {
        if (shown[about] || !cards[about] || deciderFor(S, about, here) !== me) continue;
        shown[about] = cards[about];
        room.show(S.round, about, cards[about]);
      }
    }
    // Missing notes (joined late, reloaded): ask, at most every 6 s.
    if ((S.phase === "play" || S.phase === "write") && Date.now() - wantAt > 6000) {
      const missing = S.order.some((id) => id !== me && !cards[id] && (S.phase === "play" || S.written.includes(writerOfLocal(id))));
      if (missing) { wantAt = Date.now(); room.want(S.round); }
    }
  }
  const writerOfLocal = (about) => Object.keys(S.target).find((w) => S.target[w] === about);

  function submitNote(card) {
    const c = cleanCard(card);
    const about = S.target[meId()];
    if (!c || !about) return;
    myNote = { about, card: c };
    cards[about] = c;
    room.card(S.round, about, c);
    act({ a: "wrote", round: S.round });
    render();
  }

  function endTracked() {
    track("berufe_raten_ende", { kurs: course.code, players: S.order.length, round: S.round, seconds: startedAt ? Math.round((Date.now() - startedAt) / 1000) : null });
  }

  /* ------------------------------------------------------------ render ---- */
  function render() {
    if (!room || offline) return;
    const focus = document.activeElement?.name;
    if (["beruf", "ort", "guess"].includes(focus)) return; // never wipe what someone is typing
    root.dataset.screen = S.phase;
    root.dataset.rolle = teacher ? "lehrkraft" : "schueler"; // which explainer shows (CSS)
    root.dataset.ort = raum === PLENUM ? "plenum" : "raum";
    const where = teacher
      ? `${t("br.class", "Class")} · PIN <b>${esc(pin)}</b>`
      : `PIN ${esc(pin)} · <b>${raum === PLENUM ? t("br.main", "Main session") : t("br.roomN", "Room {n}", { n: raum })}</b>${S.round && raum !== PLENUM ? ` · ${t("br.roundN", "Round {n}", { n: S.round })}` : ""}`;
    const bar = `<div class="br-bar"><button type="button" class="br-back" data-leave>← ${teacher ? t("br.back", "Back") : t("br.leave", "Leave")}</button><span class="br-where">${where}</span></div>`;
    let html;
    const plenum = raum === PLENUM;
    if (plenum && S.phase === "breakout") html = teacher ? teacherOverviewHtml() : chooseRoomHtml();
    else if (plenum && teacher && (S.phase === "lobby" || S.phase === "end")) html = teacherPlenumHtml();
    else if (plenum && !teacher && (S.phase === "lobby" || S.phase === "end")) html = studentPlenumHtml();
    else if (S.phase === "write" && S.target[meId()]) html = writeHtml();
    else if (plenum) html = playHtml();
    else if (S.phase === "play" || S.phase === "write") html = playHtml();
    else if (S.phase === "end") html = endHtml();
    else html = lobbyHtml();
    html = bar + html;
    if (html === lastHtml) return;
    lastHtml = html;
    // The state comes again every few seconds: keep what the reader opened or closed.
    const open = new Map([...view.querySelectorAll("details")].map((d) => [d.className, d.open]));
    view.innerHTML = html;
    view.querySelectorAll("details").forEach((d) => { if (open.has(d.className)) d.open = open.get(d.className); });
    wire();
  }
  // A render skipped while someone typed catches up when they leave the field.
  view.addEventListener("focusout", () => setTimeout(() => room && render(), 0));

  function lobbyHtml() {
    const ps = room.players;
    const host = ps[0];
    const link = `${pageUrl}?pin=${pin}&room=${raum}`;
    return `
      <section class="br-card">
        <h2 class="br-h2">${t("br.whoIsIn", "Who is in the room?")}</h2>
        <ul class="br-lobby">${ps.map((p) => `<li>${av(p.avatar)}<span>${esc(p.name)}${p.id === meId() ? ` <small>${t("br.you", "(you)")}</small>` : ""}</span></li>`).join("")}</ul>
        ${ps.length > MAX_PLAYERS ? `<p class="br-muted">${t("br.tooMany", "More than {n}: the last ones watch. Smaller rooms are more fun.", { n: MAX_PLAYERS })}</p>` : ""}
        ${classMode ? `<p class="br-muted">${classMode === "zufall" ? `🎲 ${t("br.modeRandomShort", "Everyone gets a job from the list.")}` : `✍️ ${t("br.modeWriteShort", "Everyone writes a job for the next person.")}`}</p>` : `<fieldset class="br-opt"><legend>${t("br.notes", "Notes")}</legend>
          ${modeSegHtml()}
          <small class="br-muted">${S.mode === "zufall" ? t("br.modeRandomShort", "Everyone gets a job from the list.") : t("br.modeWriteShort", "Everyone writes a job for the next person.")}</small>
        </fieldset>`}
        <button type="button" class="br-btn br-btn--primary br-btn--block" data-start>${t("br.start", "Start the game")}</button>
        <p class="br-muted br-center">${host ? t("br.openedBy", "{name} opened the room.", { name: esc(host.name) }) : ""}</p>
      </section>
      <details class="br-card br-invite"><summary>${t("br.missing", "Someone missing? Share the link")}</summary>
        <p class="br-msg">${esc(link)}</p>
        <button type="button" class="br-btn br-btn--ghost" data-copy-link="${esc(link)}">${t("br.copyLink", "Copy link")}</button>
      </details>
      ${rulesHtml()}`;
  }

  function rulesHtml() {
    return `<details class="br-card br-rules"><summary>${t("br.how", "How to play")}</summary><ol>
      <li>${t("br.r1", "Everyone is in the video call and has this page open.")}</li>
      <li>${t("br.r2", "You write a job and a workplace for the next person. They can't see it – everyone else can.")}</li>
      <li>${t("br.r3", "Whoever's turn it is asks yes/no questions. With a <b>yes</b> you ask again, with a <b>no</b> it's the next person's turn.")}</li>
      <li>${t("br.r4", "You know it? Tap “I'll guess” and write the job. Whoever guesses first wins.")}</li>
    </ol></details>`;
  }

  function writeHtml() {
    const about = S.target[meId()];
    const left = Object.keys(S.target).filter((id) => !S.written.includes(id)).map(nameOf);
    if (myNote || S.written.includes(meId())) {
      return `
        <section class="br-card br-center">
          <h2 class="br-h2">${t("br.yourNoteFor", "Your note for {name}", { name: esc(nameOf(about)) })}</h2>
          ${noteHtml(myNote?.card ?? cards[about])}
          <p class="br-muted" role="status">${t("br.waitingFor", "Still waiting for:")} ${esc(left.join(", "))}</p>
        </section>`;
    }
    return `
      <section class="br-card">
        <h2 class="br-h2">${av(animalOfId(about), "br-av br-av--s")} ${t("br.writeFor", "Write a job for {name}", { name: `<span class="br-hl">${esc(nameOf(about))}</span>` })}</h2>
        <p class="br-muted">${t("br.writeHint", "{name} can't see the note. Everyone else can. Write it in the language you are learning.", { name: esc(nameOf(about)) })}</p>
        <form class="br-form" data-note novalidate>
          <label class="br-field"><span>${t("br.job", "Job")}</span><input name="beruf" maxlength="40" autocomplete="off"${L} placeholder="${esc(ph.beruf ?? "")}" value="${esc(draft.beruf)}" /></label>
          <label class="br-field"><span>${t("br.place", "Workplace / company")} <small>${t("br.optional", "(optional)")}</small></span><input name="ort" maxlength="60" autocomplete="off"${L} placeholder="${esc(ph.ort ?? "")}" value="${esc(draft.ort)}" /></label>
          <div class="br-row">
            <button type="button" class="br-btn br-btn--ghost" data-suggest>🎲 ${t("br.suggest", "Suggestion")}</button>
            <button type="submit" class="br-btn br-btn--primary" data-stick>${t("br.stick", "Stick on the note")}</button>
          </div>
        </form>
      </section>`;
  }

  function noteHtml(c, { mine = false, done = false } = {}) {
    if (mine && !c) return `<div class="br-note br-note--mine"><b>?</b><small>${t("br.thatsYou", "That's you")}</small></div>`;
    if (!c) return `<div class="br-note br-note--wait"><small>${t("br.noteComing", "Note on its way …")}</small></div>`;
    return `<div class="br-note${done ? " br-note--done" : ""}"${L}>${c.e ? `<span class="br-note-e" aria-hidden="true">${esc(c.e)}</span>` : ""}<b>${esc(c.beruf)}</b>${c.ort ? `<small>${esc(c.ort)}</small>` : ""}</div>`;
  }

  function tilesHtml() {
    const me = meId();
    return `<ul class="br-tiles">${S.order.map((id) => {
      const mine = id === me;
      const done = S.done.includes(id);
      const card = mine ? shown[id] : cards[id];
      const turn = S.turn === id;
      const away = !present().includes(id);
      const asked = S.asked[id] ? ` · ${fragen(S.asked[id])}` : "";
      return `<li class="br-tile${turn ? " br-tile--turn" : ""}${mine ? " br-tile--me" : ""}${away ? " br-tile--away" : ""}">
        ${noteHtml(card, { mine, done })}
        <span class="br-tile-who">${av(animalOfId(id), "br-av br-av--s")}<b>${esc(nameOf(id))}${mine ? ` ${t("br.you", "(you)")}` : ""}</b></span>
        <span class="br-tile-meta">${done ? `<b class="br-ok">✓ ${t("br.rank", "place {n}", { n: S.done.indexOf(id) + 1 })}</b>` : turn ? `<i>${t("br.askingNow", "asking now")}</i>` : away ? `<i>${t("br.away", "not here")}</i>` : ""}${asked}</span>
      </li>`;
    }).join("")}</ul>`;
  }

  function chips(list) {
    return `<ul class="br-chips"${L}>${(list ?? []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  }

  function guessLine() {
    const g = S.guess;
    if (!g) return "";
    const who = g.id === meId() ? t("br.youGuess", "You guess") : t("br.guesses", "{name} guesses", { name: esc(nameOf(g.id)) });
    const res = g.ok === null ? t("br.checking", "… checking") : g.ok ? `<b class="br-ok">✓ ${t("br.right", "Right!")}</b>` : `<b class="br-bad">✗ ${t("br.notQuite", "Not quite.")}</b>`;
    const override = g.ok === false && g.id !== meId() ? ` <button type="button" class="br-btn br-btn--small" data-override="${g.k}">${t("br.counts", "That counts ✓")}</button>` : "";
    return `<p class="br-guess" role="status">${who}: “<span${L}>${esc(g.text)}</span>” ${res}${override}</p>`;
  }

  function playHtml() {
    const me = meId();
    if (S.phase === "write") {
      const left = Object.keys(S.target).filter((id) => !S.written.includes(id)).map(nameOf);
      return `<section class="br-card br-center"><p class="br-muted" role="status">${S.demo ? t("br.drawing", "Drawing the note …") : `${t("br.writing", "The notes are being written … still:")} ${esc(left.join(", "))}`}</p></section>`;
    }
    const spectator = !S.order.includes(me);
    const myTurn = S.turn === me;
    const iAmDone = S.done.includes(me);
    let panel;
    if (spectator && !S.demo) {
      panel = `<section class="br-turn"><p>${t("br.watching", "You're watching. You'll play in the next round.")}</p></section>`;
    } else if (myTurn) {
      panel = `
        <section class="br-turn br-turn--me">
          <h2 class="br-h2">${t("br.yourTurn", "Your turn!")}</h2>
          <p>${t("br.yourTurnHint", "Ask a yes/no question. What did the others answer?")}</p>
          <div class="br-answer">
            <button type="button" class="br-btn br-btn--yes" data-yes>👍 ${t("br.yes", "Yes")}<small>${t("br.yesHint", "I ask again")}</small></button>
            <button type="button" class="br-btn br-btn--no" data-no>👎 ${t("br.no", "No")}<small>${t("br.noHint", "next person")}</small></button>
          </div>
          ${guessOpen ? `
            <form class="br-form br-guessform" data-guess novalidate>
              <label class="br-field"><span>${t("br.iAm", "My job:")}</span><input name="guess" maxlength="60" autocomplete="off"${L} placeholder="${esc(ph.guess ?? "")}" enterkeyhint="send" /></label>
              <button type="submit" class="br-btn br-btn--primary" data-guess-go>${t("br.guess", "Guess")}</button>
            </form>` : `<button type="button" class="br-btn br-btn--primary br-btn--block" data-open-guess>💡 ${t("br.iKnow", "I know it – I'll guess!")}</button>`}
          <details class="br-help br-help--ask" open><summary>${t("br.questions", "Questions")}</summary>${chips(data.fragen)}</details>
        </section>`;
    } else {
      const tg = S.turn;
      panel = `
        <section class="br-turn">
          <h2 class="br-h2">${av(animalOfId(tg), "br-av br-av--s")} ${t("br.isAsking", "{name} is asking", { name: esc(nameOf(tg)) })}</h2>
          <p>${t("br.answerHint", "Look at {name}'s note and answer <b>yes</b> or <b>no</b> in the video call.", { name: esc(nameOf(tg)) })}${iAmDone || spectator ? "" : ` ${t("br.soonYourTurn", "Your turn comes soon.")}`}</p>
          <div class="br-bignote">${noteHtml(cards[tg])}</div>
          <details class="br-help"><summary>${t("br.answers", "Answers")}</summary>${chips(data.antworten)}</details>
        </section>`;
    }
    if (S.demo) {
      // Demo round: one big note, no tiles; the teacher can end it.
      if (myTurn) return `<div class="br-bignote br-bignote--demo">${noteHtml(null, { mine: true })}</div>${guessLine()}${panel}<button type="button" class="br-btn br-btn--ghost br-btn--block" data-stop>${t("br.demoEnd", "End the demo round")}</button>`;
      return `${guessLine()}${panel}`;
    }
    return `${guessLine()}${panel}${tilesHtml()}
      <details class="br-card br-more"><summary>${t("br.more", "More")}</summary>
        <button type="button" class="br-btn br-btn--ghost" data-skip>${t("br.skip", "Next person")}</button>
        <button type="button" class="br-btn br-btn--ghost" data-stop>${t("br.endRound", "End the round")}</button>
      </details>`;
  }

  function endHtml() {
    const rest = S.order.filter((id) => !S.done.includes(id));
    const ranks = [...S.done, ...rest];
    return `
      <section class="br-card br-center">
        <h2 class="br-h2">${t("br.roundOver", "Round {n} is over!", { n: S.round })}</h2>
        <ol class="br-ranks">${ranks.map((id) => {
          const c = id === meId() ? shown[id] : cards[id];
          const ok = S.done.includes(id);
          return `<li class="${ok ? "" : "br-ranks--open"}">${av(animalOfId(id), "br-av br-av--s")}<span><b>${esc(nameOf(id))}</b> ${ok ? `✓ ${t("br.after", "after {q}", { q: fragen(S.asked[id] ?? 0) })}` : `– ${t("br.notGuessed", "not guessed")}`}<br><small${L}>${c ? `${esc(c.beruf)}${c.ort ? ` · ${esc(c.ort)}` : ""}` : "…"}</small></span></li>`;
        }).join("")}</ol>
        <button type="button" class="br-btn br-btn--primary br-btn--block" data-again>${t("br.again", "Another round")}</button>
        <p class="br-muted">${t("br.againHint", "New notes, new order – everyone in the room right now plays.")}</p>
      </section>`;
  }

  /* -------------------------------------------------------------- wire ---- */
  function leaveBtn() {
    if (pushed) history.back(); // popstate leaves the room
    else { leaveToStart(); history.replaceState(null, "", location.pathname); }
  }

  function wire() {
    const q = (s) => view.querySelector(s);
    const startBtn = q("[data-start]");
    if (startBtn) {
      const n = room.players.length;
      setWaiting(startBtn, n < MIN_PLAYERS ? t("br.needTwo", "You need at least two people. Send the link in the chat.") : "");
      startBtn.onclick = () => { if (startBtn.getAttribute("aria-disabled") !== "true") { startedAt = Date.now(); act({ a: "start" }); } };
    }
    view.querySelectorAll("[data-mode] button").forEach((b) => (b.onclick = () => act({ a: "mode", mode: b.dataset.v })));
    view.querySelectorAll("[data-copy-link]").forEach((b) => b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copyLink); b.textContent = t("br.copied", "Copied ✓"); } catch { b.textContent = t("br.copyByHand", "Please select and copy"); }
    }));
    // A tap on the link field selects it all, for copying by hand.
    view.querySelectorAll("[data-select]").forEach((i) => i.addEventListener("focus", () => i.select()));
    const note = q("[data-note]");
    if (note) {
      const stick = q("[data-stick]");
      const upd = () => {
        draft = { beruf: note.beruf.value, ort: note.ort.value };
        setWaiting(stick, note.beruf.value.trim() ? "" : t("br.writeFirst", "Write a job first – or tap 🎲."), "input[name=beruf]");
      };
      note.beruf.oninput = upd;
      note.ort.oninput = upd;
      upd();
      q("[data-suggest]").onclick = () => {
        const c = randomCard(data.berufe);
        note.beruf.value = c.beruf;
        note.ort.value = c.ort;
        note.dataset.alts = JSON.stringify(c.alts);
        note.dataset.e = c.e;
        upd();
      };
      note.onsubmit = (e) => {
        e.preventDefault();
        if (!note.beruf.value.trim()) return;
        const alts = note.dataset.alts ? JSON.parse(note.dataset.alts) : [];
        const fromList = alts.includes(note.beruf.value.trim());
        note.beruf.blur();
        note.ort.blur();
        submitNote({ beruf: note.beruf.value, ort: note.ort.value, alts: fromList ? alts : [], e: fromList ? note.dataset.e : "" });
      };
    }
    q("[data-yes]")?.addEventListener("click", () => { guessOpen = false; act({ a: "yes" }); });
    q("[data-no]")?.addEventListener("click", () => { guessOpen = false; act({ a: "no" }); });
    q("[data-open-guess]")?.addEventListener("click", () => { guessOpen = true; render(); view.querySelector("[name=guess]")?.focus(); });
    const gf = q("[data-guess]");
    if (gf) {
      const go = q("[data-guess-go]");
      const upd = () => setWaiting(go, gf.guess.value.trim() ? "" : t("br.writeJob", "Write your job."), "input[name=guess]");
      gf.guess.oninput = upd;
      upd();
      gf.onsubmit = (e) => {
        e.preventDefault();
        const text = gf.guess.value.trim();
        if (!text) return;
        gf.guess.blur();
        guessOpen = false;
        act({ a: "guess", text });
      };
    }
    q("[data-override]")?.addEventListener("click", (e) => act({ a: "verdict", k: Number(e.currentTarget.dataset.override), ok: true }));
    q("[data-skip]")?.addEventListener("click", () => act({ a: "skip", id: S.turn }));
    q("[data-stop]")?.addEventListener("click", () => act({ a: "stop" }));
    q("[data-again]")?.addEventListener("click", () => { startedAt = Date.now(); act({ a: "start" }); });
    view.querySelectorAll("[data-demo]").forEach((b) => {
      setWaiting(b, studentsHere().length ? "" : t("br.nobodyYet", "Nobody is here yet. Send the link in the video call chat first."));
      b.onclick = () => { if (b.getAttribute("aria-disabled") !== "true") act({ a: "demo" }); };
    });
    view.querySelectorAll("[data-count] button").forEach((b) => (b.onclick = () => {
      view.querySelectorAll("[data-count] button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
    q("[data-breakout]")?.addEventListener("click", () => {
      const n = Number(view.querySelector('[data-count] [aria-pressed="true"]')?.dataset.v || 4);
      track("berufe_raten_breakout", { kurs: course.code, raeume: n, personen: studentsHere().length });
      act({ a: "breakout", n });
    });
    q("[data-new-class]")?.addEventListener("click", () => {
      try { sessionStorage.removeItem(TEACHER_KEY); } catch {}
      stopWatch?.(); stopWatch = null; watching = 0;
      openClass();
    });
    q("[data-film]")?.addEventListener("click", (e) => {
      e.preventDefault();
      const film = document.getElementById("br-film-lehrkraft");
      const box = film?.querySelector("details");
      if (box) box.open = true;
      film?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    q("[data-leave]")?.addEventListener("click", leaveBtn);
    const choose = q("[data-choose]");
    if (choose) choose.onsubmit = (e) => {
      e.preventDefault();
      const r = readRaum(e.submitter?.value);
      if (r) enter(pin, r, room.me.name, room.me.avatar, false, { mode: S.mode });
    };
  }

  /* ------------------------------------------------------------- boot ---- */
  if (url.searchParams.has("teacher")) openClass(); // same class again after a reload (sessionStorage)
  else {
    const ich = (() => { try { return JSON.parse(sessionStorage.getItem(ME_KEY) || "null"); } catch { return null; } })();
    const qPin = readPin(url.searchParams.get("pin"));
    if (ich?.pin && ich.pin === qPin && ich.name) enter(ich.pin, ich.raum ?? PLENUM, ich.name, ich.avatar, false, { mode: ich.mode ?? undefined });
    else screenStart();
  }
  window.addEventListener("pagehide", () => clearInterval(beat));
  // The screens are drawn by script: draw them again once the dictionary is in (and on a
  // language switch), unless someone is typing on the start screen.
  onUiText(() => {
    if (room) { lastHtml = ""; render(); }
    else if (root.dataset.screen === "start" && !view.contains(document.activeElement)) screenStart();
  });
}
