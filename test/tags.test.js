// What Game Hunter reads from the page: one tag on a line, within the first 16 KB.
import fs from 'node:fs';
import { test, assert } from '../testlib/soft.js';

test('the page says its kind, players and controls near the top', () => {
  const head = fs
    .readFileSync(new URL('../index.html', import.meta.url))
    .subarray(0, 16384)
    .toString('utf8')
    .split('\n');
  for (const line of [
    '<meta name="game-category" content="board">',
    '<meta name="game-players" content="1-2">',
    '<meta name="game-input" content="keyboard mouse gamepad">',
  ])
    assert.ok(head.includes(line), line);
});
