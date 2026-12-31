import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PLACE, POSES, REST } from '../src/pose-tables.js';
import { KINDS, allScenes, cuesIn, lengthFor, sceneAt, sceneFor, startOf } from '../src/scenes.js';

const read = name => fs.readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
const close = (a, b) => Math.abs(a - b) < 1e-9;
const pairs = [1, 2, 3, 4, 5, 6].flatMap(a => [1, 2, 3, 4, 5].map(v => [a, v]));

test('every pairing has a scene of its own', () => {
  const names = pairs.map(([a, v]) => sceneFor(a, v).name);
  assert.equal(new Set(names).size, 30);
  assert.equal(allScenes().length, 30);
});

for (const [a, v] of pairs) {
  const scene = sceneFor(a, v);
  const name = `${KINDS[a]} takes ${KINDS[v]}`;
  test(`${name}: it starts one square apart and ends with the victim gone and the attacker on the square`, () => {
    for (const army of [0, 1]) {
      const first = sceneAt(scene, 0, army);
      const last = sceneAt(scene, scene.end, army);
      assert.deepEqual(
        [first.a.x, first.a.z, first.a.yaw, first.a.show, first.v.x, first.v.z, first.v.yaw, first.v.show],
        [0, -1, 0, 1, 0, 0, 180, 1],
      );
      assert.ok(first.things.every(t => !t.show));
      assert.equal(last.v.show, 0);
      assert.equal(last.a.show, 1);
      assert.ok(close(last.a.x, 0) && close(last.a.z, 0) && close(last.a.y, 0) && close(last.a.yaw % 360, 0));
      assert.ok(last.things.every(t => !t.show));
      for (const key of Object.keys(REST)) assert.ok(close(last.a[key], REST[key]), key);
    }
    assert.ok(scene.end >= 3 && scene.end <= 6, `it lasts ${scene.end} seconds`);
  });
  test(`${name}: nothing jumps, nobody sinks before the blow, and the blow comes with a sound`, () => {
    for (const line of [scene.a, scene.v, ...scene.things.map(t => t.line)])
      line.forEach((f, i) => assert.ok(!i || f.t >= line[i - 1].t, `${f.t} after ${line[i - 1]?.t}`));
    let before = sceneAt(scene, 0, 0, true);
    for (let t = 1 / 60; t < scene.end; t += 1 / 60) {
      const now = sceneAt(scene, t, 0, true);
      for (const who of ['a', 'v'])
        if (now[who].show) {
          const d = Math.hypot(now[who].x - before[who].x, now[who].y - before[who].y, now[who].z - before[who].z);
          assert.ok(d < 0.75, `${who} jumps ${d.toFixed(2)} at ${t.toFixed(2)}`);
          assert.ok(Math.abs(now[who].x) < 9 && now[who].z < 10 && now[who].z > -2.6);
        }
      assert.ok(now.a.y > -0.01);
      before = now;
    }
    assert.ok(scene.cues.some(([t]) => Math.abs(t - scene.hit) < 0.6));
    for (const [t, sound] of scene.cues) {
      assert.ok(t > 0 && t < scene.end);
      assert.match(read('stage.js'), new RegExp(`\\b${sound}: \\(\\) =>`));
    }
  });
  test(`${name}: the short version keeps the blow and the end`, () => {
    const from = startOf(scene, true);
    assert.ok(from >= 0 && from < scene.hit);
    assert.ok(close(from + lengthFor(scene, true) * 1.5, scene.end));
    assert.ok(lengthFor(scene, true) < 3.1);
    assert.equal(startOf(scene, false), 0);
    assert.equal(lengthFor(scene, false), scene.end);
  });
  test(`${name}: every thing in it can be drawn, and it has a caption`, () => {
    for (const { what } of scene.things) for (const one of what) assert.match(read('cast.js'), new RegExp(`\\b${one}: \\(`));
    assert.equal(read('words.js').split(` f_${scene.name}: '`).length - 1, 6);
  });
}

test('the two armies fight with things of their own', () => {
  const things = army => sceneAt(sceneFor(5, 4), 2, army).things.map(t => t.what);
  assert.deepEqual(
    [things(0), things(1)],
    [
      ['shade', 'sack'],
      ['shade', 'stamp'],
    ],
  );
  assert.deepEqual(sceneAt(sceneFor(5, 4), 2).things, sceneAt(sceneFor(5, 4), 2, 0).things);
});

test('every pose uses joints that exist', () => {
  for (const [name, pose] of Object.entries(POSES)) for (const joint of Object.keys(pose)) assert.ok(joint in REST, `${name} ${joint}`);
});

test('cues are given once each, in order', () => {
  const scene = sceneFor(1, 1);
  const got = [];
  for (let t = 0; t < scene.end; t += 0.05) got.push(...cuesIn(scene, t, t + 0.05));
  assert.deepEqual(got, scene.cues);
});
