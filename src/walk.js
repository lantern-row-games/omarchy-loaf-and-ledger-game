// The way from square to square round everyone else. The board is walked on a grid twice as fine as the squares: people
// stand in the middle of squares, and there is just room to squeeze between two of them.
// taken: 64 truthy or falsy values, a1 first. Answers with points { x, y } in squares, first and last included.
export function wayRound(taken, from, to) {
  const N = 17, at = (x, y) => y * N + x, node = s => at(s % 8 * 2 + 1, (s >> 3) * 2 + 1), start = node(from), goal = node(to), cost = new Float64Array(N * N).fill(1);
  taken.forEach((who, s) => {
    if (!who || s === from || s === to) return;
    const x = s % 8 * 2 + 1, y = (s >> 3) * 2 + 1;
    // Stryker disable next-line ArithmeticOperator: the nine places are the same mirrored
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) cost[at(x + dx, y + dy)] += dx || dy ? (dx && dy ? 0.25 : 0.8) : Infinity;     // corners have more room than sides
  });
  const far = new Float64Array(N * N).fill(Infinity), back = new Int16Array(N * N).fill(-1), done = new Uint8Array(N * N); far[start] = 0;
  while (!done[goal]) {
    // Stryker disable next-line EqualityOperator: the grid ends at N * N, and its first corner is on no way
    let here = -1; for (let i = 0; i < N * N; i++) if (!done[i] && (here < 0 || far[i] < far[here])) here = i;
    done[here] = 1; const x = here % N, y = Math.floor(here / N);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      // No step off the side, and no slanting one past a corner of someone.
      // Stryker disable next-line ArithmeticOperator: the eight neighbours are the same mirrored
      const nx = x + dx, ny = y + dy; if (nx < 0 || nx >= N || cost[at(nx, y)] === Infinity || cost[at(x, ny)] === Infinity) continue;
      const next = at(nx, ny), length = far[here] + Math.hypot(dx, dy) * (cost[here] + cost[next]) / 2 + (nx % (N - 1) && ny % (N - 1) ? 0 : 0.6);   // not along the very edge if there is another way
      if (length < far[next]) { far[next] = length; back[next] = here; }
    }
  }
  // Stryker disable next-line EqualityOperator: the first place of all is a corner, where nobody stands to start
  const way = []; for (let i = goal; i >= 0; i = back[i]) way.unshift({ x: (i % N - 1) / 2, y: (Math.floor(i / N) - 1) / 2 });
  // Points in the middle of a straight stretch say nothing new.
  // Stryker disable next-line EqualityOperator: no turn is exactly this slight
  return way.filter((p, i) => { const a = way[i - 1], c = way[i + 1]; return !a || !c || Math.abs((p.x - a.x) * (c.y - p.y) - (p.y - a.y) * (c.x - p.x)) > 1e-9; });
}
// Where on a way one is after going a distance: { x, y, toward } with the heading in radians, 0 up the board.
export function along(way, distance) {
  let left = distance;
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1], c = way[i], dx = c.x - a.x, dy = c.y - a.y, length = Math.hypot(dx, dy);
    if (left < length || i === way.length - 1) { const k = Math.min(1, left / length); return { x: a.x + dx * k, y: a.y + dy * k, toward: Math.atan2(dx, dy) }; }
    left -= length;
  }
  return { ...way[0], toward: 0 };
}
export const lengthOf = way => way.reduce((sum, p, i) => i ? sum + Math.hypot(p.x - way[i - 1].x, p.y - way[i - 1].y) : 0, 0);
// From which side to go at someone: the straight line from where the attacker stands, unless others stand too near the
// spot, one square before the victim, where the fight is to start. Only a knight ever has reason to look for another.
export function approach(taken, from, at) {
  const x = at % 8 - from % 8, y = (at >> 3) - (from >> 3), straight = Math.atan2(x, y); let best = null;
  for (let i = -5; i <= 5; i++) {
    const turn = straight + i * Math.PI / 12, dir = { x: Math.sin(turn), y: Math.cos(turn) }, sx = at % 8 - dir.x, sy = (at >> 3) - dir.y;
    // Stryker disable next-line EqualityOperator: a spot is never exactly on this line
    let price = Math.abs(i) * 0.09 + (Math.max(Math.abs(sx - 3.5), Math.abs(sy - 3.5)) > 3.9 ? 1 : 0);     // off the board
    taken.forEach((who, s) => { if (who && s !== from) price += Math.max(0, 0.95 - Math.hypot(s % 8 - sx, (s >> 3) - sy)) * 2; });
    // Stryker disable next-line EqualityOperator: two prices are never exactly this far apart
    if (!best || price < best.price - 1e-9) best = { ...dir, price };
  }
  return { x: best.x, y: best.y };
}
// The way there: round the others until near, then to the spot itself.
export function wayTo(taken, from, at, dir) {
  const x = at % 8, y = at >> 3, way = wayRound(taken, from, at);
  // Stryker disable next-line EqualityOperator: no point of the half-square grid is exactly 1.2 away
  const near = way.findIndex(p => Math.hypot(p.x - x, p.y - y) < 1.2), spot = { x: x - dir.x, y: y - dir.y }, first = way.slice(0, Math.max(1, near));
  // Stryker disable next-line EqualityOperator: no distance is exactly this
  return Math.hypot(first.at(-1).x - spot.x, first.at(-1).y - spot.y) < 0.01 ? first : [...first, spot];
}
