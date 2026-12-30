import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chessMind } from '../src/mind.js';
import { PERFT, START, mv, rules } from '../testlib/helpers.js';

const at = rules.position, frozen = () => 0, mind = chessMind(rules, frozen), best = (text, options) => { const p = at(text), r = mind.think(p, options); return rules.san(p, r.move); };
const all = Object.values(PERFT).map(([text]) => text), flip = text => { const p = at(text), q = { ...p, b: new Int8Array(64), id: null, white: !p.white, castle: p.castle >> 2 | (p.castle & 3) << 2, ep: p.ep < 0 ? -1 : p.ep ^ 56 }; p.b.forEach((v, s) => { if (v) q.b[s ^ 56] = v ^ 8; }); return q; };

for (const [name, [text, counts]] of Object.entries(PERFT)) test(`the quick board counts as many positions as published: ${name}`, () => {
  const deep = counts.filter(n => n < 500000); assert.deepEqual(deep.map((_, i) => mind.count(at(text), i + 1)), deep);
});
test('a move taken back leaves no trace, and the sums kept along the way are those of the position itself', () => {
  for (const text of all) for (const m of rules.legal(at(text))) {
    const p = at(text); mind.load(p); const before = mind.state(); mind.make(m); const made = mind.state(); mind.takeBack(); assert.deepEqual(mind.state(), before); mind.load(rules.after(p, m)); assert.deepEqual(made, mind.state(), `${text} ${rules.san(p, m)}`);
  }
});
test('a position is worth as much to one side as its reflection is to the other', () => {
  for (const text of [...all, '8/5k2/8/8/2P5/8/8/R3K3 w - - 0 1', '4k3/8/8/8/8/8/8/R3K2R b - - 0 1', '4k3/8/3b4/8/8/8/5B2/4K3 w - - 0 1', '6k1/8/8/3P4/8/3P4/6PP/5RKR w - - 0 1', '3r2k1/3p4/8/8/8/8/8/R3K1B1 w - - 0 1']) assert.equal(mind.judge(at(text)), mind.judge(flip(text)), text);
});
test('more is worth more', () => {
  const worth = text => mind.judge(at(text)); assert.ok(worth('4k3/pppp4/8/8/8/8/PPPP4/3QK3 w - - 0 1') > 800); assert.ok(worth('4k3/pppp4/8/8/8/8/PPPP4/3QK3 b - - 0 1') < -800);
  assert.ok(worth('4k3/8/3P4/8/8/8/8/4K3 w - - 0 1') > worth('4k3/8/8/8/8/3P4/8/4K3 w - - 0 1'), 'a pawn nearer its goal'); assert.equal(worth('4kn2/8/8/8/8/8/8/4KB2 w - - 0 1'), 0);
  assert.ok(worth('7k/8/8/8/8/8/8/R3K3 w - - 0 1') > worth('8/8/8/4k3/8/8/8/R3K3 w - - 0 1'), 'a bare king in the corner is nearly caught');
});
test('it sees mates, and prefers the quicker', () => {
  assert.equal(best('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), 'Ra8#'); assert.equal(best('7k/8/8/8/8/1q6/2r5/K7 b - - 0 1', { level: 2 }).at(-1), '#');
  const two = mind.think(at('7k/8/8/8/8/1R6/R7/K7 w - - 0 1')); assert.equal(two.score, 30000 - 3); assert.ok(two.depth >= 3);
  assert.equal(mind.look(at('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'), 2), -30000); assert.equal(mind.look(at('k7/2Q5/8/8/8/8/8/K7 b - - 0 1'), 2), 0);
});
test('a plain search, slow and simple, finds the same as the clever one', () => {
  // Shortcuts may make it see a mate two half-moves later, not miss it.
  const plain = (p, depth) => { const list = rules.legal(p); if (!list.length) return rules.check(p, p.white) ? -1 : 0; return depth ? Math.max(...list.map(m => -plain(rules.after(p, m), depth - 1))) : 0; };
  for (const [text, depth] of [['7k/8/8/8/8/1R6/R7/K7 w - - 0 1', 3], ['kbK5/pp6/1P6/8/8/8/8/R7 w - - 0 1', 3], ['7k/5K2/8/6Q1/8/8/8/8 w - - 0 1', 1]]) assert.equal(plain(at(text), depth) > 0, mind.look(at(text), depth + 2) > 29000, text);
});
test('it takes what is free, not what is guarded', () => {
  for (const level of [1, 2]) { assert.equal(best('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1', { level }), 'exd5'); assert.notEqual(best('4k3/2p5/3p4/8/8/8/3Q4/4K3 w - - 0 1', { level }), 'Qxd6'); }
});
test('it would rather draw by repetition than lose, and not when it is winning', () => {
  const p = at('6k1/5ppp/8/8/8/8/q4PPP/3Q2K1 w - - 6 40'), back = at('6k1/5ppp/8/8/8/8/q4PPP/3Q2K1 w - - 2 38'); assert.notEqual(mind.think(p, { level: 2, past: [back, p, p, p] }).move, -1);
  const q = at('7k/8/8/8/8/8/1R6/K7 w - - 4 9'), seen = rules.after(q, mv('b2', 'b3')); const r = mind.think({ ...q, halfmove: 8 }, { level: 2, past: [seen, seen, seen, seen, q, seen, q, seen] }); assert.notEqual(r.move, mv('b2', 'b3'));
  assert.equal(mind.look({ ...at('7k/8/8/8/8/8/1R6/K7 w - - 0 9'), halfmove: 100 }, 2), 0);
});
test('with one move there is nothing to think about, and with none nothing to play', () => {
  assert.deepEqual(mind.think(at('7k/8/8/8/8/8/5q2/7K w - - 0 1').white ? at('k7/8/8/8/8/8/6q1/7K w - - 0 1') : null), { move: mv('h1', 'g2'), depth: 0, score: 0, count: 0 }); assert.equal(mind.think(at('k7/2Q5/8/8/8/8/8/K7 b - - 0 1')).move, -1);
});
test('it stops when its time is up, with the best move so far', () => {
  let t = 0; const hurried = chessMind(rules, () => (t += 4)), p = at(all[1]), r = hurried.think(p, { ms: 60 }); assert.ok(rules.legal(p).includes(r.move)); assert.ok(r.depth >= 1 && r.depth < 9);
  // Cut short in the middle of a look, at any point of it.
  for (let ms = 16; ms < 60; ms += 8) for (const text of all) { t = 0; assert.ok(rules.legal(at(text)).includes(hurried.think(at(text), { ms }).move)); }
  t = 0; const one = hurried.think(p, { ms: 1 }); assert.ok(rules.legal(p).includes(one.move));
});
test('left to itself it reads the time from the computer', () => assert.equal(chessMind(rules).think(at('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'), { level: 0 }).move, mv('a1', 'a8')));
test('the gentler levels vary with the seed, Master does not', () => {
  const moves = level => new Set(Array.from({ length: 12 }, (_, seed) => mind.think(at(START), { level, seed, ms: 1 }).move)); assert.ok(moves(0).size > 3); assert.ok(moves(1).size > 1);
  assert.equal(mind.think(at(all[5]), { level: 2, seed: 4 }).move, mind.think(at(all[5]), { level: 2, seed: 4 }).move);
});
test('the search is the one that was measured: same moves, same scores, same number of positions', () => {
  const seen = all.map(text => { const r = mind.think(at(text), { level: 2, seed: 9 }); return [rules.san(at(text), r.move), r.score, r.count].join(' '); });
  assert.deepEqual(seen, RECORDED);
});
test('the book knows openings, all of them legal, and stops when the game leaves it', () => {
  for (const line of mind.BOOK) { let p = rules.initial(); for (const m of line) { assert.ok(rules.legal(p).includes(m), rules.fen(p)); p = rules.after(p, m); } }
  assert.equal(mind.book([], 0), mv('e2', 'e4')); assert.equal(mind.book([], 0.999), mv('g1', 'f3')); assert.equal(mind.book([mv('e2', 'e4')], 0.999), mv('d7', 'd5')); assert.equal(mind.book([mv('a2', 'a3')], 0.5), -1);
});
const RECORDED = ['e4 8 6323', 'Bxa6 102 24995', 'Rc4 79 3534', 'c5 -448 7180', 'dxc8=R 608 9325', 'Nd5 50 24462'];
