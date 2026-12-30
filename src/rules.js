// The rules of chess. This is the rules half of ChessLib from Checkmate, the chess game that comes with Omarchy, taken
// over as it was: Copyright (c) David Heinemeier Hansson, MIT licence, in full in LICENSE-omarchy beside this folder.
// Changed: `position` reads a position from text. Left out: its computer player; ours is in mind.js.
// A move is a number: from, to << 6, promotion << 12. Squares count from a1 = 0 to h8 = 63. Nothing of the page is in here,
// so the same code runs in the worker that thinks.
export function chessRules() {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const LETTERS = ' PNBRQK';
  const inside = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8;
  const move = (from, to, promotion = 0) => from | to << 6 | promotion << 12;
  const from = m => m & 63, to = m => m >> 6 & 63, promotion = m => m >> 12;
  const squareName = s => 'abcdefgh'[s % 8] + (Math.floor(s / 8) + 1);
  // A square holds kind | white << 3, or 0; `id` says which of the 32 pieces stands there.
  const kindAt = (p, s) => p.b[s] & 7, whiteAt = (p, s) => p.b[s] >> 3 === 1;

  function initial() {
    const p = { b: new Int8Array(64), id: new Int8Array(64).fill(-1), white: true, castle: 15, ep: -1, halfmove: 0, fullmove: 1 };
    let id = 0;
    const rows = ['rnbqkbnr', 'pppppppp', '', '', '', '', 'PPPPPPPP', 'RNBQKBNR'];
    rows.forEach((row, i) => [...row].forEach((c, file) => {
      const s = (7 - i) * 8 + file, upper = c.toUpperCase();
      p.b[s] = 'PNBRQK'.indexOf(upper) + 1 | (c === upper ? 8 : 0);
      p.id[s] = id++;
    }));
    return p;
  }

  // The position a line of FEN describes.
  function position(text) {
    const [rows, turn, rights, ep, halfmove = '0', fullmove = '1'] = text.split(' ');
    const p = { b: new Int8Array(64), id: new Int8Array(64).fill(-1), white: turn === 'w', castle: 0, ep: -1, halfmove: +halfmove, fullmove: +fullmove };
    let s = 56, id = 0;
    for (const c of rows) {
      if (c === '/') s -= 16;
      else if (c >= '1' && c <= '8') s += +c;
      else { p.b[s] = LETTERS.indexOf(c.toUpperCase()) | (c < 'a' ? 8 : 0); p.id[s++] = id++; }
    }
    for (const c of rights) if (c !== '-') p.castle |= 1 << 'KQkq'.indexOf(c);
    if (ep !== '-') p.ep = 'abcdefgh'.indexOf(ep[0]) + 8 * (ep[1] - 1);
    return p;
  }

  function fen(p) {
    let out = '';
    for (let rank = 7; rank >= 0; rank--) {
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const s = rank * 8 + file;
        if (!p.b[s]) { empty++; continue; }
        if (empty) { out += empty; empty = 0; }
        out += whiteAt(p, s) ? LETTERS[kindAt(p, s)] : LETTERS[kindAt(p, s)].toLowerCase();
      }
      if (empty) out += empty;
      if (rank) out += '/';
    }
    out += p.white ? ' w ' : ' b ';
    if (!p.castle) out += '-';
    for (let i = 0; i < 4; i++) if (p.castle & 1 << i) out += 'KQkq'[i];
    return `${out} ${p.ep < 0 ? '-' : squareName(p.ep)} ${p.halfmove} ${p.fullmove}`;
  }

  // What makes two positions the same for repetition: an en passant square counts only where the capture is legal.
  function key(p) {
    let ep = p.ep;
    if (ep >= 0 && !legal(p).some(m => to(m) === ep && kindAt(p, from(m)) === PAWN && from(m) % 8 !== ep % 8)) ep = -1;
    return fen({ ...p, ep }).split(' ').slice(0, 4).join(' ');
  }

  function attacked(p, s, side) {
    const b = p.b, x = s % 8, y = s >> 3, mine = side ? 8 : 0;
    const py = y + (side ? -1 : 1);
    if (py >= 0 && py < 8) {
      if (x > 0 && b[py * 8 + x - 1] === (PAWN | mine)) return true;
      if (x < 7 && b[py * 8 + x + 1] === (PAWN | mine)) return true;
    }
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      if (Math.abs(dx * dy) !== 2 || !inside(x + dx, y + dy)) continue;
      if (b[(y + dy) * 8 + x + dx] === (KNIGHT | mine)) return true;
    }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (!dx && !dy) continue;
      for (let d = 1; inside(x + dx * d, y + dy * d); d++) {
        const piece = b[(y + dy * d) * 8 + x + dx * d];
        if (!piece) continue;
        const kind = piece & 7;
        if ((piece & 8) === mine && (kind === QUEEN || (kind === KING && d === 1) || (kind === BISHOP && dx && dy) || (kind === ROOK && (!dx || !dy)))) return true;
        break;
      }
    }
    return false;
  }
  function check(p, side) {
    const king = KING | (side ? 8 : 0);
    for (let s = 0; s < 64; s++) if (p.b[s] === king) return attacked(p, s, !side);
    return true;
  }
  function insufficient(p) {
    let minors = 0, bishopsColor = -1, bishopsOnly = true;
    for (let s = 0; s < 64; s++) {
      const k = p.b[s] & 7;
      if (k === PAWN || k === ROOK || k === QUEEN) return false;
      if (k === KNIGHT) { minors++; bishopsOnly = false; }
      if (k === BISHOP) {
        minors++;
        const color = (s % 8 + (s >> 3)) % 2;
        if (bishopsColor >= 0 && bishopsColor !== color) bishopsOnly = false;
        bishopsColor = color;
      }
    }
    return minors <= 1 || bishopsOnly;
  }

  function after(p, m) {
    const f = from(m), t = to(m), promo = promotion(m), b = new Int8Array(p.b), id = p.id ? new Int8Array(p.id) : null;
    const piece = p.b[f], kind = piece & 7, white = piece >> 3 === 1;
    const capture = p.b[t] !== 0 || (kind === PAWN && t === p.ep);
    const shift = (a, c) => { b[c] = b[a]; b[a] = 0; if (id) { id[c] = id[a]; id[a] = -1; } };
    const clear = s => { b[s] = 0; if (id) id[s] = -1; };
    if (kind === PAWN && t === p.ep && !p.b[t] && f % 8 !== t % 8) clear(t + (white ? -8 : 8));
    shift(f, t);
    if (kind === KING && Math.abs(t - f) === 2) shift(t > f ? f + 3 : f - 4, t > f ? f + 1 : f - 1);
    if (promo) b[t] = promo | (white ? 8 : 0);
    let castle = p.castle;
    if (kind === KING) castle &= white ? ~3 : ~12;
    if (f === 0 || t === 0) castle &= ~2;
    if (f === 7 || t === 7) castle &= ~1;
    if (f === 56 || t === 56) castle &= ~8;
    if (f === 63 || t === 63) castle &= ~4;
    return { b, id, white: !p.white, castle, ep: kind === PAWN && Math.abs(t - f) === 16 ? (t + f) / 2 : -1,
      halfmove: kind === PAWN || capture ? 0 : p.halfmove + 1, fullmove: p.fullmove + (p.white ? 0 : 1) };
  }

  // Every move the pieces could make, before asking whether it leaves the mover in check.
  function candidates(p) {
    const out = [], b = p.b, white = p.white, mine = white ? 8 : 0;
    const add = (f, t) => {
      if ((b[t] & 7) === KING) return;
      if ((b[f] & 7) === PAWN && (t >> 3 === 0 || t >> 3 === 7)) out.push(move(f, t, QUEEN), move(f, t, ROOK), move(f, t, BISHOP), move(f, t, KNIGHT));
      else out.push(move(f, t));
    };
    for (let f = 0; f < 64; f++) {
      const piece = b[f];
      if (!piece || (piece & 8) !== mine) continue;
      const kind = piece & 7, x = f % 8, y = f >> 3;
      if (kind === PAWN) {
        const step = white ? 1 : -1, ny = y + step;
        if (inside(x, ny) && !b[ny * 8 + x]) {
          add(f, ny * 8 + x);
          if (y === (white ? 1 : 6) && !b[(y + 2 * step) * 8 + x]) add(f, (y + 2 * step) * 8 + x);
        }
        for (const dx of [-1, 1]) if (inside(x + dx, ny)) {
          const t = ny * 8 + x + dx, target = b[t];
          const enPassant = t === p.ep && !target && b[t - step * 8] === (PAWN | (white ? 0 : 8));
          if ((target && (target & 8) !== mine) || enPassant) add(f, t);
        }
      } else if (kind === KNIGHT) {
        for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++)
          if (Math.abs(dx * dy) === 2 && inside(x + dx, y + dy)) {
            const t = (y + dy) * 8 + x + dx;
            if (!b[t] || (b[t] & 8) !== mine) add(f, t);
          }
      } else {
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          if ((!dx && !dy) || (kind === BISHOP && (!dx || !dy)) || (kind === ROOK && dx && dy)) continue;
          for (let d = 1; inside(x + dx * d, y + dy * d); d++) {
            const t = (y + dy * d) * 8 + x + dx * d;
            if (b[t] && (b[t] & 8) === mine) break;
            add(f, t);
            if (b[t] || kind === KING) break;
          }
        }
        const home = white ? 4 : 60;
        if (kind === KING && f === home && !check(p, white)) {
          for (const kingSide of [true, false]) {
            const right = (white ? 1 : 4) * (kingSide ? 1 : 2), dir = kingSide ? 1 : -1, rook = home + (kingSide ? 3 : -4);
            if (!(p.castle & right) || b[rook] !== (ROOK | mine)) continue;
            let clear = true;
            for (let s = home + dir; s !== rook; s += dir) if (b[s]) clear = false;
            if (clear && !attacked(p, home + dir, !white) && !attacked(p, home + 2 * dir, !white)) add(home, home + 2 * dir);
          }
        }
      }
    }
    return out;
  }
  const legal = p => candidates(p).filter(m => !check(after(p, m), p.white));
  const anyLegal = p => candidates(p).some(m => !check(after(p, m), p.white));

  function san(p, m) {
    const f = from(m), t = to(m), kind = kindAt(p, f);
    let text = '';
    if (kind === KING && Math.abs(t - f) === 2) text = t > f ? 'O-O' : 'O-O-O';
    else {
      const capture = p.b[t] !== 0 || (kind === PAWN && t === p.ep);
      if (kind !== PAWN) {
        text += LETTERS[kind];
        let ambiguous = false, sameFile = false, sameRank = false;
        for (const other of legal(p)) if (to(other) === t && from(other) !== f && kindAt(p, from(other)) === kind) {
          ambiguous = true;
          sameFile ||= from(other) % 8 === f % 8;
          sameRank ||= from(other) >> 3 === f >> 3;
        }
        if (ambiguous) text += !sameFile ? 'abcdefgh'[f % 8] : !sameRank ? (f >> 3) + 1 : squareName(f);
      } else if (capture) text += 'abcdefgh'[f % 8];
      if (capture) text += 'x';
      text += squareName(t);
      if (promotion(m)) text += '=' + LETTERS[promotion(m)];
    }
    const next = after(p, m);
    if (check(next, next.white)) text += anyLegal(next) ? '+' : '#';
    return text;
  }

  function perft(p, depth) {
    if (!depth) return 1;
    let nodes = 0;
    for (const m of legal(p)) nodes += perft(after(p, m), depth - 1);
    return nodes;
  }

  // How a position stands for the side to move, by the rules alone: '' while the game goes on.
  function adjudicate(p, moves, repetitions) {
    if (!moves.length) return check(p, p.white) ? (p.white ? 'black-wins' : 'white-wins') : 'stalemate';
    if (insufficient(p)) return 'material';
    if (p.halfmove >= 100) return 'fifty-moves';
    if (repetitions >= 3) return 'repetition';
    return '';
  }

  return { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, move, from, to, promotion, squareName, kindAt, whiteAt, initial, position, fen, key, attacked, check, insufficient, legal, after, san, perft, adjudicate };
}
