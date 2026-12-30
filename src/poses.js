// How a body can stand, in degrees, and how it gets from one pose to the next. No drawing in here.
// Joints: tp ty tr, the trunk forward, turned and sideways; hp hy hr, the head; hs, its size. ra rs re, the right arm raised
// forward, spread, and bent at the elbow; la ls le the left. rl rk ll lk, the legs forward and the knees. ip, the tool tipped;
// tool, 1 while it is in the hand; mane, the hobby-horse's head tipped down; door, how far a tower stands open.
export const REST = { tp: 0, ty: 0, tr: 0, hp: 0, hy: 0, hr: 0, hs: 1, ra: 18, rs: 14, re: 38, la: 8, ls: 14, le: 16, rl: 0, rk: 0, ll: 0, lk: 0, ip: 0, tool: 1, mane: 0, door: 0 };
// Where the whole body is: x across, z forward and y up in squares; yaw, lean (forward) and roll of all of it; wide, tall and
// size; gait, how hard it walks; shiver, how hard it shakes; show, 1 while it is there.
export const PLACE = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0, wide: 1, tall: 1, size: 1, gait: 0, shiver: 0, show: 1 };
export const POSES = {
  stand: {},
  raise: { ra: 168, rs: 8, re: 24, tp: -8, la: 30, ls: 24, le: 40 },
  strike: { ra: 62, rs: 4, re: 6, tp: 26, hp: 6, la: -20, ls: 26, ip: 60 },
  jab: { ra: 88, rs: 2, re: 4, tp: 12, la: -25, ls: 30, le: 40, ip: 98, ty: 14 },
  guard: { ra: 100, rs: -8, re: 78, la: 96, ls: -4, le: 86, tp: -8, hp: 8 },
  cower: { ra: 130, rs: -10, re: 110, la: 130, ls: -10, le: 110, tp: 24, hp: 26, rk: 34, lk: 34, rl: 24, ll: 24 },
  stagger: { ra: 95, rs: 70, re: 10, la: 95, ls: 70, le: 10, tp: -20, hp: -18, rl: 22, ll: -14 },
  flail: { ra: 165, rs: 38, re: 18, la: 165, ls: 38, le: 18, hp: -20, rl: 34, ll: -30, rk: 26, lk: 34 },
  hold: { ra: 84, rs: 4, re: 14, la: 84, ls: 4, le: 14 },
  lift: { ra: 172, rs: 12, re: 8, la: 172, ls: 12, le: 8, tp: -10, hp: -20 },
  offer: { ra: 18, la: 84, ls: 6, le: 12, tp: 8 },
  point: { la: 92, ls: 62, le: 2, hy: 50, ty: 16 },
  bow: { tp: 58, hp: 16, ra: -8, rs: 34, la: 62, ls: -18, le: 60 },
  kickback: { rl: -48, rk: 60, tp: 10, ra: 40, rs: 60, la: 40, ls: 60 },
  kick: { rl: 96, rk: 4, tp: -22, ra: 50, rs: 70, la: 60, ls: 70 },
  laugh: { tp: -14, hp: -26, ra: 46, rs: -6, re: 98, la: 46, ls: -6, le: 98 },
  preach: { ra: 126, rs: 46, re: 22, la: 60, ls: 34, le: 60, hp: -12 },
  preach2: { ra: 60, rs: 34, re: 60, la: 134, ls: 46, le: 22, hp: -6, ty: -14 },
  doze: { hp: 46, tp: 12, ra: 4, re: 6, la: 4, le: 6 },
  peer: { tp: 42, hp: 24, ra: -20, rs: 30, la: 50, le: 70 },
  gaze: { hp: -48, tp: -8, la: 110, ls: 20, le: 110 },
  shrug: { ra: 40, rs: 52, re: 88, la: 40, ls: 52, le: 88, hr: 14 },
  blow: { ra: 78, rs: -14, re: 62, la: 78, ls: -14, le: 62, tp: -12, hp: -8, tool: 0 },
  puffed: { ra: 74, rs: -10, re: 70, la: 74, ls: -10, le: 70, tp: 10, hp: 4, tool: 0 },
  preen: { ra: 150, rs: 40, re: 120, la: 40, ls: 40, le: 90, hy: 26, tr: 8 },
  ride: { rl: 82, rk: 80, ll: 82, lk: 80, ra: 150, rs: 20, re: 10, la: 70, le: 30, tp: -6 },
  waltz: { ra: 86, rs: 40, re: 26, la: 62, ls: 16, le: 46, tool: 0 },
  dip: { ra: 80, rs: 10, re: 10, la: 74, ls: 6, le: 10, tp: 30, hp: 10, rl: 20, rk: 26, tool: 0 },
  slap: { ra: 90, rs: -36, re: 10, ty: 34, tool: 0 },
  windup: { ra: 88, rs: 78, re: 16, ty: -36, tool: 0 },
  sneeze: { tp: 40, hp: 34, ra: 20, la: 30 },
  sniff: { tp: -20, hp: -34, ra: 24, la: 30 },
  plug: { ra: 140, rs: 30, re: 140, la: 140, ls: 30, le: 140, hp: 18, tp: 12, tool: 0 },
  cheer: { ra: 170, rs: 20, re: 6, la: 170, ls: 20, le: 6, hp: -14 },
  kneel: { rl: 82, rk: 88, ll: -6, lk: 84, tp: 12, hp: 40, ra: 20, la: 20, tool: 0 },
  sit: { rl: 84, rk: 74, ll: 84, lk: 74, hp: 18, ra: 40, re: 90, la: 40, le: 90 },
  wave: { ra: 14, la: 160, ls: 26, le: 20 },
};
const CHANNELS = { ...REST, ...PLACE };

// frames: [seconds, pose name, { places and joints of its own }]. Places carry on until changed, joints start again from the
// pose. In the last part: ease 'in' gathers speed, 'out' loses it, 'line' keeps it; arc, how high it jumps on the way there.
export function timeline(frames, start) {
  let place = { ...PLACE, ...start };
  return frames.map(([t, pose, own = {}]) => {
    const { ease = '', arc = 0, ...rest } = own; for (const key of Object.keys(PLACE)) if (key in rest) place = { ...place, [key]: rest[key] };
    return { t, ease, arc, at: { ...REST, ...POSES[pose], ...rest, ...place } };
  });
}
const EASE = { '': k => k * k * (3 - 2 * k), in: k => k * k, out: k => k * (2 - k), line: k => k };
// Which frame time t falls in, and how far into it, eased: [before, after, k].
function between(line, t) {
  const next = line.findIndex(f => f.t > t); if (next === 0) return [line[0], line[0], 0]; if (next < 0) return [line.at(-1), line.at(-1), 0];
  const a = line[next - 1], b = line[next]; return [a, b, EASE[b.ease]((t - a.t) / (b.t - a.t))];
}
// The body at time t. Walking and shivering are laid over the pose; still leaves the shivering out.
export function bodyAt(line, t, still = false) {
  const [a, b, k] = between(line, t), at = {}; for (const key of Object.keys(CHANNELS)) at[key] = a.at[key] + (b.at[key] - a.at[key]) * k;
  at.show = a.at.show; at.y += 4 * b.arc * k * (1 - k); stride(at, at.gait, t); if (!still) { at.x += 0.03 * at.shiver * Math.sin(t * 55); at.roll += 1.6 * at.shiver * Math.sin(t * 47); } return at;
}
// One moment of walking, as strong as gait says, added to a pose.
export function stride(at, gait, t) {
  if (!gait) return at; const s = Math.sin(t * 13); at.rl += 32 * gait * s; at.ll -= 32 * gait * s; at.rk += 26 * gait * Math.max(0, -s); at.lk += 26 * gait * Math.max(0, s);
  at.ra -= 14 * gait * s; at.la += 20 * gait * s; at.y += 0.05 * gait * Math.abs(Math.cos(t * 13)); at.roll += 2.5 * gait * s; return at;
}
// Two bodies mixed, k of the way from a to b: to get from a square into a scene, and out again. Turns go the short way round.
export function mixed(a, b, k) {
  const at = {}; for (const key of Object.keys(CHANNELS)) at[key] = a[key] + (b[key] - a[key]) * k;
  at.yaw = a.yaw + (((b.yaw - a.yaw) % 360 + 540) % 360 - 180) * k; at.show = b.show; return at;
}
// A thing in a scene at time t: { x, y, z, yaw, lean, roll, size, wide, tall, show }.
const THING = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0, size: 1, wide: 1, tall: 1, show: 1 };
export function thingLine(frames) { let at = { ...THING, show: 0 }; return frames.map(([t, own]) => { const { ease = '', arc = 0, ...rest } = own; at = { ...at, ...rest }; return { t, ease, arc, at }; }); }
export function thingAt(line, t) { const [a, b, k] = between(line, t), at = {}; for (const key of Object.keys(THING)) at[key] = a.at[key] + (b.at[key] - a.at[key]) * k; at.show = t < line[0].t ? 0 : a.at.show; at.y += 4 * b.arc * k * (1 - k); return at; }
