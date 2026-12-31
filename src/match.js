// A game from first move to last: what was played, taking back, the clock, saving, and how it ends.
// Sides: 0 the Loaf (light), 1 the Ledger (dark). Times are in seconds.
export const CLOCKS = [0, 300, 600, 1800];
export function chessMatch(rules) {
  const { PAWN, KING, from, to } = rules;
  function begin({ two = 0, level = 1, me = 0, clock = 0 } = {}) {
    const p = rules.initial();
    return {
      two: two ? 1 : 0,
      level: [0, 1, 2, 3].includes(level) ? level : 1,
      me: me ? 1 : 0,
      clock: CLOCKS.includes(clock) ? clock : 0,
      time: [clock, clock],
      list: [],
      times: [],
      past: [],
      keys: [rules.key(p)],
      p,
      moves: rules.legal(p),
      gone: [[], []],
    };
  }
  const turn = g => (g.p.white ? 0 : 1);
  const mine = g => !!g.two || turn(g) === g.me;
  // What a move does, for the stage: who goes where, who is taken and on which square, who else moves.
  function meaning(p, m) {
    const f = from(m);
    const t = to(m);
    const kind = rules.kindAt(p, f);
    const side = p.white ? 0 : 1;
    const passing = kind === PAWN && t === p.ep && f % 8 !== t % 8;
    const at = passing ? t + (side ? 8 : -8) : t;
    const castles = kind === KING && Math.abs(t - f) === 2 ? { from: t - f === 2 ? f + 3 : f - 4, to: (f + t) / 2 } : null;
    return {
      from: f,
      to: t,
      kind,
      side,
      victim: p.b[at] ? { kind: rules.kindAt(p, at), at } : null,
      passing,
      castles,
      promotion: rules.promotion(m),
    };
  }
  // Plays a legal move and says what it meant.
  function play(g, m) {
    const what = meaning(g.p, m);
    g.times.push([...g.time]);
    g.past.push(g.p);
    g.list.push(m);
    if (what.victim) g.gone[1 - what.side].push(what.victim.kind);
    g.p = rules.after(g.p, m);
    g.keys.push(rules.key(g.p));
    g.moves = rules.legal(g.p);
    return what;
  }
  // Time passes for whoever is to move. True when it has just run out.
  function pass(g, dt) {
    const side = turn(g);
    if (!g.clock || g.time[side] <= 0) return false;
    g.time[side] = Math.max(0, g.time[side] - dt);
    return !g.time[side];
  }
  // How it has ended: { winner: 0, 1 or null for a draw, why }, or null while it goes on.
  function verdict(g) {
    const why = rules.adjudicate(g.p, g.moves, g.keys.filter(k => k === g.keys.at(-1)).length);
    if (why) return why.endsWith('wins') ? { winner: 1 - turn(g), why: 'mate' } : { winner: null, why };
    if (g.clock && g.time[turn(g)] <= 0) {
      const other = 1 - turn(g);
      const able = [...g.p.b].some(v => v && (v & 7) !== KING && v >> 3 === (g.p.white ? 0 : 1));
      return able ? { winner: other, why: 'time' } : { winner: null, why: 'time-draw' };
    }
    return null;
  }
  // Takes back the last move; against the computer, back to the player's own turn. How many moves went, 0 if none can.
  function undo(g) {
    const last = g.list.length - 1;
    const keep = g.two || last % 2 === g.me ? last : last - 1;
    if (keep < 0) return 0;
    const list = g.list.slice(0, keep);
    const time = g.times[keep];
    const n = g.list.length - keep;
    const fresh = begin(g);
    for (const m of list) play(fresh, m);
    fresh.times = g.times.slice(0, keep);
    fresh.time = [...time];
    Object.assign(g, fresh);
    return n;
  }
  const save = g => ({ two: g.two, level: g.level, me: g.me, clock: g.clock, time: [...g.time], list: [...g.list] });
  // A saved game, played through again, or null if it isn't one worth going back to.
  function restore(saved) {
    if (!Array.isArray(saved?.list) || !saved.list.length) return null;
    const g = begin(saved);
    for (const m of saved.list) {
      if (!g.moves.includes(m)) return null;
      play(g, m);
    }
    if (g.clock) {
      if (!(Array.isArray(saved.time) && saved.time.length === 2 && saved.time.every(t => t > 0 && t <= g.clock))) return null;
      g.time = [...saved.time];
    }
    return g;
  }
  return { begin, turn, mine, meaning, play, pass, verdict, undo, save, restore };
}
