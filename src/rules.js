// The rules of chess. This is the rules half of ChessLib from Checkmate, the chess game that comes with Omarchy, taken
// over as it was: Copyright (c) David Heinemeier Hansson, MIT licence, in full in LICENSE-omarchy beside this folder.
// Changed: `position` reads a position from text; checks that could never matter are gone. Left out: its computer player;
// ours is in mind.js.
// A move is a number: from, to << 6, promotion << 12. Squares count from a1 = 0 to h8 = 63. Nothing of the page is in here,
// so the same code runs in the worker that thinks.
export function chessRules() {
  const PAWN = 1;
  const KNIGHT = 2;
  const BISHOP = 3;
  const ROOK = 4;
  const QUEEN = 5;
  const KING = 6;
  const LETTERS = ' PNBRQK';
  const inside = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  const move = (from, to, promotion = 0) => from | (to << 6) | (promotion << 12);
  const from = m => m & 63;
  const to = m => (m >> 6) & 63;
  const promotion = m => m >> 12;
  const squareName = s => 'abcdefgh'[s % 8] + (Math.floor(s / 8) + 1);
  // A square holds kind | white << 3, or 0; `id` says which of the 32 pieces stands there.
  const kindAt = (p, s) => p.b[s] & 7;
  const whiteAt = (p, s) => p.b[s] >> 3 === 1;

  function initial() {
    const p = { b: new Int8Array(64), id: new Int8Array(64).fill(-1), white: true, castle: 15, ep: -1, halfmove: 0, fullmove: 1 };
    let id = 0;
    const rows = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR'];
    rows.forEach((row, i) =>
      [...row].forEach((c, file) => {
        const s = (7 - i) * 8 + file;
        const upper = c.toUpperCase();
        p.b[s] = ('PNBRQK'.indexOf(upper) + 1) | (c === upper ? 8 : 0);
        p.id[s] = id++;
      }),
    );
    return p;
  }

  // The position a line of FEN describes.
  function position(text) {
    const [rows, turn, rights, ep, halfmove = 0, fullmove = '1'] = text.split(' ');
    const position = {
      b: new Int8Array(64),
      id: new Int8Array(64).fill(-1),
      white: turn === 'w',
      castle: 0,
      ep: -1,
      halfmove: +halfmove,
      fullmove: +fullmove,
    };
    let s = 56;
    let id = 0;
    for (const c of rows) {
      if (c === '/') s -= 16;
      else if (c <= '8') s += +c;
      else {
        position.b[s] = LETTERS.indexOf(c.toUpperCase()) | (c === c.toUpperCase() ? 8 : 0);
        position.id[s++] = id++;
      }
    }
    for (const c of rights) if (c !== '-') position.castle |= 1 << 'KQkq'.indexOf(c);
    if (ep !== '-') position.ep = 'abcdefgh'.indexOf(ep[0]) + 8 * (ep[1] - 1);
    return position;
  }

  function fen(position) {
    let out = '';
    for (let rank = 7; rank >= 0; rank--) {
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const s = rank * 8 + file;
        if (!position.b[s]) {
          empty++;
          continue;
        }
        if (empty) {
          out += empty;
          empty = 0;
        }
        out += whiteAt(position, s) ? LETTERS[kindAt(position, s)] : LETTERS[kindAt(position, s)].toLowerCase();
      }
      if (empty) out += empty;
      if (rank) out += '/';
    }
    out += position.white ? ' w ' : ' b ';
    if (!position.castle) out += '-';
    [...'KQkq'].forEach((c, i) => {
      if (position.castle & (1 << i)) out += c;
    });
    return `${out} ${position.ep === -1 ? '-' : squareName(position.ep)} ${position.halfmove} ${position.fullmove}`;
  }

  // What makes two positions the same for repetition: an en passant square counts only where the capture is legal.
  function key(position) {
    const ep = legal(position).some(m => to(m) === position.ep && kindAt(position, from(m)) === PAWN) ? position.ep : -1;
    return fen({ ...position, ep })
      .split(' ')
      .slice(0, 4)
      .join(' ');
  }

  function attacked(position, s, side) {
    const board = position.b;
    const x = s % 8;
    const y = s >> 3;
    const mine = side ? 8 : 0;
    const py = y + (side ? -1 : 1);
    if (x > 0 && board[py * 8 + x - 1] === (PAWN | mine)) return true; // off the board reads as nothing
    if (x < 7 && board[py * 8 + x + 1] === (PAWN | mine)) return true;
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) {
        if (Math.abs(dx * dy) !== 2 || !inside(x + dx, y + dy)) continue;
        if (board[(y + dy) * 8 + x + dx] === (KNIGHT | mine)) return true;
      }
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        for (let d = 1; inside(x + dx * d, y + dy * d); d++) {
          const piece = board[(y + dy * d) * 8 + x + dx * d];
          if (!piece) continue;
          const kind = piece & 7;
          if (
            (piece & 8) === mine &&
            (kind === QUEEN || (kind === KING && d === 1) || (kind === BISHOP && dx && dy) || (kind === ROOK && (!dx || !dy)))
          )
            return true;
          break;
        }
      }
    return false;
  }
  function check(position, side) {
    const s = position.b.indexOf(KING | (side ? 8 : 0));
    return s < 0 || attacked(position, s, !side);
  }
  function insufficient(position) {
    let minors = 0;
    let bishopsColor = -1;
    let bishopsOnly = true;
    for (const [s, piece] of position.b.entries()) {
      const k = piece & 7;
      if (k === PAWN || k === ROOK || k === QUEEN) return false;
      if (k === KNIGHT) {
        minors++;
        bishopsOnly = false;
      }
      if (k === BISHOP) {
        minors++;
        const color = (s ^ (s >> 3)) & 1;
        if (bishopsColor >= 0 && bishopsColor !== color) bishopsOnly = false;
        bishopsColor = color;
      }
    }
    return minors <= 1 || bishopsOnly;
  }

  function after(position, m) {
    const origin = from(m);
    const target = to(m);
    const promo = promotion(m);
    const board = new Int8Array(position.b);
    const id = position.id ? new Int8Array(position.id) : null;
    const piece = position.b[origin];
    const kind = piece & 7;
    const white = piece >> 3 === 1;
    const shift = (a, c) => {
      board[c] = board[a];
      board[a] = 0;
      if (id) {
        id[c] = id[a];
        id[a] = -1;
      }
    };
    const clear = s => {
      board[s] = 0;
      if (id) id[s] = -1;
    };
    if (kind === PAWN && target === position.ep) clear(target + (white ? -8 : 8));
    shift(origin, target);
    if (kind === KING && Math.abs(target - origin) === 2) shift(target - origin === 2 ? origin + 3 : origin - 4, (origin + target) / 2);
    if (promo) board[target] = promo | (white ? 8 : 0);
    let castle = position.castle;
    if (kind === KING) castle &= white ? ~3 : ~12;
    if (origin === 0 || target === 0) castle &= ~2;
    if (origin === 7 || target === 7) castle &= ~1;
    if (origin === 56 || target === 56) castle &= ~8;
    if (origin === 63 || target === 63) castle &= ~4;
    return {
      b: board,
      id,
      white: !position.white,
      castle,
      ep: kind === PAWN && Math.abs(target - origin) === 16 ? (target + origin) / 2 : -1,
      halfmove: kind === PAWN || position.b[target] ? 0 : position.halfmove + 1,
      fullmove: position.fullmove + (position.white ? 0 : 1),
    };
  }

  // Every move the pieces could make, before asking whether it leaves the mover in check.
  function candidates(position) {
    const out = [];
    const board = position.b;
    const white = position.white;
    const mine = white ? 8 : 0;
    const add = (f, t) => {
      if ((board[t] & 7) === KING) return;
      if ((board[f] & 7) === PAWN && (t >> 3 === 0 || t >> 3 === 7))
        out.push(move(f, t, QUEEN), move(f, t, ROOK), move(f, t, BISHOP), move(f, t, KNIGHT));
      else out.push(move(f, t));
    };
    for (const [origin, piece] of board.entries()) {
      if (!piece || (piece & 8) !== mine) continue;
      const kind = piece & 7;
      const x = origin % 8;
      const y = origin >> 3;
      if (kind === PAWN) {
        const step = white ? 1 : -1;
        const ny = y + step;
        if (inside(x, ny) && !board[ny * 8 + x]) {
          add(origin, ny * 8 + x);
          // Stryker disable ArithmeticOperator: step is 1 or -1, so 2 * step and 2 / step are the same
          if (y === (white ? 1 : 6) && !board[(y + 2 * step) * 8 + x]) add(origin, (y + 2 * step) * 8 + x);
        }
        // Stryker restore ArithmeticOperator
        for (const dx of [-1, 1])
          if (inside(x + dx, ny)) {
            const t = ny * 8 + x + dx;
            const target = board[t];
            if (t === position.ep || (target && (target & 8) !== mine)) add(origin, t);
          }
      } else if (kind === KNIGHT) {
        for (let dx = -2; dx <= 2; dx++)
          for (let dy = -2; dy <= 2; dy++)
            if (Math.abs(dx * dy) === 2 && inside(x + dx, y + dy)) {
              const t = (y + dy) * 8 + x + dx;
              if (!board[t] || (board[t] & 8) !== mine) add(origin, t);
            }
      } else {
        for (let dx = -1; dx <= 1; dx++)
          for (let dy = -1; dy <= 1; dy++) {
            if ((kind === BISHOP && (!dx || !dy)) || (kind === ROOK && dx && dy)) continue;
            for (let d = 1; inside(x + dx * d, y + dy * d); d++) {
              const t = (y + dy * d) * 8 + x + dx * d;
              if (board[t] && (board[t] & 8) === mine) break;
              add(origin, t);
              if (board[t] || kind === KING) break;
            }
          }
        const home = white ? 4 : 60;
        // Stryker disable ConditionalExpression: only a king at home has the right to castle; the rest saves work
        if (kind === KING && origin === home && !check(position, white)) {
          // Stryker restore ConditionalExpression
          for (const kingSide of [true, false]) {
            const right = (white ? 1 : 4) * (kingSide ? 1 : 2);
            const dir = kingSide ? 1 : -1;
            const rook = home + (kingSide ? 3 : -4);
            if (!(position.castle & right)) continue; // the right is gone as soon as the rook is
            let clear = true;
            for (let s = home + dir; s !== rook; s += dir) if (board[s]) clear = false;
            if (clear && !attacked(position, home + dir, !white)) add(home, home + dir + dir); // where it lands, `legal` asks
          }
        }
      }
    }
    return out;
  }
  const legal = position => candidates(position).filter(m => !check(after(position, m), position.white));
  const anyLegal = position => candidates(position).some(m => !check(after(position, m), position.white));

  function san(position, m) {
    const origin = from(m);
    const target = to(m);
    const kind = kindAt(position, origin);
    let text = '';
    if (kind === KING && Math.abs(target - origin) === 2) text = target - origin === 2 ? 'O-O' : 'O-O-O';
    else {
      const capture = position.b[target] !== 0 || (kind === PAWN && target === position.ep);
      if (kind !== PAWN) {
        text += LETTERS[kind];
        let ambiguous = false;
        let sameFile = false;
        let sameRank = false;
        for (const other of legal(position))
          if (to(other) === target && from(other) !== origin && kindAt(position, from(other)) === kind) {
            ambiguous = true;
            sameFile ||= from(other) % 8 === origin % 8;
            sameRank ||= from(other) >> 3 === origin >> 3;
          }
        if (ambiguous) text += !sameFile ? 'abcdefgh'[origin % 8] : !sameRank ? (origin >> 3) + 1 : squareName(origin);
      } else if (capture) text += 'abcdefgh'[origin % 8];
      if (capture) text += 'x';
      text += squareName(target);
      if (promotion(m)) text += '=' + LETTERS[promotion(m)];
    }
    const next = after(position, m);
    if (check(next, next.white)) text += anyLegal(next) ? '+' : '#';
    return text;
  }

  function perft(position, depth) {
    if (!depth) return 1;
    let nodes = 0;
    for (const m of legal(position)) nodes += perft(after(position, m), depth - 1);
    return nodes;
  }

  // How a position stands for the side to move, by the rules alone: '' while the game goes on.
  function adjudicate(position, moves, repetitions) {
    if (!moves.length) return check(position, position.white) ? (position.white ? 'black-wins' : 'white-wins') : 'stalemate';
    if (insufficient(position)) return 'material';
    if (position.halfmove >= 100) return 'fifty-moves';
    if (repetitions >= 3) return 'repetition';
    return '';
  }

  return {
    PAWN,
    KNIGHT,
    BISHOP,
    ROOK,
    QUEEN,
    KING,
    move,
    from,
    to,
    promotion,
    squareName,
    kindAt,
    whiteAt,
    initial,
    position,
    fen,
    key,
    attacked,
    check,
    insufficient,
    legal,
    after,
    san,
    perft,
    adjudicate,
  };
}
