import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chessMind } from '../src/mind.js';
import { PERFT, START, mv, rules, sparse, sum, wander } from '../testlib/helpers.js';

const at = rules.position;
const frozen = () => 0;
const mind = chessMind(rules, frozen);
const best = (text, options) => {
  const p = at(text);
  const r = mind.think(p, options);
  return rules.san(p, r.move);
};

const all = Object.values(PERFT).map(([text]) => text);
const flip = text => {
  const p = at(text);
  const q = {
    ...p,
    b: new Int8Array(64),
    id: null,
    white: !p.white,
    castle: (p.castle >> 2) | ((p.castle & 3) << 2),
    ep: p.ep < 0 ? -1 : p.ep ^ 56,
  };
  p.b.forEach((v, s) => {
    if (v) q.b[s ^ 56] = v ^ 8;
  });
  return q;
};

for (const [name, [text, counts]] of Object.entries(PERFT))
  test(`the quick board counts as many positions as published: ${name}`, () => {
    const deep = counts.filter(n => n < 500000);
    assert.deepEqual(
      deep.map((_, i) => mind.count(at(text), i + 1)),
      deep,
    );
  });
test('a move taken back leaves no trace, and the sums kept along the way are those of the position itself', () => {
  for (const text of [...all, '4k3/8/8/1NPp4/8/8/8/4K3 w - d6 0 1', '4k3/8/8/P6p/8/8/8/4K3 w - h6 0 1', '4k3/8/8/7p/p7/8/8/4K3 w - h6 0 1'])
    for (const m of rules.legal(at(text))) {
      const p = at(text);
      mind.load(p);
      const before = mind.state();
      mind.make(m);
      const made = mind.state();
      mind.takeBack();
      assert.deepEqual(mind.state(), before);
      mind.load(rules.after(p, m));
      assert.deepEqual(made, mind.state(), `${text} ${rules.san(p, m)}`);
    }
});

test('a passed square counts only with a pawn beside it, not one across the edge of the board', () => {
  for (const [text, ep] of [
    ['4k3/8/P7/7p/8/8/8/4K3 w - h6 0 1', -1],
    ['4k3/8/8/6Pp/8/8/8/4K3 w - h6 0 1', 47],
  ]) {
    mind.load(at(text));
    assert.equal(mind.state()[68], ep, text);
  }
});

test('a position is worth as much to one side as its reflection is to the other', () => {
  for (const text of [
    ...all,
    '8/5k2/8/8/2P5/8/8/R3K3 w - - 0 1',
    '4k3/8/8/8/8/8/8/R3K2R b - - 0 1',
    '4k3/8/3b4/8/8/8/5B2/4K3 w - - 0 1',
    '6k1/8/8/3P4/8/3P4/6PP/5RKR w - - 0 1',
    '3r2k1/3p4/8/8/8/8/8/R3K1B1 w - - 0 1',
  ])
    assert.equal(mind.judge(at(text)), mind.judge(flip(text)), text);
});

test('more is worth more', () => {
  const worth = text => mind.judge(at(text));
  assert.ok(worth('4k3/pppp4/8/8/8/8/PPPP4/3QK3 w - - 0 1') > 800);
  assert.ok(worth('4k3/pppp4/8/8/8/8/PPPP4/3QK3 b - - 0 1') < -800);
  assert.ok(worth('4k3/8/3P4/8/8/8/8/4K3 w - - 0 1') > worth('4k3/8/8/8/8/3P4/8/4K3 w - - 0 1'), 'a pawn nearer its goal');
  assert.equal(worth('4kn2/8/8/8/8/8/8/4KB2 w - - 0 1'), 0);
  assert.ok(worth('7k/8/8/8/8/8/8/R3K3 w - - 0 1') > worth('8/8/8/4k3/8/8/8/R3K3 w - - 0 1'), 'a bare king in the corner is nearly caught');
});

test('it sees mates, and prefers the quicker', () => {
  assert.equal(best('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), 'Ra8#');
  assert.equal(best('7k/8/8/8/8/1q6/2r5/K7 b - - 0 1', { level: 2 }).at(-1), '#');
  const two = mind.think(at('7k/8/8/8/8/1R6/R7/K7 w - - 0 1'));
  assert.equal(two.score, 30000 - 3);
  assert.ok(two.depth >= 3);
  assert.equal(mind.look(at('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'), 2), -30000);
  assert.equal(mind.look(at('k7/2Q5/8/8/8/8/8/K7 b - - 0 1'), 2), 0);
});

test('a plain search, slow and simple, finds the same as the clever one', () => {
  // Shortcuts may make it see a mate two half-moves later, not miss it.
  const plain = (p, depth) => {
    const list = rules.legal(p);
    if (!list.length) return rules.check(p, p.white) ? -1 : 0;
    return depth ? Math.max(...list.map(m => -plain(rules.after(p, m), depth - 1))) : 0;
  };
  for (const [text, depth] of [
    ['7k/8/8/8/8/1R6/R7/K7 w - - 0 1', 3],
    ['kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1', 3],
    ['7k/5K2/8/6Q1/8/8/8/8 w - - 0 1', 1],
  ])
    assert.equal(plain(at(text), depth) > 0, mind.look(at(text), depth + 2) > 29000, text);
});

test('it takes what is free, not what is guarded', () => {
  for (const level of [1, 2]) {
    assert.equal(best('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1', { level }), 'exd5');
    assert.notEqual(best('4k3/2p5/3p4/8/8/8/3Q4/4K3 w - - 0 1', { level }), 'Qxd6');
  }
});

test('it would rather draw by repetition than lose, and not when it is winning', () => {
  const p = at('6k1/5ppp/8/8/8/8/q4PPP/3Q2K1 w - - 6 40');
  const back = at('6k1/5ppp/8/8/8/8/q4PPP/3Q2K1 w - - 2 38');
  assert.notEqual(mind.think(p, { level: 2, past: [back, p, p, p] }).move, -1);
  const q = at('7k/8/8/8/8/8/1R6/K7 w - - 4 9');
  const seen = rules.after(q, mv('b2', 'b3'));
  const r = mind.think({ ...q, halfmove: 8 }, { level: 2, past: [seen, seen, seen, seen, q, seen, q, seen] });
  assert.notEqual(r.move, mv('b2', 'b3'));
  assert.equal(mind.look({ ...at('7k/8/8/8/8/8/1R6/K7 w - - 0 9'), halfmove: 100 }, 2), 0);
});

test('with one move there is nothing to think about, and with none nothing to play', () => {
  assert.deepEqual(mind.think(at('7k/8/8/8/8/8/5q2/7K w - - 0 1').white ? at('k7/8/8/8/8/8/6q1/7K w - - 0 1') : null), {
    move: mv('h1', 'g2'),
    depth: 0,
    score: 0,
    count: 0,
  });
  assert.equal(mind.think(at('k7/2Q5/8/8/8/8/8/K7 b - - 0 1')).move, -1);
});

test('it stops when its time is up, with the best move so far', () => {
  let t = 0;
  const hurried = chessMind(rules, () => (t += 4));
  const p = at(all[1]);
  const r = hurried.think(p, { ms: 60 });
  assert.ok(rules.legal(p).includes(r.move));
  assert.ok(r.depth >= 1 && r.depth < 9);
  // Cut short in the middle of a look, at any point of it.
  for (let ms = 16; ms < 60; ms += 8)
    for (const text of all) {
      t = 0;
      assert.ok(rules.legal(at(text)).includes(hurried.think(at(text), { ms }).move));
    }
  t = 0;
  const one = hurried.think(p, { ms: 1 });
  assert.ok(rules.legal(p).includes(one.move));
});

test('left to itself it reads the time from the computer', () =>
  assert.equal(chessMind(rules).think(at('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), { level: 0 }).move, mv('a1', 'a8')));
test('the gentler levels vary with the seed, Master does not', () => {
  const moves = level => new Set(Array.from({ length: 12 }, (_, seed) => mind.think(at(START), { level, seed, ms: 1 }).move));
  assert.ok(moves(0).size > 3);
  assert.ok(moves(1).size > 1);
  assert.equal(mind.think(at(all[5]), { level: 2, seed: 4 }).move, mind.think(at(all[5]), { level: 2, seed: 4 }).move);
});

// What follows was recorded from the search itself. A change meant to make it play otherwise has to record it anew.
const positions = [...wander(12, 40), ...sparse(300, 8), ...sparse(200, 3, 11, 'NBRQnbrq')];
test('positions are judged, and known by their sums, as recorded', () => {
  assert.equal(sum(positions.map(p => mind.judge(p))), -1688713107);
  assert.equal(
    sum(
      positions.flatMap(p => {
        mind.load(p);
        return mind.state();
      }),
    ),
    264286013,
  );
  assert.equal(mind.state().length, 75);
});

test('the quick board and the rules count the same from all sorts of positions', () => {
  for (const p of positions) assert.equal(mind.count(p, 2), rules.perft(p, 2), rules.fen(p));
});

const ticking = () => {
  let t = 0;
  return chessMind(rules, () => ++t);
};

const found = (text, options) => {
  const r = ticking().think(at(text), options);
  return [rules.san(at(text), r.move), r.score, r.depth, r.count].join(' ');
};

test('the search is the one that was measured: same moves, same scores, same number of positions', () => {
  assert.deepEqual(
    all.map(text => {
      const r = mind.think(at(text), { level: 2, seed: 9 });
      return [rules.san(at(text), r.move), r.score, r.count].join(' ');
    }),
    RECORDED,
  );
  assert.deepEqual(
    SEARCHED.map(([text]) => [text, found(text, { ms: 30 })]),
    SEARCHED,
  );
});

test('the time allowed is looked at in the same places', () => {
  assert.equal(
    sum(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 13].flatMap(ms =>
        [all[5], '8/8/8/4k3/8/8/8/3QK3 w - - 0 1'].flatMap(text => {
          const r = ticking().think(at(text), { ms });
          return [r.move, r.score, r.depth, r.count];
        }),
      ),
    ),
    -1076852075,
  );
});

// The moves of a game, as the positions passed through and the one reached.
const game = (text, moves) => {
  const past = [];
  let p = at(text);
  for (const [a, b] of moves) {
    past.push(p);
    p = rules.after(p, mv(a, b));
  }
  return { p, past };
};

test('a position met before counts as a draw, however far back the last capture was', () => {
  const { p, past } = game('1n2k3/8/8/8/8/8/8/1N1QK3 w - - 0 1', [
    ['b1', 'c3'],
    ['b8', 'c6'],
    ['c3', 'b1'],
  ]);
  const r = ticking().think(p, { level: 2, past });
  assert.equal(sum([r.move, r.score, r.count]), -43835313);
  assert.equal(
    sum(
      [2, 3].map(level => {
        const q = ticking().think(p, { level, past, ms: 8 });
        return q.score * 1e6 + q.count;
      }),
    ),
    533406421,
  );
});

test('a look to a set depth gives the recorded worth, fresh each time', () => {
  const texts = [...SEARCHED.map(([text]) => text), '6k1/8/8/8/8/8/1Q6/K7 w - - 99 80', '6k1/8/8/8/8/8/1Q6/K7 w - - 98 80'];
  assert.equal(sum(texts.flatMap(text => [1, 2, 4].map(depth => mind.look(at(text), depth)))), 1817081031);
});

test('pawns a step from the last row, a saving run of checks, and passing only once running', () => {
  const W = '4k3/8/7P/8/8/p7/8/4K3 w - - 0 1';
  const B = '4k3/8/7P/8/8/p7/8/4K3 b - - 0 1';
  assert.equal(mind.count(at(W), 3), rules.perft(at(W), 3));
  assert.equal(mind.count(at(B), 3), rules.perft(at(B), 3));
  assert.equal(sum([W, B].flatMap(text => [1, 2, 4].map(depth => mind.look(at(text), depth)))), 257322221);
  assert.equal(mind.look(at('4k3/8/7P/8/8/p7/8/4K3 w - - 0 1'), 1), 55);
  assert.equal(found('4k3/8/7P/8/8/p7/8/4K3 w - - 0 1', { ms: 30 }), 'h7 942 8 18358');
  assert.equal(found('4k3/8/7P/8/8/p7/8/4K3 b - - 0 1', { ms: 30 }), 'a2 971 9 34119');
  assert.equal(sum([6, 7].map(depth => mind.look(at('6k1/5p1p/6p1/4Q3/8/8/rr5P/7K w - - 0 1'), depth))), 1493363125);
  assert.equal(found('3r2k1/pp3ppp/2n5/8/8/2N5/PP3PPP/3R2K1 w - - 0 1', { ms: 30 }), 'Rxd8+ 18 7 32501');
});

test('time that runs out during the very first move of a look changes nothing', () => {
  for (let calls = 2; calls < 14; calls++) {
    let t = 0;
    assert.ok(rules.legal(at(all[1])).includes(chessMind(rules, () => (++t < calls ? 0 : 1e9)).think(at(all[1]), { ms: 100 }).move));
  }
});

test('no look is begun once a little over half the time has gone', () => {
  let t = 0;
  assert.equal(chessMind(rules, () => (t++ ? 100 * 0.55 : 0)).think(at(START), { ms: 100 }).depth, 0);
});

test('a look starts with nothing left over from the ones before', () => {
  const fresh = chessMind(rules, frozen);
  assert.equal(sum(wander(6, 30, 8).map(p => fresh.look(p, 5))), 1295815189);
});

test('with two moves it still thinks', () => assert.equal(found('k7/8/8/8/8/8/8/K6r w - - 0 1', { level: 2 }), 'Kb2 -571 4 548'));
test('the book knows openings, all of them legal, and stops when the game leaves it', () => {
  for (const line of mind.BOOK) {
    let p = rules.initial();
    for (const m of line) {
      assert.ok(rules.legal(p).includes(m), rules.fen(p));
      p = rules.after(p, m);
    }
  }
  assert.equal(mind.book([], 0), mv('e2', 'e4'));
  assert.equal(mind.book([], 0.999), mv('g1', 'f3'));
  assert.equal(mind.book([mv('e2', 'e4')], 0.999), mv('d7', 'd5'));
  assert.equal(mind.book([mv('a2', 'a3')], 0.5), -1);
  assert.equal(mind.book(mind.BOOK[0], 0), -1);
  assert.equal(mind.book(mind.BOOK[0].slice(0, -1), 0), mind.BOOK[0].at(-1));
});

const SEARCHED = [
  ['7k/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra7 614 7 24719'],
  ['8/8/8/4k3/8/8/8/3QK3 w - - 0 1', 'Qh5+ 1000 6 15007'],
  ['8/5k2/8/8/2PP4/8/5pp1/2K5 b - - 0 1', 'f1=Q+ 29991 5 41984'],
  ['4k3/8/8/8/8/8/3PP3/4K3 w - - 0 1', 'd4 295 10 20335'],
  ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 'Nd5 26 5 131072'],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 'Rc4 44 7 29004'],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 'Bxa6 47 4 57344'],
  ['kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1', 'Ra6 29997 3 718'],
  ['7k/8/8/8/8/1R6/R7/K7 w - - 0 1', 'Rg2 29997 3 2902'],
  ['6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Rd8# 29999 1 44'],
  ['2kr3r/ppp2ppp/2n5/2b1q3/4n1b1/2N2N2/PPPQBPPP/R1B2RK1 w - - 0 1', 'Nxe5 401 5 48129'],
];
const RECORDED = ['e4 8 6323', 'Bxa6 102 24995', 'Rc4 79 3534', 'c5 -448 7180', 'dxc8=R 608 9325', 'Nd5 50 24462'];
