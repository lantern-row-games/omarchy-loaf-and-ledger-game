// Says whether the numbers in mutation-results.json belong to the code as it is now, and lists what is out of date.
//   node scripts/mutation-current.mjs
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
if (process.argv[1] === import.meta.filename) {
  const { mutation } = JSON.parse(read('package.json'));
  const kept = fs.existsSync(path.join(project, 'mutation-results.json')) ? JSON.parse(read('mutation-results.json')) : {};
  for (const [file, tests] of Object.entries(mutation)) {
    const r = kept[file];
    if (!r) {
      console.log(`${file}: never run`);
      continue;
    }
    console.log(
      `${file}: ${r.unnoticed} of ${r.changes} unnoticed, ${r.ignored} left out on purpose, ${r.date}${r.fingerprint === fingerprint(file, tests) ? '' : ' (OUT OF DATE)'}`,
    );
  }
}
