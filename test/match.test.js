import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chessMatch } from '../src/match.js';
import { mv, rules } from '../testlib/helpers.js';

const match = chessMatch(rules), played = (moves, options) => { const g = match.begin(options); for (const m of moves) match.play(g, m); return g; };
const FOOL = [mv('f2', 'f3'), mv('e7', 'e5'), mv('g2', 'g4'), mv('d8', 'h4')], from = text => { const g = match.begin({ clock: 300 }); g.p = rules.position(text); g.moves = rules.legal(g.p); return g; };

test('a new game takes only choices it knows', () => {
  const g = match.begin({ two: 1, level: 9, me: 1, clock: 7 }); assert.deepEqual([g.two, g.level, g.me, g.clock], [1, 1, 1, 0]); const h = match.begin({ level: 3, clock: 600 }); assert.deepEqual([h.two, h.level, h.me, h.clock, h.time], [0, 3, 0, 600, [600, 600]]); assert.equal(match.begin().level, 1);
});
test('whose turn it is, and whether that is the player', () => {
  const g = match.begin({ me: 0 }); assert.deepEqual([match.turn(g), match.mine(g)], [0, true]); match.play(g, mv('e2', 'e4')); assert.deepEqual([match.turn(g), match.mine(g)], [1, false]); assert.equal(match.mine(played([mv('e2', 'e4')], { two: 1 })), true);
});
test('a move says what it means', () => {
  const means = (text, m) => match.meaning(rules.position(text), m);
  assert.deepEqual(means('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', mv('e5', 'd6')), { from: 36, to: 43, kind: 1, side: 0, victim: { kind: 1, at: 35 }, passing: true, castles: null, promotion: 0 });
  assert.deepEqual(means('4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1', mv('e4', 'd3')).victim, { kind: 1, at: 27 }); assert.equal(means('4k3/8/8/4P3/8/8/8/4K3 w - e6 0 1', mv('e5', 'e6')).passing, false);
  assert.deepEqual(means('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', mv('e1', 'g1')).castles, { from: 7, to: 5 }); assert.deepEqual(means('r3k2r/8/8/8/8/8/8/4K3 b kq - 0 1', mv('e8', 'c8')).castles, { from: 56, to: 59 });
  const taking = means('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1', mv('a7', 'b8', 5)); assert.deepEqual([taking.promotion, taking.victim, taking.castles], [5, { kind: 2, at: 57 }, null]);
});
test('mate ends the game, and says who won', () => { const g = played(FOOL.slice(0, 3)); assert.equal(match.verdict(g), null); match.play(g, FOOL[3]); assert.deepEqual(match.verdict(g), { winner: 1, why: 'mate' }); });
test('coming back to the same position three times is a draw', () => {
  const round = [mv('g1', 'f3'), mv('g8', 'f6'), mv('f3', 'g1'), mv('f6', 'g8')]; assert.equal(match.verdict(played(round)), null); assert.deepEqual(match.verdict(played([...round, ...round])), { winner: null, why: 'repetition' });
});
test('those who are taken are remembered by side', () => { const g = played([mv('e2', 'e4'), mv('d7', 'd5'), mv('e4', 'd5'), mv('d8', 'd5')]); assert.deepEqual(g.gone, [[1], [1]]); });
test('the clock runs for whoever is to move, and running out loses', () => {
  const g = match.begin({ clock: 300 }); assert.equal(match.pass(g, 10), false); assert.deepEqual(g.time, [290, 300]); match.play(g, mv('e2', 'e4')); match.pass(g, 5); assert.deepEqual(g.time, [290, 295]);
  assert.equal(match.verdict(g), null); assert.equal(match.pass(g, 400), true); assert.equal(match.pass(g, 1), false); assert.deepEqual(match.verdict(g), { winner: 0, why: 'time' }); const free = match.begin(); assert.equal(match.pass(free, 1e6), false); assert.equal(match.verdict(free), null);
});
test('running out against a bare king is only a draw', () => {
  const g = from('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'); g.time[0] = 0; assert.deepEqual(match.verdict(g), { winner: null, why: 'time-draw' }); const h = from('4k3/8/8/8/8/8/4P3/4K3 b - - 0 1'); h.time[1] = 0; assert.deepEqual(match.verdict(h), { winner: 0, why: 'time' });
});
test('taking back goes to the player’s own turn, and gives the time back', () => {
  const g = match.begin({ clock: 300 }); match.pass(g, 20); match.play(g, FOOL[0]); match.pass(g, 30); match.play(g, FOOL[1]); assert.equal(match.undo(g), 2); assert.deepEqual([g.list, g.time, g.times], [[], [280, 300], []]); assert.equal(match.undo(g), 0);
  const thinking = played(FOOL.slice(0, 3)); assert.equal(match.undo(thinking), 1); assert.equal(thinking.list.length, 2); const two = played(FOOL.slice(0, 2), { two: 1 }); assert.equal(match.undo(two), 1); assert.deepEqual(two.list, FOOL.slice(0, 1));
  const dark = played(FOOL.slice(0, 1), { me: 1 }); assert.equal(match.undo(dark), 0); assert.equal(dark.list.length, 1);
});
test('a saved game comes back as it was, and a damaged one doesn’t', () => {
  const g = played(FOOL.slice(0, 2), { clock: 600, level: 2 }); g.time = [500, 400]; const kept = JSON.parse(JSON.stringify(match.save(g))), back = match.restore(kept); assert.equal(rules.fen(back.p), rules.fen(g.p)); assert.deepEqual([back.time, back.level, back.list], [[500, 400], 2, g.list]);
  assert.ok(match.restore({ list: FOOL.slice(0, 1) })); for (const bad of [null, {}, { list: [] }, { list: [1] }, { ...kept, time: undefined }, { ...kept, time: [500] }, { ...kept, time: [0, 5] }, { ...kept, time: [5, 601] }]) assert.equal(match.restore(bad), null);
});
