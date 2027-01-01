// The version stands in package.json, and everything else says the same. This file is the same in every game.
import fs from 'node:fs';
import { test, assert } from '../testlib/soft.js';

const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json'));

test('the version is three numbers, and the page carries it', () => {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  assert.equal(/const VERSION = '([^']*)'/.exec(read('index.html'))?.[1], version);
});

test('the list of changes has a place for what comes next, and then this version', () => {
  const heads = [...read('CHANGELOG.md').matchAll(/^## (\S+)(?: \((\d{4}-\d\d-\d\d)\))?$/gm)].map(([, name, day]) => [name, !!day]);
  assert.deepEqual(heads[0], ['Next', false]);
  // Before its first tag a game has nothing but what comes next.
  if (heads.length > 1) assert.deepEqual(heads[1], [version, true]);
  assert.equal(new Set(heads.map(([name]) => name)).size, heads.length);
});
