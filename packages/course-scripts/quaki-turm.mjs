// Quaki springt: proves the tower can be climbed and writes the route.
//
//   node scripts/quaki-turm.mjs                 search a route bottom → goal, print a room report
//   node scripts/quaki-turm.mjs --write         … and write tests/quaki-springt/route.json
//   node scripts/quaki-turm.mjs --check         replay tests/quaki-springt/route.json, exit 1 if it fails
//   node scripts/quaki-turm.mjs --seed 12345    which pads are right comes from this seed
//   node scripts/quaki-turm.mjs --level B1      only this level (from its flag)
//   node scripts/quaki-turm.mjs --feel          how many hold lengths (1…60 ticks) each jump of the route forgives, per level
//   node scripts/quaki-turm.mjs --bypass        all pads wrong: must NOT reach the goal (no skipping questions)
//   node scripts/quaki-turm.mjs --skip-check    per sign: with only its pads sinking, the ledges 10 rows
//                                               above the sign must be out of reach (slow: minutes)
//
// The search runs the game's own physics (src/lib/quakiSpringt/physics.js, version 2): from
// every spot Quaki can come to rest it tries a set of moves – walk left/right for a while, wait,
// or jump (how long the button is held × direction × run-up × a change of steering in the air) –
// keeps where he comes to rest, and always expands the highest spot first. Moving platforms,
// flies, crumbling platforms and the wind depend on the tick, so every spot is a full snapshot of
// the run (sim.snapshot()), and two spots only count as the same when they also share the
// moment of the CYCLE. It is a proof that each room can be cleared, not the fastest route. The
// moves are coarse on purpose: a player can do everything the solver does, and more.
import fs from "node:fs";
import { appImport, appUrl } from "./lib/app.mjs";
const { P, PHYSIK, buildWorld, createSim, replay } = await appImport("src/lib/quakiSpringt/physics.js");
const { assignQuestions, padIsRight } = await appImport("src/lib/quakiSpringt/questions.js");

const turm = JSON.parse(fs.readFileSync(appUrl("src/data/quakiSpringt/turm.json")));
const fragen = JSON.parse(fs.readFileSync(appUrl("src/data/quakiSpringt/fragen.json")));
const ROUTE = appUrl("tests/quaki-springt/route.json");
const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const seedArg = args.indexOf("--seed");
const seed = seedArg >= 0 ? Number(args[seedArg + 1]) >>> 0 : 20261028;

const world = buildWorld(turm);
const plan = assignQuestions(world, fragen, seed);
// --bypass: every pad is wrong. If the goal is still reachable, some question can be skipped.
// --skip-check sets skipRoom: only that room's pads are wrong.
let skipRoom = -1;
const correct = flag("--bypass") ? () => false : (room, slot) => (room === skipRoom ? false : padIsRight(plan, room, slot));
const sim = createSim(world, { correct });
const s = sim.s;
const fresh = sim.snapshot();

const feetY = (tiles) => world.height - tiles * P.TILE;
const BITS = { "-1": 2, 0: 0, 1: 4 };
const SETTLE = P.SINK_DELAY + 8; // stand this long on a pad to know it holds
const PHASES = 40; // CYCLE in 40 slices for "the same spot"

// The moves. walk: direction d for k ticks. wait: nothing for n ticks. jump: run-up of r ticks in
// direction sd, then the button held h ticks; steering sd until tick r + a, then sw, until he lands.
const HOLDS = [1, 8, 16, 28, 45, 200];
const MOVES = [];
for (const d of [-1, 1]) for (const k of [6, 15, 30, 60]) MOVES.push({ walk: d, k });
for (const n of [40, 100, 200]) MOVES.push({ wait: n });
for (const h of HOLDS) {
  MOVES.push({ h, sd: 0, r: 0, a: Infinity, sw: 0 });
  for (const a of [20, 40]) for (const sw of [-1, 1]) MOVES.push({ h, sd: 0, r: 0, a, sw });
  for (const sd of [-1, 1]) for (const r of [0, 12, 30]) {
    MOVES.push({ h, sd, r, a: Infinity, sw: sd });
    for (const a of [20, 40]) for (const sw of [0, -sd]) MOVES.push({ h, sd, r, a, sw });
  }
}

/** The input bits of a move at tick t (1-based), while it is still going. */
function bitsAt(m, t) {
  if (m.wait) return 0;
  if (m.walk) return t <= m.k ? BITS[m.walk] : 0;
  const held = t > m.r && t <= m.r + m.h ? 1 : 0;
  const dir = t <= m.r + m.a ? m.sd : m.sw;
  return held | BITS[dir];
}

/** One move from a spot (snapshot): where he comes to rest, the inputs (absolute ticks) and the
 *  snapshot there. */
function tryMove(snap, m) {
  sim.restore(snap);
  const t0 = s.tick;
  const log = [];
  let bits = s.input;
  let airborne = false;
  let still = 0;
  for (let t = 1; t <= 1500; t++) {
    if (s.mode !== "ground") airborne = true;
    // the move's inputs until it is over (walk/wait: its length; jump: back on the ground), then nothing
    const busy = m.walk ? t <= m.k : m.wait ? t <= m.wait : t <= m.r + 1 || !airborne || s.mode !== "ground";
    const b = busy ? bitsAt(m, t) : 0;
    if (b !== bits) { log.push([t0 + t, b]); bits = b; sim.setInput(b); }
    sim.step();
    if (s.won) return { x: s.x, y: s.y, tick: s.tick, won: true, log, snap: sim.snapshot() };
    if (!busy && s.mode === "ground" && s.vx === 0 && s.kicked === 0) { if (++still > SETTLE) return { x: s.x, y: s.y, tick: s.tick, log, snap: sim.snapshot() }; }
    else still = 0;
  }
  return null;
}

const keyOf = (x, y, tick) => `${Math.round(x * 2)}:${Math.round(y)}:${Math.floor(((tick % P.CYCLE) * PHASES) / P.CYCLE)}`;

/** Best-first from a spot until the feet are at goalY or higher (or the goal tile); spots below
 *  floorY are dropped (the levels underneath are already proven). */
function search(start, { goalY = -Infinity, floorY = Infinity, limit = 4000 } = {}) {
  const first = { ...start, prev: null };
  const seen = new Map([[keyOf(start.x, start.y, start.tick), first]]);
  const open = [first];
  let best = first;
  let expanded = 0;
  while (open.length && expanded < limit) {
    // highest (smallest y) first, then earliest
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].y < open[bi].y || (open[i].y === open[bi].y && open[i].tick < open[bi].tick)) bi = i;
    const node = open.splice(bi, 1)[0];
    expanded++;
    if (node.y < best.y) best = node;
    for (const m of MOVES) {
      const r = tryMove(node.snap, m);
      if (!r) continue;
      const k = keyOf(r.x, r.y, r.tick);
      if (seen.has(k)) continue;
      const next = { x: r.x, y: r.y, tick: r.tick, snap: r.snap, prev: node, act: { m, log: r.log } };
      seen.set(k, next);
      if (r.won || r.y + P.H <= goalY) return { goal: next, expanded, seen };
      if (r.y + P.H > floorY) continue;
      open.push(next);
    }
  }
  return { goal: null, best, expanded, seen };
}

function at(x, y) {
  sim.restore(fresh);
  sim.place(x, y);
  return { x, y, tick: 0, snap: sim.snapshot() };
}

/** The moves along the path → an input log for replay(). */
function toLog(acts) {
  const log = [];
  for (const a of acts) for (const [t, b] of a.log) {
    if (log.length && log.at(-1)[1] === b) continue;
    log.push([t, b]);
  }
  return log;
}

function report(seen) {
  // Highest spot reached per room.
  const rooms = new Map();
  for (const v of seen.values()) {
    const room = world.rooms.length - 1 - Math.floor((v.y + P.H / 2) / P.ROOM_H);
    rooms.set(room, Math.min(rooms.get(room) ?? Infinity, v.y));
  }
  for (const r of world.rooms) {
    const top = r.y;
    const hi = rooms.get(r.global);
    if (hi === undefined && ![...rooms.keys()].some((g) => Math.abs(g - r.global) <= 1)) continue;
    const lv = turm.levels[r.level].id;
    console.log(`${lv} Raum ${r.index + 1}: ${hi === undefined ? "nicht erreicht" : `höchster Stand ${((top + P.ROOM_H - hi - P.H) / P.TILE).toFixed(1)} Kacheln über dem Boden`}`);
  }
}

if (flag("--check")) {
  const route = JSON.parse(fs.readFileSync(ROUTE));
  const w = buildWorld(turm);
  const p = assignQuestions(w, fragen, route.seed);
  const sm = createSim(w, { correct: (room, slot) => padIsRight(p, room, slot), sanft: route.sanft });
  replay(sm, route.log, route.end + 600);
  const ok = sm.s.won && Math.round(sm.s.x) === route.x && Math.round(sm.s.y) === route.y;
  console.log(ok ? `Route ok: Ziel nach ${(sm.s.tick / 120).toFixed(2)} s, ${sm.s.jumps} Sprünge` : `Route kaputt: steht bei x=${sm.s.x.toFixed(1)} y=${sm.s.y.toFixed(1)}, Höhe ${sm.height().toFixed(1)} m`);
  process.exit(ok ? 0 : 1);
}

if (flag("--skip-check")) {
  let bad = 0;
  for (const sg of world.signs) {
    skipRoom = sg.room;
    const lv = world.rooms[sg.room].level;
    const signFeet = sg.y + P.TILE; // the sign stands on the platform
    const t0 = Date.now();
    // a skip has to climb 10 rows from here; spots far below the sign only lead back up the route
    const res = search(at(sg.x, signFeet - P.H), { goalY: signFeet - 10 * P.TILE, floorY: signFeet + 8 * P.TILE, limit: 1500 });
    const name = `${turm.levels[lv].id} Schild in Raum ${world.rooms[sg.room].index + 1}`;
    console.log(`${res.goal ? "✗ ÜBERSPRINGBAR" : "✓"} ${name} (${res.expanded} Standplätze, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    if (res.goal) bad++;
  }
  process.exit(bad ? 1 : 0);
}

// Level by level: from where the last level's route ended up to the next level's flag
// platform, never below this level's start. The last level ends on the goal tile.
const LEVEL_TILES = P.ROWS * 7;
const onlyArg = args.indexOf("--level");
const only = onlyArg >= 0 ? args[onlyArg + 1] : null;
const path = [];
sim.restore(fresh);
let from = { x: s.x, y: s.y, tick: 0, snap: sim.snapshot() };
for (const [k, lv] of turm.levels.entries()) {
  if (only && lv.id !== only) {
    if (only && turm.levels.findIndex((l) => l.id === only) > k) {
      // start the wanted level from its flag
      const f = world.flags.find((fl) => fl.level === k + 1);
      if (f) from = at(f.x - P.W / 2, f.y - P.H);
    }
    continue;
  }
  const last = k === turm.levels.length - 1;
  const t0 = Date.now();
  const res = search(from, { goalY: last ? -Infinity : feetY((k + 1) * LEVEL_TILES + 3), floorY: feetY(k * LEVEL_TILES) + 2 * P.TILE });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (!res.goal) {
    console.log(`${lv.id}: KEIN WEG (${res.expanded} Standplätze, ${secs} s)`);
    report(res.seen);
    process.exit(1);
  }
  const part = [];
  for (let n = res.goal; n.prev; n = n.prev) part.unshift(n);
  console.log(`${lv.id}: Weg mit ${part.length} Zügen (${res.expanded} Standplätze, ${secs} s)`);
  path.push(...part);
  from = res.goal;
}
if (only && !flag("--feel")) process.exit(0);
if (flag("--feel")) {
  // How forgiving is each jump of the route? Window = how many hold lengths (1…60 ticks, the
  // rest of the move the same) still come to rest on the same platform. Walks and waits count as wide.
  const per = turm.levels.map(() => []);
  let prev = { snap: fresh, y: s.y };
  sim.restore(fresh);
  prev = { snap: sim.snapshot(), y: s.y };
  for (const n of path) {
    const m = n.act.m;
    const lv = world.rooms[Math.max(0, world.rooms.length - 1 - Math.floor((prev.y + P.H / 2) / P.ROOM_H))].level;
    let win = 60;
    if (!m.walk && !m.wait) {
      win = 0;
      for (let h = 1; h <= 60; h++) {
        const r = tryMove(prev.snap, { ...m, h });
        if (r && Math.abs(r.y - n.y) < 1) win++;
      }
    }
    per[lv].push(win);
    prev = n;
  }
  for (const [i, ws] of per.entries()) {
    const so = ws.slice().sort((x, y) => x - y);
    console.log(`${turm.levels[i].id}: ${ws.length} Züge · Fenster Median ${so[Math.floor(so.length / 2)]} von 60 Haltelängen · eng (≤ 4): ${ws.filter((w) => w <= 4).length} · engster ${so[0]}`);
  }
  process.exit(0);
}
if (flag("--bypass")) { console.log("FRAGE ÜBERSPRINGBAR: Ziel erreicht, obwohl jede Seerose sinkt"); process.exit(1); }
const log = toLog(path.map((n) => n.act));
const end = path.at(-1).tick + 1;
// Replay the whole log in one fresh sim: the route only counts if that reaches the goal too.
const check = createSim(world, { correct });
replay(check, log, end + 600);
console.log(`Weg gefunden: ${path.length} Züge, ${(end / 120).toFixed(1)} s Spielzeit · Nachspielen: ${check.s.won ? "Ziel erreicht" : "NICHT im Ziel"}`);
if (flag("--write") && check.s.won) {
  fs.mkdirSync(new URL(".", ROUTE), { recursive: true });
  const out = { physik: PHYSIK, seed, sanft: false, end: check.s.tick, x: Math.round(check.s.x), y: Math.round(check.s.y), jumps: check.s.jumps, log };
  fs.writeFileSync(ROUTE, JSON.stringify(out) + "\n");
  console.log("geschrieben:", ROUTE.pathname);
}
if (!check.s.won) process.exit(1);
