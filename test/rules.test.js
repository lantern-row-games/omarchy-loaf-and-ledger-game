import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECONDS, SIZE, begin, move, pass } from '../src/rules.js';

const first = () => 0, last = n => n - 1;
test('a round starts in the middle, with a gem somewhere else', () => {
  assert.deepEqual(begin(first), { at: { x: 3, y: 3 }, gem: { x: 0, y: 0 }, score: 0, left: SECONDS });
  assert.deepEqual(begin(last).gem, { x: 6, y: 6 });
  const spots = Array.from({ length: SIZE * SIZE - 1 }, (_, i) => begin(n => { assert.equal(n, SIZE * SIZE - 1); return i; }).gem);
  assert.equal(spots.some(s => s.x === 3 && s.y === 3), false);
});
test('the hero moves one square, and stops at every edge', () => {
  for (const [dx, dy, end] of [[1, 0, { x: 6, y: 3 }], [-1, 0, { x: 0, y: 3 }], [0, 1, { x: 3, y: 6 }], [0, -1, { x: 3, y: 0 }]]) {
    const g = begin(first);
    assert.deepEqual([1, 2, 3, 4].map(() => move(g, dx, dy, first)), ['step', 'step', 'step', 'wall']);
    assert.deepEqual([g.at, g.score], [end, 0]);
  }
});
test('reaching a gem scores, and brings another', () => {
  const g = begin(first);
  for (const [dx, dy] of [[-1, 0], [-1, 0], [-1, 0], [0, -1], [0, -1]]) assert.equal(move(g, dx, dy, first), 'step');
  assert.equal(move(g, 0, -1, last), 'gem');
  assert.deepEqual([g.score, g.gem], [1, { x: 6, y: 6 }]);
});
test('time runs out once', () => {
  const g = begin(first);
  assert.equal(pass(g, SECONDS - 1), false);
  assert.equal(g.left, 1);
  assert.equal(pass(g, 5), true);
  assert.equal(g.left, 0);
});
