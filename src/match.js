// A game from first move to last: what was played, taking back, the clock, saving, and how it ends.
// Sides: 0 the Loaf (light), 1 the Ledger (dark). Times are in seconds.
export const CLOCKS = [0, 300, 600, 1800];
// What pawn, knight, bishop, rook and queen are worth, by their number.
const WORTH = [0, 1, 3, 3, 5, 9, 0];
// How much of the surroundings is the Loaf's, from who has more left on the board: 0.5 when even, never all of it.
export function loafShare(board) {
  let lead = 0;
  for (const v of board) lead += (v & 8 ? 1 : -1) * WORTH[v & 7];
  return Math.min(0.85, Math.max(0.15, 0.5 + lead / 16));
}

// True when a clock has just begun one of its last ten seconds.
export const lastSeconds = (before, after) => after > 0 && after <= 10 && Math.ceil(after) < Math.ceil(before);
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
  const turn = game => (game.p.white ? 0 : 1);
  const mine = game => !!game.two || turn(game) === game.me;
  // What a move does, for the stage: who goes where, who is taken and on which square, who else moves.
  function meaning(position, move) {
    const origin = from(move);
    const target = to(move);
    const kind = rules.kindAt(position, origin);
    const side = position.white ? 0 : 1;
    const passing = kind === PAWN && target === position.ep && origin % 8 !== target % 8;
    const at = passing ? target + (side ? 8 : -8) : target;
    const castles =
      kind === KING && Math.abs(target - origin) === 2
        ? { from: target - origin === 2 ? origin + 3 : origin - 4, to: (origin + target) / 2 }
        : null;
    return {
      from: origin,
      to: target,
      kind,
      side,
      victim: position.b[at] ? { kind: rules.kindAt(position, at), at } : null,
      passing,
      castles,
      promotion: rules.promotion(move),
    };
  }
  // Plays a legal move and says what it meant.
  function play(game, m) {
    const what = meaning(game.p, m);
    game.times.push([...game.time]);
    game.past.push(game.p);
    game.list.push(m);
    if (what.victim) game.gone[1 - what.side].push(what.victim.kind);
    game.p = rules.after(game.p, m);
    game.keys.push(rules.key(game.p));
    game.moves = rules.legal(game.p);
    return what;
  }
  // Time passes for whoever is to move. True when it has just run out.
  function pass(game, dt) {
    const side = turn(game);
    if (!game.clock || game.time[side] <= 0) return false;
    game.time[side] = Math.max(0, game.time[side] - dt);
    return !game.time[side];
  }
  // How it has ended: { winner: 0, 1 or null for a draw, why }, or null while it goes on.
  function verdict(game) {
    const why = rules.adjudicate(game.p, game.moves, game.keys.filter(k => k === game.keys.at(-1)).length);
    if (why) return why.endsWith('wins') ? { winner: 1 - turn(game), why: 'mate' } : { winner: null, why };
    if (game.clock && game.time[turn(game)] <= 0) {
      const other = 1 - turn(game);
      const able = [...game.p.b].some(v => v && (v & 7) !== KING && v >> 3 === (game.p.white ? 0 : 1));
      return able ? { winner: other, why: 'time' } : { winner: null, why: 'time-draw' };
    }
    return null;
  }
  // Takes back the last move; against the computer, back to the player's own turn. How many moves went, 0 if none can.
  function undo(game) {
    const last = game.list.length - 1;
    const keep = game.two || last % 2 === game.me ? last : last - 1;
    if (keep < 0) return 0;
    const list = game.list.slice(0, keep);
    const time = game.times[keep];
    const n = game.list.length - keep;
    const fresh = begin(game);
    for (const m of list) play(fresh, m);
    fresh.times = game.times.slice(0, keep);
    fresh.time = [...time];
    Object.assign(game, fresh);
    return n;
  }
  const save = game => ({ two: game.two, level: game.level, me: game.me, clock: game.clock, time: [...game.time], list: [...game.list] });
  // A saved game, played through again, or null if it isn't one worth going back to.
  function restore(saved) {
    if (!Array.isArray(saved?.list) || !saved.list.length) return null;
    const game = begin(saved);
    for (const m of saved.list) {
      if (!game.moves.includes(m)) return null;
      play(game, m);
    }
    if (game.clock) {
      if (!(Array.isArray(saved.time) && saved.time.length === 2 && saved.time.every(t => t > 0 && t <= game.clock))) return null;
      game.time = [...saved.time];
    }
    return game;
  }
  return { begin, turn, mine, meaning, play, pass, verdict, undo, save, restore };
}
