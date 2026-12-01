// Hamstis Nussnacht: keyboard, touch and gamepad, read once per tick as
// { mx, my, art, skill, pick, ax, ay, fire, jump } – exactly what the simulation takes and the
// replay records. ax/ay = aim direction (0, 0 = auto-aim), fire = shooting on, jump = a press.
//
//   Desktop  WASD / arrows move – and aim: Hamsti shoots the way he last walked (the arrow on
//            his ring shows it) · Space or the left mouse button (held) = shoot · Shift = jump ·
//            the digits or J K L ; = the article buttons · F = auto-fire on/off · Esc / P = pause
//   Touch    a floating joystick on the left half · the article buttons on the right
//            (thumb zone) · jump (and shoot, while auto-fire is off) above them
//   Gamepad  left stick / d-pad · right stick aims · RT shoot · X, A, B the first three articles
//            (LB/RB step through all) · Y jump · Back auto-fire · Start pause
//   Auto-fire on/off: F, the 🎯 button, gamepad Back. On a phone aiming is always automatic.
//   The nut storm (skill) goes off by itself when a horde closes in (sim.js).
//
// The buttons after `artsBase` (plurals) only answer once plurals are in the run: `artCount()`.
//
// Movement is rounded to 1/64 so a recorded run stays small and replays bit for bit.

import games from "virtual:icanspeak/app/course/games.js";
// One digit (and numpad digit) per article button of the course (src/course/games.js), J K L ; for the
// first four: Spanish 1 2 3 4, Italian 1 to 7, English 1 2 3.
const N_ARTS = games.nussnacht.arts.length;
const KEYS_ART = {};
for (let i = 0; i < N_ARTS; i++) { KEYS_ART[`Digit${i + 1}`] = i; KEYS_ART[`Numpad${i + 1}`] = i; }
["KeyJ", "KeyK", "KeyL", "Semicolon"].slice(0, Math.min(4, N_ARTS)).forEach((k, i) => { KEYS_ART[k] = i; });
const KEYS_MOVE = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const q = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 64) / 64;

export function createInput({ stage, stick, knob, artButtons, skillButton, shootButton, jumpButton, onPause, onArt, choosing, artCount = () => 2, autoFire = true, onAutoFire }) {
  const held = new Set();
  let auto = autoFire;
  let mouseDown = false;
  let shootHeld = false; // Space, the shoot button, RT
  let jumpPress = false;
  let padAim = null;
  let faceX = 0, faceY = 0; // the way the keyboard last walked: the aim on a computer
  function setAuto(on) {
    auto = on;
    onAutoFire?.(on);
  }
  let art = 0;
  let skillPress = false;
  let pick = -1;
  let joy = null; // { id, x0, y0, x, y }
  const JOY_R = 52;

  function setArt(a) {
    if (a === art || a >= artCount()) return;
    art = a;
    onArt?.(a);
  }

  function keydown(e) {
    if (e.target?.closest?.("input, textarea, select")) return;
    if (e.code === "Escape" || e.code === "KeyP") { onPause?.(); e.preventDefault(); return; }
    if (choosing?.()) {
      const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
      if (n != null) { pick = n; e.preventDefault(); }
      return;
    }
    if (e.code in KEYS_ART) { setArt(KEYS_ART[e.code]); e.preventDefault(); return; }
    if (e.code === "Space") { shootHeld = true; e.preventDefault(); return; }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") { jumpPress = true; e.preventDefault(); return; }
    if (e.code === "KeyF" && !e.repeat) { setAuto(!auto); e.preventDefault(); return; }
    if (e.code in KEYS_MOVE) { held.add(e.code); e.preventDefault(); }
  }
  function keyup(e) {
    held.delete(e.code);
    if (e.code === "Space") shootHeld = false;
  }
  function blur() { held.clear(); joy = null; mouseDown = false; shootHeld = false; showStick(); }

  // ---- mouse: hold the left button on the field to shoot -------------------------------------
  function mdown(e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (e.target.closest("button, a, input, [data-nn-card]")) return;
    mouseDown = true;
  }
  function mup(e) {
    if (e.pointerType === "mouse" && e.button === 0) mouseDown = false;
  }

  // ---- touch joystick: anywhere on the left half of the stage ----------------------------
  function pdown(e) {
    if (e.pointerType === "mouse" || joy) return;
    if (e.target.closest("button, a, [data-nn-card]")) return;
    const r = stage.getBoundingClientRect();
    if (e.clientX - r.left > r.width * 0.6) return;
    joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    try { stage.setPointerCapture(e.pointerId); } catch {}
    showStick();
    e.preventDefault();
  }
  function pmove(e) {
    if (!joy || e.pointerId !== joy.id) return;
    joy.x = e.clientX; joy.y = e.clientY;
    // the base follows a thumb that slides past the rim, so the stick never "sticks"
    const dx = joy.x - joy.x0, dy = joy.y - joy.y0;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R * 1.4) { joy.x0 = joy.x - (dx / d) * JOY_R * 1.4; joy.y0 = joy.y - (dy / d) * JOY_R * 1.4; }
    showStick();
  }
  function pup(e) {
    if (!joy || e.pointerId !== joy.id) return;
    joy = null;
    showStick();
  }
  function showStick() {
    if (!stick) return;
    if (!joy) { stick.hidden = true; return; }
    const r = stage.getBoundingClientRect();
    stick.hidden = false;
    stick.style.transform = `translate(${joy.x0 - r.left}px, ${joy.y0 - r.top}px)`;
    let dx = joy.x - joy.x0, dy = joy.y - joy.y0;
    const d = Math.hypot(dx, dy);
    if (d > JOY_R) { dx = (dx / d) * JOY_R; dy = (dy / d) * JOY_R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  // ---- article, skill, shoot and jump buttons (touch and mouse) ------------------------------
  artButtons.forEach((b, i) => {
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); setArt(i); });
    b.addEventListener("click", (e) => { e.preventDefault(); if (e.detail === 0) setArt(i); });
  });
  skillButton?.addEventListener("pointerdown", (e) => { e.preventDefault(); skillPress = true; });
  skillButton?.addEventListener("click", (e) => { if (e.detail === 0) skillPress = true; });
  // the shoot button fires while held; the jump button jumps on press
  if (shootButton) {
    const on = (e) => { e.preventDefault(); shootHeld = true; };
    const off = () => { shootHeld = false; };
    shootButton.addEventListener("pointerdown", on);
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) shootButton.addEventListener(t, off);
  }
  jumpButton?.addEventListener("pointerdown", (e) => { e.preventDefault(); jumpPress = true; });
  jumpButton?.addEventListener("click", (e) => { if (e.detail === 0) jumpPress = true; });

  // ---- gamepad ---------------------------------------------------------------------------------
  let padPrev = [];
  let padShoot = false;
  function pad() {
    const pads = navigator.getGamepads?.() ?? [];
    for (const p of pads) {
      if (!p) continue;
      const btn = (i) => !!p.buttons[i]?.pressed;
      const edge = (i) => btn(i) && !padPrev[i];
      if (choosing?.()) {
        if (edge(2)) pick = 0; else if (edge(0)) pick = 1; else if (edge(1)) pick = 2;
      } else {
        if (edge(2)) setArt(0);
        if (edge(0)) setArt(1);
        if (edge(1)) setArt(2);
        if (edge(4)) setArt((art + artCount() - 1) % artCount());
        if (edge(5)) setArt((art + 1) % artCount());
        if (edge(3)) jumpPress = true;
      }
      if (edge(9)) onPause?.();
      if (edge(8)) setAuto(!auto);
      padPrev = p.buttons.map((b) => b.pressed);
      const rx = p.axes[2] ?? 0, ry = p.axes[3] ?? 0;
      padAim = Math.hypot(rx, ry) > 0.35 ? [rx, ry] : null;
      padShoot = btn(7);
      let x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
      if (btn(14)) x = -1; if (btn(15)) x = 1; if (btn(12)) y = -1; if (btn(13)) y = 1;
      if (Math.hypot(x, y) < 0.18) { x = 0; y = 0; }
      return [x, y];
    }
    return null;
  }

  addEventListener("keydown", keydown);
  addEventListener("keyup", keyup);
  addEventListener("blur", blur);
  stage.addEventListener("pointerdown", pdown);
  stage.addEventListener("pointerdown", mdown);
  addEventListener("pointerup", mup);
  stage.addEventListener("pointermove", pmove);
  stage.addEventListener("pointerup", pup);
  stage.addEventListener("pointercancel", pup);

  /** One tick's input. The skill press, a jump press and a card pick are used up by the read. */
  function sample() {
    let mx = 0, my = 0;
    for (const c of held) { mx += KEYS_MOVE[c][0]; my += KEYS_MOVE[c][1]; }
    if (joy) {
      const dx = joy.x - joy.x0, dy = joy.y - joy.y0;
      const d = Math.hypot(dx, dy);
      if (d > 6) { const f = Math.min(1, (d - 6) / (JOY_R * 0.6)); mx = (dx / d) * f; my = (dy / d) * f; } // full speed well before the rim
    }
    const g = pad();
    if (g && (g[0] || g[1])) { mx = g[0]; my = g[1]; }
    const l = Math.hypot(mx, my);
    if (l > 1) { mx /= l; my /= l; }
    // keyboard walking sets the facing; the touch stick leaves aiming automatic
    if (held.size && (mx || my)) {
      const l = Math.hypot(mx, my);
      faceX = mx / l; faceY = my / l;
    }
    let ax = 0, ay = 0;
    if (padAim) { ax = padAim[0]; ay = padAim[1]; }
    else if (faceX || faceY) { ax = faceX; ay = faceY; }
    const out = { mx: q(mx), my: q(my), art, skill: skillPress, pick, ax: q(ax), ay: q(ay), fire: auto || mouseDown || shootHeld || padShoot || !!padAim, jump: jumpPress };
    jumpPress = false;
    skillPress = false;
    pick = -1;
    return out;
  }

  return {
    sample,
    setArt,
    pick: (n) => { pick = n; },
    get art() { return art; },
    get autoFire() { return auto; },
    setAutoFire: setAuto,
    reset() { held.clear(); joy = null; art = 0; skillPress = false; pick = -1; mouseDown = false; shootHeld = false; jumpPress = false; faceX = faceY = 0; showStick(); },
    release() { held.clear(); joy = null; mouseDown = false; shootHeld = false; showStick(); },
  };
}
