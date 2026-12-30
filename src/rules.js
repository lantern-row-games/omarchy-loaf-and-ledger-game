// The rules, with no drawing in here, so all of it can be tested.
// build.mjs puts this file into index.html without the word `export`.
export const SIZE = 7, SECONDS = 30;
const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

// pick(n): a whole number below n, from the page's random(), so that #seed=1 plays the same round.
export function begin(pick) {
  const g = { at: { x: 3, y: 3 }, gem: null, score: 0, left: SECONDS };
  g.gem = place(g, pick);
  return g;
}
function place({ at }, pick) {
  const free = Array.from({ length: SIZE * SIZE }, (_, i) => ({ x: i % SIZE, y: Math.floor(i / SIZE) })).filter(s => s.x !== at.x || s.y !== at.y);
  return free[pick(free.length)];
}
// Moves one square. Says what happened: 'wall', 'gem' or 'step'.
export function move(g, dx, dy, pick) {
  const x = g.at.x + dx, y = g.at.y + dy;
  if (!inside(x, y)) return 'wall';
  g.at = { x, y };
  if (x !== g.gem.x || y !== g.gem.y) return 'step';
  g.score++;
  g.gem = place(g, pick);
  return 'gem';
}
// Time passes. True when it has run out.
export function pass(g, dt) { g.left = Math.max(0, g.left - dt); return g.left === 0; }
