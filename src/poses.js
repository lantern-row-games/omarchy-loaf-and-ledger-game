// How a body gets from one pose to the next (the poses themselves are in pose-tables.js). No drawing in here.
import { PLACE, POSES, REST } from './pose-tables.js';
const CHANNELS = { ...REST, ...PLACE };

// frames: [seconds, pose name, { places and joints of its own }]. Places carry on until changed, joints start again from the
// pose. In the last part: ease 'in' gathers speed, 'out' loses it, 'line' keeps it; arc, how high it jumps on the way there.
export function timeline(frames, start) {
  let place = { ...PLACE, ...start };
  return frames.map(([t, pose, own = {}]) => {
    const { ease = '', arc = 0, ...rest } = own;
    for (const key of Object.keys(PLACE)) if (key in rest) place = { ...place, [key]: rest[key] };
    return { t, ease, arc, at: { ...REST, ...POSES[pose], ...rest, ...place } };
  });
}

const EASE = { '': k => k * k * (3 - 2 * k), in: k => k * k, out: k => k * (2 - k), line: k => k };
// Which frame time t falls in, and how far into it, eased: [before, after, k].
function between(line, t) {
  const next = line.findIndex(f => f.t > t);
  if (next < 1) return [line.at(next), line.at(next), 0]; // before the first (0) or after the last (-1)
  const a = line[next - 1];
  const b = line[next];
  return [a, b, EASE[b.ease]((t - a.t) / (b.t - a.t))];
}

// The body at time t. Walking and shivering are laid over the pose; still leaves the shivering out.
export function bodyAt(line, t, still = false) {
  const [a, b, k] = between(line, t);
  const at = {};
  for (const key of Object.keys(CHANNELS)) at[key] = a.at[key] + (b.at[key] - a.at[key]) * k;
  at.show = a.at.show;
  at.y += 4 * b.arc * k * (1 - k);
  stride(at, at.gait, t);
  if (!still) {
    at.x += 0.03 * at.shiver * Math.sin(t * 55);
    at.roll += 1.6 * at.shiver * Math.sin(t * 47);
  }
  return at;
}

// One moment of walking, as strong as gait says, added to a pose.
export function stride(at, gait, t) {
  const s = Math.sin(t * 13);
  at.rl += 32 * gait * s;
  at.ll -= 32 * gait * s;
  at.rk += 26 * gait * Math.max(0, -s);
  at.lk += 26 * gait * Math.max(0, s);
  at.ra -= 14 * gait * s;
  at.la += 20 * gait * s;
  at.y += 0.05 * gait * Math.abs(Math.cos(t * 13));
  at.roll += 2.5 * gait * s;
  return at;
}

// Two bodies mixed, k of the way from a to b: to get from a square into a scene, and out again. Turns go the short way round.
export function mixed(a, b, k) {
  const at = {};
  for (const key of Object.keys(CHANNELS)) at[key] = a[key] + (b[key] - a[key]) * k;
  at.yaw = a.yaw + (((((b.yaw - a.yaw) % 360) + 540) % 360) - 180) * k;
  at.show = b.show;
  return at;
}

// A thing in a scene at time t: { x, y, z, yaw, lean, roll, size, wide, tall, show }.
const THING = { x: 0, y: 0, z: 0, yaw: 0, lean: 0, roll: 0, size: 1, wide: 1, tall: 1, show: 1 };
export function thingLine(frames) {
  let at = { ...THING, show: 0 };
  return frames.map(([t, own]) => {
    const { ease = '', arc = 0, ...rest } = own;
    at = { ...at, ...rest };
    return { t, ease, arc, at };
  });
}

export function thingAt(line, t) {
  const [a, b, k] = between(line, t);
  const at = {};
  for (const key of Object.keys(THING)) at[key] = a.at[key] + (b.at[key] - a.at[key]) * k;
  at.show = t < line[0].t ? 0 : a.at.show;
  at.y += 4 * b.arc * k * (1 - k);
  return at;
}
