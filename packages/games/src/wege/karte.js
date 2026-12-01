// The plans of the directions game (port of deutschacademy wegeKarte.js, 7956755a + its later
// look): furniture in the hotel rooms, roofs, trees, cars, zebra crossings and water in the
// towns, the places with their name signs, the stops and the walker. The decoration can't be
// tapped (pointer-events: none in wege.css), the place's own <g> takes the tap. Everything is
// drawn from the place's rect (maps.js), so a moved room keeps its furniture.
const SVG = "http://www.w3.org/2000/svg";
function el(name, attrs = {}, parent) {
  const n = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

// Room floors and roofs: [fill, line]. Hotel rooms like a furnished plan, town houses as roofs.
const FLOOR = {
  restaurant: ["#e9b48f", "#c98a62"], hotelbar: ["#b8483f", "#8f3029"], fruehstueck: ["#f3e2c3", "#d6bf95"],
  konferenz1: ["#f6efe3", "#d9cbb4"], konferenz2: ["#f6efe3", "#d9cbb4"], treppenhaus: ["#e6e1d8", "#c2b9aa"],
  rezeption: ["#f1d9a8", "#c9a86a"], fitness: ["#d6ecf0", "#9fc6cf"], spiele: ["#e4dcf2", "#b7a8d4"],
  sauna: ["#e2b27a", "#b98545"], umkleide: ["#e6ecf2", "#b8c4d0"], schwimmbad: ["#f3efe6", "#cfc6b4"],
};
const ROOF = {
  bahnhof: ["#c6503f", "#9a3a2c"], cafe: ["#e9a23b", "#b97b20"], schule: ["#d9634c", "#a8432f"],
  supermarkt: ["#4f8fd1", "#346fa8"], kino: ["#6b5bb5", "#4b3e8f"], baeckerei: ["#e7b05a", "#b98633"],
  post: ["#f2c230", "#c49a12"], bank: ["#7d8fa3", "#5b6c80"], apotheke: ["#46a67a", "#2f7f5a"],
  krankenhaus: ["#eef2f6", "#b9c4cf"], bus: ["#f2f2ee", "#c5c5bb"], kirche: ["#b6876a", "#8a6248"],
  rathaus: ["#c98d5a", "#9c6838"], museum: ["#9aa7b8", "#6f7d90"], restaurant: ["#d8704f", "#a94f32"],
  hotel: ["#5a9e9a", "#3d7a76"],
};

export const placeFill = (p, art) => (art === "hotel" ? FLOOR[p.id] : p.id === "park" ? ["#9fd38a", "#6fae5a"] : ROOF[p.id]) ?? ["#ffffff", "#cdd6e0"];

const chair = (g, x, y, c = "#7a5a3a") => el("rect", { x: x - 3, y: y - 3, width: 6, height: 6, rx: 1.5, fill: c }, g);
const table = (g, x, y, w, h, c = "#fff7ea", line = "#b98c5e") => el("rect", { x, y, width: w, height: h, rx: 2, fill: c, stroke: line, "stroke-width": 1 }, g);
const round = (g, x, y, r, c = "#fff7ea", line = "#b98c5e") => el("circle", { cx: x, cy: y, r, fill: c, stroke: line, "stroke-width": 1 }, g);
const plant = (g, x, y, r = 5) => {
  el("circle", { cx: x, cy: y, r: r + 1.5, fill: "#8a6a4a" }, g);
  el("circle", { cx: x, cy: y, r, fill: "#4f9a4a" }, g);
  el("circle", { cx: x - r / 3, cy: y - r / 3, r: r / 2.2, fill: "#7cc06c" }, g);
};
const tree = (g, x, y, r = 9) => {
  el("circle", { cx: x + 2, cy: y + 2, r, fill: "rgba(0,0,0,.12)" }, g);
  el("circle", { cx: x, cy: y, r, fill: "#4e9a45" }, g);
  el("circle", { cx: x - r / 3, cy: y - r / 3, r: r / 2, fill: "#78bf63" }, g);
};

/** Furniture and details inside one place. `area` = the free part under the name sign. */
export function decoratePlace(g, p, art, { signW = 0 } = {}) {
  const [x, y, w, h] = p.r;
  const d = el("g", { class: "wg-deko" }, g);
  // free area: below the sign (top 22 px) for tall places, right of it for flat ones
  const flat = h < 48;
  const ax = flat ? x + signW + 10 : x + 6;
  const ay = flat ? y + 5 : y + 24;
  const aw = flat ? x + w - 5 - ax : w - 12;
  const ah = flat ? h - 10 : h - 30;
  const cx = ax + aw / 2, cy = ay + ah / 2;
  // A long name on a flat room ("Changing room") can leave no free space: then no furniture
  // (a negative width is an SVG error).
  if (aw < 14 || ah < 6) return d;

  switch (p.id) {
    case "restaurant":
      if (art === "hotel") {
        for (let i = 0; i < 4; i++) for (const j of [0, 1]) {
          const tx = ax + 10 + i * ((aw - 20) / 3.2), ty = ay + 4 + j * (ah / 2);
          if (ty + 10 > ay + ah) continue;
          table(d, tx, ty, 14, 9);
          chair(d, tx + 3, ty - 3); chair(d, tx + 11, ty - 3); chair(d, tx + 3, ty + 12); chair(d, tx + 11, ty + 12);
        }
      } else {
        for (let i = 0; i < 3; i++) round(d, ax + 12 + i * (aw - 24) / 2, y + h - 12, 5, "#fff", "#a94f32");
      }
      break;
    case "hotelbar": {
      el("rect", { x: ax, y: ay + ah - 9, width: aw * 0.55, height: 8, rx: 3, fill: "#6b3a22" }, d); // counter
      for (let i = 0; i < 4; i++) round(d, ax + 8 + i * 12, ay + ah - 14, 2.5, "#2b2b2b", "#2b2b2b");
      el("rect", { x: ax + aw * 0.62, y: ay, width: aw * 0.36, height: 10, rx: 4, fill: "#5a2f2a" }, d); // sofa
      round(d, ax + aw * 0.8, ay + 18, 5, "#e9dcc6", "#8f3029");
      plant(d, ax + 6, ay + 4, 4);
      break;
    }
    case "fruehstueck":
      for (const j of [0, 1]) {
        const ty = ay + 2 + j * (ah / 2);
        if (ty + 8 > ay + ah) continue;
        table(d, ax + 14, ty, aw - 28, 7);
        for (let i = 0; i < 6; i++) { chair(d, ax + 20 + i * ((aw - 40) / 5), ty - 3, "#c08a3e"); chair(d, ax + 20 + i * ((aw - 40) / 5), ty + 10, "#c08a3e"); }
      }
      break;
    case "konferenz1":
    case "konferenz2": {
      const ty = cy - 5;
      table(d, ax + 18, ty, aw - 36, 10, "#fdfbf6", "#a8957a");
      for (let i = 0; i < 7; i++) { chair(d, ax + 24 + i * ((aw - 48) / 6), ty - 4, "#c0392b"); chair(d, ax + 24 + i * ((aw - 48) / 6), ty + 14, "#c0392b"); }
      break;
    }
    case "rezeption":
      el("rect", { x: ax, y: ay + 2, width: Math.max(10, aw - 2), height: ah - 4, rx: 3, fill: "#8a5a2b" }, d); // counter
      break;
    case "treppenhaus":
      for (let i = 0; i < 6; i++) el("line", { x1: ax + 4, x2: ax + aw - 4, y1: ay + 2 + i * (ah / 6), y2: ay + 2 + i * (ah / 6), stroke: "#a89c88", "stroke-width": 2 }, d);
      break;
    case "fitness":
      for (let i = 0; i < 3; i++) el("rect", { x: ax + i * 16, y: ay + 2, width: 12, height: ah - 4, rx: 3, fill: "#3b4a5a" }, d); // treadmills
      el("line", { x1: ax + 54, x2: ax + aw - 4, y1: cy, y2: cy, stroke: "#555", "stroke-width": 2 }, d);
      for (const dx of [54, aw - 4]) el("rect", { x: ax + dx - 2, y: cy - 5, width: 4, height: 10, fill: "#c0392b" }, d);
      break;
    case "spiele":
      el("rect", { x: ax + 4, y: ay + 2, width: aw * 0.55, height: ah - 4, rx: 3, fill: "#2f7d4a", stroke: "#6b3a22", "stroke-width": 2.5 }, d); // billiards
      round(d, ax + aw * 0.75, cy, 6, "#f5f0e6", "#7a6a9a");
      break;
    case "sauna":
      for (let i = 0; i < 3; i++) el("rect", { x: ax, y: ay + i * (ah / 3) + 1, width: aw, height: ah / 3 - 3, rx: 1, fill: "#c98d4f", opacity: 0.8 }, d);
      round(d, ax + aw - 8, ay + 6, 4, "#777", "#444"); // stove
      break;
    case "umkleide":
      for (let i = 0; i < Math.floor(aw / 9); i++) el("rect", { x: ax + i * 9, y: ay, width: 7, height: 9, rx: 1, fill: "#8fa6bd" }, d);
      el("rect", { x: ax + 4, y: ay + ah - 6, width: aw - 8, height: 4, rx: 2, fill: "#b98c5e" }, d); // bench
      break;
    case "schwimmbad": {
      const px = ax + 6, py = ay + 2, pw = aw - 12, ph = ah - 4;
      el("rect", { x: px, y: py, width: pw, height: ph, rx: 6, fill: "#5cb6e4", stroke: "#2f8fc4", "stroke-width": 2 }, d);
      for (let i = 1; i < 4; i++) el("line", { x1: px + 6, x2: px + pw - 6, y1: py + (ph * i) / 4, y2: py + (ph * i) / 4, stroke: "#fff", "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0.8 }, d);
      for (let i = 0; i < 4; i++) el("path", { d: `M${px + 20 + i * 45} ${py + 12 + (i % 2) * 18} q6 -4 12 0 t12 0`, fill: "none", stroke: "#bfe6f7", "stroke-width": 1.5 }, d);
      el("path", { d: `M${px + pw - 10} ${py + 4} v10 M${px + pw - 4} ${py + 4} v10`, stroke: "#ddd", "stroke-width": 2 }, d); // ladder
      break;
    }
    case "park":
      el("path", { d: `M${x + 4} ${y + h * 0.7} C${x + w * 0.4} ${y + h * 0.5} ${x + w * 0.6} ${y + h * 0.9} ${x + w - 4} ${y + h * 0.75}`, fill: "none", stroke: "#e8dcb8", "stroke-width": 5 }, d);
      el("ellipse", { cx: x + w * 0.65, cy: y + h * 0.42, rx: Math.min(18, w / 5), ry: 9, fill: "#7cc3e8" }, d);
      for (const [fx, fy] of [[0.2, 0.3], [0.35, 0.55], [0.18, 0.85], [0.8, 0.2], [0.85, 0.6], [0.5, 0.25], [0.62, 0.88]]) tree(d, x + w * fx, y + h * fy, Math.min(9, w / 9));
      break;
    case "bahnhof":
      for (const dy of [h - 10, h - 4]) el("line", { x1: x + 2, x2: x + w - 2, y1: y + dy, y2: y + dy, stroke: "#6d6d6d", "stroke-width": 1.5 }, d);
      for (let i = 0; i < w / 6; i++) el("line", { x1: x + 4 + i * 6, x2: x + 4 + i * 6, y1: y + h - 12, y2: y + h - 2, stroke: "#8a6a4a", "stroke-width": 1 }, d);
      break;
    case "schule":
      el("rect", { x: ax + aw * 0.55, y: ay + ah * 0.35, width: aw * 0.4, height: ah * 0.55, rx: 3, fill: "#d9c9a3" }, d); // playground
      tree(d, ax + aw * 0.75, ay + ah * 0.62, 6);
      break;
    case "supermarkt":
      for (let i = 0; i < 5; i++) el("line", { x1: ax + 6 + i * 14, x2: ax + 6 + i * 14, y1: y + h - 14, y2: y + h - 3, stroke: "#fff", "stroke-width": 1.5, opacity: 0.8 }, d);
      break;
    case "krankenhaus":
      el("path", { d: `M${cx - 4} ${cy - 12}h8v8h8v8h-8v8h-8v-8h-8v-8h8z`, fill: "#e04848" }, d);
      el("circle", { cx: cx, cy: y + h - 18, r: 11, fill: "none", stroke: "#e0b020", "stroke-width": 2 }, d);
      el("text", { x: cx, y: y + h - 14, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: "#b58a00" }, d).textContent = "H";
      break;
    case "kirche":
      el("rect", { x: x + w - 26, y: y + 6, width: 18, height: h - 12, rx: 2, fill: "#8a6248" }, d);
      el("path", { d: `M${x + w - 17} ${y + 12} v12 M${x + w - 22} ${y + 17} h10`, stroke: "#f2e6d0", "stroke-width": 2 }, d);
      break;
    case "rathaus":
      el("line", { x1: cx + aw * 0.3, x2: cx + aw * 0.3, y1: ay + 2, y2: ay + 24, stroke: "#555", "stroke-width": 1.5 }, d);
      el("rect", { x: cx + aw * 0.3, y: ay + 2, width: 12, height: 8, fill: "#e0b020" }, d);
      break;
    case "cafe":
      for (let i = 0; i < 3; i++) { round(d, ax + 10 + i * (aw - 20) / 2, y + h - 12, 4, "#fff", "#b97b20"); }
      break;
    case "hotel":
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) el("rect", { x: ax + 8 + i * ((aw - 16) / 3), y: ay + 8 + j * 16, width: 10, height: 8, rx: 1, fill: "#d8f0ee" }, d);
      break;
    case "bus":
      el("rect", { x: x + w - 26, y: y + 6, width: 20, height: 4, fill: "#2f5f9a" }, d);
      break;
    default:
      break;
  }
  return d;
}

/** The ground around the places: grass and trees, cars and crossings, water in the river. */
export function decorateGround(svg, L, pt) {
  const g = el("g", { class: "wg-deko" }, svg);
  if (L.art === "hotel") return g;
  // grass flecks
  for (let i = 0; i < 26; i++) {
    const fx = (i * 97) % L.w, fy = (i * 53 + 31) % L.h;
    el("circle", { cx: fx, cy: fy, r: 1.6, fill: "#cfe3c3" }, g);
  }
  // trees along the edge of the plan
  for (const [tx, ty] of [[8, 10], [392, 12], [8, 432], [394, L.h - 10], [200, L.h - 4]]) tree(g, tx, ty, 7);
  return g;
}

/** Street furniture drawn on top of the streets: centre lines, zebra crossings, a few cars. */
export function decorateStreets(svg, L, pt) {
  const g = el("g", { class: "wg-deko" }, svg);
  if (L.art === "hotel") {
    // plants in the hall and at the corridor walls, a rug in the hall
    const hall = pt("h");
    if (hall) {
      el("rect", { x: hall[0] - 11, y: hall[1] - 14, width: 22, height: 28, rx: 3, fill: "#c9a46a", opacity: 0.55 }, g);
      plant(g, hall[0] - 9, hall[1] + 30, 4.5);
    }
    const f2 = pt("f2");
    if (f2) plant(g, f2[0] + 9, f2[1] - 12, 4);
    const k2 = pt("k2");
    if (k2) plant(g, k2[0] + 30, k2[1] - 9, 4);
    return g;
  }
  const deg = {};
  for (const [a, b, type] of L.edges) {
    if (type === "treppe") continue;
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    el("line", { x1, y1, x2, y2, stroke: "#f4d35e", "stroke-width": 1.5, "stroke-dasharray": "7 7", opacity: 0.9 }, g);
    deg[a] = (deg[a] ?? 0) + 1;
    deg[b] = (deg[b] ?? 0) + 1;
  }
  // zebra crossings just before every crossing (3+ streets)
  for (const [id, n] of Object.entries(deg)) {
    if (n < 3) continue;
    const [x, y] = pt(id);
    for (let i = -2; i <= 2; i++) el("rect", { x: x - 2 + i * 5, y: y + 17, width: 3, height: 10, fill: "#fff", opacity: 0.9 }, g);
  }
  // a few parked cars along long pieces
  const colors = ["#e05a47", "#3f7fd1", "#f2b632", "#5a5a6a"];
  let k = 0;
  for (const [a, b, type] of L.edges) {
    if (type) continue;
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 70 || k > 5) continue;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const vert = Math.abs(x2 - x1) < Math.abs(y2 - y1);
    const car = el("g", {}, g);
    const [cw, ch] = vert ? [8, 14] : [14, 8];
    el("rect", { x: mx + (vert ? 6 : -7) - (vert ? 0 : 0), y: my + (vert ? -7 : 6), width: cw, height: ch, rx: 2.5, fill: colors[k % colors.length] }, car);
    el("rect", { x: mx + (vert ? 7.5 : -3), y: my + (vert ? -3 : 7.5), width: vert ? 5 : 6, height: vert ? 6 : 5, rx: 1, fill: "rgba(255,255,255,.55)" }, car);
    k++;
  }
  if (L.fluss) {
    for (let i = 0; i < 9; i++) el("path", { d: `M${10 + i * 44} ${L.fluss - 4 + (i % 2) * 7} q5 -3 10 0 t10 0`, fill: "none", stroke: "#e3f3fb", "stroke-width": 1.4 }, g);
  }
  return g;
}

/**
 * Draws a level's plan (texts.js buildLevels) into `svg` (cleared first): ground, streets or
 * corridors, the places with their furniture and name signs, the stops of the way (hidden until
 * .is-active) and the walker. bilder: emoji → picture URL; lang: the course language of the
 * words on the plan. Returns the parts the tasks move or mark.
 */
export function zeichnePlan(svg, lv, bilder, lang) {
  const pt = (id) => lv.points[id];
  const placeEls = {};
  const ptEls = {};
  svg.setAttribute("viewBox", `0 0 ${lv.w} ${lv.h}`);
  svg.dataset.art = lv.art;
  el("rect", { class: "wg-ground", width: lv.w, height: lv.h, rx: 14 }, svg);

  if (lv.art === "hotel") {
    for (const f of lv.floors) {
      const [x, y, w, h] = f.r;
      el("rect", { class: "wg-floor", x, y, width: w, height: h, rx: 10 }, svg);
      const lab = el("text", { class: "wg-floor-label", x: x + w - 8, y: y + 11, "text-anchor": "end", lang }, svg);
      lab.textContent = f.label;
    }
  }
  if (lv.fluss) el("rect", { class: "wg-water", x: 0, y: lv.fluss - 14, width: lv.w, height: 28 }, svg);
  decorateGround(svg, lv, pt);

  // Streets / corridors from the edges; stairs are not a line on the plan.
  const ways = el("g", { class: "wg-ways" }, svg);
  for (const [a, b, type] of lv.edges) {
    if (type === "treppe") continue;
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    el("line", { class: `wg-way${type ? ` wg-way--${type}` : ""}`, x1, y1, x2, y2 }, ways);
  }
  for (const [a, b, type] of lv.edges) {
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    if (type === "bruecke") {
      for (const dx of [-16, 16]) el("line", { class: "wg-rail", x1: x1 + dx, y1, x2: x2 + dx, y2 }, ways);
    }
    if (type === "tuer") {
      const my = (y1 + y2) / 2;
      el("rect", { class: "wg-glass", x: x1 - 15, y: my - 3, width: 30, height: 6, rx: 2 }, ways);
    }
  }
  decorateStreets(svg, lv, pt);
  for (const s of lv.treppen ?? []) {
    const [x, y, w, h] = s.r;
    const g = el("g", { class: "wg-stairs" }, svg);
    el("rect", { x, y, width: w, height: h, rx: 4, fill: "#e6e1d8", stroke: "#c2b9aa" }, g);
    for (let k = 1; k < 6; k++) el("line", { x1: x + 6, x2: x + w - 6, y1: y + (h * k) / 6, y2: y + (h * k) / 6 }, g);
    const [lx, ly] = s.at ?? [x + w / 2, y + h + 12];
    const tx = el("text", { class: "wg-stairs-label", x: lx, y: ly, "text-anchor": "middle", lang }, svg);
    tx.textContent = s.pfeil;
  }
  if (lv.ampel) {
    const [x, y] = lv.ampel;
    el("image", { href: bilder["🚦"], x: x - 9, y: y - 9, width: 18, height: 18, class: "wg-deco" }, svg);
  }

  // Places
  const pl = el("g", { class: "wg-places" }, svg);
  for (const p of lv.places) {
    const [x, y, w, h] = p.r;
    const g = el("g", { class: "wg-place", "data-place": p.id, tabindex: 0, role: "button", "aria-label": p.the, lang }, pl);
    const [fill, line] = placeFill(p, lv.art);
    el("rect", { class: "wg-place-box", x, y, width: w, height: h, rx: lv.art === "hotel" ? 4 : 7, fill, stroke: line }, g);
    // The name on a white sign with its picture, like the labels on a printed plan.
    const flat = h < 48;
    const signH = 18;
    const signW = Math.min(w - 8, Math.round(p.label.length * 6.4 + 30));
    const sx = flat ? x + 5 : x + (w - signW) / 2;
    const sy = flat ? y + (h - signH) / 2 : y + 5;
    decoratePlace(g, p, lv.art, { signW: flat ? signW : 0 });
    const sign = el("g", { class: "wg-sign" }, g);
    el("rect", { x: sx, y: sy, width: signW, height: signH, rx: 5 }, sign);
    el("image", { href: bilder[p.emoji], x: sx + 3, y: sy + 2, width: 14, height: 14 }, sign);
    const label = el("text", { class: "wg-place-name", lang, x: sx + 20, y: sy + 13 }, sign);
    label.textContent = p.label;
    // A long name on a small house: squeeze the letters a little instead of running over.
    const room = signW - 25;
    if (p.label.length * 6.4 > room) {
      label.setAttribute("textLength", room);
      label.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
    placeEls[p.id] = g;
  }
  for (const lab of lv.labels ?? []) {
    const tx = el("text", { class: "wg-label", x: lab.at[0], y: lab.at[1], "text-anchor": lab.anchor ?? "middle", lang }, svg);
    tx.textContent = lab.t;
  }

  for (const n of svg.querySelectorAll(".wg-stairs-label")) svg.appendChild(n);
  const lineEl = el("path", { class: "wg-line", d: "" }, svg);
  const ptLayer = el("g", { class: "wg-pts" }, svg);
  for (const [id, [x, y, deko]] of Object.entries(lv.points)) {
    if (deko) continue;
    const g = el("g", { class: "wg-pt", "data-pt": id, tabindex: 0, role: "button", "aria-label": id }, ptLayer);
    el("circle", { class: "wg-pt-hit", cx: x, cy: y, r: 17 }, g);
    el("circle", { class: "wg-pt-dot", cx: x, cy: y, r: 7 }, g);
    ptEls[id] = g;
  }
  const here = el("g", { class: "wg-here" }, svg);
  el("circle", { class: "wg-here-ring", r: 15 }, here);
  const walkerEl = el("circle", { class: "wg-walker", r: 9 }, svg);
  here.dataset.here = "1";
  return { placeEls, ptEls, lineEl, walkerEl };
}
