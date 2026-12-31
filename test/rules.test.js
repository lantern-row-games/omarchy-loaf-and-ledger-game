import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERFT, START, mv, rules, sq } from '../testlib/helpers.js';

const at = rules.position;
const sans = p => rules.legal(p).map(m => rules.san(p, m));
const end = (text, repeats = 1) => {
  const p = at(text);
  return rules.adjudicate(p, rules.legal(p), repeats);
};

for (const [name, [text, counts]] of Object.entries(PERFT))
  test(`as many positions as published: ${name}`, () => {
    assert.deepEqual(
      [0, 1, 2, 3].map(depth => rules.perft(at(text), depth)),
      [1, ...counts.slice(0, 3)],
    );
  });
test('a position reads and writes as FEN', () => {
  for (const [text] of Object.values(PERFT)) assert.equal(rules.fen(at(text)), text);
  assert.equal(rules.fen(rules.initial()), START);
  assert.deepEqual([...at(START).id], [...rules.initial().id]);
  assert.equal(rules.fen(at('4k3/8/8/8/3Pp3/8/8/4K3 b - d3')), '4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1');
});

test('moves are written the usual way, with just enough to tell them apart', () => {
  const first = rules.initial();
  assert.deepEqual(
    [mv('e2', 'e4'), mv('g1', 'f3')].map(m => rules.san(first, m)),
    ['e4', 'Nf3'],
  );
  assert.ok(['O-O', 'O-O-O', 'Bxa6', 'gxh3'].every(s => sans(at(PERFT['castling and pins (Kiwipete)'][0])).includes(s)));
  const rooks = sans(at('4k3/8/8/R7/8/8/8/R4K1R w - - 0 1'));
  assert.ok(['R1a3', 'R5a3', 'Rhh5', 'Rah5'].filter(s => rooks.includes(s)).length >= 2);
  const queens = sans(at('7k/8/8/8/Q6Q/8/8/K6Q w - - 0 1'));
  assert.ok(
    queens.some(s => s.startsWith('Qh4')),
    queens.join(' '),
  );
  assert.ok(sans(at('3r3k/2P5/8/8/8/8/8/K7 w - - 0 1')).includes('cxd8=Q+'));
  assert.ok(sans(at('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')).includes('Ra8#'));
  assert.ok(sans(at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')).includes('exd6'));
});

test('taking in passing removes the pawn that was passed', () => {
  for (const [text, m, gone] of [
    ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', mv('e5', 'd6'), 'd5'],
    ['4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1', mv('e4', 'd3'), 'd4'],
  ]) {
    const p = rules.after(at(text), m);
    assert.equal(p.b[sq(gone)], 0);
    assert.equal(p.id[sq(gone)], -1);
    assert.equal(p.halfmove, 0);
  }
  assert.equal(rules.after({ ...at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), id: null }, mv('e5', 'd6')).id, null);
});

test('a repeated position is the same one only if the same could be done in it', () => {
  assert.ok(rules.key(at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')).endsWith('d6'));
  assert.ok(rules.key(at('4k3/8/8/3p4/8/8/8/4K3 w - d6 0 1')).endsWith('- -'));
});

test('how a game ends', () => {
  assert.equal(end(START), '');
  assert.equal(end(START, 3), 'repetition');
  assert.equal(end('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'), 'white-wins');
  assert.equal(end('6k1/8/8/8/8/8/5PPP/r5K1 w - - 0 1'), 'black-wins');
  assert.equal(end('k7/2Q5/8/8/8/8/8/K7 b - - 0 1'), 'stalemate');
  assert.equal(end('4k3/8/8/8/8/8/4P3/4K3 w - - 100 90'), 'fifty-moves');
  for (const text of ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', '4k3/8/8/8/8/8/8/4KN2 w - - 0 1', '4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1'])
    assert.equal(end(text), 'material', text);
  for (const text of ['4kb2/8/8/8/8/8/8/4KB2 w - - 0 1', '4kn2/8/8/8/8/8/8/4KN2 w - - 0 1', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'])
    assert.equal(end(text), '', text);
});

test('without a king on the board, that side counts as in check', () =>
  assert.equal(rules.check(at('8/8/8/8/8/8/8/4K3 w - - 0 1'), false), true));
// The position after some moves, as FEN.
const then = (text, ...moves) => rules.fen(moves.reduce((p, [a, b]) => rules.after(p, mv(a, b)), at(text)));
test('the right to castle goes with a king or a rook that moves, or a rook that is taken', () => {
  const rights = (turn, a, b) => then(`r3k2r/8/8/8/8/8/8/R3K2R ${turn} KQkq - 0 1`, [a, b]).split(' ')[2];
  assert.deepEqual(
    [
      ['e1', 'e2'],
      ['a1', 'b1'],
      ['h1', 'g1'],
      ['a1', 'a8'],
      ['h1', 'h8'],
    ].map(([a, b]) => rights('w', a, b)),
    ['kq', 'Kkq', 'Qkq', 'Kk', 'Qq'],
  );
  assert.deepEqual(
    [
      ['e8', 'e7'],
      ['a8', 'b8'],
      ['h8', 'g8'],
      ['a8', 'a1'],
      ['h8', 'h1'],
    ].map(([a, b]) => rights('b', a, b)),
    ['KQ', 'KQk', 'KQq', 'Kk', 'Qq'],
  );
  assert.equal(then('4k3/8/8/8/8/8/8/R3K2R w K - 0 1', ['a1', 'a2']), '4k3/8/8/8/8/8/R7/4K2R b K - 1 1');
});

test('a move leaves behind the clocks, the passed square and the pieces as they should be', () => {
  assert.equal(then('4k3/8/8/8/8/8/4P3/R3K3 w - - 7 20', ['a1', 'a3']), '4k3/8/8/8/8/R7/4P3/4K3 b - - 8 20');
  assert.equal(then('4k3/8/8/8/8/8/4P3/4K3 w - - 7 20', ['e2', 'e3']), '4k3/8/8/8/8/4P3/8/4K3 b - - 0 20');
  assert.equal(then('4k3/8/8/8/8/8/4P3/4K3 w - - 7 20', ['e2', 'e4']), '4k3/8/8/8/4P3/8/8/4K3 b - e3 0 20');
  assert.equal(then('r3k3/8/8/8/8/8/8/R3K3 b - - 7 20', ['a8', 'a1']), '4k3/8/8/8/8/8/8/r3K3 w - - 0 21');
  assert.equal(then('4k3/8/8/3pN3/8/8/8/4K3 w - d6 0 1', ['e5', 'd7']), '4k3/3N4/8/3p4/8/8/8/4K3 b - - 1 1');
  assert.equal(then('4k3/8/8/2KpN3/8/8/8/8 w - d6 0 1', ['c5', 'd6']), '4k3/8/3K4/3pN3/8/8/8/8 b - - 1 1');
  assert.equal(then('4k3/8/3p4/4P3/3P4/8/8/4K3 w - - 0 1', ['e5', 'd6']), '4k3/8/3P4/8/3P4/8/8/4K3 b - - 0 1');
});

test('each piece keeps its number as it moves', () => {
  const p = at('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  const q = rules.after(p, mv('e1', 'g1'));
  assert.deepEqual(
    ['e1', 'h1', 'g1', 'f1', 'a1'].map(s => q.id[sq(s)]),
    [-1, -1, p.id[sq('e1')], p.id[sq('h1')], p.id[sq('a1')]],
  );
});

test('a king is attacked from next door, and nothing reaches round the edge of the board', () => {
  assert.equal(rules.attacked(at('4k3/8/8/8/8/8/4K3/8 w - - 0 1'), sq('d3'), true), true);
  assert.equal(rules.attacked(at('4k3/8/8/8/8/7P/8/4K3 w - - 0 1'), sq('a5'), true), false);
  assert.equal(rules.attacked(at('4k3/8/8/8/P7/8/8/4K3 w - - 0 1'), sq('h4'), true), false);
});

test('a king is never taken', () => assert.ok(!rules.legal(at('4k3/8/8/8/8/8/8/4RK2 w - - 0 1')).includes(mv('e1', 'e8'))));
test('a passed square with no pawn able to take on it is forgotten', () => {
  for (const [text, ep] of [
    ['4k3/8/8/3p4/8/8/7P/4K3 w - d6 0 1', '-'],
    ['4k3/8/2K5/3p4/8/8/8/8 w - d6 0 1', '-'],
    ['4k3/8/8/2Pp4/8/8/8/4K3 w - d6 0 1', 'd6'],
  ])
    assert.equal(rules.key(at(text)).split(' ')[3], ep, text);
});

test('who has too little left to win', () => {
  for (const text of ['4k3/8/8/8/8/8/8/R3K3 w - - 0 1', '4k3/8/8/8/8/8/8/3QK3 w - - 0 1', '2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1'])
    assert.equal(end(text), '', text);
});

test('the whole of a move as written', () => {
  const written = (text, a, b) => rules.san(at(text), mv(a, b));
  const three = '1k6/8/8/8/Q6Q/8/8/K6Q w - - 0 1';
  assert.deepEqual(
    ['a4', 'h4', 'h1'].map(a => written(three, a, 'e4')),
    ['Qae4', 'Qh4e4', 'Q1e4'],
  );
  assert.equal(written('4k3/8/8/R7/8/8/8/R5K1 w - - 0 1', 'a1', 'a3'), 'R1a3');
  assert.equal(written('4k3/8/8/8/8/8/6K1/R6R w - - 0 1', 'a1', 'c1'), 'Rac1');
  const open = '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1';
  assert.deepEqual(
    [
      ['e1', 'g1'],
      ['e1', 'c1'],
      ['e1', 'e2'],
      ['a1', 'a3'],
      ['a1', 'c1'],
    ].map(([a, b]) => written(open, a, b)),
    ['O-O', 'O-O-O', 'Ke2', 'Ra3', 'Rc1'],
  );
  assert.equal(written('4k3/8/8/3pN3/8/8/8/4K3 w - d6 0 1', 'e5', 'd7'), 'Nd7');
  assert.equal(written('7k/8/8/3p4/1N6/8/8/4K3 w - d6 0 1', 'b4', 'd6'), 'Nd6');
});
