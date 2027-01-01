// The checks that don't stop a test. They are tried in a run of their own, since here they must fail.
// This file is the same in every game, and uses the plain checks, so that it doesn't lean on what it tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const helper = pathToFileURL(path.join(import.meta.dirname, '../testlib/soft.js')).href;

// Runs some tests in a folder of their own: how it ended, what it said, and the line per test.
function tried(body, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soft-'));
  const counts = path.join(dir, 'counts');
  const clean = { ...process.env, SOFT: '', ...env, CHECKS: counts };
  delete clean.NODE_TEST_CONTEXT;
  delete clean.NODE_V8_COVERAGE;
  try {
    fs.writeFileSync(path.join(dir, 'a.test.mjs'), `import { test, assert } from '${helper}';\n${body}`);
    const { status, stdout } = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(dir, 'a.test.mjs')], {
      encoding: 'utf8',
      env: clean,
    });
    const lines = fs.existsSync(counts) ? fs.readFileSync(counts, 'utf8').trim().split('\n') : [];
    return { failed: status !== 0, said: stdout, lines };
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}

test('every check runs, and all that failed are told with their places', () => {
  const { failed, said, lines } = tried(`test('three', () => {
  assert.equal(1, 2, 'first');
  assert.ok(true);
  assert.deepEqual([1], [1]);
  assert(false, 'second');
  assert.match('a', /b/, 'third');
  });
test('fine', () => assert.equal(1, 1));`);
  assert.ok(failed);
  assert.deepEqual(lines, ['5\t3\tthree', '1\t0\tfine']);
  for (const words of ['3 of 5 checks failed', 'first', 'second', 'third', ':3:10', ':6:3', ':7:10', 'ok 2 - fine'])
    assert.ok(said.includes(words), `${words} is missing in ${said}`);
});

test('one failure alone is enough to fail', () => {
  const { failed, said } = tried(`test('one', () => { assert.equal(1, 2, 'only this'); });`);
  assert.ok(failed && said.includes('only this') && said.includes('not ok 1'));
});

test('an error stops the test, and what was collected before is still told', () => {
  const { failed, said, lines } = tried(`test('breaks', () => {
  assert.ok(null, 'nothing there');
  null.x;
  assert.ok(false, 'never reached');
});`);
  assert.ok(failed);
  assert.deepEqual(lines, ['1\t1\tbreaks']);
  assert.ok(said.includes('nothing there') && said.includes('Cannot read') && said.includes('stopped here'));
  assert.ok(!said.includes('never reached,'));
  assert.ok(tried(`test('bare', () => { throw undefined; });`).failed);
});

test('must and fail stop at once', () => {
  for (const stop of ["assert.must.ok(false, 'stop')", "assert.fail('stop')"]) {
    const { failed, said, lines } = tried(`test('stops', () => { ${stop}; assert.ok(true); });`);
    assert.ok(failed && said.includes('stop'));
    assert.deepEqual(lines, ['0\t0\tstops']);
  }
});

test('a loop that waits for a check to hold ends all the same', () => {
  const { failed, lines } = tried(`test('loops', () => { for (;;) assert.ok(false, 'again'); });`);
  assert.ok(failed);
  assert.deepEqual(lines, ['20\t20\tloops']);
});

test('checks that take a while are waited for', () => {
  const { failed, said, lines } = tried(`test('later', async () => {
  await assert.rejects(Promise.resolve(1), undefined, 'did not reject');
  await new Promise(done => setTimeout(done, 5));
  assert.equal(1, 2, 'after waiting');
});`);
  assert.ok(failed && said.includes('did not reject') && said.includes('after waiting'));
  assert.deepEqual(lines, ['2\t2\tlater']);
  const forgot = tried(`test('forgot', () => { assert.rejects(Promise.resolve(1)); });`);
  assert.ok(forgot.failed);
  assert.deepEqual(forgot.lines, ['1\t1\tforgot']);
});

test('switched off, and outside a test, the first failure stops', () => {
  const off = tried(`test('off', () => { assert.ok(false, 'one'); assert.ok(false, 'two'); });`, { SOFT: 'off' });
  assert.ok(off.failed);
  assert.deepEqual(off.lines, ['1\t0\toff']);
  assert.ok(tried(`assert.ok(false, 'outside');`).failed);
});

test('no test file of this game goes round it', () => {
  const dir = import.meta.dirname;
  const round = fs
    .readdirSync(dir)
    .filter(
      f => f.endsWith('.test.js') && f !== 'soft.test.js' && /from 'node:(test|assert)/.test(fs.readFileSync(path.join(dir, f), 'utf8')),
    );
  assert.deepEqual(round, []);
});
