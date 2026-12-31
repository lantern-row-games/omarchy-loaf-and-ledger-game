import { chessRules } from '../src/rules.js';
export const rules = chessRules();
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const sq = name => 'abcdefgh'.indexOf(name[0]) + 8 * (name[1] - 1);
export const mv = (from, to, promotion = 0) => rules.move(sq(from), sq(to), promotion);
// The published counts of positions after 1, 2, 3... half-moves (chessprogramming.org, "Perft Results").
export const PERFT = {
  start: [START, [20, 400, 8902, 197281, 4865609]],
  'castling and pins (Kiwipete)': ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862, 4085603]],
  'en passant that uncovers a rook': ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  promotions: ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  'a pawn about to take into the back row': ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379, 2103487]],
  'a quiet middle game': ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890, 3894594]],
};

// The same "random" numbers every time, from 0 up to 1.
export const dice = seed => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

// Positions met by playing "random" moves on from the published ones.
export function wander(games, plies, seed = 1) {
  const luck = dice(seed);
  const out = [];
  const starts = Object.values(PERFT).map(([text]) => text);
  for (let g = 0; g < games; g++) {
    let p = rules.position(starts[g % starts.length]);
    for (let i = 0; i < plies; i++) {
      const moves = rules.legal(p);
      if (!moves.length) break;
      p = rules.after(p, moves[(luck() * moves.length) | 0]);
      out.push(p);
    }
  }
  return out;
}

// Positions with few on the board: both kings and up to `most` others, anywhere they may stand.
export function sparse(count, most, seed = 5, letters = 'PNBRQpnbrq') {
  const luck = dice(seed);
  const out = [];
  while (out.length < count) {
    const board = new Array(64).fill('');
    const put = (c, s) => {
      if (!board[s] && !(c.toUpperCase() === 'P' && (s < 8 || s > 55))) board[s] = c;
    };
    board[(luck() * 64) | 0] = 'K';
    const k = (luck() * 64) | 0;
    if (board[k]) continue;
    board[k] = 'k';
    for (let n = 1 + ((luck() * most) | 0); n; n--) put(letters[(luck() * letters.length) | 0], (luck() * 64) | 0);
    const rows = [7, 6, 5, 4, 3, 2, 1, 0]
      .map(r =>
        board
          .slice(r * 8, r * 8 + 8)
          .map(c => c || '1')
          .join('')
          .replace(/1+/g, run => run.length),
      )
      .join('/');
    const p = rules.position(`${rows} ${luck() < 0.5 ? 'w' : 'b'} - - 0 1`);
    if (!rules.check(p, !p.white)) out.push(p);
  }
  return out;
}

// One number standing for a long list of them.
export const sum = list => list.reduce((h, v) => Math.imul(h ^ Math.round(v * 1000), 16777619) | 0, -2128831035);
