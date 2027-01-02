// Says whether the numbers in mutation-results.json belong to the code as it is now, and lists what is out of date.
//   node scripts/mutation-current.mjs            lists every file
//   node scripts/mutation-current.mjs --check    also fails if a file is out of date, never run, or has an unnoticed change
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const project = path.join(import.meta.dirname, '..');
const read = name => fs.readFileSync(path.join(project, name), 'utf8');
export const fingerprint = (file, tests) =>
  crypto
    .createHash('sha256')
    .update([file, ...tests].map(read).join('\0'))
    .digest('hex')
    .slice(0, 12);

// Every file under "mutation" in package.json: its kept numbers, whether they belong to the code as it is, and whether all is well.
export function standing() {
  const { mutation } = JSON.parse(read('package.json'));
  const kept = fs.existsSync(path.join(project, 'mutation-results.json')) ? JSON.parse(read('mutation-results.json')) : {};
  return Object.entries(mutation).map(([file, tests]) => {
    const r = kept[file];
    const current = r?.fingerprint === fingerprint(file, tests);
    return { file, r, current, good: current && r.unnoticed === 0 };
  });
}

if (process.argv[1] === import.meta.filename) {
  const all = standing();
  for (const { file, r, current } of all) {
    if (!r) console.log(`${file}: never run`);
    else {
      const numbers = r.github
        ? `nothing unnoticed in GitHub's run of ${r.github}`
        : `${r.unnoticed} of ${r.changes} unnoticed, ${r.ignored} left out on purpose`;
      console.log(`${file}: ${numbers}, ${r.date}${current ? '' : ' (OUT OF DATE)'}`);
    }
  }
  const bad = all.filter(f => !f.good);
  if (process.argv.includes('--check') && bad.length) {
    console.error(`Not proven: ${bad.map(f => f.file).join(', ')}. Run: npm run mutation -- --changed, and commit mutation-results.json`);
    process.exit(1);
  }
}
