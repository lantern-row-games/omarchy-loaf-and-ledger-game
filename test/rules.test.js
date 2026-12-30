import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERFT, START, mv, rules, sq } from '../testlib/helpers.js';

const at = rules.position, sans = p => rules.legal(p).map(m => rules.san(p, m)), end = (text, repeats = 1) => { const p = at(text); return rules.adjudicate(p, rules.legal(p), repeats); };

for (const [name, [text, counts]] of Object.entries(PERFT)) test(`as many positions as published: ${name}`, () => {
  assert.deepEqual([0, 1, 2, 3].map(depth => rules.perft(at(text), depth)), [1, ...counts.slice(0, 3)]);
});
test('a position reads and writes as FEN', () => {
  for (const [text] of Object.values(PERFT)) assert.equal(rules.fen(at(text)), text);
  assert.equal(rules.fen(rules.initial()), START);
  assert.deepEqual([...at(START).id], [...rules.initial().id]);
  assert.equal(rules.fen(at('4k3/8/8/8/3Pp3/8/8/4K3 b - d3')), '4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1');
});
test('moves are written the usual way, with just enough to tell them apart', () => {
  const first = rules.initial(); assert.deepEqual([mv('e2', 'e4'), mv('g1', 'f3')].map(m => rules.san(first, m)), ['e4', 'Nf3']);
  assert.ok(['O-O', 'O-O-O', 'Bxa6', 'gxh3'].every(s => sans(at(PERFT['castling and pins (Kiwipete)'][0])).includes(s)));
  const rooks = sans(at('4k3/8/8/R7/8/8/8/R4K1R w - - 0 1')); assert.ok(['R1a3', 'R5a3', 'Rhh5', 'Rah5'].filter(s => rooks.includes(s)).length >= 2);
  const queens = sans(at('7k/8/8/8/Q6Q/8/8/K6Q w - - 0 1')); assert.ok(queens.some(s => s.startsWith('Qh4')), queens.join(' '));
  assert.ok(sans(at('3r3k/2P5/8/8/8/8/8/K7 w - - 0 1')).includes('cxd8=Q+')); assert.ok(sans(at('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')).includes('Ra8#'));
  assert.ok(sans(at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')).includes('exd6'));
});
test('taking in passing removes the pawn that was passed', () => {
  for (const [text, m, gone] of [['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', mv('e5', 'd6'), 'd5'], ['4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1', mv('e4', 'd3'), 'd4']]) { const p = rules.after(at(text), m); assert.equal(p.b[sq(gone)], 0); assert.equal(p.id[sq(gone)], -1); assert.equal(p.halfmove, 0); }
  assert.equal(rules.after({ ...at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), id: null }, mv('e5', 'd6')).id, null);
});
test('a repeated position is the same one only if the same could be done in it', () => {
  assert.ok(rules.key(at('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1')).endsWith('d6')); assert.ok(rules.key(at('4k3/8/8/3p4/8/8/8/4K3 w - d6 0 1')).endsWith('- -'));
});
test('how a game ends', () => {
  assert.equal(end(START), ''); assert.equal(end(START, 3), 'repetition');
  assert.equal(end('R5k1/5ppp/8/8/8/8/8/6K1 b - - 0 1'), 'white-wins'); assert.equal(end('6k1/8/8/8/8/8/5PPP/r5K1 w - - 0 1'), 'black-wins');
  assert.equal(end('k7/2Q5/8/8/8/8/8/K7 b - - 0 1'), 'stalemate'); assert.equal(end('4k3/8/8/8/8/8/4P3/4K3 w - - 100 90'), 'fifty-moves');
  for (const text of ['4k3/8/8/8/8/8/8/4K3 w - - 0 1', '4k3/8/8/8/8/8/8/4KN2 w - - 0 1', '4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1']) assert.equal(end(text), 'material', text);
  for (const text of ['4kb2/8/8/8/8/8/8/4KB2 w - - 0 1', '4kn2/8/8/8/8/8/8/4KN2 w - - 0 1', '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1']) assert.equal(end(text), '', text);
});
test('without a king on the board, that side counts as in check', () => assert.equal(rules.check(at('8/8/8/8/8/8/8/4K3 w - - 0 1'), false), true));
