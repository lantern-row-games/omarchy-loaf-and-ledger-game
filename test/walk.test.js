import { test } from 'node:test';
import assert from 'node:assert/strict';
import { along, approach, lengthOf, wayRound, wayTo } from '../src/walk.js';
import { dice, rules, sq, sum } from '../testlib/helpers.js';

const none = new Array(64).fill(0);
const start = [...rules.initial().b];
const nearest = (way, taken, but) => {
  let near = Infinity;
  for (let d = 0; d <= lengthOf(way); d += 0.05) {
    const p = along(way, d);
    taken.forEach((v, s) => {
      if (v && !but.includes(s)) near = Math.min(near, Math.hypot(p.x - (s % 8), p.y - (s >> 3)));
    });
  }
  return near;
};

test('with nobody in the way one walks straight', () => {
  assert.deepEqual(wayRound(none, sq('a1'), sq('h8')), [
    { x: 0, y: 0 },
    { x: 7, y: 7 },
  ]);
  assert.deepEqual(wayRound(none, sq('e2'), sq('e4')), [
    { x: 4, y: 1 },
    { x: 4, y: 3 },
  ]);
});

test('a knight squeezes out between the others without treading on anyone', () => {
  for (const [a, b] of [
    ['g1', 'f3'],
    ['b1', 'a3'],
    ['g8', 'h6'],
  ]) {
    const way = wayRound(start, sq(a), sq(b));
    assert.deepEqual(
      [way[0], way.at(-1)],
      [
        { x: sq(a) % 8, y: sq(a) >> 3 },
        { x: sq(b) % 8, y: sq(b) >> 3 },
      ],
    );
    assert.ok(nearest(way, start, [sq(a), sq(b)]) > 0.49, `${a} ${b}`);
    assert.ok(lengthOf(way) < 4.2);
  }
});

test('from anywhere to anywhere on a full board there is a way', () => {
  const full = new Array(64).fill(1);
  for (const [a, b] of [
    ['a1', 'h8'],
    ['d4', 'a8'],
    ['h1', 'a1'],
  ])
    assert.ok(nearest(wayRound(full, sq(a), sq(b)), full, [sq(a), sq(b)]) > 0.49);
});

test('a place on the way, and which way one faces there', () => {
  const way = [
    { x: 0, y: 0 },
    { x: 0, y: 2 },
    { x: 1, y: 2 },
  ];
  assert.deepEqual(along(way, 1), { x: 0, y: 1, toward: 0 });
  assert.deepEqual(along(way, 2.5), { x: 0.5, y: 2, toward: Math.PI / 2 });
  assert.deepEqual([along(way, 9).x, along(way, 9).y], [1, 2]);
  assert.equal(lengthOf(way), 3);
  assert.deepEqual(along([{ x: 3, y: 4 }], 1), { x: 3, y: 4, toward: 0 });
});

test('one goes straight at the victim when there is room', () => {
  const up = approach(none, sq('d1'), sq('d7'));
  assert.ok(Math.abs(up.x) < 1e-9 && Math.abs(up.y - 1) < 1e-9);
  const slant = approach(none, sq('a1'), sq('c3'));
  assert.ok(Math.abs(slant.x - slant.y) < 1e-9);
  assert.ok(Math.abs(Math.atan2(approach(none, sq('b1'), sq('c3')).x, approach(none, sq('b1'), sq('c3')).y) - Math.atan2(1, 2)) < 1e-9);
});

test('and looks for a freer side when someone stands there', () => {
  const taken = [...none];
  taken[sq('f2')] = taken[sq('e2')] = 1;
  const spot = d => ({ x: 5 - d.x, y: 2 - d.y });
  const d = approach(taken, sq('g1'), sq('f3'));
  assert.ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9);
  assert.ok(Math.hypot(spot(d).x - 5, spot(d).y - 1) > 0.5);
  const edge = approach(none, sq('h1'), sq('h2'));
  assert.ok(Math.abs(edge.x) < 1e-9);
});

test('the way to a fight ends one square before it', () => {
  for (const [a, b] of [
    ['d1', 'd7'],
    ['e4', 'd5'],
    ['b1', 'c3'],
    ['a1', 'a2'],
  ]) {
    const dir = approach(none, sq(a), sq(b));
    const way = wayTo(none, sq(a), sq(b), dir);
    const last = way.at(-1);
    assert.deepEqual(way[0], { x: sq(a) % 8, y: sq(a) >> 3 });
    assert.ok(Math.abs(Math.hypot(last.x - (sq(b) % 8), last.y - (sq(b) >> 3)) - 1) < 0.02, `${a} ${b}`);
  }
  assert.equal(wayTo(none, sq('a1'), sq('a2'), { x: 0, y: 1 }).length, 1);
});

// Ways and sides over all sorts of crowds, as recorded: a change meant to alter how people walk has to record them anew.
const crowds = () => {
  const luck = dice(3);
  return Array.from({ length: 240 }, (_, i) => {
    const taken = Array.from({ length: 64 }, () => (luck() < [0.1, 0.3, 0.55, 0.9][i % 4] ? 1 : 0));
    const a = (luck() * 64) | 0;
    const b = (a + 1 + ((luck() * 63) | 0)) % 64;
    taken[a] = taken[b] = 1;
    return [taken, a, b];
  });
};

const points = way => way.flatMap(p => [p.x, p.y]);
test('the ways round all sorts of crowds are the recorded ones', () =>
  assert.equal(sum(crowds().flatMap(([taken, a, b]) => points(wayRound(taken, a, b)))), 516647965));
test('the sides to go from, and the ways there, are the recorded ones', () => {
  assert.equal(
    sum(
      crowds().flatMap(([taken, a, b]) => {
        const d = approach(taken, a, b);
        return [d.x, d.y, ...points(wayTo(taken, a, b, d))];
      }),
    ),
    -950400923,
  );
  assert.equal(
    sum(
      Array.from({ length: 64 * 64 }, (_, i) => [i >> 6, i & 63])
        .filter(([a, b]) => a !== b)
        .flatMap(([a, b]) => Object.values(approach(none, a, b))),
    ),
    1266880741,
  );
});

test('with the same room on both sides one goes the first way round', () => {
  const taken = [...none];
  taken[sq('d4')] = 1;
  assert.ok(approach(taken, sq('d1'), sq('d5')).x < 0);
});

test('at a corner of the way one still faces along the stretch just walked, or the next', () =>
  assert.equal(
    along(
      [
        { x: 0, y: 0 },
        { x: 0, y: 2 },
        { x: 1, y: 2 },
      ],
      2,
    ).toward,
    Math.PI / 2,
  ));
