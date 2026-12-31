// The computer player: a search of its own over the rules in rules.js, about fifty times as fast as playing moves with
// them, and held against them by counting positions both ways. Self-contained, so that its text can be sent to a worker.
// clock: the time in milliseconds.
export function chessMind(rules, clock = () => performance.now()) {
  const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } = rules;
  const MATE = 30000;
  const HIGH = 1e6;

  // ---- The board, changed and changed back in place
  const DIRS = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  const inside = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
  const near = steps =>
    Array.from({ length: 64 }, (_, s) => steps.filter(([x, y]) => inside((s % 8) + x, (s >> 3) + y)).map(([x, y]) => s + x + 8 * y));
  const LEAPS = near([
    [1, 2],
    [2, 1],
    [-1, 2],
    [-2, 1],
    [1, -2],
    [2, -1],
    [-1, -2],
    [-2, -1],
  ]);
  const STEPS = near(DIRS);
  const RAYS = Array.from({ length: 64 }, (_, s) =>
    DIRS.map(([x, y]) => {
      const out = [];
      for (let d = 1; inside((s % 8) + x * d, (s >> 3) + y * d); d++) out.push(s + d * (x + 8 * y));
      return out;
    }),
  );
  const RIGHTS = new Uint8Array(64).fill(15);
  RIGHTS[0] = 13;
  RIGHTS[4] = 12;
  RIGHTS[7] = 14;
  RIGHTS[56] = 7;
  RIGHTS[60] = 3;
  RIGHTS[63] = 11;
  // Two numbers for every piece on every square; a position is known by the two sums of them.
  let salt = 7;
  const noise = n =>
    Int32Array.from({ length: n }, () => {
      salt = (Math.imul(salt ^ (salt >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
      return Math.imul(salt ^ (salt >>> 13), 0x297a2d39);
    });
  const PIECE1 = noise(1024);
  const PIECE2 = noise(1024);
  const CASTLE1 = noise(16);
  const CASTLE2 = noise(16);
  const EP1 = noise(65);
  const EP2 = noise(65);
  const TURN1 = 0x5bd1e995;
  const TURN2 = 0x1b873593;

  // What a piece is worth on a square, with many pieces about and with few.
  const EARLY = new Int16Array(1024);
  const LATE = new Int16Array(1024);
  const WEIGHT = [0, 0, 1, 1, 2, 4, 0];
  const MOBILE = [0, 0, 4, 5, 3, 1, 0];
  const ADVANCE = [
    [0, 0, 3, 8, 14, 24, 45, 0],
    [0, 0, 4, 12, 26, 52, 90, 0],
  ];
  const CORNER = [16, 32, 12, -8];
  const worth = [
    null,
    (mid, r, out) => [82 + ADVANCE[0][r] + (r > 1 && r < 5 ? [0, 0, 6, 18][mid] : 0), 94 + ADVANCE[1][r]],
    (mid, r, out) => [337 + 8 * out - 28 - (r ? 0 : 8), 290 + 6 * out - 20],
    (mid, r, out) => [360 + 4 * out - 10 - (r ? 0 : 12), 305 + 3 * out - 10],
    (mid, r) => [480 + 3 * mid + (r === 6 ? 14 : 0), 520 + (r === 6 ? 12 : 0)],
    (mid, r, out) => [1010 + 2 * out - (r ? 0 : 3), 945 + 6 * out - 20],
    (mid, r, out) => [r === 0 ? CORNER[mid] : -22 * Math.min(r, 3), 10 * out],
  ];
  for (let kind = PAWN; kind <= KING; kind++)
    for (let s = 0; s < 64; s++) {
      const x = s % 8;
      const r = s >> 3;
      const mid = Math.min(x, 7 - x);
      const [early, late] = worth[kind](mid, r, mid + Math.min(r, 7 - r));
      EARLY[((kind | 8) << 6) | s] = early;
      LATE[((kind | 8) << 6) | s] = late;
      EARLY[(kind << 6) | (s ^ 56)] = -early;
      LATE[(kind << 6) | (s ^ 56)] = -late;
    }

  // Stryker disable ArrayDeclaration: `load` sets all of these anew
  const b = new Int8Array(64);
  const kings = [0, 0];
  const undo = [];
  const path1 = new Int32Array(1024);
  const path2 = new Int32Array(1024);
  // Stryker restore ArrayDeclaration
  let mine = 8;
  let castle = 0;
  let ep = 0;
  let half = 0;
  let h1 = 0;
  let h2 = 0;
  let early = 0;
  let late = 0;
  let bulk = 0;
  let ply0 = 0;
  function set(s, piece) {
    b[s] = piece;
    const i = (piece << 6) | s;
    h1 ^= PIECE1[i];
    h2 ^= PIECE2[i];
    early += EARLY[i];
    late += LATE[i];
    bulk += WEIGHT[piece & 7];
    if ((piece & 7) === KING) kings[piece >> 3] = s;
  }
  function clear(s) {
    const piece = b[s];
    const i = (piece << 6) | s;
    b[s] = 0;
    h1 ^= PIECE1[i];
    h2 ^= PIECE2[i];
    early -= EARLY[i];
    late -= LATE[i];
    bulk -= WEIGHT[piece & 7];
  }
  // An en passant square counts only if a pawn stands ready to use it, as it does for a position coming up again.
  function passing(s) {
    const back = mine ? -8 : 8;
    const pawn = PAWN | mine;
    const x = s % 8;
    return (x > 0 && b[s + back - 1] === pawn) || (x < 7 && b[s + back + 1] === pawn) ? s : -1;
  }
  const salted = () => {
    h1 ^= CASTLE1[castle] ^ EP1[ep + 1];
    h2 ^= CASTLE2[castle] ^ EP2[ep + 1];
  };
  function load(p) {
    b.fill(0);
    h1 = h2 = early = late = bulk = 0;
    undo.length = 0;
    mine = p.white ? 8 : 0;
    castle = p.castle;
    half = p.halfmove;
    p.b.forEach((piece, s) => {
      if (piece) set(s, piece);
    });
    ep = passing(p.ep);
    salted();
    if (!mine) {
      h1 ^= TURN1;
      h2 ^= TURN2;
    }
  }
  function make(m) {
    const f = m & 63;
    const t = (m >> 6) & 63;
    const piece = b[f];
    const kind = piece & 7;
    const taken = b[t];
    undo.push([m, taken, castle, ep, half, h1, h2, early, late, bulk, piece]);
    salted();
    half++;
    if (taken) {
      clear(t);
      half = 0;
    }
    clear(f);
    set(t, m >> 12 ? (m >> 12) | mine : piece);
    const was = ep;
    ep = -1;
    castle &= RIGHTS[f] & RIGHTS[t];
    if (kind === PAWN) {
      half = 0;
      if (t === was) clear(t + (mine ? -8 : 8));
    } else if (kind === KING && Math.abs(t - f) === 2) {
      const rook = t - f === 2 ? f + 3 : f - 4;
      clear(rook);
      set((f + t) / 2, ROOK | mine);
    }
    mine ^= 8;
    if (kind === PAWN && Math.abs(t - f) === 16) ep = passing((f + t) / 2);
    salted();
    h1 ^= TURN1;
    h2 ^= TURN2;
  }
  function takeBack() {
    const [m, taken, castle_, ep_, half_, a1, a2, early_, late_, bulk_, piece] = undo.pop();
    const f = m & 63;
    const t = (m >> 6) & 63;
    const kind = piece & 7;
    mine ^= 8;
    b[f] = piece;
    b[t] = taken;
    if (kind === KING) {
      kings[mine >> 3] = f;
      if (Math.abs(t - f) === 2) {
        b[(f + t) / 2] = 0;
        b[t - f === 2 ? f + 3 : f - 4] = ROOK | mine;
      }
    }
    // Stryker disable ConditionalExpression: onto a passed square another piece leaves the pawn behind it as it was
    if (kind === PAWN && t === ep_) b[t + (mine ? -8 : 8)] = PAWN | (mine ^ 8);
    // Stryker restore ConditionalExpression
    castle = castle_;
    ep = ep_;
    half = half_;
    h1 = a1;
    h2 = a2;
    early = early_;
    late = late_;
    bulk = bulk_;
  }
  // Does the side `by` (8 white, 0 black) attack square s?
  function hit(s, by) {
    const x = s % 8;
    const back = by ? s - 8 : s + 8;
    const pawn = PAWN | by;
    if ((x > 0 && b[back - 1] === pawn) || (x < 7 && b[back + 1] === pawn)) return true; // off the board reads as nothing
    for (const t of LEAPS[s]) if (b[t] === (KNIGHT | by)) return true;
    for (const t of STEPS[s]) if (b[t] === (KING | by)) return true;
    for (let d = 0; d < 8; d++)
      for (const t of RAYS[s][d]) {
        const piece = b[t];
        if (!piece) continue;
        if (piece === (QUEEN | by) || piece === ((d < 4 ? ROOK : BISHOP) | by)) return true;
        break;
      }
    return false;
  }
  const inCheck = () => hit(kings[mine >> 3], mine ^ 8);
  const leftHanging = () => hit(kings[(mine >> 3) ^ 1], mine);
  // Every move of the side to play, some of which may leave its king in check. loud: only captures and queens.
  function list(loud) {
    const out = [];
    const up = mine ? 8 : -8;
    const pawn = (f, t) => {
      if (t < 8 || t > 55) {
        out.push(f | (t << 6) | (QUEEN << 12));
        if (!loud) out.push(f | (t << 6) | (KNIGHT << 12), f | (t << 6) | (ROOK << 12), f | (t << 6) | (BISHOP << 12));
      } else out.push(f | (t << 6));
    };
    // Stryker disable EqualityOperator: past the board there is nobody
    for (let f = 0; f < 64; f++) {
      // Stryker restore EqualityOperator
      const piece = b[f];
      const kind = piece & 7;
      if (!piece || (piece & 8) !== mine) continue;
      if (kind === PAWN) {
        const x = f % 8;
        const t = f + up;
        if (!b[t] && (!loud || t < 8 || t > 55)) {
          pawn(f, t);
          if (f >> 3 === (mine ? 1 : 6) && !b[t + up]) out.push(f | ((t + up) << 6));
        }
        if (x > 0 && (b[t - 1] ? (b[t - 1] & 8) !== mine : t - 1 === ep)) pawn(f, t - 1);
        if (x < 7 && (b[t + 1] ? (b[t + 1] & 8) !== mine : t + 1 === ep)) pawn(f, t + 1);
      } else if (kind === KNIGHT || kind === KING) {
        for (const t of (kind === KING ? STEPS : LEAPS)[f]) if (b[t] ? (b[t] & 8) !== mine : !loud) out.push(f | (t << 6));
        if (kind === KING && !loud && castle & (mine ? 3 : 12) && !inCheck()) {
          if (castle & (mine ? 1 : 4) && !b[f + 1] && !b[f + 2] && !hit(f + 1, mine ^ 8)) out.push(f | ((f + 2) << 6));
          if (castle & (mine ? 2 : 8) && !b[f - 1] && !b[f - 2] && !b[f - 3] && !hit(f - 1, mine ^ 8)) out.push(f | ((f - 2) << 6));
        }
      } else
        for (let d = kind === BISHOP ? 4 : 0, end = kind === ROOK ? 4 : 8; d < end; d++)
          for (const t of RAYS[f][d]) {
            if (!b[t]) {
              if (!loud) out.push(f | (t << 6));
              continue;
            }
            if ((b[t] & 8) !== mine) out.push(f | (t << 6));
            break;
          }
    }
    return out;
  }
  function count(depth) {
    let n = 0;
    for (const m of list(false)) {
      make(m);
      if (!leftHanging()) n += depth > 1 ? count(depth - 1) : 1;
      takeBack();
    }
    return n;
  }

  // ---- Judging a position, for the side to play, in hundredths of a pawn
  const files = [new Uint8Array(10), new Uint8Array(10)];
  const first = [new Uint8Array(10), new Uint8Array(10)];
  const // Stryker disable ArrayDeclaration: `judge` sets both anew
    units = [0, 0];
  const span = (a, c) => Math.max(Math.abs((a % 8) - (c % 8)), Math.abs((a >> 3) - (c >> 3)));
  // Stryker restore ArrayDeclaration
  function judge() {
    let e = early;
    let l = late;
    units[0] = units[1] = 0;
    let pawns = false;
    for (const side of [0, 1]) {
      files[side].fill(0);
      first[side].fill(7);
    }
    // first: how far back, seen from its own side, the last pawn on a file stands
    // Stryker disable EqualityOperator: no pawn stands on the last row
    for (let s = 8; s < 56; s++)
      if ((b[s] & 7) === PAWN) {
        const side = b[s] >> 3;
        const r = side ? s >> 3 : 7 - (s >> 3);
        const x = (s % 8) + 1;
        pawns = true;
        files[side][x]++;
        first[side][x] = Math.min(first[side][x], r);
      }
    // Stryker restore EqualityOperator
    const bishops = [0, 0];
    // Stryker disable EqualityOperator: past the board there is nobody
    for (let s = 0; s < 64; s++) {
      // Stryker restore EqualityOperator
      const piece = b[s];
      if (!piece) continue;
      const kind = piece & 7;
      const side = piece >> 3;
      const sign = side ? 1 : -1;
      const own = files[side];
      const x = (s % 8) + 1;
      const foe = kings[side ^ 1];
      if (kind === PAWN) {
        const r = side ? s >> 3 : 7 - (s >> 3);
        const other = first[side ^ 1];
        if (own[x] > 1) {
          e -= sign * 6;
          l -= sign * 14;
        }
        if (!own[x - 1] && !own[x + 1]) {
          e -= sign * 10;
          l -= sign * 12;
        }
        if (Math.min(other[x - 1], other[x], other[x + 1]) >= 7 - r) {
          e += sign * 3 * r;
          l += sign * (r * r * 3 + 4 * (span(foe, s) - span(kings[side], s)));
        }
      } else if (kind === KING) {
        let shield = 0;
        if (x > 6 || x < 4) for (const dx of [-1, 0, 1]) if (own[x + dx] && first[side][x + dx] < 3) shield++;
        e += sign * 11 * shield;
      } else {
        let open = 0;
        let press = 0;
        units[side] += WEIGHT[kind];
        if (kind === KNIGHT)
          for (const t of LEAPS[s]) {
            if (!b[t] || (b[t] & 8) !== (piece & 8)) open++;
            if (span(t, foe) < 2) press++;
          }
        else
          for (let d = kind === BISHOP ? 4 : 0, end = kind === ROOK ? 4 : 8; d < end; d++)
            for (const t of RAYS[s][d]) {
              if (span(t, foe) < 2) press++;
              if (b[t]) {
                if ((b[t] & 8) !== (piece & 8)) open++;
                break;
              }
              open++;
            }
        e += sign * (MOBILE[kind] * open + 7 * press);
        l += sign * MOBILE[kind] * open;
        if (kind === BISHOP && ++bishops[side] === 2) {
          e += sign * 28;
          l += sign * 42;
        }
        if (kind === ROOK && !own[x]) {
          e += sign * (files[side ^ 1][x] ? 10 : 24);
          l += sign * 8;
        }
      }
    }
    if (!pawns && units[0] < 2 && units[1] < 2) return 0;
    // With no pawns left to the weaker side, the stronger is paid for driving its king to the edge and coming nearer.
    for (const side of [0, 1])
      if (units[side] > 1 && !units[side ^ 1]) {
        const k = kings[side ^ 1];
        const out = Math.min(k % 8, 7 - (k % 8)) + Math.min(k >> 3, 7 - (k >> 3));
        l += (side ? 1 : -1) * (90 - 14 * out - 7 * span(kings[0], kings[1]));
      }
    const many = Math.min(bulk, 24);
    const score = ((e * many + l * (24 - many)) / 24) | 0;
    return (mine ? score : -score) + 8;
  }

  // ---- Looking ahead
  const SLOTS = 1 << 18;
  const key1 = new Int32Array(SLOTS);
  const key2 = new Int32Array(SLOTS);
  const moveAt = new Int32Array(SLOTS);
  const scoreAt = new Int32Array(SLOTS);
  const depthAt = new Int8Array(SLOTS);
  const kindOf = new Int8Array(SLOTS); // kindOf: 1 exact, 2 at least, 3 at most
  const PRICE = [0, 1, 3, 3, 5, 9, 20];
  const history = new Int32Array(1024);
  const killers = new Int32Array(256);
  let nodes = 0;
  let stop;
  let deadline = 0;
  // A score this far out is a mate, counted in half-moves from here.
  // Stryker disable EqualityOperator: no mate is exactly this long
  const mating = s => Math.abs(s) > MATE - 200;
  // Stryker restore EqualityOperator
  function sorted(moves, best, ply) {
    const score = m => {
      if (m === best) return 1e9;
      const taken = b[(m >> 6) & 63] & 7;
      const piece = b[m & 63];
      return taken || m >> 12
        ? 1e8 + 100 * PRICE[taken] + 100 * (m >> 12) - PRICE[piece & 7]
        : m === killers[ply * 2]
          ? 9e7
          : m === killers[ply * 2 + 1]
            ? 8e7
            : history[(piece << 6) | ((m >> 6) & 63)];
    };
    const keys = new Map(moves.map(m => [m, score(m)]));
    return moves.sort((x, y) => keys.get(y) - keys.get(x));
  }
  function quiet(alpha, beta, ply) {
    nodes++;
    const stand = judge();
    // Stryker disable ConditionalExpression,EqualityOperator: only bounds a runaway line, which no game gets near
    if (stand >= beta || ply > 60) return stand;
    // Stryker restore ConditionalExpression,EqualityOperator
    let best = stand;
    alpha = Math.max(alpha, stand);
    for (const m of sorted(list(true), 0, ply)) {
      if (stand + 100 * PRICE[b[(m >> 6) & 63] & 7] + (m >> 12 ? 900 : 0) + 220 < alpha) continue; // it couldn't make up for it
      make(m);
      if (leftHanging()) {
        takeBack();
        continue;
      }
      // Stryker disable ArithmeticOperator: only captures and queens are tried, so `ply` only feeds the bound above
      const score = -quiet(-beta, -alpha, ply + 1);
      takeBack();
      // Stryker restore ArithmeticOperator
      best = Math.max(best, score);
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }
    return best;
  }
  const before = () => {
    const now = ply0 + undo.length;
    for (let i = now - 4; i >= now - half; i -= 2)
      // Stryker disable ConditionalExpression,LogicalOperator: two sums guard against a chance match no test can bring about
      if (path1[i] === h1 && path2[i] === h2) return true;
    // Stryker restore ConditionalExpression,LogicalOperator
    return false;
  };
  function look(depth, alpha, beta, ply, skipped) {
    if ((++nodes & 1023) === 0 && clock() > deadline) stop = true;
    if (stop) return 0;
    if (half > 99 || before()) return 0;
    const checked = inCheck();
    if (checked) depth++;
    // Stryker disable ConditionalExpression,EqualityOperator: the bound only stops a runaway line, which no game gets near
    if (depth <= 0 || ply > 60) return quiet(alpha, beta, ply);
    // Stryker restore ConditionalExpression,EqualityOperator
    const slot = h1 & (SLOTS - 1);
    // Stryker disable ConditionalExpression,LogicalOperator: two sums guard against a chance match no test can bring about
    const same = key1[slot] === h1 && key2[slot] === h2;
    // Stryker restore ConditionalExpression,LogicalOperator
    const known = same && kindOf[slot] > 0;
    const guess = known ? moveAt[slot] : 0;
    if (known && depthAt[slot] >= depth) {
      const s = scoreAt[slot];
      const kept = mating(s) ? s - Math.sign(s) * ply : s;
      const kind = kindOf[slot];
      if (kind === 1 || (kind === 2 ? kept >= beta : kept <= alpha)) return kept;
    }
    path1[ply0 + undo.length] = h1;
    path2[ply0 + undo.length] = h2;
    // If even passing is good enough, a real move will be. Not with bare kings and pawns, where having to move can hurt.
    if (!skipped && !checked && depth > 2 && bulk > 3 && judge() >= beta) {
      const was = [ep, h1, h2, half];
      salted();
      ep = -1;
      salted();
      h1 ^= TURN1;
      h2 ^= TURN2;
      mine ^= 8;
      half = 0;
      const score = -look(depth - 3, -beta, 1 - beta, ply + 1, true);
      mine ^= 8;
      [ep, h1, h2, half] = was;
      if (score >= beta && !stop) return beta;
    }
    let best = -HIGH;
    let move = 0;
    let tried = 0;
    const from = alpha;
    for (const m of sorted(list(false), guess, ply)) {
      const loud = b[(m >> 6) & 63] || m >> 12;
      const piece = b[m & 63];
      make(m);
      if (leftHanging()) {
        takeBack();
        continue;
      }
      tried++;
      // Later quiet moves get a shorter look first, and a full one if they surprise.
      const less = tried > 3 && depth > 2 && !loud && !checked ? 1 + (tried > 12) : 0;
      let score = tried > 1 ? -look(depth - 1 - less, -alpha - 1, -alpha, ply + 1) : beta;
      if (score > alpha) score = -look(depth - 1, -beta, -alpha, ply + 1);
      takeBack();
      if (stop) return 0;
      if (score > best) {
        best = score;
        move = m;
      }
      alpha = Math.max(alpha, score);
      if (alpha >= beta) {
        if (!loud) {
          if (killers[ply * 2] !== m) {
            killers[ply * 2 + 1] = killers[ply * 2];
            killers[ply * 2] = m;
          }
          history[(piece << 6) | ((m >> 6) & 63)] += depth * depth;
        }
        break;
      }
    }
    if (!tried) return checked ? ply - MATE : 0;
    key1[slot] = h1;
    key2[slot] = h2;
    moveAt[slot] = move;
    depthAt[slot] = depth;
    kindOf[slot] = best >= beta ? 2 : best > from ? 1 : 3;
    scoreAt[slot] = mating(best) ? best + Math.sign(best) * ply : best;
    return best;
  }

  // ---- Choosing a move
  // How far each level looks, for how long at most, and by how much it may misjudge a move.
  const LEVELS = [
    { depth: 1, ms: 300, slip: 160 },
    { depth: 2, ms: 500, slip: 90 },
    { depth: 4, ms: 900, slip: 12 },
    { depth: 40, ms: 1500, slip: 0 },
  ];
  // past: the positions before p since the game began, for draws by repetition. seed: settles the slips.
  function think(p, { level = 3, past = [], seed = 1, ms = LEVELS[level].ms } = {}) {
    const { depth: far, slip } = LEVELS[level];
    const start = clock();
    deadline = start + ms;
    stop = false;
    nodes = 0;
    history.fill(0);
    killers.fill(0);
    kindOf.fill(0);
    ply0 = 0;
    // No draw by repetition reaches back further than this, and a very long game would overfill the path.
    // Stryker disable MethodExpression: the same for every game shorter than the path
    const kept = past.slice(-100);
    // Stryker restore MethodExpression
    for (const q of kept) {
      load(q);
      path1[ply0] = h1;
      path2[ply0++] = h2;
    }
    load(p);
    path1[ply0] = h1;
    path2[ply0] = h2;
    const chance = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let moves = rules.legal(p).map(m => ({ m, extra: (slip * chance()) | 0, score: 0 }));
    let choice = moves[0];
    let reached = 0;
    if (moves.length < 2) return { move: choice ? choice.m : -1, depth: 0, score: 0, count: 0 };
    for (let depth = 1; depth <= far && clock() - start < ms * 0.55; depth++) {
      let top = -HIGH;
      let found = null;
      let liked = -HIGH;
      for (const one of moves) {
        // Below top - slip no slip could make it the choice, so how far below doesn't matter.
        make(one.m);
        let score = found ? -look(depth - 1, slip - top - 1, slip - top, 1) : HIGH;
        if (score > top - slip) score = -look(depth - 1, -HIGH, slip - top, 1);
        takeBack();
        if (stop) break;
        const seems = mating(score) ? score : score + one.extra;
        one.score = score;
        if (seems > liked) {
          liked = seems;
          found = one;
        } // nobody slips over a mate
        top = Math.max(top, score);
      }
      // A look cut short still counts if it got as far as a move at least as good as the one before.
      if (found) {
        choice = found;
        moves = [found, ...moves.filter(o => o !== found)];
      }
      if (stop) break;
      reached = depth;
      if (mating(top) && !slip) break;
    }
    return { move: choice.m, depth: reached, score: choice.score, count: nodes };
  }

  // A few well-known openings, as from and to squares. The moves so far pick the lines that still fit.
  const BOOK = [
    'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7',
    'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6',
    'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6',
    'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4',
    'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6',
    'e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g7g6',
    'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7',
    'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6',
    'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5',
    'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5',
    'd2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5',
    'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8',
    'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8',
    'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6',
    'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5',
    'g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7',
  ].map(line =>
    line.split(' ').map(w => {
      const at = i => w.charCodeAt(i) - 97 + 8 * (w[i + 1] - 1);
      return at(0) | (at(2) << 6);
    }),
  );
  // The book's move after these, or -1. luck: from 0 up to 1.
  function book(moves, luck) {
    const next = BOOK.filter(line => line.length > moves.length && moves.every((m, i) => line[i] === m)).map(line => line[moves.length]);
    return next.length ? next[Math.floor(luck * next.length)] : -1;
  }

  return {
    think,
    book,
    BOOK,
    LEVELS,
    count: (p, depth) => {
      load(p);
      return count(depth);
    },
    judge: p => {
      load(p);
      return judge();
    },
    look: (p, depth) => {
      load(p);
      ply0 = 0;
      kindOf.fill(0);
      killers.fill(0);
      history.fill(0);
      stop = false;
      deadline = Infinity;
      return look(depth, -HIGH, HIGH, 0);
    },
    state: () => [...b, ...kings, mine, castle, ep, half, h1, h2, early, late, bulk],
    load,
    make,
    takeBack,
  };
}
