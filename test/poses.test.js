import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLACE, POSES, REST } from '../src/pose-tables.js';
import { bodyAt, mixed, stride, thingAt, thingLine, timeline } from '../src/poses.js';

test('a body moves from pose to pose, carrying its place along', () => {
  const line = timeline(
    [
      [0, 'stand'],
      [1, 'raise', { z: 1, arc: 0.5, ease: 'line' }],
      [2, 'stand', { ra: 50, ease: 'in' }],
      [3, 'stand', { ease: 'out' }],
    ],
    { x: 2 },
  );
  assert.equal(bodyAt(line, -1).ra, REST.ra);
  assert.deepEqual([bodyAt(line, 0.5).z, bodyAt(line, 0.5).y, bodyAt(line, 0.5).x], [0.5, 0.5, 2]);
  assert.equal(bodyAt(line, 1).ra, POSES.raise.ra);
  assert.equal(bodyAt(line, 1.5).ra, 168 + (50 - 168) * 0.25);
  assert.equal(bodyAt(line, 2.5).ra, 50 + (18 - 50) * 0.75);
  assert.equal(bodyAt(line, 9).z, 1);
  assert.equal(
    timeline([
      [0, 'stand'],
      [1, 'stand', { z: 1 }],
    ]).length,
    2,
  );
});

test('shivering can be left out, walking can’t', () => {
  const line = timeline([[0, 'stand', { shiver: 2, gait: 1 }]]);
  const t = 0.3;
  assert.notEqual(bodyAt(line, t).x, 0);
  assert.equal(bodyAt(line, t, true).x, 0);
  assert.notEqual(bodyAt(line, t, true).rl, 0);
  const still = { ...REST, ...PLACE };
  assert.deepEqual(stride({ ...still }, 0, 1), still);
  const left = stride({ ...still }, 1, 0.1);
  const right = stride({ ...still }, 1, 0.35);
  assert.ok(left.rl > 0 && left.ll < 0 && left.lk > 0 && left.rk === 0);
  assert.ok(right.rl < 0 && right.rk > 0);
});

test('between two bodies one turns the short way', () => {
  const a = { ...REST, ...PLACE, yaw: 170 };
  const b = { ...REST, ...PLACE, yaw: -170, x: 2 };
  assert.equal(mixed(a, b, 0.5).yaw, 180);
  assert.equal(mixed(a, b, 0.5).x, 1);
  assert.equal(mixed(b, a, 0.5).yaw, -180);
});

test('a thing isn’t there before its time, nor after', () => {
  const line = thingLine([
    [1, { y: 1, show: 1 }],
    [2, { y: 3, arc: 1, ease: 'line', show: 0 }],
  ]);
  assert.deepEqual(
    [0.5, 1, 1.5, 2].map(t => thingAt(line, t).show),
    [0, 1, 1, 0],
  );
  assert.equal(thingAt(line, 1.5).y, 3);
});

test('gathering speed, losing it, or keeping on', () => {
  const at = ease =>
    bodyAt(
      timeline(
        [
          [0, 'stand'],
          [4, 'stand', { x: 16, ease }],
        ],
        { x: 0 },
      ),
      1,
    ).x;
  assert.deepEqual(['', 'in', 'out', 'line'].map(at), [2.5, 1, 7, 4]);
  const line = timeline([
    [1, 'raise'],
    [2, 'strike'],
  ]);
  assert.equal(bodyAt(line, 0).ra, 168);
  assert.equal(bodyAt(line, 1).ra, 168);
  assert.equal(bodyAt(line, 2).ra, 62);
  assert.equal(
    bodyAt(
      timeline([
        [0, 'stand'],
        [2, 'stand', { arc: 1.5 }],
      ]),
      1,
    ).y,
    1.5,
  );
});

test('shivering and walking, to the number', () => {
  const t = 0.3;
  const still = { ...REST, ...PLACE };
  const s = Math.sin(t * 13);
  const body = bodyAt(timeline([[0, 'stand', { shiver: 2 }]]), t);
  assert.equal(body.x, 0.06 * Math.sin(t * 55));
  assert.equal(body.roll, 3.2 * Math.sin(t * 47));
  const half = stride({ ...still }, 0.5, t);
  const other = stride({ ...still }, 0.5, 0.1);
  const S = Math.sin(1.3);
  assert.deepEqual([half.rl, half.ll, half.rk, half.lk], [16 * s, -16 * s, -13 * s, 0]);
  assert.deepEqual([other.rk, other.lk], [0, 13 * S]);
  assert.deepEqual([half.ra, half.la, half.y, half.roll], [18 - 7 * s, 8 + 10 * s, 0.025 * Math.abs(Math.cos(t * 13)), 1.25 * s]);
});

test('halfway between two bodies, and a thing on its way', () => {
  const a = { ...REST, ...PLACE, x: 1, ra: 30 };
  const b = { ...REST, ...PLACE, x: 3, ra: 50, show: 0 };
  const m = mixed(a, b, 0.25);
  assert.deepEqual([m.x, m.ra, m.yaw, m.show], [1.5, 35, 0, 0]);
  const line = thingLine([
    [1, {}],
    [3, { x: 2, arc: 2, ease: 'line' }],
  ]);
  assert.equal(
    thingAt(
      thingLine([
        [0, { show: 1 }],
        [4, { x: 16 }],
      ]),
      1,
    ).x,
    2.5,
  );
  assert.deepEqual(thingAt(line, 2), { x: 1, y: 2, z: 0, yaw: 0, lean: 0, roll: 0, size: 1, wide: 1, tall: 1, show: 0 });
});
