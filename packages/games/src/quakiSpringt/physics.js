// Quaki springt: the physics (version 2, a platformer: walk, jump, steer in the air). Fixed 120 Hz, fully deterministic: only + − × ÷ on numbers that
// come from the tower and the input log, no Math.random, no frame time, no trig. The same
// input log gives the same run on every device, which is what makes Duell links, ghosts and
// the route test (tests/quaki-springt/route.json) fair. No DOM here: scripts/quaki-turm.mjs
// runs the same code in Node.
//
// World: tiles of 20, a room is 18 × 32 tiles (360 × 640, exactly 9:16), y grows downwards and
// the top of the tower is y = 0. Tiles (src/data/quakiSpringt/turm.json):
//   .  air          #  stone       =  wood (solid like stone, drawn differently)
//   /  slope ↗      \  slope ↘     a b c  lily pads of the room's question (one-way, can sink)
//   ?  sign         F  flag        S  start         Z  goal (the roof)
//   ~  platform moving sideways    ^  platform moving up and down   (one-way, he rides them)
//   %  crumbling platform: holds CRUMBLE_DELAY after he steps on it, then falls, back later
//   *  pretzel (Brezel, to collect)  +  spring feather (next jump is a super jump)
//   @  soap bubble (catches one bird kick)  f  a fly buzzes here: harmless, he eats it with his
//      tongue (every FLY_BUBBLE flies give him a soap bubble)
// Birds (no tile, A2 and up): every BIRD_EVERY ticks of a room one is announced at the side
// away from him, at his height, and then flies across. It kicks him away in its direction; from
// above he lands on it and bounces, his tongue bonks it. Only the room he is in has a bird.
// The tongue (input bit 8) shoots out TONGUE_LEN in front of him and back in TONGUE_T ticks.
// On C1 (level 4) the wind blows in gusts. Everything that moves is a function of the tick (and,
// for a bird's lane, of where he stood when it was announced), so a run stays deterministic.
// Tiles under a slope are part of the ramp: the feet ride the slope's surface, the box ignores
// them (otherwise the corners would snag on the fill).
//
// Gates (v2): with steering in the air, a high jump could curve round the pads straight to the
// ledge above – a skipped question. So every question has a vine gate: a full-width row GATE_UP
// rows above its pads, solid until he stands on the right pad, then open for the rest of the run.
// It needs no tile in turm.json; the row above the pads is air in every question room.

// Version 1 (until 2026-10-29) was a charge jump without air control. Its input logs replay
// differently here: records, ghosts and Duell links carry PHYSIK and v1 ones are not replayed.
export const PHYSIK = 2;

export const P = {
  DT: 1 / 120,
  TILE: 20,
  COLS: 18,
  ROWS: 32,
  ROOM_W: 360,
  ROOM_H: 640,
  METER: 64,
  W: 22, // hitbox
  H: 22,
  G: 1800, // while rising with the button held
  G_FALL: 2600, // falling, or rising after the button was let go
  JUMP_V: 870, // take-off: held all the way = 870² / (2·1800) = 210 units (10.5 tiles), as high as v1's full charge
  JUMP_CUT: 260, // let go while rising: upward speed is cut to this → a tap is a small hop (~1 tile)
  RUN: 190, // walking speed
  ACC: 1500, // on the ground, towards RUN
  DEC: 2000, // on the ground, no direction: stopping
  AIR_ACC: 1100, // steering in the air
  AIR_DEC: 250, // in the air, no direction: a little drag
  COYOTE: 9, // ticks after walking off a ledge in which a jump still counts
  BUFFER: 12, // ticks a jump pressed just before landing is kept
  APEX: 180, // a fresh press while |vy| < APEX (the top of a jump, ~0.14 s; under JUMP_CUT, so
  //            letting go and pressing again at once is too early) is a double jump …
  DOUBLE_V: 560, // … with this take-off: held = 560² / (2·1800) = 87 units (~4 tiles)
  FALL_MAX: 960, // 8 per tick: less than half the box and any tile, so nothing tunnels
  GATE_UP: 3, // the gate's row above the pads: clear of his head standing on a pad (22 < 2 tiles)
  CYCLE: 960, // every moving thing repeats within 8 s (the solver keys its spots on tick % CYCLE)
  MOVER_PERIOD: 480, // a moving platform goes there and back in 4 s …
  MOVER_X: 60, // … 3 tiles each way sideways
  MOVER_Y: 40, // … 2 tiles each way up and down
  CRUMBLE_DELAY: 96, // a crumbling platform holds 0.8 s
  CRUMBLE_BACK: 420, // and is back 3.5 s after it fell (not while he is inside it)
  FLY_W: 18,
  FLY_H: 14,
  FLY_X: 70, // a fly patrols 3.5 tiles each way …
  FLY_PERIOD: 320, // … there and back in 2.7 s
  FLY_DODGE: 24, // and dodges up to 1.2 tiles away from him when he is close
  FLY_BACK: 600, // an eaten fly is back after 5 s
  FLY_BUBBLE: 5, // every 5th fly eaten: a soap bubble
  TONGUE_T: 22, // the tongue: out and back in 0.18 s …
  TONGUE_LEN: 64, // … reaching 3.2 tiles in front of his mouth
  BIRD_EVERY: [0, 960, 960, 480, 480], // per level: a bird every 8 s (A2, B1), every 4 s (B2, C1); none on A1
  BIRD_WARN: 84, // announced 0.7 s before it comes in
  BIRD_V: 230, // flying speed: across the room in ~1.6 s
  BIRD_W: 26,
  BIRD_H: 16,
  KICK_VX: 340, // a bird's kick: sideways in its direction …
  KICK_VY: 260, // … and up a little
  KICK_TICKS: 30, // no steering for 0.25 s after a kick
  HURT_TICKS: 90, // and no second kick for 0.75 s
  STOMP_V: 640, // bounce off a bird
  SUPER_V: 1000, // spring feather: one jump of 1000² / 3600 = 278 units (14 tiles)
  WIND_ON: 300, // C1: a gust blows 2.5 s of every CYCLE …
  WIND_A: 700, // … pushing this hard …
  WIND_MAX: 90, // … up to this much sideways speed of its own
  SLIDE_A: 900, // down a 45° slope
  SLIDE_MAX: 300,
  SINK_DELAY: 36, // a wrong pad holds 0.3 s, then sinks
  SINK_BACK: 360, // and comes back up 3 s later
  STURZ_MIN: 128, // landing ≥ 2 m below the take-off counts as a fall
  QUAAK_AT: 384, // 6 m of free fall: the big „QUAAAK!“
};

const SOLID = new Set(["#", "="]);
const PADS = "abc";
const ITEMS = { "*": "brezel", "+": "feder", "@": "blase" };

/** Triangle wave over a period, −1 … 1 … −1. Deterministic (no trig). */
export function tri(t, period) {
  const u = (((t % period) + period) % period) / period;
  return u < 0.5 ? 4 * u - 1 : 3 - 4 * u;
}

/** A tower → its tile grid, pads, signs, flags, start and goal. Rooms run bottom to top in the
 *  data; the grid's row 0 is the top of the tower. */
export function buildWorld(turm) {
  const rooms = []; // bottom first: { level, index (in its level), global }
  for (const [li, lv] of turm.levels.entries()) lv.rooms.forEach((rows, i) => rooms.push({ level: li, index: i, rows }));
  const n = rooms.length;
  const R = n * P.ROWS;
  const grid = new Array(R);
  const pads = []; // { room, slot, c0, c1, r, y, sinkAt, downUntil }
  const signs = []; // { room, c, r, x, y }
  const flags = []; // { level, room, x, y } — y = the ground he stands on
  let start = null;
  let goal = null;
  const items = []; // { kind, room, x, y } (centre)
  const flies = []; // { room, cx, cy, amp, phase }
  const movers = []; // { kind x|y, r, c0, c1, x0, y0, w, amp, phase, room }
  const crumbles = []; // { r, c0, c1, room }
  rooms.forEach((room, gi) => {
    // Room gi (from the bottom) covers grid rows (n-1-gi)*32 … +31.
    const top = (n - 1 - gi) * P.ROWS;
    room.global = gi;
    room.y = top * P.TILE;
    room.rows.forEach((line, ri) => {
      const r = top + ri;
      const row = (grid[r] = new Array(P.COLS));
      for (let c = 0; c < P.COLS; c++) {
        const ch = line[c] ?? ".";
        row[c] = ch;
        const x = c * P.TILE, y = r * P.TILE;
        if (ch === "?") signs.push({ room: gi, c, r, x, y });
        else if (ch === "F") flags.push({ level: room.level, room: gi, x: x + P.TILE / 2, y: y + P.TILE });
        else if (ch === "S") start = { x: x + P.TILE / 2, y: y + P.TILE };
        else if (ch === "Z") goal = { x, y, w: P.TILE, h: P.TILE };
        else if (ITEMS[ch]) { items.push({ kind: ITEMS[ch], room: gi, x: x + P.TILE / 2, y: y + P.TILE / 2 }); row[c] = "."; }
        else if (ch === "f") { flies.push({ room: gi, cx: x + P.TILE / 2, cy: y + P.TILE / 2 }); row[c] = "."; }
      }
    });
  });
  // Movers and crumbling platforms: runs of the same letter in a row.
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < P.COLS; c++) {
      const ch = grid[r][c];
      if (ch !== "~" && ch !== "^" && ch !== "%") continue;
      const list = ch === "%" ? crumbles : movers;
      const last = list.at(-1);
      if (last && last.r === r && last.c1 === c - 1 && last.ch === ch) { last.c1 = c; continue; }
      list.push({ ch, r, c0: c, c1: c, room: n - 1 - Math.floor(r / P.ROWS) });
    }
  }
  movers.forEach((m, i) => {
    m.kind = m.ch === "~" ? "x" : "y";
    m.x0 = m.c0 * P.TILE;
    m.y0 = m.r * P.TILE;
    m.w = (m.c1 - m.c0 + 1) * P.TILE;
    // sideways: as far as the walls allow, up to MOVER_X each way
    m.amp = m.kind === "x" ? Math.min(P.MOVER_X, m.x0, P.ROOM_W - m.x0 - m.w) : P.MOVER_Y;
    m.phase = (i * 157) % P.MOVER_PERIOD;
    for (let c = m.c0; c <= m.c1; c++) grid[m.r][c] = ".";
  });
  flies.forEach((f, i) => {
    f.phase = (i * 97) % P.FLY_PERIOD;
    f.amp = Math.min(P.FLY_X, f.cx - P.FLY_W / 2, P.ROOM_W - f.cx - P.FLY_W / 2);
  });
  // Pads: runs of the same letter in a row.
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < P.COLS; c++) {
      const ch = grid[r][c];
      if (!PADS.includes(ch)) continue;
      const last = pads.at(-1);
      if (last && last.r === r && last.c1 === c - 1 && last.ch === ch) { last.c1 = c; continue; }
      pads.push({ room: n - 1 - Math.floor(r / P.ROWS), slot: PADS.indexOf(ch), ch, r, c0: c, c1: c, y: r * P.TILE });
    }
  }
  // Ramp fill: a solid tile right under a slope belongs to the ramp.
  const under = new Set();
  for (let r = 1; r < R; r++) for (let c = 0; c < P.COLS; c++) {
    if (SOLID.has(grid[r][c]) && (grid[r - 1][c] === "/" || grid[r - 1][c] === "\\")) under.add(r * P.COLS + c);
  }
  // One gate per question room, over its pads.
  const gates = []; // { room, r, y }
  for (const p of pads) {
    if (gates.some((g) => g.room === p.room)) continue;
    const r = p.r - P.GATE_UP;
    if (r >= 0) gates.push({ room: p.room, r, y: r * P.TILE });
  }
  return { rooms, grid, R, height: R * P.TILE, pads, gates, signs, flags: flags.sort((a, b) => b.y - a.y), start, goal, under, items, flies, movers, crumbles };
}

/** A fresh run on a world. `correct(room, slot)` says whether a pad holds; `sanft` turns the flags on. */
export function createSim(world, { correct = () => true, sanft = false } = {}) {
  const { grid, R, pads, under, gates = [], items = [], flies = [], movers = [], crumbles = [] } = world;
  // Pad state lives in the sim, not the world: the ghost runs on the same world.
  const padAt = new Map(); // r*COLS+c → pad index
  const sinkAt = pads.map(() => -1);
  const downUntil = pads.map(() => -1);
  pads.forEach((p, i) => { for (let c = p.c0; c <= p.c1; c++) padAt.set(p.r * P.COLS + c, i); });
  const gateAt = new Map(gates.map((g, i) => [g.r, i])); // row → gate index
  const gateOpen = gates.map(() => false);
  const crumbleAt = new Map(); // r*COLS+c → crumble index
  crumbles.forEach((k, i) => { for (let c = k.c0; c <= k.c1; c++) crumbleAt.set(k.r * P.COLS + c, i); });
  const crumbleFall = crumbles.map(() => -1); // tick it falls, -1 = not stepped on
  const crumbleDown = crumbles.map(() => -1); // down until this tick
  const taken = items.map(() => false);
  const flyBack = flies.map(() => -1); // caught until this tick
  const s = {
    tick: 0,
    x: world.start.x - P.W / 2,
    y: world.start.y - P.H,
    vx: 0,
    vy: 0,
    mode: "ground", // ground | air | slide
    face: 1,
    input: 0, // bits: 1 jump held, 2 left, 4 right, 8 tongue
    held: false, // jump bit last tick (a jump needs a fresh press)
    tHeld: false, // tongue bit last tick (same)
    tongue: 0, // ticks since the tongue went out, 0 = in
    tongueDir: 1,
    buffer: 0, // ticks left of a buffered press
    coyote: 0, // ticks left in which a jump off a ledge still counts
    rising: false, // in a jump, button still held
    double: false, // the double jump of this airtime is used
    onMover: -1, // index of the moving platform he stands on
    kicked: 0, // ticks left without steering after a bird's kick
    hurt: 0, // ticks left in which no bird can kick him again
    birdKey: -1, // the bird of this room and cycle (room·1e6 + cycle), -1 = none yet
    birdY: 0, // its lane (his centre when it was announced)
    birdSide: 1, // 1 = comes in from the right (flies left), -1 = from the left
    birdHit: 0, // 1 = it already kicked him (or popped the bubble), 2 = bonked (it tumbles down)
    bubble: false, // a soap bubble around him: the next kick only pops it
    feder: 0, // spring feathers: the next jump is a super jump
    brezeln: 0,
    fliegen: 0, // flies caught
    onPad: -1, // pad index under the feet (one "pad" event per landing on it)
    takeoffY: 0,
    apexY: 0,
    quaak: false,
    flag: -1, // index into world.flags (Sanft)
    won: false,
    events: [],
    // stats the game reads
    jumps: 0,
    sturze: 0,
    rekord: 0, // longest drop, units
    maxHeight: 0, // units above the ground
  };
  s.takeoffY = s.apexY = s.y;

  const tileAt = (c, r) => (c < 0 || c >= P.COLS ? "#" : r < 0 ? "." : r >= R ? "#" : grid[r][c]);
  const isSlope = (ch) => ch === "/" || ch === "\\";
  /** Blocks the box (not slopes, not ramp fill, pads only from above). */
  const boxSolid = (c, r) => {
    const ch = tileAt(c, r);
    if (SOLID.has(ch) && !under.has(r * P.COLS + c)) return true;
    if (ch === "%") { const k = crumbleAt.get(r * P.COLS + c); return k === undefined || !(crumbleDown[k] > s.tick); }
    const g = gateAt.get(r);
    return g !== undefined && !gateOpen[g] && c >= 0 && c < P.COLS;
  };
  const padSolid = (c, r) => {
    const i = padAt.get(r * P.COLS + c);
    return i !== undefined && !(downUntil[i] > s.tick);
  };
  const surface = (c, r, x) => {
    // y of a slope tile's surface at x
    const ch = tileAt(c, r);
    const lx = x - c * P.TILE;
    return r * P.TILE + (ch === "/" ? P.TILE - lx : lx);
  };
  const ev = (type, data) => s.events.push({ type, tick: s.tick, ...data });

  /** Where moving platform i is at tick t (its top-left). */
  function moverAt(i, t = s.tick) {
    const m = movers[i];
    const k = m.amp * tri(t + m.phase, P.MOVER_PERIOD);
    return m.kind === "x" ? { x: m.x0 + k, y: m.y0 } : { x: m.x0, y: m.y0 + k };
  }
  /** Where fly i is at tick t (its centre), or null while it is eaten. Close to him it dodges. */
  function flyAt(i, t = s.tick) {
    if (flyBack[i] > t) return null;
    const f = flies[i];
    let x = f.cx + f.amp * tri(t + f.phase, P.FLY_PERIOD);
    const y = f.cy + 6 * tri(t * 3 + f.phase, P.FLY_PERIOD);
    const dx = s.x + P.W / 2 - x, dy = s.y + P.H / 2 - y;
    if (dx > -80 && dx < 80 && dy > -50 && dy < 50) {
      const k = dx / 2;
      x -= k > P.FLY_DODGE ? P.FLY_DODGE : k < -P.FLY_DODGE ? -P.FLY_DODGE : k;
    }
    return { x, y };
  }
  /** This room's bird: { x, y (centre), dir, warn, hit } or null. While announced (warn) x is
   *  the side it comes from. */
  function birdAt(t = s.tick) {
    if (s.birdKey < 0) return null;
    const room = Math.floor(s.birdKey / 1e6), cyc = s.birdKey % 1e6;
    const every = P.BIRD_EVERY[world.rooms[room].level];
    const u = t + room * 211 - cyc * every;
    const dir = -s.birdSide;
    if (u < P.BIRD_WARN) return { x: s.birdSide > 0 ? P.ROOM_W : 0, y: s.birdY, dir, warn: true, hit: 0, u };
    const fu = u - P.BIRD_WARN;
    const travel = fu * P.BIRD_V * P.DT;
    if (travel > P.ROOM_W + 2 * P.BIRD_W) return null;
    const x = s.birdSide > 0 ? P.ROOM_W + P.BIRD_W / 2 - travel : -P.BIRD_W / 2 + travel;
    return { x, y: s.birdY + 5 * tri(fu * 2, 120), dir, warn: false, hit: s.birdHit, u };
  }
  /** Announce the room's next bird when its cycle starts (not on A1, not on the roof). */
  function birdClock() {
    const me = world.rooms.length - 1 - Math.floor((s.y + P.H / 2) / P.ROOM_H);
    if (me < 0 || me >= world.rooms.length - 1) return;
    const every = P.BIRD_EVERY[world.rooms[me].level];
    if (!every) return;
    const t = s.tick + me * 211;
    const key = me * 1e6 + Math.floor(t / every);
    if (t % every >= P.BIRD_WARN || s.birdKey === key) return;
    const top = world.rooms[me].y;
    const cy = s.y + P.H / 2;
    s.birdKey = key;
    s.birdY = cy < top + 30 ? top + 30 : cy > top + P.ROOM_H - 30 ? top + P.ROOM_H - 30 : cy;
    s.birdSide = s.x + P.W / 2 < P.ROOM_W / 2 ? 1 : -1;
    s.birdHit = 0;
    ev("birdWarn", { side: s.birdSide, y: s.birdY });
  }
  /** The tongue's length now (0 … TONGUE_LEN … 0). */
  function tongueLen() {
    if (!s.tongue) return 0;
    const half = P.TONGUE_T / 2;
    return P.TONGUE_LEN * (s.tongue <= half ? s.tongue / half : (P.TONGUE_T - s.tongue) / half);
  }
  const mouth = () => ({ x: s.x + P.W / 2 + s.tongueDir * 8, y: s.y + 9 });
  /** C1 gusts: −1 / 0 / 1. */
  function windAt(t = s.tick) {
    const lv = world.rooms[Math.max(0, Math.min(world.rooms.length - 1, world.rooms.length - 1 - Math.floor((s.y + P.H / 2) / P.ROOM_H)))].level;
    if (lv !== 4 || t % P.CYCLE >= P.WIND_ON) return 0;
    return Math.floor(t / P.CYCLE) % 2 ? -1 : 1;
  }
  const near = (room) => {
    const me = world.rooms.length - 1 - Math.floor((s.y + P.H / 2) / P.ROOM_H);
    return room >= me - 1 && room <= me + 1;
  };

  function overlapX() {
    // Solid tiles the box overlaps; returns the blocking column or null.
    const r0 = Math.floor(s.y / P.TILE), r1 = Math.floor((s.y + P.H - 0.001) / P.TILE);
    const c0 = Math.floor(s.x / P.TILE), c1 = Math.floor((s.x + P.W - 0.001) / P.TILE);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (boxSolid(c, r)) return c;
    return null;
  }

  function leaveGround({ jumped = false } = {}) {
    s.coyote = jumped || s.mode !== "ground" ? 0 : P.COYOTE;
    s.mode = "air";
    s.takeoffY = s.y;
    s.apexY = s.y;
    s.quaak = false;
    s.onPad = -1;
    s.onMover = -1;
  }

  function land(y) {
    s.y = y;
    s.vy = 0;
    s.rising = false;
    s.double = false;
    s.coyote = 0;
    s.mode = "ground";
    const drop = s.y - s.takeoffY;
    if (drop >= P.STURZ_MIN) {
      s.sturze++;
      if (drop > s.rekord) s.rekord = drop;
      ev("sturz", { drop });
    }
    ev("land", { drop, fall: s.y - s.apexY });
    padUnder();
  }

  /** Standing on a pad: a wrong one starts to sink. */
  function padUnder() {
    const r = Math.floor((s.y + P.H + 1) / P.TILE);
    const c0 = Math.floor(s.x / P.TILE), c1 = Math.floor((s.x + P.W - 0.001) / P.TILE);
    for (let c = c0; c <= c1; c++) {
      const i = padAt.get(r * P.COLS + c);
      if (i === undefined || downUntil[i] > s.tick) continue;
      if (i === s.onPad) return;
      s.onPad = i;
      const p = pads[i];
      const ok = correct(p.room, p.slot);
      ev("pad", { room: p.room, slot: p.slot, ok, pad: i });
      if (ok) {
        const g = gates.findIndex((x) => x.room === p.room);
        if (g >= 0 && !gateOpen[g]) { gateOpen[g] = true; ev("gate", { room: p.room, gate: g }); }
      }
      if (!ok && sinkAt[i] < 0) sinkAt[i] = s.tick + P.SINK_DELAY;
      return;
    }
  }

  /** Falling onto a moving platform (one-way, from above). */
  function landOnMover(prevBottom) {
    for (let i = 0; i < movers.length; i++) {
      if (!near(movers[i].room)) continue;
      const a = moverAt(i), b = moverAt(i, s.tick - 1);
      if (s.x + P.W <= a.x || s.x >= a.x + movers[i].w) continue;
      if (prevBottom <= b.y + 0.5 && s.y + P.H >= a.y) {
        land(a.y - P.H);
        s.onMover = i;
        return true;
      }
    }
    return false;
  }

  /** Standing on a crumbling platform starts its clock. */
  function crumbleUnder() {
    const r = Math.floor((s.y + P.H + 1) / P.TILE);
    const c0 = Math.floor(s.x / P.TILE), c1 = Math.floor((s.x + P.W - 0.001) / P.TILE);
    for (let c = c0; c <= c1; c++) {
      const i = crumbleAt.get(r * P.COLS + c);
      if (i === undefined || crumbleFall[i] >= 0 || crumbleDown[i] > s.tick) continue;
      crumbleFall[i] = s.tick + P.CRUMBLE_DELAY;
      ev("crumble", { i, fall: false });
    }
  }

  /** The tongue: a fly it touches is eaten, a bird it touches is bonked. Then it comes back. */
  function lick() {
    const len = tongueLen();
    const m = mouth();
    const x0 = s.tongueDir > 0 ? m.x : m.x - len, x1 = s.tongueDir > 0 ? m.x + len : m.x;
    const y0 = m.y - 5, y1 = m.y + 5;
    let got = false;
    for (let i = 0; i < flies.length && !got; i++) {
      if (!near(flies[i].room)) continue;
      const f = flyAt(i);
      if (!f || f.x + P.FLY_W / 2 < x0 || f.x - P.FLY_W / 2 > x1 || f.y + P.FLY_H / 2 < y0 || f.y - P.FLY_H / 2 > y1) continue;
      flyBack[i] = s.tick + P.FLY_BACK;
      s.fliegen++;
      got = true;
      ev("eat", { fly: i, x: f.x, y: f.y, n: s.fliegen });
      if (s.fliegen % P.FLY_BUBBLE === 0 && !s.bubble) { s.bubble = true; ev("bubble"); }
    }
    const b = birdAt();
    if (!got && b && !b.warn && !b.hit && b.x + P.BIRD_W / 2 >= x0 && b.x - P.BIRD_W / 2 <= x1 && b.y + P.BIRD_H / 2 >= y0 && b.y - P.BIRD_H / 2 <= y1) {
      s.birdHit = 2;
      got = true;
      ev("birdBonk", { x: b.x, y: b.y, how: "tongue" });
    }
    // caught something on the way out: straight back in
    if (got && s.tongue < P.TONGUE_T / 2) s.tongue = P.TONGUE_T - s.tongue;
  }

  /** The bird: from above he lands on it and bounces; from the side or below it kicks him away. */
  function touchBird() {
    const b = birdAt();
    if (!b || b.warn || b.hit) return;
    const bx0 = b.x - P.BIRD_W / 2, by0 = b.y - P.BIRD_H / 2;
    if (s.x + P.W <= bx0 || s.x >= bx0 + P.BIRD_W || s.y + P.H <= by0 || s.y >= by0 + P.BIRD_H) return;
    const fromAbove = s.mode === "air" && s.vy > 0 && s.y + P.H - s.vy * P.DT <= by0 + 6;
    if (fromAbove) {
      s.birdHit = 2;
      s.vy = -P.STOMP_V;
      s.rising = false;
      s.double = false;
      s.takeoffY = s.apexY = s.y;
      ev("birdBonk", { x: b.x, y: b.y, how: "stomp" });
      return;
    }
    if (s.hurt > 0) return;
    s.birdHit = 1;
    if (s.bubble) {
      s.bubble = false;
      s.hurt = P.HURT_TICKS;
      ev("pop", { x: b.x, y: b.y });
      return;
    }
    if (s.mode !== "air") leaveGround();
    s.vx = b.dir * P.KICK_VX;
    s.vy = -P.KICK_VY;
    s.rising = false;
    s.kicked = P.KICK_TICKS;
    s.hurt = P.HURT_TICKS;
    ev("kick", { dir: b.dir });
  }

  function touchItems() {
    for (let i = 0; i < items.length; i++) {
      if (taken[i] || !near(items[i].room)) continue;
      const it = items[i];
      if (s.x + P.W <= it.x - 8 || s.x >= it.x + 8 || s.y + P.H <= it.y - 8 || s.y >= it.y + 8) continue;
      taken[i] = true;
      if (it.kind === "brezel") s.brezeln++;
      else if (it.kind === "feder") s.feder++;
      else if (it.kind === "blase") s.bubble = true;
      ev("item", { i, kind: it.kind, x: it.x, y: it.y });
    }
  }

  function supported() {
    // Anything under the feet: box-solid, a standing pad, or ramp fill.
    const r = Math.floor((s.y + P.H + 1) / P.TILE);
    const c0 = Math.floor(s.x / P.TILE), c1 = Math.floor((s.x + P.W - 0.001) / P.TILE);
    for (let c = c0; c <= c1; c++) if (boxSolid(c, r) || padSolid(c, r)) return true;
    return false;
  }

  function jump(dir) {
    // off a moving platform he keeps its speed
    if (s.onMover >= 0) {
      const a = moverAt(s.onMover), b = moverAt(s.onMover, s.tick - 1);
      s.vx += (a.x - b.x) / P.DT;
      if (a.y < b.y) s.vy += (a.y - b.y) / P.DT;
    }
    s.vy = (s.vy < 0 ? s.vy : 0) - (s.feder > 0 ? P.SUPER_V : P.JUMP_V);
    if (s.feder > 0) { s.feder--; ev("super"); }
    if (dir) s.face = dir;
    s.jumps++;
    s.buffer = 0;
    s.rising = true;
    leaveGround({ jumped: true });
    ev("jump", { c: 1, dir });
  }

  /** Pressed again right at the top of a jump: one smaller jump more, once per airtime. */
  function doubleJump(dir) {
    s.vy = -P.DOUBLE_V;
    if (dir) s.face = dir;
    s.jumps++;
    s.buffer = 0;
    s.rising = true;
    s.double = true;
    s.takeoffY = s.y; // a fall is measured from where he last pushed off
    s.apexY = s.y;
    s.quaak = false;
    ev("jump", { c: 1.6, dir, double: true });
  }

  /** vx towards `target` by at most `a` per second. */
  function approach(target, a) {
    const d = a * P.DT;
    if (s.vx < target) s.vx = s.vx + d > target ? target : s.vx + d;
    else if (s.vx > target) s.vx = s.vx - d < target ? target : s.vx - d;
  }

  /** Horizontal move with walls and the room's sides. Returns true if a wall stopped him. */
  function moveX() {
    if (s.vx === 0) return false;
    s.x += s.vx * P.DT;
    let hit = false;
    if (s.x < 0) { s.x = 0; hit = true; }
    if (s.x + P.W > P.ROOM_W) { s.x = P.ROOM_W - P.W; hit = true; }
    const bc = overlapX();
    if (bc !== null) {
      s.x = s.vx > 0 ? bc * P.TILE - P.W : (bc + 1) * P.TILE;
      hit = true;
    }
    if (hit) s.vx = 0;
    return hit;
  }

  /** Bottom-centre inside a slope tile, below its surface → ride it. Returns true if on a slope. */
  function slopeSnap() {
    const fx = s.x + P.W / 2, fy = s.y + P.H;
    const c = Math.floor(fx / P.TILE);
    for (const r of [Math.floor((fy - 0.001) / P.TILE), Math.floor((fy + 2) / P.TILE)]) {
      if (!isSlope(tileAt(c, r))) continue;
      const sy = surface(c, r, fx);
      if (fy >= sy - 2) {
        s.y = sy - P.H;
        return tileAt(c, r);
      }
    }
    return null;
  }

  function step() {
    s.tick++;
    s.events.length = 0;
    const held = (s.input & 1) === 1;
    const dir = s.input & 2 ? -1 : s.input & 4 ? 1 : 0;
    const pressed = held && !s.held;
    s.held = held;
    const tHeld = (s.input & 8) === 8;
    if (tHeld && !s.tHeld && !s.tongue && !s.won) { s.tongue = 1; s.tongueDir = s.face; ev("tongue", { dir: s.face }); }
    s.tHeld = tHeld;
    if (pressed) s.buffer = P.BUFFER;
    else if (s.buffer > 0) s.buffer--;
    if (s.coyote > 0) s.coyote--;
    if (dir) s.face = dir;

    // Pads: sink when due, come back later.
    for (let i = 0; i < pads.length; i++) {
      if (sinkAt[i] >= 0 && s.tick >= sinkAt[i]) {
        sinkAt[i] = -1;
        downUntil[i] = s.tick + P.SINK_BACK;
        ev("sink", { room: pads[i].room, slot: pads[i].slot, pad: i });
      }
    }

    if (s.kicked > 0) s.kicked--;
    if (s.hurt > 0) s.hurt--;
    // Crumbling platforms fall when due and come back later (not into him).
    for (let i = 0; i < crumbles.length; i++) {
      if (crumbleFall[i] >= 0 && s.tick >= crumbleFall[i]) {
        crumbleFall[i] = -1;
        crumbleDown[i] = s.tick + P.CRUMBLE_BACK;
        ev("crumble", { i, fall: true });
      } else if (crumbleDown[i] >= 0 && s.tick >= crumbleDown[i]) {
        const k = crumbles[i];
        const inside = s.y < (k.r + 1) * P.TILE && s.y + P.H > k.r * P.TILE && s.x < (k.c1 + 1) * P.TILE && s.x + P.W > k.c0 * P.TILE;
        if (inside) crumbleDown[i] = s.tick + 1;
        else crumbleDown[i] = -1;
      }
    }

    // A jump: on the ground, on a ramp, or just after walking off a ledge.
    if (s.kicked > 0) { /* no jumping while tumbling */ }
    else if (s.buffer > 0 && (s.mode === "ground" || s.mode === "slide" || (s.mode === "air" && s.coyote > 0))) jump(dir);
    else if (pressed && s.mode === "air" && !s.double && s.vy > -P.APEX && s.vy < P.APEX) doubleJump(dir);

    const wind = windAt();
    if (wind && s.tick % P.CYCLE === 0) ev("wind", { dir: wind });

    if (s.mode === "ground") {
      // riding a moving platform
      if (s.onMover >= 0) {
        const a = moverAt(s.onMover), b = moverAt(s.onMover, s.tick - 1);
        s.vx += 0; // his own speed stays his own
        const keep = s.vx;
        s.vx = (a.x - b.x) / P.DT;
        moveX();
        s.vx = keep;
        s.y = a.y - P.H;
      }
      if (dir) approach(dir * P.RUN, P.ACC);
      else approach(0, P.DEC);
      if (wind) s.vx += wind * P.WIND_A * 0.4 * P.DT;
      moveX();
      if (s.onMover >= 0) {
        const a = moverAt(s.onMover), m = movers[s.onMover];
        if (s.x + P.W <= a.x || s.x >= a.x + m.w) {
          s.onMover = -1;
          if (!supported()) leaveGround();
        }
      } else if (slopeSnap()) {
        // onto a ramp: it is slippery, he slides down it
        s.mode = "slide";
        s.onPad = -1;
        ev("slide");
      } else if (!supported()) leaveGround();
      else { padUnder(); crumbleUnder(); }
    }

    if (s.mode === "slide") {
      const ch = slopeSnap();
      if (!ch) leaveGround();
      else {
        const a = ch === "/" ? -P.SLIDE_A : P.SLIDE_A;
        s.vx += a * P.DT;
        if (s.vx > P.SLIDE_MAX) s.vx = P.SLIDE_MAX;
        if (s.vx < -P.SLIDE_MAX) s.vx = -P.SLIDE_MAX;
        s.x += s.vx * P.DT;
        // A wall at mid height stops the slide.
        const mr = Math.floor((s.y + P.H / 2) / P.TILE);
        const side = s.vx > 0 ? Math.floor((s.x + P.W) / P.TILE) : Math.floor(s.x / P.TILE);
        if (boxSolid(side, mr)) {
          s.x = s.vx > 0 ? side * P.TILE - P.W : (side + 1) * P.TILE;
          s.vx = 0;
        }
        if (!slopeSnap()) {
          // Off the end of the ramp: flat ground or air.
          if (supported()) land(Math.floor((s.y + P.H + 1) / P.TILE) * P.TILE - P.H);
          else { s.mode = "air"; s.vy = Math.abs(s.vx); s.apexY = s.y; }
        } else if (s.vx === 0) land(s.y);
      }
    }

    if (s.mode === "air") {
      const wasUp = s.vy < 0;
      // let go while rising: the jump is cut short (tap = hop, hold = high)
      if (s.rising && !held) {
        s.rising = false;
        if (s.vy < -P.JUMP_CUT) s.vy = -P.JUMP_CUT;
      }
      s.vy += (s.rising && s.vy < 0 ? P.G : P.G_FALL) * P.DT;
      if (s.vy >= 0) s.rising = false;
      if (s.vy > P.FALL_MAX) s.vy = P.FALL_MAX;
      if (wasUp && s.vy >= 0) s.apexY = s.y;
      // x: steering in the air (not while tumbling from a kick)
      if (s.kicked > 0) { /* the kick carries him */ }
      else if (dir) approach(dir * P.RUN, P.AIR_ACC);
      else approach(0, P.AIR_DEC);
      if (wind) {
        s.vx += wind * P.WIND_A * P.DT;
        const cap = P.RUN + P.WIND_MAX;
        if (s.vx > cap) s.vx = cap;
        if (s.vx < -cap) s.vx = -cap;
      }
      const fast = Math.abs(s.vx) > P.RUN / 2;
      if (moveX() && fast) ev("bonk", {});
      // y
      const prevBottom = s.y + P.H;
      s.y += s.vy * P.DT;
      const c0 = Math.floor(s.x / P.TILE), c1 = Math.floor((s.x + P.W - 0.001) / P.TILE);
      if (s.vy > 0) {
        const r = Math.floor((s.y + P.H - 0.001) / P.TILE);
        let hit = false;
        for (let c = c0; c <= c1; c++) {
          if (boxSolid(c, r) || (padSolid(c, r) && prevBottom <= r * P.TILE + 0.001)) { hit = true; break; }
        }
        if (hit) land(r * P.TILE - P.H);
        else if (landOnMover(prevBottom)) { /* riding */ }
        else {
          const ch = slopeSnap();
          if (ch) {
            s.mode = "slide";
            const dirDown = ch === "/" ? -1 : 1;
            s.vx = dirDown * Math.max(Math.abs(s.vx) * 0.5, 60);
            s.vy = 0;
            ev("slide");
          }
        }
      } else if (s.vy < 0) {
        const r = Math.floor(s.y / P.TILE);
        for (let c = c0; c <= c1; c++) {
          if (boxSolid(c, r)) {
            s.y = (r + 1) * P.TILE;
            s.vy = 0;
            s.rising = false;
            ev("bonk", { ceiling: true });
            break;
          }
        }
      }
      if (s.mode === "air") {
        const fall = s.y - s.apexY;
        if (!s.quaak && s.vy > 0 && fall >= P.QUAAK_AT) {
          s.quaak = true;
          ev("quaak");
        }
      }
    }

    if (!s.won) {
      birdClock();
      if (s.tongue) { s.tongueDir = s.face; lick(); if (++s.tongue > P.TONGUE_T) s.tongue = 0; }
      touchBird();
      touchItems();
    }

    // Sanft: the last flag catches him.
    if (sanft && s.flag >= 0) {
      const f = world.flags[s.flag];
      if (s.mode === "air" && s.vy > 0 && s.y + P.H > f.y + 2 * P.TILE) {
        ev("catch", { level: f.level });
        s.x = f.x - P.W / 2;
        s.vx = 0;
        land(f.y - P.H);
      }
    }
    // Flags reached (standing near one that is higher than the current).
    if (s.mode === "ground") {
      for (let i = 0; i < world.flags.length; i++) {
        const f = world.flags[i];
        if (i > s.flag && Math.abs(s.y + P.H - f.y) < 1 && Math.abs(s.x + P.W / 2 - f.x) < 3 * P.TILE) {
          s.flag = i;
          ev("flag", { level: f.level });
        }
      }
    }
    const h = world.height - (s.y + P.H);
    if (h > s.maxHeight) s.maxHeight = h;
    const g = world.goal;
    if (!s.won && g && s.x < g.x + g.w && s.x + P.W > g.x && s.y < g.y + g.h && s.y + P.H > g.y) {
      s.won = true;
      ev("win");
    }
  }

  return {
    s,
    /** Input bits for the next ticks: 1 = jump held, 2 = left, 4 = right, 8 = tongue. */
    setInput(bits) { s.input = bits; },
    /** Is gate i open? For drawing. */
    gateOpen: (i) => gateOpen[i],
    moverAt: (i) => moverAt(i),
    flyAt: (i) => flyAt(i),
    birdAt: () => birdAt(),
    /** The tongue for drawing: { x, y, dir, len } or null. */
    tongue: () => (s.tongue ? { ...mouth(), dir: s.tongueDir, len: tongueLen() } : null),
    itemTaken: (i) => taken[i],
    wind: () => windAt(),
    /** 0 = whole, 0…1 = about to fall (shaking), -1 = fallen. */
    crumbleState(i) {
      if (crumbleDown[i] > s.tick) return -1;
      return crumbleFall[i] >= 0 ? 1 - (crumbleFall[i] - s.tick) / P.CRUMBLE_DELAY : 0;
    },
    /** Everything that changes during a run, to go back to it (the route solver). */
    snapshot() {
      return { s: { ...s, events: [] }, a: [sinkAt, downUntil, gateOpen, crumbleFall, crumbleDown, taken, flyBack].map((x) => x.slice()) };
    },
    restore(snap) {
      Object.assign(s, snap.s, { events: [] });
      [sinkAt, downUntil, gateOpen, crumbleFall, crumbleDown, taken, flyBack].forEach((x, k) => { for (let i = 0; i < x.length; i++) x[i] = snap.a[k][i]; });
    },
    /** 0 = up, 0…1 = sinking (wait), -1 = under water. For drawing. */
    padState(i) {
      if (downUntil[i] > s.tick) return -1;
      return sinkAt[i] >= 0 ? 1 - (sinkAt[i] - s.tick) / P.SINK_DELAY : 0;
    },
    /** Put him down somewhere (the route solver starts from every landing spot). */
    place(x, y) { s.x = x; s.y = y; s.vx = s.vy = 0; s.mode = "ground"; s.held = false; s.buffer = s.coyote = 0; s.rising = false; s.double = false; s.onPad = -1; s.onMover = -1; s.kicked = s.hurt = 0; s.tongue = 0; s.tHeld = false; s.takeoffY = s.apexY = y; },
    step,
    /** Height of his feet above the ground, in metres. */
    height: () => (world.height - (s.y + P.H)) / P.METER,
    room: () => world.rooms.length - 1 - Math.floor((s.y + P.H / 2) / P.ROOM_H),
  };
}

/** Plays an input log ([[tick, bits], …]) onto a sim up to `until` ticks. */
export function replay(sim, log, until) {
  let i = 0;
  while (sim.s.tick < until) {
    while (i < log.length && log[i][0] <= sim.s.tick + 1) sim.setInput(log[i++][1]);
    sim.step();
    if (sim.s.won) break;
  }
  return sim;
}
