// Plays the levels against each other: node scripts/levels.mjs <weaker> <stronger> [pairs] [first seed]
// Each pair of games starts from the same four random moves, with the sides changed. Judged a draw after 200 moves.
import { chessRules } from '../src/rules.js';
import { chessMind } from '../src/mind.js';
const [low, high, pairs = 10, from = 1] = process.argv.slice(2).map(Number);
const rules = chessRules();
const minds = [chessMind(rules), chessMind(rules)];
const tally = [0, 0, 0];
let seed = from;
const chance = n => {
  seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
  return (Math.imul(seed ^ (seed >>> 13), 0x297a2d39) >>> 0) % n;
};

for (let pair = 0; pair < pairs; pair++) {
  let start = rules.initial();
  let opening = [];
  for (let i = 0; i < 4; i++) {
    const all = rules.legal(start);
    opening.push(start);
    start = rules.after(start, all[chance(all.length)]);
  }
  if (!rules.legal(start).length) continue;
  for (const strongWhite of [true, false]) {
    let p = start;
    let past = [...opening];
    let end = '';
    while (!end && past.length < 400) {
      const strong = p.white === strongWhite;
      const { move } = minds[strong ? 1 : 0].think(p, { level: strong ? high : low, past, seed: chance(1e9) });
      past.push(p);
      p = rules.after(p, move);
      const key = rules.key(p);
      end = rules.adjudicate(p, rules.legal(p), 1 + past.filter(q => rules.key(q) === key).length);
    }
    tally[end.endsWith('wins') ? ((end === 'white-wins') === strongWhite ? 0 : 1) : 2]++;
  }
}

console.log(JSON.stringify({ low, high, won: tally[0], lost: tally[1], drawn: tally[2] }));
