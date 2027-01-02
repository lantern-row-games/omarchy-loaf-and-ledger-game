// Mutation testing: changes the rules in thousands of small ways and expects the tests to notice every one.
// StrykerJS works out the changes. They are tried here rather than by its own runner, because the copy of the
// code it runs is about ten times slower, and it counts a change that makes the tests run out of time as
// noticed even when no test failed. Here only a change that never ends runs out of time.
//   node scripts/mutation.mjs <folder with Stryker installed> [jobs] [files...]
// The tests of a file run one after the other, in the order given, until one notices: put the quick ones first.
// While the file named by HOLD exists, no new change is tried: a way to pause a long run.
// The numbers go into mutation-results.json, to be committed with the code: per file, with a fingerprint of the file
// and its tests as they were. `node scripts/mutation-current.mjs` says which numbers are out of date.
// --changed in place of file names tries only the files whose kept numbers are out of date, missing, or show an unnoticed change.
// PART=2/6 tries only the second sixth of the changes, so that several computers can share a run.
// "mutationLimits" in package.json names files that compare measured numbers (metres, seconds, speeds). In those, `<` for `<=`
// or `>` for `>=` matters only for a number exactly on the limit; if it goes unnoticed it is counted apart, as a limit.
// "mutation" in package.json says which tests go with which file; the first run is with nothing changed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { fingerprint, standing } from './mutation-current.mjs';

const [deps, jobs = Math.max(2, Math.floor(os.availableParallelism() / 2)), ...asked] = process.argv.slice(2);
const changed = asked.includes('--changed');
const only = changed
  ? standing()
      .filter(f => !f.good)
      .map(f => f.file)
  : asked;
if (changed && !only.length) {
  console.log('Every file is proven as it stands');
  process.exit(0);
}

const project = path.join(import.meta.dirname, '..');
const { Instrumenter } = await import(pathToFileURL(path.join(deps, 'node_modules/@stryker-mutator/instrumenter/dist/src/index.js')));
os.setPriority(19); // whatever else the computer is doing goes first
const quiet = () => {};
const logger = {
  trace: quiet,
  debug: quiet,
  info: quiet,
  warn: console.warn,
  error: console.error,
  fatal: console.error,
  isTraceEnabled: quiet,
  isDebugEnabled: quiet,
  isInfoEnabled: quiet,
};

const { mutation: plan, mutationLimits = [] } = JSON.parse(fs.readFileSync(path.join(project, 'package.json'), 'utf8'));
const queue = [];
const tally = {};
const count = { failed: 0, endless: 0, unnoticed: 0, limits: 0, ignored: 0 };

// Whether two comparisons differ only in what they say of a number exactly on the limit.
const onLimit = (a, b) => a !== b && a.replace(/([<>])=/g, '$1') === b.replace(/([<>])=/g, '$1');
function change(source, { start, end }, text) {
  const lines = source.split('\n');
  const at = ({ line, column }) => lines.slice(0, line).reduce((sum, l) => sum + l.length + 1, 0) + column;
  return [source.slice(0, at(start)) + text + source.slice(at(end)), source.slice(at(start), at(end))];
}

// How much memory a program holds, in MB; 0 where that can't be read, or when it has ended.
const MOST_MEMORY = 2500;
const memoryOf = pid => {
  try {
    return Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0) / 1000;
  } catch {
    return 0;
  }
};

// Runs the tests in a folder: failed, unnoticed (they pass), endless, or greedy (they fill the memory).
const running = new Set();
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => {
    for (const child of running)
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {}
    process.exit(130);
  }); // a change may never end by itself
const run = (cwd, tests, limit) =>
  new Promise(done => {
    // A change can make a loop that fills the memory: then it is the test that stops, and not the computer. Node's own limit
    // doesn't count large blocks such as typed arrays, so on Linux the whole program is watched as well.
    const child = spawn(process.execPath, ['--max-old-space-size=1500', '--test', '--test-isolation=none', ...tests], {
      cwd,
      stdio: 'ignore',
      env: { ...process.env, SOFT: process.env.SOFT ?? 'off' }, // one failure is enough to know
      detached: true,
    });
    running.add(child);
    const stop = () => {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {}
    };
    const timer = setTimeout(() => {
      stop();
      done('endless');
    }, limit);
    const watch = setInterval(() => {
      if (memoryOf(child.pid) < MOST_MEMORY) return;
      stop();
      done('greedy');
    }, 100);
    child.on('exit', code => {
      clearTimeout(timer);
      clearInterval(watch);
      running.delete(child);
      done(code === 0 ? 'unnoticed' : 'failed');
    });
  });
function copy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-'));
  for (const name of ['src', 'test', 'testlib', 'scripts', 'package.json'])
    fs.cpSync(path.join(project, name), path.join(dir, name), { recursive: true });
  return dir;
}

const clean = copy();
for (const [file, tests] of Object.entries(plan)) {
  const source = fs.readFileSync(path.join(project, file), 'utf8');
  const limits = [];
  if (only.length && !only.includes(file)) continue;
  for (const test of tests) {
    const began = performance.now();
    if ((await run(clean, [test], 120000)) !== 'unnoticed') {
      console.error(`${file}: ${test} fails with nothing changed`);
      process.exit(1);
    }
    limits.push(4000 + 5 * (performance.now() - began));
  }
  tally[file] = { changes: 0, failed: 0, endless: 0, unnoticed: 0, limits: 0, ignored: 0, fingerprint: fingerprint(file, tests) };
  const { mutants } = await new Instrumenter(logger).instrument([{ name: path.join(project, file), content: source, mutate: true }], {
    plugins: null,
    excludedMutations: [],
    ignorers: [],
    noHeader: true,
  });
  for (const m of mutants)
    if (m.status === 'Ignored') {
      count.ignored++;
      tally[file].ignored++;
    } else queue.push({ file, source, tests, limits, m });
}

fs.rmSync(clean, { recursive: true });
const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
const all = queue.length;
queue.splice(0, all, ...queue.filter((_, i) => i % parts === part - 1));
const total = queue.length;
console.log(`${total} changes to try${parts > 1 ? ` (part ${part} of ${parts}, ${all} in all)` : ''}, ${jobs} at a time`);
const expected = Object.groupBy(queue, q => q.file);

// Writes the numbers of finished files, so that a long run that is stopped loses only the file it was at.
function keep(files) {
  if (parts !== 1) return;
  const kept = path.join(project, 'mutation-results.json');
  const before = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept, 'utf8')) : {};
  const date = new Date().toLocaleDateString('sv');
  for (const f of files) before[f] = { ...tally[f], date };
  const after = Object.fromEntries(
    Object.keys(plan)
      .filter(f => before[f])
      .map(f => [f, before[f]]),
  );
  fs.writeFileSync(kept, `${JSON.stringify(after, null, 2)}\n`);
}

queue.reverse();
await Promise.all(
  Array.from({ length: Number(jobs) }, async () => {
    const dir = copy();
    for (let next; (next = queue.pop());) {
      while (process.env.HOLD && fs.existsSync(process.env.HOLD)) await new Promise(on => setTimeout(on, 5000));
      const { file, source, tests, limits, m } = next;
      const target = path.join(dir, file);
      const [changed, was] = change(source, m.location, m.replacement);
      fs.writeFileSync(target, changed);
      let result = 'unnoticed';
      for (let k = 0; k < tests.length && result === 'unnoticed'; k++) result = await run(dir, [tests[k]], limits[k]);
      fs.writeFileSync(target, source);
      if (result === 'unnoticed' && mutationLimits.includes(file) && m.mutatorName === 'EqualityOperator' && onLimit(was, m.replacement))
        result = 'limits';
      if (result === 'greedy') {
        console.log(
          `Fills the memory ${file}:${m.location.start.line + 1}:${m.location.start.column + 1} ${was} -> ${m.replacement}`
            .replace(/\s+/g, ' ')
            .slice(0, 300),
        );
        result = 'endless'; // it would never end either
      }
      count[result]++;
      tally[file][result]++;
      tally[file].changes++;
      if (result === 'unnoticed')
        console.log(
          `Unnoticed ${file}:${m.location.start.line + 1}:${m.location.start.column + 1} ${m.mutatorName}: ${was} -> ${m.replacement}`
            .replace(/\s+/g, ' ')
            .slice(0, 300),
        );
      if (tally[file].changes === expected[file].length) keep([file]);
      if (process.stdout.isTTY) process.stdout.write(`\r${total - queue.length}/${total} `);
    }
    fs.rmSync(dir, { recursive: true });
  }),
);
console.log(
  `Of ${total} changes, ${count.failed} fail the tests, ${count.endless} never end, ${count.unnoticed} went unnoticed; ${count.limits ? `${count.limits} matter only exactly on a limit, ` : ''}${count.ignored} left out on purpose`,
);
keep(Object.keys(tally));

process.exit(count.unnoticed ? 1 : 0);
