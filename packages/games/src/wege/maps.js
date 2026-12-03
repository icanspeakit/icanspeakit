// The three plans of the directions game (port of deutschacademy 7956755a, src/data/wegbeschreibung.json),
// language-neutral: only geometry and the ways. Every course adds its words in src/data/wege.json
// (place names, the sentences of each step, the useful phrases); texts.js puts the two together
// and checks that they match.
//
// points: [x, y] in the SVG; a third entry "deko" = only drawn, never a stop.
// edges: street or corridor pieces [a, b, type]; type treppe = stairs between floors (not drawn as
// a line), tuer = glass door, bruecke = bridge.
// places: rect r [x, y, w, h], door = the point in front of it, emoji = the picture on its sign.
// routes: start place, ziel place, steps = the points each sentence walks (one array per sentence).
// wo: a route and the place the person wanted to go to; the description leads somewhere else.
// Walking direction at the start is up (north), so left/right are as seen on the plan at first.

export const LEVELS = ["A1", "A2", "B1"];

export const MAPS = {
  A1: {
    art: "stadt",
    w: 400, h: 440,
    points: {
      S: [140, 392], a1: [140, 350], K1: [140, 220], a2: [140, 95], N1: [140, 18, "deko"],
      w1: [70, 220], W: [12, 220, "deko"], m1: [215, 220], K2: [290, 220], e1: [390, 220, "deko"],
      b2: [290, 130], N2: [290, 18, "deko"], b1: [290, 310], S2: [290, 428, "deko"],
    },
    edges: [["S", "a1"], ["a1", "K1"], ["K1", "a2"], ["a2", "N1"], ["K1", "w1"], ["w1", "W"], ["K1", "m1"], ["m1", "K2"], ["K2", "e1"], ["K2", "b2"], ["b2", "N2"], ["K2", "b1"], ["b1", "S2"]],
    places: [
      { id: "bahnhof", emoji: "🚉", r: [95, 398, 90, 38], door: "S" },
      { id: "cafe", emoji: "☕", r: [22, 30, 95, 115], door: "a2" },
      { id: "schule", emoji: "🏫", r: [153, 30, 124, 115], door: "a2" },
      { id: "supermarkt", emoji: "🛒", r: [22, 152, 95, 54], door: "w1" },
      { id: "kino", emoji: "🎬", r: [153, 152, 124, 54], door: "m1" },
      { id: "baeckerei", emoji: "🥐", r: [22, 234, 95, 64], door: "w1" },
      { id: "post", emoji: "📮", r: [153, 234, 124, 64], door: "m1" },
      { id: "bank", emoji: "🏦", r: [22, 312, 95, 74], door: "a1" },
      { id: "apotheke", emoji: "💊", r: [153, 312, 124, 74], door: "a1" },
      { id: "park", emoji: "🌳", r: [303, 30, 85, 176], door: "b2" },
      { id: "krankenhaus", emoji: "🏥", r: [303, 234, 85, 152], door: "b1" },
    ],
    routes: [
      { id: "bank", start: "bahnhof", ziel: "bank", steps: [["a1"]] },
      { id: "schule", start: "bahnhof", ziel: "schule", steps: [["a1", "K1", "a2"]] },
      { id: "supermarkt", start: "bahnhof", ziel: "supermarkt", steps: [["a1", "K1"], ["w1"]] },
      { id: "post", start: "bahnhof", ziel: "post", steps: [["a1", "K1"], ["m1"]] },
      { id: "kino", start: "bahnhof", ziel: "kino", steps: [["a1", "K1"], ["m1"]] },
      { id: "krankenhaus", start: "bahnhof", ziel: "krankenhaus", steps: [["a1", "K1"], ["m1", "K2"], ["b1"]] },
      { id: "park", start: "bahnhof", ziel: "park", steps: [["a1", "K1"], ["m1", "K2"], ["b2"]] },
      { id: "baeckerei", start: "bahnhof", ziel: "baeckerei", steps: [["a1", "K1"], ["w1"]] },
    ],
    wo: [
      { route: "supermarkt", wollte: "post" },
      { route: "schule", wollte: "bank" },
      { route: "park", wollte: "krankenhaus" },
      { route: "post", wollte: "supermarkt" },
      { route: "baeckerei", wollte: "kino" },
    ],
  },
  A2: {
    art: "stadt",
    w: 400, h: 450,
    fluss: 245,
    ampel: [222, 308],
    points: {
      S: [200, 425], s1: [200, 375], c1: [200, 330], br: [200, 245], c2: [200, 150], n1: [200, 90], n: [200, 14, "deko"],
      gw1: [75, 330], gw: [10, 330, "deko"], ge1: [330, 330], ge: [390, 330, "deko"],
      mw1: [110, 150], mw: [40, 150], me1: [290, 150], me: [360, 150],
    },
    edges: [["S", "s1"], ["s1", "c1"], ["c1", "br", "bruecke"], ["br", "c2", "bruecke"], ["c2", "n1"], ["n1", "n"], ["c1", "gw1"], ["gw1", "gw"], ["c1", "ge1"], ["ge1", "ge"], ["c2", "mw1"], ["mw1", "mw"], ["c2", "me1"], ["me1", "me"]],
    places: [
      { id: "bus", emoji: "🚌", r: [222, 408, 120, 36], door: "S" },
      { id: "apotheke", emoji: "💊", r: [108, 350, 78, 50], door: "s1" },
      { id: "baeckerei", emoji: "🥐", r: [214, 350, 78, 50], door: "s1" },
      { id: "schule", emoji: "🏫", r: [14, 345, 86, 60], door: "gw1" },
      { id: "post", emoji: "📮", r: [302, 345, 86, 60], door: "ge1" },
      { id: "cafe", emoji: "☕", r: [14, 263, 150, 53], door: "gw1" },
      { id: "bank", emoji: "🏦", r: [236, 263, 150, 53], door: "ge1" },
      { id: "park", emoji: "🌳", r: [14, 164, 172, 66], door: "mw1" },
      { id: "kirche", emoji: "⛪", r: [214, 164, 172, 66], door: "me1" },
      { id: "restaurant", emoji: "🍽️", r: [10, 28, 82, 109], door: "mw" },
      { id: "museum", emoji: "🖼️", r: [100, 28, 86, 109], door: "n1" },
      { id: "rathaus", emoji: "🏛️", r: [214, 28, 86, 109], door: "n1" },
      { id: "hotel", emoji: "🏨", r: [308, 28, 82, 109], door: "me" },
    ],
    routes: [
      { id: "post", start: "bus", ziel: "post", steps: [["s1", "c1"], ["ge1"]] },
      { id: "cafe", start: "bus", ziel: "cafe", steps: [["s1", "c1"], ["gw1"]] },
      { id: "kirche", start: "bus", ziel: "kirche", steps: [["s1", "c1", "br", "c2", "me1"]] },
      { id: "rathaus", start: "bus", ziel: "rathaus", steps: [["s1", "c1", "br", "c2"], ["n1"]] },
      { id: "restaurant", start: "bus", ziel: "restaurant", steps: [["s1", "c1", "br", "c2", "mw1"], ["mw"]] },
      { id: "hotel", start: "bus", ziel: "hotel", steps: [["s1", "c1", "br", "c2", "me1"], ["me"]] },
      { id: "baeckerei", start: "bus", ziel: "baeckerei", steps: [["s1"]] },
    ],
    wo: [
      { route: "cafe", wollte: "post" },
      { route: "hotel", wollte: "rathaus" },
      { route: "restaurant", wollte: "hotel" },
      { route: "post", wollte: "cafe" },
      { route: "kirche", wollte: "restaurant" },
    ],
  },
  B1: {
    art: "hotel",
    w: 400, h: 478,
    floors: [{ r: [12, 12, 376, 242] }, { r: [12, 266, 376, 206] }],
    treppen: [
      { r: [30, 30, 72, 64], at: [66, 25] },
      { r: [30, 290, 66, 80], at: [63, 384] },
    ],
    labels: [{ at: [200, 203] }, { at: [200, 108] }, { at: [235, 334] }, { at: [360, 393] }],
    points: {
      R: [200, 238], h: [200, 186], f1: [200, 125], f2: [200, 62], tg: [115, 62],
      kt: [110, 330], k1: [180, 330], k2: [285, 330], k3: [360, 330], gd: [360, 410],
    },
    edges: [["R", "h"], ["h", "f1"], ["f1", "f2"], ["f2", "tg"], ["tg", "kt", "treppe"], ["kt", "k1"], ["k1", "k2"], ["k2", "k3"], ["k3", "gd", "tuer"]],
    places: [
      { id: "rezeption", emoji: "🔔", r: [217, 220, 110, 30], door: "R" },
      { id: "treppenhaus", emoji: "🪜", r: [30, 30, 72, 64], door: "tg" },
      { id: "konferenz2", emoji: "💼", r: [217, 28, 165, 66], door: "f2" },
      { id: "fruehstueck", emoji: "🥐", r: [30, 100, 153, 52], door: "f1" },
      { id: "konferenz1", emoji: "💼", r: [217, 100, 165, 52], door: "f1" },
      { id: "hotelbar", emoji: "🍷", r: [30, 160, 153, 52], door: "h" },
      { id: "restaurant", emoji: "🍽️", r: [217, 160, 165, 52], door: "h" },
      { id: "fitness", emoji: "🏋️", r: [124, 280, 126, 35], door: "k1" },
      { id: "spiele", emoji: "🎲", r: [256, 280, 126, 35], door: "k2" },
      { id: "sauna", emoji: "🧖", r: [124, 346, 112, 44], door: "k1" },
      { id: "umkleide", emoji: "👕", r: [242, 346, 98, 44], door: "k2" },
      { id: "schwimmbad", emoji: "🏊", r: [104, 398, 242, 66], door: "gd" },
    ],
    routes: [
      { id: "konferenz1", start: "rezeption", ziel: "konferenz1", steps: [["h"], ["f1"]] },
      { id: "sauna", start: "rezeption", ziel: "sauna", steps: [["h", "f1", "f2"], ["tg"], ["kt"], ["k1"]] },
      { id: "schwimmbad", start: "rezeption", ziel: "schwimmbad", steps: [["h", "f1", "f2"], ["tg"], ["kt"], ["k1", "k2", "k3"], ["gd"]] },
      { id: "hotelbar", start: "rezeption", ziel: "hotelbar", steps: [["h"]] },
      { id: "spiele", start: "rezeption", ziel: "spiele", steps: [["h", "f1", "f2"], ["tg"], ["kt"], ["k1", "k2"]] },
      { id: "konferenz2", start: "rezeption", ziel: "konferenz2", steps: [["h", "f1", "f2"]] },
      { id: "umkleide", start: "rezeption", ziel: "umkleide", steps: [["h", "f1", "f2"], ["tg"], ["kt"], ["k1", "k2"]] },
    ],
    wo: [
      { route: "spiele", wollte: "sauna" },
      { route: "schwimmbad", wollte: "fitness" },
      { route: "konferenz2", wollte: "treppenhaus" },
      { route: "umkleide", wollte: "schwimmbad" },
      { route: "konferenz1", wollte: "hotelbar" },
    ],
  },
};

/** Every emoji the plans draw (the place signs and the traffic light). */
export const EMOJIS = [...new Set([...Object.values(MAPS).flatMap((m) => m.places.map((p) => p.emoji)), "🚦"])];
