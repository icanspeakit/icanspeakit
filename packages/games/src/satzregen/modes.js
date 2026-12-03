// Regi's Sentence Rain: the modes (port-satzregen-modes, upstream deutschacademy 72eef42a, 6fb27f54).
// One mode per word-order topic, plus a mix per level. Built once here; the modes themselves are
// per course (src/course/games.js satzregen.modes: id, level, English name, subtitle), because
// every language has its own word-order traps. Plain functions over that list, so the browser
// game and the Node build scripts can build the same pools.
//
//   id      what saetze.json calls the mode (the course's quelle.txt @<id> sections)
//   level   the level it is played at (A1 | A2 | B1)
//
// The mix at level L draws from every mode whose level is L or lower (upstream: A1 = verb
// position 2 + yes/no, A2 + Satzklammer, B1 + Nebensatz).

export const LEVELS = ["A1", "A2", "B1"];
const rank = (l) => Math.max(0, LEVELS.indexOf(l));

/** The mode engine for one course's mode list. */
export function makeModes(list) {
  const modes = list.filter((m) => m && m.id && m.id !== "mix");
  const byId = (id) => modes.find((m) => m.id === id) ?? null;
  const has = (id) => id === "mix" || !!byId(id);
  /** The levels the mix is offered at: those where it draws from at least two modes. */
  const mixLevels = LEVELS.filter((l) => modes.filter((m) => rank(m.level) <= rank(l)).length >= 2);
  /** The topic modes a run of `mode` at `level` draws from. */
  const sourcesOf = (mode, level) => (mode === "mix" ? modes.filter((m) => rank(m.level) <= rank(levelOf(mode, level))).map((m) => m.id) : [mode]);
  /** The level a run counts at: the topic's own, or the mix's choice (falls back to its first level). */
  function levelOf(mode, level) {
    if (mode !== "mix") return byId(mode)?.level || "A1";
    return mixLevels.includes(level) ? level : mixLevels[0] || "A1";
  }
  /** The sentences a run of `mode` at `level` draws from. */
  const poolFor = (data, mode, level) => {
    const ids = sourcesOf(mode, level);
    return data.filter((s) => ids.includes(s.mode));
  };
  return { modes, byId, has, mixLevels, sourcesOf, levelOf, poolFor };
}
