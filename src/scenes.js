// Every fight: who does what, when. Data and functions of time only, so the tests can play all thirty.
import { bodyAt, thingAt, thingLine, timeline } from './poses.js';
// A scene is told in squares and seconds. The victim stands at 0, 0 and the attacker comes from z = -1, facing z.
// a and v: frames for the attacker and the victim (see poses.js). things: { what: frames }, what may be a pair, one for each
// army of the attacker. cues: [when, sound, { dust: [z, y, amount], shake }]. hit: the moment that matters, which the short
// version starts just before. After `take` the attacker walks to the square, unless it is there already.
const YOU = { z: -1, yaw: 0 }, THEM = { z: 0, yaw: 180 };
function staged(name, { a, v, things = {}, cues, hit, take }) {
  const last = timeline(a, YOU).at(-1).at, away = Math.hypot(last.x, last.z) > 0.01, end = take + (away ? 0.75 : 0.35);
  return { name, hit, end, a: timeline([[0, 'stand'], ...a, [take, 'stand', { gait: 0, shiver: 0, lean: 0, roll: 0, y: 0 }], ...away ? [[take + 0.12, 'stand', { gait: 0.9 }], [end - 0.1, 'stand', { x: 0, z: 0, ease: 'line' }]] : [], [end, 'stand', { x: 0, y: 0, z: 0, yaw: 0, gait: 0 }]], YOU), v: timeline([[0, 'stand'], ...v], THEM), things: Object.entries(things).map(([what, frames]) => ({ what: what.split('/'), line: thingLine(frames) })), cues };
}
// Frames for going round in a circle: n turns about cx, cz, starting at angle `from` degrees (0 is toward +z).
function circling(pose, t0, t1, { cx = 0, cz = 0, r, from, turns, face, speed = k => k, ...own }) {
  const steps = Math.max(8, Math.round(Math.abs(turns) * 12)); return Array.from({ length: steps + 1 }, (_, i) => { const deg = from + 360 * turns * speed(i / steps), rad = deg * Math.PI / 180; return [t0 + (t1 - t0) * i / steps, pose, { x: cx + r * Math.sin(rad), z: cz + r * Math.cos(rad), yaw: deg + face, ease: 'line', ...own }]; });
}
const gone = { show: 0 };

const FIGHTS = {
  // ---- The pawn: small, and has thought about this
  pawn: {
    pawn: staged('nail', { hit: 2.75, take: 3.5,
      a: [[0.4, 'raise', { z: -0.62 }], [0.65, 'strike', { ease: 'in' }], [1.05, 'raise'], [1.3, 'strike', { ease: 'in' }], [1.7, 'raise'], [1.95, 'strike', { ease: 'in' }], [2.45, 'raise', { arc: 0.35, tp: -20 }], [2.75, 'strike', { ease: 'in', tp: 44 }], [3.1, 'peer', { ip: 40 }], [3.4, 'stand']],
      v: [[0.45, 'guard'], [0.65, 'guard'], [0.7, 'cower', { y: -0.26, tall: 0.94 }], [1.3, 'stagger'], [1.35, 'cower', { y: -0.5, tall: 1 }], [1.95, 'flail'], [2, 'flail', { y: -0.72 }], [2.75, 'flail', { hy: 30 }], [2.82, 'flail', { y: -1.3, ease: 'in' }], [2.9, 'flail', gone]],
      cues: [[0.65, 'knock', { dust: [0, 0.7, 5], shake: 0.08 }], [1.3, 'knock', { dust: [0, 0.5, 5], shake: 0.08 }], [1.95, 'knock', { dust: [0, 0.3, 5], shake: 0.08 }], [2.75, 'thud', { dust: [0, 0.1, 22], shake: 0.2 }]] }),
    knight: staged('carrot', { hit: 3.2, take: 4.3,
      a: [[0.4, 'offer', { z: -0.95 }], [1.3, 'offer', { z: -1.12, la: 100 }], [1.55, 'offer', { la: 165 }], [1.75, 'offer', { la: 60, ease: 'in' }], [2.2, 'stand', { hp: 8 }], [3.2, 'wave'], [3.5, 'peer', { z: -0.75 }], [4.1, 'peer'], [4.25, 'stand']],
      v: [[0.6, 'sniff', { mane: -16 }], [1.4, 'jab', { z: -0.36, gait: 0.6, mane: 10, ra: 20 }], [1.75, 'stand', { gait: 0, mane: -10 }], [2.2, 'stand', { yaw: 360, z: -0.36 }], [2.7, 'peer', { z: 0.02, gait: 0.8, mane: 34 }], [2.75, 'stand', { gait: 0 }], [3.1, 'stand', { hp: 40, mane: 30 }], [3.2, 'flail', { y: 0.06 }], [3.65, 'flail', { y: -2, ease: 'in' }], [3.7, 'flail', gone]],
      things: { carrot: [[0.15, { z: -0.62, y: 0.62, lean: 90, show: 1 }], [1.3, { z: -0.78, y: 0.66 }], [1.55, { z: -0.95, y: 1.15 }], [2.1, { z: 0.02, y: 0.06, roll: 360, arc: 0.7, ease: 'line' }], [2.75, { y: 0.05 }], [3, { y: -1, show: 0, ease: 'in' }]], hole: [[2.6, { y: 0.006, size: 0.02, show: 1 }], [2.8, { size: 1 }], [3.9, { size: 1 }], [4.1, { size: 0.02, show: 0 }]] },
      cues: [[0.6, 'squeak'], [1.6, 'swish'], [2.7, 'creak'], [3.25, 'whistle'], [3.95, 'thud', { dust: [0, 0.05, 12] }]] }),
    bishop: staged('hat', { hit: 1.65, take: 4,
      a: [[0.5, 'stand', { hr: 14 }], [1.0, 'stand', { z: -0.62, gait: 0.6 }], [1.2, 'stand', { gait: 0, tall: 0.86 }], [1.5, 'lift', { tall: 1, y: 0.55, z: -0.4, ease: 'out' }], [1.65, 'hold', { y: 0.3, ease: 'in' }], [1.9, 'peer', { y: 0, ease: 'in' }], [2.3, 'stand', { z: -0.75 }], [2.8, 'stand', { hp: 20 }], [3.2, 'kickback'], [3.35, 'kick', { ease: 'in' }], [3.8, 'shrug']],
      v: [[0.4, 'preach'], [0.8, 'preach2'], [1.2, 'preach', { hp: -30 }], [1.55, 'preach2', { hp: -30 }], [1.65, 'flail', { tall: 0.85 }], [1.9, 'flail', { tall: 0.1, ease: 'in' }], [1.92, 'stand', gone]],
      things: { mitre: [[1.6, { y: 1.02, show: 1, size: 1 }], [1.92, { y: 0, size: 1.55, ease: 'in' }], [2.3, { y: 0 }], [2.5, { y: 0.08, roll: 10 }], [2.7, { y: 0, roll: -8 }], [2.9, { y: 0.06, roll: 0 }], [3.35, { y: 0 }], [4, { z: 5.5, y: 2.5, roll: 900, arc: 0.8, ease: 'line', show: 0 }]] },
      cues: [[0.4, 'mumble'], [1.0, 'mumble'], [1.65, 'squeak'], [1.92, 'thud', { dust: [0, 0.1, 14], shake: 0.12 }], [2.5, 'mumble'], [3.35, 'knock', { shake: 0.1 }], [4, 'ding']] }),
    rook: staged('brick', { hit: 3.15, take: 4.4,
      a: [[0.5, 'gaze', { z: -0.78 }], [0.9, 'offer', { z: -0.72 }], [1.05, 'offer', { z: -0.76, la: 70 }], [1.2, 'offer', { z: -0.7 }], [1.5, 'offer', { tp: 14 }], [1.9, 'offer', { z: -1.05, tp: -16, ease: 'in' }], [2.5, 'offer', { hp: 20, le: 40 }], [3.15, 'offer', { hp: -20, le: 40, z: -1.12 }], [3.7, 'offer', { hp: 14, le: 40 }], [3.9, 'wave', { la: 178, tp: -14 }], [4.3, 'stand']],
      v: [[0.6, 'laugh', { shiver: 0.4 }], [1.6, 'laugh'], [1.9, 'stand', { shiver: 0 }], [2.2, 'stagger', { roll: 7 }], [2.55, 'stagger', { roll: -12 }], [2.9, 'flail', { roll: 16 }], [3.15, 'flail', { roll: 20 }], [3.55, 'flail', { roll: 94, ease: 'in' }], [3.62, 'flail', gone]],
      things: { 'brick/drawer': [[1.45, { z: -0.36, y: 0.42, show: 1 }], [1.9, { z: -0.72, y: 0.55, ease: 'in' }], [3.75, { z: -0.74, y: 0.55 }], [4.3, { z: -2.4, y: 0.1, roll: 500, arc: 0.9, ease: 'line', show: 0 }]] },
      cues: [[0.7, 'laugh'], [1.05, 'tick'], [1.2, 'tick'], [1.9, 'pop'], [2.2, 'creak'], [2.9, 'creak'], [3.55, 'crash', { dust: [0, 0.2, 60], shake: 0.35 }]] }),
    queen: staged('peel', { hit: 2.95, take: 4.1,
      a: [[0.5, 'gaze', { z: -0.8 }], [0.68, 'cower'], [0.76, 'cower', { tall: 0.24, wide: 1.5, ease: 'in' }], [1.2, 'stand', { tall: 0.3 }], [1.35, 'stand', { tall: 1.12, wide: 0.92, arc: 0.3 }], [1.5, 'stand', { tall: 1, wide: 1 }], [1.8, 'offer', { la: 60, z: -0.95, tp: 16 }], [2.1, 'stand', { z: -1.15, yaw: 80, hp: -24, hy: 20 }], [2.9, 'stand', { hp: -24, hr: 8 }], [3.3, 'gaze', { yaw: 0 }], [3.9, 'wave']],
      v: [[0.4, 'windup'], [0.75, 'slap', { ease: 'in' }], [1.2, 'preen', { hp: -20 }], [1.9, 'preen', { hp: -30 }], [2.75, 'stand', { z: -0.42, gait: 0.7, hp: -30 }], [2.95, 'flail', { gait: 0, lean: -34, y: 0.25, rl: 80, ll: 60, ease: 'in' }], [3.2, 'flail', { lean: -88, y: 1.3, z: -0.2 }], [3.9, 'flail', { lean: -800, y: 5, z: 6, ease: 'line' }], [3.9, 'flail', gone]],
      things: { peel: [[1.55, { z: -0.85, y: 0.5, show: 1 }], [1.95, { z: -0.44, y: 0.02, arc: 0.25, ease: 'line' }], [2.9, {}], [3.3, { z: -1.4, y: 0.02, x: 0.5, arc: 0.6, show: 0 }]] },
      cues: [[0.75, 'thud', { shake: 0.12 }], [1.32, 'boing'], [1.9, 'swish'], [2.2, 'squeak'], [2.95, 'boing'], [3.2, 'whistle'], [3.9, 'ding']] }),
  },
  // ---- The knight: rides a stick, and means it
  knight: {
    pawn: staged('snack', { hit: 1.0, take: 4,
      a: [[0.5, 'raise', { z: -1.28, lean: -26, mane: -20 }], [1.25, 'jab', { z: 0.95, lean: 6, gait: 1.6, ease: 'in' }], [1.6, 'stand', { yaw: 180, gait: 0, lean: 0 }], [2.0, 'stand', { z: 0.62, gait: 0.5, mane: 24 }], [2.2, 'peer', { gait: 0, mane: 62 }], [2.45, 'stand', { mane: 8 }], [2.65, 'peer', { mane: 62 }], [2.9, 'stand', { mane: 8 }], [3.1, 'peer', { mane: 62 }], [3.35, 'stand', { mane: -8 }], [3.6, 'laugh', { lean: -8 }]],
      v: [[0.6, 'cower'], [0.95, 'flail', { shiver: 1 }], [1.04, 'flail', { shiver: 0, tall: 0.05, wide: 1.9, ease: 'in' }], [2.25, 'flail'], [2.3, 'flail', { wide: 1.35 }], [2.68, 'flail'], [2.72, 'flail', { wide: 0.75 }], [3.12, 'flail'], [3.16, 'flail', { wide: 0.1 }], [3.2, 'flail', gone]],
      cues: [[0.4, 'neigh'], [0.8, 'gallop'], [1.02, 'splat', { dust: [0, 0.1, 20], shake: 0.2 }], [2.25, 'crunch'], [2.68, 'crunch'], [3.12, 'crunch'], [3.55, 'burp']] }),
    knight: staged('joust', { hit: 1.65, take: 4.1,
      a: [[0.7, 'stand', { z: -1.3, x: -0.2, mane: -14 }], [1.1, 'jab', { lean: -16 }], [1.8, 'jab', { z: 0.85, lean: 4, gait: 1.6, ease: 'in' }], [2, 'stand', { gait: 0, lean: 0 }], [2.6, 'stand', { hp: 14 }], [3.0, 'stand', { hy: 80, ty: 40 }], [3.7, 'stand', { yaw: 180, x: -0.1 }]],
      v: [[0.7, 'stand', { z: 0.35, x: 0.2, mane: -14 }], [1.1, 'jab', { lean: -16 }], [1.8, 'jab', { z: -0.8, lean: 4, gait: 1.6, ease: 'in' }], [2, 'stand', { gait: 0, lean: 0 }], [2.5, 'stand', { hp: -10 }], [2.8, 'shrug'], [3.1, 'stand', { hp: 44, roll: 6 }], [3.3, 'stand', { hp: 44, roll: -4 }], [3.75, 'stand', { roll: -92, ease: 'in' }], [3.95, 'stand'], [3.96, 'stand', gone]],
      cues: [[0.5, 'neigh'], [1.2, 'gallop'], [1.55, 'gallop'], [1.65, 'clang', { dust: [-0.2, 0.8, 8], shake: 0.12 }], [3.1, 'creak'], [3.75, 'thud', { dust: [-0.8, 0.1, 26], shake: 0.15 }]] }),
    bishop: staged('screw', { hit: 3.0, take: 4.1,
      a: [[0.35, 'raise', { z: -0.95, yaw: 90 }], ...circling('jab', 0.4, 3.3, { r: 0.95, from: 180, turns: -4, face: -90, gait: 1.2, lean: 6, speed: k => k * (0.6 + 0.4 * k) }).map(f => [f[0], 'raise', f[2]]), [3.3, 'raise', { yaw: 90 }], [3.8, 'peer', { yaw: 0, gait: 0, lean: 0 }]],
      v: [[0.6, 'preach'], [1.1, 'stagger', { yaw: 120 }], [1.7, 'stagger', { yaw: -200, ease: 'in' }], [2.3, 'flail', { yaw: -900, ease: 'line' }], [3.3, 'cheer', { yaw: -2900, y: -1.9, ease: 'line' }], [3.32, 'cheer', gone]],
      cues: [[0.4, 'neigh'], [0.7, 'gallop'], [1.2, 'gallop'], [1.7, 'gallop'], [2.2, 'gallop'], [2.4, 'drill', { dust: [0, 0.05, 10] }], [2.8, 'drill', { dust: [0, 0.05, 14] }], [3.2, 'pop', { dust: [0, 0.05, 14] }]] }),
    rook: staged('backkick', { hit: 1.65, take: 3.0,
      a: [[0.6, 'stand', { yaw: 180, z: -0.95 }], [0.95, 'stand', { z: -0.78, hy: 70, ty: 50 }], [1.35, 'peer', { lean: -10, hy: 40 }], [1.65, 'jab', { lean: 36, y: 0.2, rl: -96, ll: -96, mane: 20, ease: 'in' }], [1.95, 'stand', { lean: 0, y: 0 }], [2.5, 'wave', { hy: 60 }], [2.95, 'stand', { yaw: 360 }]],
      v: [[0.6, 'shrug'], [1.0, 'laugh', { shiver: 0.3 }], [1.6, 'laugh'], [1.65, 'stagger', { shiver: 0 }], [2.5, 'flail', { z: 8, y: 3.4, lean: -720, ease: 'line' }], [2.5, 'flail', gone]],
      cues: [[0.5, 'tick'], [0.9, 'laugh'], [1.65, 'crash', { dust: [0, 0.6, 26], shake: 0.35 }], [1.8, 'whistle'], [2.5, 'ding']] }),
    queen: staged('flower', { hit: 3.2, take: 4.7,
      a: [[0.5, 'bow', { z: -0.9 }], [0.95, 'offer', { tp: 26, hp: -10 }], [1.6, 'offer', { tp: 26 }], [2.0, 'stand', { z: -1.0 }], [2.5, 'plug', { yaw: 180, z: -1.15, mane: 14 }], [3.6, 'plug'], [4.0, 'peer', { yaw: 360 }], [4.2, 'gaze'], [4.6, 'stand']],
      v: [[0.6, 'preen'], [1.2, 'preen', { hp: 10, z: -0.05 }], [1.6, 'offer', { z: -0.16, tp: 10 }], [2.0, 'offer', { z: 0, le: 90, hp: 20 }], [2.5, 'offer', { le: 90, hp: 34, hy: 10 }], [2.9, 'offer', { le: 60, hp: 10, hy: -14 }], [3.2, 'stagger', { le: 40 }], [3.7, 'flail', { y: 7, yaw: 900, ease: 'line' }], [3.7, 'flail', gone]],
      things: { 'flower/rose': [[0.6, { z: -0.62, y: 0.5, show: 1 }], [1.6, { z: -0.58, y: 0.7 }], [2.0, { z: -0.36, y: 0.98 }], [3.2, { z: -0.32, y: 1.0, show: 0 }]], crown: [[3.7, { y: 6, show: 1 }], [4.35, { y: 0.02, roll: 360, ease: 'in' }], [4.6, { y: 0.02, z: 0.1 }], [4.7, { size: 0.01, show: 0 }]] },
      cues: [[2.1, 'tick'], [2.35, 'tick'], [2.6, 'tick'], [2.8, 'tick'], [2.95, 'tick'], [3.08, 'tick'], [3.2, 'boom', { dust: [0, 0.8, 60], shake: 0.4 }], [3.3, 'whistle'], [4.35, 'clang']] }),
  },
  // ---- The bishop: talks first
  bishop: {
    pawn: staged('snuffed', { hit: 1.2, take: 3.2,
      a: [[0.4, 'bow', { hp: 0, tp: 20 }], [0.85, 'raise'], [1.2, 'raise', { ra: 100, tp: 14, ease: 'in' }], [2.1, 'raise', { ra: 100, tp: 14 }], [2.5, 'raise', { hp: -8 }], [3.1, 'bow', { tp: 16 }]],
      v: [[0.4, 'raise'], [0.8, 'gaze'], [1.15, 'cower'], [1.6, 'cower', { shiver: 1.2 }], [1.9, 'doze', { shiver: 0, tall: 0.8 }], [1.95, 'doze', gone]],
      things: { 'cloche/snuffer': [[0.5, { y: 4, show: 1 }], [1.2, { y: 0, ease: 'in' }], [1.35, { roll: 5 }], [1.5, { roll: -5 }], [1.65, { roll: 4 }], [1.8, { roll: 0 }], [2.2, { y: 0 }], [2.9, { y: 5, ease: 'in', show: 0 }]] },
      cues: [[0.5, 'mumble'], [1.2, 'clang', { shake: 0.15 }], [1.4, 'knock'], [1.55, 'knock'], [1.7, 'knock'], [2.3, 'fizz', { dust: [0, 0.4, 18] }], [2.7, 'ding']] }),
    knight: staged('pepper', { hit: 3.05, take: 4.1,
      a: [[0.5, 'raise', { z: -0.8, ip: 120 }], [0.7, 'raise', { ra: 130, ip: 150 }], [0.85, 'raise', { ip: 120 }], [1.0, 'raise', { ra: 130, ip: 150 }], [1.15, 'raise', { ip: 120 }], [1.5, 'stand', { z: -1.0 }], [2.0, 'stand', { hr: 12 }], [2.9, 'guard'], [3.2, 'guard'], [3.6, 'preach', { la: 100 }], [4.0, 'stand']],
      v: [[0.6, 'gaze'], [1.2, 'sniff', { lean: -8, mane: -30 }], [1.35, 'sneeze', { lean: 12, z: 0.1, mane: 34, ease: 'in' }], [1.9, 'sniff', { lean: -14, mane: -36 }], [2.05, 'sneeze', { lean: 16, z: 0.24, mane: 40, ease: 'in' }], [2.9, 'sniff', { lean: -24, mane: -44, z: 0.1 }], [3.05, 'sneeze', { lean: 24, mane: 50, z: 0.2, ease: 'in' }], [3.8, 'flail', { z: 8, y: 2.6, lean: -400, arc: 0.4, ease: 'line' }], [3.8, 'flail', gone]],
      cues: [[0.7, 'shake', { dust: [-0.2, 1.3, 5] }], [1.0, 'shake', { dust: [-0.2, 1.3, 5] }], [1.35, 'sneeze', { dust: [-0.4, 0.8, 5] }], [2.05, 'sneeze', { dust: [-0.4, 0.8, 9], shake: 0.1 }], [3.05, 'sneeze', { dust: [-0.4, 0.8, 26], shake: 0.3 }], [3.15, 'whistle'], [3.8, 'ding']] }),
    bishop: staged('sermon', { hit: 3.6, take: 4.7,
      a: [[0.4, 'preach'], [0.8, 'preach2'], [1.2, 'preach'], [1.6, 'preach2'], [2.0, 'preach'], [2.4, 'preach2'], [2.8, 'preach', { tp: 14 }], [3.2, 'preach2', { tp: -10 }], [3.6, 'preach'], [4.0, 'stand', { hr: 10 }], [4.5, 'bow', { tp: 22 }]],
      v: [[0.5, 'preach2'], [0.9, 'preach'], [1.4, 'stand', { hr: 10 }], [1.9, 'doze', { hp: 24 }], [2.2, 'stand', { hp: -14 }], [2.8, 'doze', { lean: -6 }], [3.15, 'doze', { lean: 7 }], [3.6, 'doze', { lean: -88, hp: 10, ease: 'in' }], [4.1, 'doze', { hp: 10 }], [4.5, 'doze', { y: -0.8, hp: 10 }], [4.5, 'doze', gone]],
      things: { scroll: [[0.7, { z: -0.62, y: 0.75, tall: 0.1, show: 1 }], [3.4, { tall: 1 }], [4.0, { tall: 1 }], [4.3, { tall: 0.05, show: 0 }]] },
      cues: [[0.4, 'mumble'], [0.9, 'mumble'], [1.4, 'mumble'], [1.9, 'mumble'], [2.4, 'mumble'], [2.8, 'snore'], [3.6, 'thud', { dust: [0.6, 0.1, 20], shake: 0.15 }], [4.0, 'snore']] }),
    rook: staged('trumpet', { hit: 2.95, take: 3.9,
      a: [[0.4, 'blow'], [0.9, 'blow', { tp: -24, tall: 1.06 }], [1.1, 'puffed', { tall: 1, shiver: 0.4, ease: 'in' }], [3.0, 'puffed', { tp: 16 }], [3.3, 'stand', { shiver: 0, tp: -8 }], [3.8, 'stand', { hp: 10 }]],
      v: [[0.5, 'shrug'], [1.1, 'guard'], [1.8, 'stagger', { shiver: 1.4 }], [2.3, 'flail', { shiver: 2.4, tall: 0.86, wide: 1.06 }], [2.65, 'flail', { shiver: 3, tall: 0.6, wide: 1.2 }], [2.95, 'flail', { tall: 0.3, wide: 1.35, ease: 'in' }], [3.1, 'flail', { tall: 0.03, wide: 1.6, ease: 'in' }], [3.12, 'flail', gone]],
      things: { trumpet: [[0.3, { z: -0.62, y: 1.02, lean: 90, show: 1 }], [0.9, { y: 1.1, z: -0.68 }], [1.1, { y: 1.0, z: -0.52 }], [3.2, { y: 0.98 }], [3.3, { show: 0 }]] },
      cues: [[1.1, 'trumpet'], [1.7, 'rumble', { dust: [0, 1.2, 6] }], [2.1, 'trumpet'], [2.3, 'rumble', { dust: [0, 1.0, 12], shake: 0.12 }], [2.65, 'rumble', { dust: [0, 0.7, 16], shake: 0.16 }], [3.0, 'crash', { dust: [0, 0.2, 60], shake: 0.35 }]] }),
    queen: staged('mirror', { hit: 2.95, take: 4.0,
      a: [[0.5, 'guard', { z: -1.08 }], [0.9, 'hold', { tool: 0 }], [2.6, 'hold', { tool: 0, hr: 10 }], [2.95, 'hold', { tool: 0, tp: -10 }], [3.2, 'hold', { tool: 0 }], [3.6, 'hold', { tool: 0, rs: -24, ls: -24 }], [3.9, 'stand']],
      v: [[0.45, 'raise', { z: -0.06 }], [0.9, 'raise', { ra: 150, ease: 'in' }], [1.3, 'stand', { hp: 8, z: 0 }], [1.7, 'preen'], [2.1, 'preen', { hy: -26, tr: -8, ty: 20 }], [2.5, 'peer', { tp: 18, z: -0.12 }], [2.75, 'peer', { tp: 24, z: -0.14, size: 0.94 }], [3.05, 'flail', { z: -0.56, y: 0.75, size: 0.04, roll: 300, ease: 'in' }], [3.06, 'flail', gone]],
      things: { mirror: [[0.75, { z: -0.62, y: 0.05, size: 0.05, show: 1 }], [1.0, { size: 1 }], [2.95, { size: 1 }], [3.08, { size: 1.12 }], [3.25, { size: 1 }], [3.65, { wide: 0.06 }], [3.8, { size: 0.02, show: 0 }]] },
      cues: [[0.9, 'swish'], [1.0, 'ding'], [1.8, 'ding'], [2.95, 'slurp', { dust: [-0.55, 0.8, 10] }], [3.65, 'knock'], [3.8, 'pop']] }),
  },
  // ---- The rook: a building
  rook: {
    pawn: staged('oven', { hit: 1.75, take: 4.3,
      a: [[0.5, 'stand', { z: -0.78, gait: 0.5, tool: 0 }], [0.8, 'hold', { gait: 0, door: 1 }], [1.1, 'hold', { door: 1, tp: 10 }], [1.45, 'lift', { door: 1, ra: 120, la: 120, tp: 0 }], [1.75, 'hold', { door: 1, re: 80, le: 80 }], [1.95, 'stand', { door: 0, ease: 'in' }], [2.1, 'laugh', { shiver: 1 }], [2.9, 'laugh', { tall: 0.92, wide: 1.08 }], [3.05, 'cheer', { shiver: 0, tall: 1.1, wide: 0.95 }], [3.3, 'stand', { tall: 1, wide: 1 }], [4.0, 'laugh']],
      v: [[0.6, 'gaze'], [1.05, 'cower'], [1.45, 'flail', { y: 0.95, z: -0.18 }], [1.75, 'flail', { y: 0.4, z: -0.52, size: 0.34, lean: 70, ease: 'in' }], [1.76, 'flail', gone]],
      things: { 'bun/ball': [[3.05, { z: -0.78, y: 1.4, show: 1 }], [3.55, { z: -0.2, y: 0.08, arc: 0.9, ease: 'line' }], [3.75, { z: 0, y: 0.08, arc: 0.15, ease: 'line' }], [4.1, { size: 1 }], [4.25, { size: 0.05, show: 0 }]] },
      cues: [[0.7, 'creak'], [1.1, 'squeak'], [1.75, 'gulp'], [1.95, 'clang', { shake: 0.12 }], [2.2, 'rumble'], [2.6, 'rumble'], [2.95, 'ding'], [3.05, 'pop', { dust: [-0.78, 1.5, 34] }], [3.55, 'knock']] }),
    knight: staged('masonry', { hit: 1.35, take: 2.9,
      a: [[0.5, 'cower', { tall: 0.74, wide: 1.12 }], [0.7, 'lift', { tall: 1.1, wide: 0.95, y: 0.6, z: -0.7, ease: 'out' }], [1.0, 'cheer', { y: 2.3, z: -0.1, tall: 1, wide: 1, ease: 'out' }], [1.35, 'sit', { y: 0.03, z: 0, ease: 'in' }], [1.45, 'sit', { tall: 0.8, wide: 1.14 }], [1.6, 'sit', { tall: 1, wide: 1 }], [1.9, 'stand', { yaw: 26 }], [2.1, 'stand', { yaw: -26 }], [2.3, 'stand', { yaw: 26 }], [2.5, 'stand', { yaw: 0 }], [2.8, 'laugh', { y: 0 }]],
      v: [[0.6, 'stand', { hp: 10 }], [1.0, 'gaze', { mane: -40 }], [1.33, 'cower', { mane: 20 }], [1.38, 'flail', { tall: 0.04, wide: 1.8, ease: 'in' }], [2.3, 'flail', { wide: 1.6 }], [2.4, 'flail', gone]],
      cues: [[0.65, 'swish'], [1.1, 'whistle'], [1.36, 'crash', { dust: [0, 0.1, 50], shake: 0.45 }], [1.9, 'crunch'], [2.1, 'crunch'], [2.3, 'crunch', { dust: [0, 0.1, 10] }]] }),
    bishop: staged('slam', { hit: 3.0, take: 3.7,
      a: [[0.6, 'hold', { z: -0.72, gait: 0.4, tool: 0 }], [0.85, 'lift', { gait: 0, tool: 0 }], [1.15, 'hold', { tr: -26, ty: 34, tp: 14, tool: 0, ease: 'in' }], [1.45, 'lift', { tool: 0 }], [1.75, 'hold', { tr: 26, ty: -34, tp: 14, tool: 0, ease: 'in' }], [2.05, 'lift', { tool: 0 }], [2.35, 'hold', { tr: -26, ty: 34, tp: 14, tool: 0, ease: 'in' }], [2.75, 'lift', { tool: 0, tp: -20 }], [3.0, 'hold', { tool: 0, tp: 24, ease: 'in' }], [3.5, 'stand', { hp: 8 }]],
      v: [[0.5, 'preach'], [0.85, 'flail', { y: 0.95, z: -0.42 }], [1.15, 'flail', { y: 0.12, x: 0.34, roll: 92, ease: 'in' }], [1.45, 'flail', { y: 0.95, x: 0, roll: 0 }], [1.75, 'flail', { y: 0.12, x: -0.34, roll: -92, ease: 'in' }], [2.05, 'flail', { y: 0.95, x: 0, roll: 0 }], [2.35, 'flail', { y: 0.12, x: 0.34, roll: 92, ease: 'in' }], [2.75, 'flail', { y: 1.3, x: 0, roll: 0, z: -0.8, lean: 30 }], [3.0, 'flail', { y: 1.0, z: -0.2, lean: -40, ease: 'in' }], [3.6, 'flail', { y: 3.4, z: 7, lean: -760, ease: 'line' }], [3.6, 'flail', gone]],
      cues: [[0.5, 'mumble'], [1.15, 'thud', { dust: [-0.4, 0.1, 12], shake: 0.25 }], [1.75, 'thud', { dust: [-0.4, 0.1, 12], shake: 0.25 }], [2.35, 'thud', { dust: [-0.4, 0.1, 12], shake: 0.25 }], [3.0, 'swish'], [3.1, 'whistle'], [3.6, 'ding']] }),
    rook: staged('belly', { hit: 2.75, take: 4.0,
      a: [[0.5, 'shrug', { z: -1.15, lean: -8 }], [0.9, 'stagger', { z: -0.72, lean: 10, ease: 'in' }], [1.3, 'stagger', { z: -1.16, lean: -10, ease: 'out' }], [1.75, 'stagger', { z: -0.7, lean: 12, ease: 'in' }], [2.2, 'stagger', { z: -1.28, lean: -14, ease: 'out' }], [2.75, 'stagger', { z: -0.55, lean: 18, ease: 'in' }], [3.1, 'stand', { lean: 0, z: -0.6 }], [3.8, 'laugh', { shiver: 0.3 }]],
      v: [[0.5, 'shrug', { z: 0.15, lean: -8 }], [0.9, 'stagger', { z: -0.06, lean: 10, ease: 'in' }], [1.3, 'stagger', { z: 0.2, lean: -10, ease: 'out' }], [1.75, 'stagger', { z: -0.06, lean: 12, ease: 'in' }], [2.2, 'stagger', { z: 0.26, lean: -14, ease: 'out' }], [2.75, 'stagger', { z: 0.08, lean: 6, ease: 'in' }], [3.1, 'flail', { z: 0.3, lean: -88, y: 0.35, ease: 'in' }], [3.9, 'flail', { z: 6, lean: -88 - 1080, ease: 'line' }], [3.9, 'flail', gone]],
      cues: [[0.9, 'thud', { dust: [-0.4, 0.6, 8], shake: 0.2 }], [1.75, 'thud', { dust: [-0.4, 0.6, 10], shake: 0.25 }], [2.75, 'boing', { dust: [-0.3, 0.6, 18], shake: 0.35 }], [3.1, 'crash', { dust: [0.6, 0.1, 20], shake: 0.2 }], [3.35, 'rumble'], [3.7, 'rumble']] }),
    queen: staged('bell', { hit: 3.0, take: 3.8,
      a: [[0.5, 'shrug'], [0.85, 'stand', { tp: -6 }], [0.92, 'stand', { shiver: 1.2 }], [1.6, 'stand', { shiver: 0 }], [2.0, 'laugh', { shiver: 0.3 }], [2.9, 'laugh'], [3.1, 'stand', { shiver: 0 }], [3.6, 'peer', { tp: 20 }]],
      v: [[0.45, 'raise', { z: -0.3 }], [0.68, 'raise', { tp: -20 }], [0.9, 'strike', { ease: 'in' }], [0.95, 'strike', { shiver: 2 }], [1.5, 'hold', { shiver: 3, z: -0.16 }], [2.1, 'cheer', { shiver: 3.4, z: -0.04, yaw: 240, wide: 0.86, tall: 1.08 }], [2.7, 'cheer', { shiver: 4, z: 0, yaw: 420, wide: 0.6, tall: 1.2 }], [3.0, 'cheer', { shiver: 4, yaw: 600, wide: 1.5, tall: 0.5, ease: 'in' }], [3.04, 'cheer', gone]],
      cues: [[0.9, 'bell', { shake: 0.2 }], [1.5, 'bell'], [2.1, 'bell'], [2.6, 'rumble'], [3.02, 'pop', { dust: [0, 0.7, 60], shake: 0.2 }]] }),
  },
  // ---- The queen: hasn't the time
  queen: {
    pawn: staged('flicked', { hit: 1.05, take: 3.6,
      a: [[0.4, 'preen'], [0.8, 'raise'], [1.05, 'jab', { ease: 'in' }], [1.5, 'stand', { hp: 20 }], [1.9, 'peer', { z: -0.82, tp: 56, la: 70, le: 6 }], [2.4, 'offer', { le: 60, tp: 0 }], [2.75, 'offer', { le: 100, hr: 12 }], [2.95, 'offer', { le: 4, ease: 'in' }], [3.4, 'preen', { hp: -20 }]],
      v: [[0.5, 'raise'], [1.0, 'raise', { tp: -14 }], [1.05, 'stagger'], [1.3, 'flail', { size: 0.1, yaw: 900 }], [1.31, 'flail', gone]],
      things: { 'bun/ball': [[1.3, { z: 0, y: 0.1, size: 0.5, show: 1 }], [1.45, { size: 1.2 }], [1.6, { size: 1 }], [1.9, { z: -0.3, y: 0.08 }], [2.4, { z: -0.56, y: 1.02, size: 0.8 }], [2.93, { z: -0.6, y: 1.05 }], [3.6, { z: 7, y: 3, arc: 0.6, ease: 'line', show: 0 }]] },
      cues: [[0.8, 'swish'], [1.05, 'zap', { dust: [0, 0.5, 26] }], [1.45, 'pop'], [2.95, 'tick'], [3.05, 'whistle'], [3.6, 'ding']] }),
    knight: staged('hoop', { hit: 2.35, take: 3.7,
      a: [[0.4, 'raise'], [0.65, 'strike', { ease: 'in' }], [1.1, 'point', { x: -0.3, z: -0.9 }], [1.5, 'raise'], [1.72, 'strike', { ease: 'in' }], [2.3, 'point'], [2.9, 'bow'], [3.5, 'bow', { tp: 40 }]],
      v: [[0.65, 'stand'], [0.75, 'stand', { arc: 0.12 }], [1.2, 'stand', { yaw: 0, z: -0.25, mane: -10 }], [1.5, 'stand', { lean: -28, mane: -20 }], [1.75, 'stand', { lean: -28, mane: -20 }], [1.95, 'jab', { lean: 6, z: 0.1, gait: 1.2 }], [2.35, 'cheer', { z: 0.74, y: 0.35, gait: 0, lean: 8, arc: 0.25, size: 0.72, ease: 'line' }], [2.36, 'cheer', gone]],
      things: { hoop: [[0.9, { z: 0.74, y: 0.95, size: 0.05, show: 1 }], [1.2, { size: 1 }], [2.36, {}], [2.45, { size: 1.15 }], [2.6, { size: 1 }], [3.1, { size: 0.02, roll: 360, show: 0 }]] },
      cues: [[0.65, 'whip'], [1.2, 'ding'], [1.72, 'whip'], [1.8, 'neigh'], [2.36, 'zap', { dust: [0.74, 0.9, 34] }], [3.1, 'pop']] }),
    bishop: staged('kiss', { hit: 3.35, take: 4.3,
      a: [[0.6, 'stand', { z: -0.72, gait: 0.4, hr: 10 }], [0.9, 'offer', { gait: 0, tp: 6 }], [1.2, 'offer', { tp: 24, hp: -6, z: -0.64 }], [1.5, 'stand', { z: -0.85 }], [2.2, 'preen'], [3.0, 'gaze', { la: 20, le: 20 }], [3.35, 'gaze', { la: 20, le: 20 }], [4.0, 'wave']],
      v: [[0.5, 'guard'], [1.0, 'guard', { hp: -10 }], [1.25, 'stagger', { hs: 1.05 }], [1.6, 'stagger', { hs: 1.45 }], [1.75, 'stagger', { hs: 1.4 }], [2.1, 'flail', { hs: 1.9, y: 0.12 }], [2.7, 'flail', { hs: 2.5, y: 0.8, roll: 6 }], [3.3, 'flail', { hs: 3.0, y: 2.1, roll: -6, ease: 'line' }], [3.35, 'flail', { hs: 3.5, y: 2.2 }], [3.35, 'flail', gone]],
      things: { heart: [[1.2, { z: -0.35, y: 1.35, size: 0.1, show: 1 }], [1.5, { size: 1, y: 1.6 }], [2.1, { size: 1, y: 2.0 }], [2.3, { size: 0.02, show: 0 }]], mitre: [[3.35, { y: 3.4, show: 1 }], [3.95, { y: 0, roll: 340, ease: 'in' }], [4.15, { y: 0 }], [4.3, { size: 0.02, show: 0 }]] },
      cues: [[1.2, 'kiss'], [1.6, 'squeak'], [2.1, 'squeak'], [2.7, 'squeak'], [3.35, 'pop', { dust: [0, 3.0, 46], shake: 0.12 }], [3.95, 'thud', { dust: [0, 0.1, 6] }]] }),
    rook: staged('above', { hit: 2.3, take: 3.9,
      a: [[0.5, 'wave', { tool: 1 }], [0.62, 'wave', { le: 50 }], [1.0, 'preen', { hp: 24 }], [2.2, 'preen', { hp: 24, hy: 0 }], [2.32, 'preen', { hp: 24, y: 0.08 }], [2.5, 'preen', { y: 0 }], [3.4, 'preen', { hp: -10 }]],
      v: [[0.6, 'shrug'], [1.0, 'stand', { hy: 40 }], [1.4, 'stand', { hy: -40 }], [1.8, 'gaze'], [2.28, 'cower'], [2.32, 'cower', { tall: 0.04, wide: 1.5, ease: 'in' }], [2.9, 'cower'], [2.91, 'cower', gone]],
      things: { shade: [[0.9, { y: 0.008, size: 0.1, show: 1 }], [2.3, { size: 1, ease: 'in' }], [2.6, { size: 1 }], [3.4, { size: 0.05, show: 0 }]], 'sack/stamp': [[1.2, { y: 8, show: 1 }], [2.3, { y: 0.05, ease: 'in' }], [2.42, { tall: 0.86 }], [2.55, { tall: 1 }], [2.9, { y: 0.05 }], [3.6, { y: 8, ease: 'in', show: 0 }]] },
      cues: [[0.6, 'tick'], [1.3, 'whistle'], [2.3, 'crash', { dust: [0, 0.1, 60], shake: 0.5 }], [3.0, 'creak']] }),
    queen: staged('hammer', { hit: 3.6, take: 4.5,
      a: [[0.35, 'windup', { z: -0.72 }], [0.55, 'slap', { ease: 'in' }], [0.8, 'stand', { hp: -10 }], [1.02, 'stagger', { hy: 60, tp: 0 }], [1.4, 'hold', { tool: 0 }], [1.9, 'hold', { tool: 0, tp: -16 }], ...circling('hold', 1.9, 3.6, { r: 0, cz: -0.72, from: 0, turns: 3, face: 0, speed: k => k * (0.35 + 0.65 * k), tool: 0, tp: -16 }), [3.6, 'hold', { yaw: 0, tool: 0 }], [4.0, 'wave'], [4.4, 'preen']],
      v: [[0.5, 'stand'], [0.6, 'stagger', { hy: 60, tp: 0 }], [0.85, 'windup'], [1.0, 'slap', { ease: 'in' }], [1.4, 'cower'], [1.5, 'flail', { z: 0.2, yaw: 0, lean: -10 }], ...circling('cheer', 1.9, 3.6, { r: 1.4, cz: -0.72, from: 0, turns: 3, face: 0, speed: k => k * (0.35 + 0.65 * k), lean: -80, y: 1.35 }), [4.2, 'flail', { x: 0, z: 9, y: 3.6, lean: -640, yaw: 1080, ease: 'line' }], [4.2, 'flail', gone]],
      cues: [[0.55, 'slap'], [1.0, 'slap'], [2.0, 'swish'], [2.5, 'swish'], [2.85, 'swish'], [3.1, 'swish'], [3.35, 'swish'], [3.6, 'whistle', { shake: 0.1 }], [4.2, 'ding']] }),
  },
  // ---- The king: would rather sit
  king: {
    pawn: staged('boot', { hit: 1.85, take: 3.0,
      a: [[0.5, 'point', { z: -0.8 }], [1.2, 'point', { tp: 6 }], [1.6, 'kickback', { z: -0.72 }], [1.85, 'kick', { ease: 'in' }], [2.1, 'kick'], [2.4, 'stand'], [2.9, 'preen', { hp: -8 }]],
      v: [[0.4, 'raise'], [0.8, 'stand', { hy: 40 }], [1.3, 'gaze', { yaw: 20 }], [1.85, 'gaze', { hy: 20 }], [2.0, 'flail', { z: 0.5, y: 0.6, lean: 40, ease: 'out' }], [2.8, 'flail', { z: 9, y: 3, lean: 900, ease: 'line' }], [2.8, 'flail', gone]],
      cues: [[0.5, 'mumble'], [1.85, 'boing', { dust: [0, 0.4, 14], shake: 0.25 }], [2.0, 'whistle'], [2.8, 'ding']] }),
    knight: staged('carried', { hit: 2.75, take: 3.7,
      a: [[0.5, 'stand', { z: -0.85, hr: 10 }], [0.7, 'cower', { tall: 0.9 }], [1.15, 'ride', { z: 0.02, y: 0.86, tall: 1, arc: 0.6 }], [1.6, 'ride', { y: 0.8, ra: 100 }], [1.95, 'ride', { y: 0.6 }], [2.3, 'ride', { y: 0.42, ra: 100 }], [2.75, 'ride', { y: 0, ease: 'in' }], [2.85, 'sit', { tall: 0.84, wide: 1.1 }], [3.0, 'sit', { tall: 1, wide: 1, z: 0 }], [3.4, 'stand', { z: 0 }], [3.6, 'shrug', { z: 0 }]],
      v: [[0.5, 'bow', { mane: 10 }], [0.9, 'stand', { yaw: 0 }], [1.15, 'cower', { tall: 0.86, mane: 20 }], [1.6, 'cower', { tall: 0.8, shiver: 1 }], [1.95, 'cower', { tall: 0.6, shiver: 1.6 }], [2.3, 'cower', { tall: 0.42, wide: 1.2, shiver: 2 }], [2.75, 'flail', { tall: 0.04, wide: 1.8, ease: 'in' }], [3.2, 'flail', { shiver: 0 }], [3.3, 'flail', gone]],
      cues: [[0.6, 'mumble'], [1.15, 'thud', { shake: 0.1 }], [1.3, 'neigh'], [1.95, 'creak'], [2.3, 'creak'], [2.75, 'splat', { dust: [0, 0.1, 34], shake: 0.3 }]] }),
    bishop: staged('sprung', { hit: 3.1, take: 4.2,
      a: [[0.6, 'stand', { z: -0.8, hp: 8 }], [1.0, 'raise'], [1.2, 'strike', { ease: 'in' }], [1.55, 'raise'], [1.75, 'strike', { ease: 'in' }], [2.1, 'raise', { arc: 0.2 }], [2.3, 'strike', { ease: 'in', tp: 40 }], [2.8, 'peer'], [3.05, 'peer', { tp: 50 }], [3.2, 'stagger', { z: -1.0 }], [3.6, 'gaze'], [4.1, 'shrug']],
      v: [[0.5, 'bow'], [0.9, 'bow', { tp: 40 }], [1.15, 'stand', { hp: -14 }], [1.22, 'cower', { tall: 0.66, wide: 1.14, ease: 'in' }], [1.72, 'cower', { tall: 0.7 }], [1.77, 'cower', { tall: 0.4, wide: 1.3, ease: 'in' }], [2.27, 'cower', { tall: 0.44 }], [2.32, 'cower', { tall: 0.14, wide: 1.5, ease: 'in' }], [3.0, 'cower', { shiver: 1.4 }], [3.1, 'cheer', { tall: 1.7, wide: 0.7, shiver: 0, y: 0.3, ease: 'in' }], [3.6, 'cheer', { y: 7.5, tall: 1.4, ease: 'line' }], [3.6, 'cheer', gone]],
      cues: [[0.5, 'mumble'], [1.2, 'knock', { shake: 0.12 }], [1.75, 'knock', { shake: 0.12 }], [2.3, 'thud', { dust: [0, 0.2, 12], shake: 0.2 }], [2.6, 'creak'], [3.1, 'boing', { dust: [0, 0.2, 20], shake: 0.15 }], [3.6, 'ding']] }),
    rook: staged('wound', { hit: 2.7, take: 4.3,
      a: [[0.6, 'offer', { z: -0.86 }], [0.9, 'offer', { tr: -10, le: 0 }], [1.1, 'offer', { tr: 12 }], [1.35, 'offer', { tr: -10 }], [1.55, 'offer', { tr: 12 }], [1.8, 'offer', { tr: -10 }], [2.0, 'offer', { tr: 12 }], [2.3, 'stand', { z: -1.0 }], [2.9, 'point', { hy: 0 }], [3.9, 'wave']],
      v: [[0.5, 'shrug'], [0.8, 'stand', { hp: 30 }], [2.05, 'stand', { hp: 30 }], [2.4, 'hold', { shiver: 1.6 }], [2.7, 'hold', { shiver: 0, yaw: 360 }], [3.8, 'hold', { z: 1.5, gait: 1.1, size: 0.3, ease: 'line' }], [4.0, 'hold', { z: 1.7, size: 0.04 }], [4.0, 'hold', gone]],
      things: { key: [[0.55, { z: -0.62, y: 0.6, show: 1 }], [0.8, { z: -0.5 }], [0.9, { roll: 0 }], [1.1, { roll: 180 }], [1.35, { roll: 180 }], [1.55, { roll: 360 }], [1.8, { roll: 360 }], [2.0, { roll: 540 }], [2.3, { z: -0.75 }], [2.4, { size: 0.02, show: 0 }]] },
      cues: [[0.8, 'tick'], [1.0, 'ratchet'], [1.45, 'ratchet'], [1.9, 'ratchet'], [2.4, 'rumble'], [2.8, 'tick'], [3.0, 'tick'], [3.2, 'tick'], [3.4, 'tick'], [3.6, 'tick'], [4.0, 'pop', { dust: [1.7, 0.1, 14] }]] }),
    queen: staged('waltz', { hit: 3.7, take: 4.8,
      a: [[0.5, 'bow'], [0.95, 'waltz', { z: -0.62 }], ...circling('waltz', 1.0, 2.8, { r: 0.3, cz: -0.32, from: 180, turns: 2, face: 180, gait: 0.35 }), [2.8, 'waltz', { yaw: 0 }], [3.1, 'dip', { gait: 0, z: -0.7 }], [3.55, 'dip', { hy: 50 }], [3.7, 'shrug'], [4.2, 'peer', { tool: 0 }], [4.6, 'shrug', { tool: 0 }]],
      v: [[0.5, 'preen'], [0.95, 'waltz', { z: -0.02 }], ...circling('waltz', 1.0, 2.8, { r: 0.3, cz: -0.32, from: 0, turns: 2, face: 180, gait: 0.35 }), [2.8, 'waltz', { yaw: 180 }], [3.1, 'dip', { gait: 0, z: -0.1, lean: -46, tp: -10, y: 0.12 }], [3.65, 'dip', { lean: -48, tp: -10 }], [4.15, 'flail', { y: -2.2, lean: -20, ease: 'in' }], [4.16, 'flail', gone]],
      things: { hole: [[3.0, { z: 0.02, y: 0.006, size: 0.02, show: 1 }], [3.35, { size: 1.15 }], [4.3, { size: 1.15 }], [4.55, { size: 0.02, show: 0 }]] },
      cues: [[1.0, 'waltz'], [1.6, 'waltz'], [2.2, 'waltz'], [3.1, 'creak'], [3.75, 'whistle'], [4.4, 'thud', { dust: [0, 0.05, 14] }]] }),
  },
};
export const KINDS = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
export const sceneFor = (attacker, victim) => FIGHTS[KINDS[attacker]][KINDS[victim]];
export const allScenes = () => Object.entries(FIGHTS).flatMap(([a, all]) => Object.entries(all).map(([v, scene]) => ({ a, v, scene })));
// The whole scene, or only from just before the moment that matters, and that half as fast again.
export const startOf = (scene, short) => short ? Math.max(0, scene.hit - 0.8) : 0;
export const lengthFor = (scene, short) => (scene.end - startOf(scene, short)) / (short ? 1.5 : 1);
// Everything in the scene at time t: both bodies, and the things in play as { what, ... }. army: 0 or 1, the attacker's.
export function sceneAt(scene, t, army = 0, still = false) { return { a: bodyAt(scene.a, t, still), v: bodyAt(scene.v, t, still), things: scene.things.map(({ what, line }) => ({ what: what[army] ?? what[0], ...thingAt(line, t) })) }; }
// The cues that fall after t0, up to and with t1.
export const cuesIn = (scene, t0, t1) => scene.cues.filter(([t]) => t > t0 && t <= t1);
