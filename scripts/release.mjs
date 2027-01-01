// Makes a version: npm run release -- major | minor | patch | same
//   major  a saved round, a best score or a shared code from before no longer works or no longer compares
//   minor  something new to play, see or choose, or rules that changed
//   patch  repairs, speed and texts
//   same   the number in package.json as it stands, for a game's first tag
// What is new comes from "## Next" in CHANGELOG.md: write it there while you work, in the words of a player.
// It changes package.json, CHANGELOG.md and index.html, commits them, and puts a tag on the commit. It pushes nothing:
// it ends with the command for that. A tag that was pushed is never moved: a mistake gets a new number.
// This file is the same in every game.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const at = name => path.join(root, name);
const run = (what, ...given) => execFileSync(what, given, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const stop = why => {
  console.error(`No version made: ${why}`);
  process.exit(1);
};

const size = process.argv[2];
if (!['major', 'minor', 'patch', 'same'].includes(size)) stop('say major, minor, patch or same');
if (run('git', 'status', '--porcelain', '--untracked-files=no')) stop('there are changes that are not committed');
if (run('git', 'branch', '--show-current') !== 'main') stop('this is not the main branch');

const was = JSON.parse(fs.readFileSync(at('package.json'), 'utf8')).version;
const [major, minor, patch] = was.split('.').map(Number);
const version = { major: `${major + 1}.0.0`, minor: `${major}.${minor + 1}.0`, patch: `${major}.${minor}.${patch + 1}`, same: was }[size];
if (run('git', 'tag', '--list', `v${version}`)) stop(`v${version} exists already`);

const changes = fs.readFileSync(at('CHANGELOG.md'), 'utf8');
const news = /^## Next\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(changes)?.[1].trim();
if (!news) stop('nothing stands under "## Next" in CHANGELOG.md');

const head = run('git', 'rev-parse', 'HEAD');
const [last] = JSON.parse(
  run('gh', 'run', 'list', '--workflow', 'test.yml', '--commit', head, '--limit', '1', '--json', 'status,conclusion'),
);
if (last?.conclusion !== 'success')
  stop(`GitHub's tests for this commit are not green (${last ? last.conclusion || last.status : 'not pushed, or not run'})`);

const day = new Date().toLocaleDateString('sv');
fs.writeFileSync(at('CHANGELOG.md'), changes.replace(/^## Next\n/m, `## Next\n\n## ${version} (${day})\n`));
fs.writeFileSync(at('package.json'), fs.readFileSync(at('package.json'), 'utf8').replace(`"version": "${was}"`, `"version": "${version}"`));
try {
  run('npm', 'run', 'build');
  run('npm', 'test');
} catch {
  run('git', 'checkout', '--', 'CHANGELOG.md', 'package.json', 'index.html');
  stop('the tests fail with the new number. Everything is as it was');
}

run('git', 'commit', '-qam', `Version ${version}`);
run('git', 'tag', '-a', `v${version}`, '-m', `Version ${version}\n\n${news}`);
console.log(`v${version} is made. To publish it: git push --follow-tags`);
