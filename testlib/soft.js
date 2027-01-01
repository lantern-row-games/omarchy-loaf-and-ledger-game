// Checks that don't stop a test: every one of them runs, and at its end the test fails with the whole list of what was wrong.
//   import { test, assert } from '../testlib/soft.js';
// `assert` has the checks of node:assert/strict. Three things still stop a test at once: assert.fail, an error in the code, and
// assert.must, for what the rest of the test can't do without: assert.must.ok(page).
// SOFT=off stops at the first failure: the mutation tests need no more than that.
// CHECKS=<file> adds a line for each test to that file: how many checks ran, how many failed, and its name.
// This file is the same in every game.
import { test as run } from 'node:test';
import hard from 'node:assert/strict';
import fs from 'node:fs';

const MOST = 20; // a test with this many failures stops: it may be a loop that only ends when something holds
const soft = process.env.SOFT !== 'off';
let now = null; // the test that is running: { ran, wrong: [errors], later: [checks that are still waiting] }

// Where in the tests a check stands, as file:line:column.
const place = error =>
  error.stack
    .split('\n')
    .filter(line => /^\s+at /.test(line) && !/node:|testlib\/soft\.js/.test(line))
    .map(line => line.match(/([^/(]+\/[^/]+:\d+:\d+)\)?$/)?.[1])
    .find(Boolean) ?? 'somewhere';

const note = (mine, error) => {
  mine.wrong.push(error);
  if (mine.wrong.length >= MOST) throw error;
};

const softly = check =>
  function checked(...given) {
    const mine = now;
    if (!mine) return check(...given); // outside a test there is nobody to collect it
    mine.ran++;
    try {
      const answer = check(...given);
      if (typeof answer?.then !== 'function') return answer;
      const waiting = answer.catch(error => {
        if (!soft || !(error instanceof hard.AssertionError)) throw error;
        note(mine, error);
      });
      mine.later.push(waiting);
      return waiting;
    } catch (error) {
      // Only a check that says no is collected. Anything else is a mistake in the test, and stops it.
      if (!soft || !(error instanceof hard.AssertionError)) throw error;
      note(mine, error);
    }
  };

export const assert = Object.assign(
  softly(hard),
  Object.fromEntries(
    Object.entries(hard)
      .filter(([name, check]) => typeof check === 'function' && /^[a-z]/.test(name) && name !== 'strict')
      .map(([name, check]) => [name, name === 'fail' ? check : softly(check)]),
  ),
  { must: hard },
);

// What a test says at its end: nothing, the one thing that was wrong, or all of them.
function verdict({ ran, wrong }, broke) {
  const all = broke && !wrong.includes(broke) ? [...wrong, broke] : wrong;
  if (all.length < 2) return all[0];
  const list = all.map((error, i) => `${i + 1}) ${place(error)}${error === broke ? ' (stopped here)' : ''}\n${error.message ?? error}`);
  const error = new Error(`${wrong.length} of ${ran} checks failed${broke ? ', and the test stopped early' : ''}:\n\n${list.join('\n\n')}`);
  error.stack = error.message; // the places are in the list
  return error;
}

export const test = (name, body) =>
  run(name, async t => {
    const mine = (now = { ran: 0, wrong: [], later: [] });
    let broke;
    try {
      await body(t);
      await Promise.all(mine.later); // also those that nobody waited for
    } catch (error) {
      broke = error ?? new Error('the test threw nothing at all');
    }
    now = null;
    const error = verdict(mine, broke);
    if (process.env.CHECKS) fs.appendFileSync(process.env.CHECKS, `${mine.ran}\t${mine.wrong.length}\t${name}\n`);
    if (error) throw error;
  });
