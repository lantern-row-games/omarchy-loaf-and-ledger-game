// ---- The cast: every person built from simple shapes, joint by joint ------------------------------
// The Loaf is made of round shapes and pale colours, the Ledger of boxes and points and dark ones, so that the two can be
// told apart without any colour at all. Everyone faces +z and stands on y = 0. One square is 1.
const CREAM = mix(mix(PALETTE.yellow, '#ffffff', 0.82), PALETTE.orange, 0.06);
const CRUST = mix(mix(PALETTE.orange, PALETTE.yellow, 0.45), '#7a4a1e', 0.35);
const JAM = mix(PALETTE.red, '#8a1030', 0.25);
const SUGAR = mix(PALETTE.yellow, '#ffffff', 0.93);
const SOOT = mix(mix(PALETTE.blue, '#10121c', 0.78), PALETTE.magenta, 0.06);
const SLATE = mix(mix(PALETTE.blue, '#1d2233', 0.8), PALETTE.magenta, 0.1);
const PAPER = mix(PALETTE.cyan, '#e8edf0', 0.8);
const STEEL = mix(PALETTE.cyan, '#5d6a78', 0.55);
const WAX = mix(PALETTE.magenta, '#5a1f6a', 0.2);
const GILT = mix(PALETTE.yellow, '#d9a020', 0.4);
const SKIN = ['#f0c8a4', '#8d5a3a', '#d9a077', '#855638', '#e6b48e', '#b57a50', '#f3d3b8'].map(c => new THREE.Color(c));
const HAIR = new THREE.Color('#3b2419');
const BLACK = new THREE.Color('#17151a');
const WHITE = new THREE.Color('#fbf8f2');
const EMBER = mix(PALETTE.orange, '#ff7a1a', 0.5);
const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 16, 11).scale(sx, sy, sz);
const slab = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tube = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 4, 10);
const hoopOf = (r, t, n = 22) => new THREE.TorusGeometry(r, t, 8, n);
const spike = (r, h, n = 4) => new THREE.ConeGeometry(r, h, n);
const turned = (points, n = 22) =>
  new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    n,
  );
const BODY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
const RAD = Math.PI / 180;

// Shapes of one joint, added with their colours and places, become one piece.
class Lump {
  constructor() {
    this.at = [];
    this.up = [];
    this.tint = [];
  }
  add(shape, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD)),
      new THREE.Vector3(1, 1, 1),
    );
    const e = (shape.index ? shape.toNonIndexed() : shape.clone()).applyMatrix4(m);
    const p = e.attributes.position;
    for (const v of p.array) this.at.push(v);
    for (const v of e.attributes.normal.array) this.up.push(v);
    for (let i = 0; i < p.count; i++) this.tint.push(color.r, color.g, color.b);
    return this;
  }
  done() {
    const e = new THREE.BufferGeometry();
    for (const [name, list] of [
      ['position', this.at],
      ['normal', this.up],
      ['color', this.tint],
    ])
      e.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return e;
  }
}

// Joints and what they hang from. `put` in a plan moves them.
const TREE = {
  hips: 'frame',
  torso: 'hips',
  head: 'torso',
  armR: 'torso',
  armL: 'torso',
  foreR: 'armR',
  foreL: 'armL',
  tool: 'foreR',
  legR: 'hips',
  legL: 'hips',
  shinR: 'legR',
  shinL: 'legL',
  mane: 'hips',
  door: 'torso',
};

const HEIGHT = [0, 1.12, 1.35, 1.45, 1.3, 1.6, 1.72];
function planOf(kind, side) {
  const lumps = {};
  const put = {};
  const lumpOf = name => (lumps[name] ??= new Lump());
  const set = (name, x, y, z = 0) => {
    put[name] = [x, y, z];
  };
  const loaf = side === 0;
  const skin = SKIN[(kind * 3 + side * 2) % 7];
  const cloth = loaf ? CREAM : SLATE;
  const dark = loaf ? CRUST : SOOT;
  const trim = loaf ? JAM : PAPER;
  // Limbs: round sleeves for the Loaf, square ones for the Ledger.
  const limb = (upper, lower, end, x, y, long, thick, color, tip, foot) => {
    const half = long / 2;
    const bar = (h, r) => (loaf ? pill(r, h - r) : slab(r * 1.8, h, r * 1.8));
    for (const [s, up, low] of [
      [-1, upper + 'R', lower + 'R'],
      [1, upper + 'L', lower + 'L'],
    ]) {
      set(up, s * x, y);
      set(low, 0, -half);
      lumpOf(up).add(bar(half, thick), color, 0, -half / 2, 0);
      lumpOf(low).add(bar(half, thick * 0.92), color, 0, -half / 2, 0);
      if (foot)
        lumpOf(low).add(
          loaf ? ball(thick * 1.35, 1, 0.75, 1.55) : slab(thick * 2.1, thick * 1.3, thick * 3.6),
          tip,
          0,
          -half + thick * 0.55,
          thick * 0.8,
        );
      else lumpOf(low).add(ball(thick * 1.12), tip, 0, -half - thick * 0.25, 0);
    }
  };
  const legs = (x, y, long, thick, color, tip) => limb('leg', 'shin', '', x, y, long, thick, color, tip, true);
  const arms = (x, y, long, thick, color, tip = skin) => {
    limb('arm', 'fore', '', x, y, long, thick, color, tip, false);
    set('tool', 0, -long / 2 - thick * 0.3, thick * 0.6);
  };
  const face = (r, { brow = loaf ? HAIR : dark, nose = 1, x = 0.4, y = 0.12, z = 0.86, size = 0.2, stern = loaf ? -8 : 16 } = {}) => {
    const h = lumpOf('head');
    const c = r;
    for (const s of [-1, 1]) {
      h.add(ball(r * size * 1.25, 1, 1.15, 0.6), WHITE, s * x * r, c + y * r, z * r);
      h.add(ball(r * size * 0.72, 1, 1.1, 0.7), BLACK, s * x * r * 0.95, c + y * r, z * r + r * size * 0.62);
      h.add(slab(r * 0.46, r * 0.12, r * 0.14), brow, s * x * r, c + (y + 0.42) * r, z * r * 0.98, 0, 0, s * stern);
    }
    if (nose)
      h.add(
        loaf ? ball(r * 0.23 * nose, 1, 0.95, 1.1) : spike(r * 0.17 * nose, r * 0.62 * nose),
        skin,
        0,
        c - 0.14 * r,
        r * (loaf ? 1.02 : 1.1),
        loaf ? 0 : 100,
        0,
        0,
      );
  };
  const skull = (r, tall = 1) =>
    lumpOf('head').add(loaf ? ball(r, 1, tall, 1) : slab(r * 1.6, r * 1.95 * tall, r * 1.66), skin, 0, r * tall, 0);
  const torso = lumpOf('torso');
  const hips = lumpOf('hips');
  const head = lumpOf('head');
  const tool = lumpOf('tool');
  if (kind === 1) {
    set('hips', 0, 0.3);
    set('torso', 0, 0);
    set('head', 0, 0.35);
    legs(0.085, 0, 0.3, 0.052, dark, loaf ? BLACK : SOOT);
    if (loaf) {
      torso
        .add(ball(0.19, 1, 1.12, 0.92), cloth, 0, 0.16, 0)
        .add(ball(0.18, 0.84, 1, 0.5), CRUST, 0, 0.12, 0.1)
        .add(slab(0.05, 0.05, 0.03), JAM, 0, 0.3, 0.16);
      skull(0.145, 0.95);
      face(0.145);
      head.add(tube(0.13, 0.125, 0.12), SUGAR, 0, 0.3, 0);
      for (const [x, z] of [
        [0.09, 0.05],
        [-0.09, 0.05],
        [0, -0.09],
      ])
        head.add(ball(0.115), SUGAR, x, 0.41, z);
      head.add(ball(0.11), SUGAR, 0, 0.47, 0.02);
      tool.add(tube(0.045, 0.045, 0.3), CRUST, 0, 0.2, 0).add(tube(0.018, 0.018, 0.46, 8), CRUST, 0, 0.2, 0);
    } else {
      torso
        .add(tube(0.15, 0.21, 0.36, 4), cloth, 0, 0.17, 0, 0, 45, 0)
        .add(slab(0.09, 0.2, 0.02), PAPER, 0, 0.23, 0.128, -8, 0, 0)
        .add(spike(0.035, 0.16), WAX, 0, 0.22, 0.145, 172, 0, 0);
      skull(0.14);
      face(0.14);
      head
        .add(slab(0.27, 0.1, 0.27), SOOT, 0, 0.31, 0)
        .add(slab(0.27, 0.025, 0.15), PAPER, 0, 0.27, 0.17, 12, 0, 0)
        .add(slab(0.3, 0.03, 0.3), SOOT, 0, 0.365, 0);
      tool.add(slab(0.07, 0.56, 0.016), PAPER, 0, 0.22, 0);
      for (let i = 0; i < 6; i++) tool.add(slab(i % 2 ? 0.025 : 0.04, 0.012, 0.02), BLACK, 0.02, 0.0 + i * 0.08, 0);
    }
    arms(loaf ? 0.2 : 0.18, 0.29, 0.32, 0.045, loaf ? SUGAR : SOOT);
  } else if (kind === 2) {
    // A horse worn round the waist: a head before, a tail behind, and the rider's own two legs.
    set('hips', 0, 0.36);
    set('torso', 0, 0.13, -0.05);
    set('head', 0, 0.3);
    set('mane', 0, 0.16, 0.22);
    legs(0.1, 0.02, 0.38, 0.055, loaf ? CRUST : SOOT, BLACK);
    const hair = loaf ? CREAM : PAPER;
    const coat = loaf ? CRUST : SLATE;
    const mane = lumpOf('mane');
    if (loaf) {
      hips.add(ball(0.26, 0.88, 0.72, 1.18), coat, 0, 0.04, 0).add(hoopOf(0.17, 0.045), CREAM, 0, 0.17, -0.05, 90);
      for (let i = 0; i < 4; i++) hips.add(ball(0.065 - i * 0.008), hair, 0, 0.1 - i * 0.085, -0.31 - i * 0.03);
      mane
        .add(ball(0.135, 0.82, 1.7, 0.95), coat, 0, 0.17, 0.03, 18)
        .add(ball(0.125, 0.85, 0.85, 1.55), coat, 0, 0.36, 0.17, 24)
        .add(ball(0.078, 1.1, 0.9, 0.8), CREAM, 0, 0.29, 0.32);
      for (const s of [-1, 1]) mane.add(ball(0.045, 0.8, 1.7, 0.7), coat, s * 0.07, 0.5, 0.07).add(ball(0.03), BLACK, s * 0.1, 0.4, 0.19);
      for (let i = 0; i < 5; i++) mane.add(ball(0.062), hair, 0, 0.48 - i * 0.1, -0.02 - i * 0.022);
      torso.add(ball(0.165, 1, 1.15, 0.9), SUGAR, 0, 0.13, 0).add(slab(0.06, 0.3, 0.02), JAM, 0.03, 0.15, 0.14, 0, 0, 34);
      skull(0.13, 0.95);
      face(0.13);
      head
        .add(new THREE.SphereGeometry(0.155, 16, 8, 0, 6.3, 0, 1.7), CRUST, 0, 0.15, 0)
        .add(hoopOf(0.15, 0.022), CREAM, 0, 0.14, 0, 90)
        .add(ball(0.035), JAM, 0, 0.32, 0);
      tool.add(tube(0.02, 0.02, 0.78, 8), CRUST, 0, 0.26, 0).add(slab(0.17, 0.02, 0.02), STEEL, 0, 0.66, 0);
      for (const x of [-0.075, 0, 0.075]) tool.add(tube(0.01, 0.01, 0.17, 6), STEEL, x, 0.74, 0);
    } else {
      hips
        .add(tube(0.2, 0.3, 0.3, 4).scale(0.95, 1, 1.35), coat, 0, 0.02, 0, 0, 45)
        .add(slab(0.3, 0.03, 0.5), PAPER, 0, 0.16, -0.03)
        .add(spike(0.09, 0.42), hair, 0, 0.02, -0.4, 200);
      mane
        .add(tube(0.075, 0.15, 0.42, 4), coat, 0, 0.17, 0.03, 18, 45)
        .add(tube(0.055, 0.14, 0.42, 4), coat, 0, 0.36, 0.2, 112, 45)
        .add(slab(0.03, 0.44, 0.07), hair, 0, 0.27, -0.075, 18);
      for (const s of [-1, 1])
        mane.add(spike(0.05, 0.19), hair, s * 0.065, 0.53, 0.05, -8).add(slab(0.02, 0.035, 0.05), PAPER, s * 0.09, 0.42, 0.17);
      torso.add(tube(0.13, 0.17, 0.32, 4), SOOT, 0, 0.13, 0, 0, 45).add(slab(0.2, 0.05, 0.02), WAX, 0, 0.18, 0.12, 0, 0, 30);
      skull(0.12);
      face(0.12);
      head
        .add(spike(0.17, 0.2), PAPER, 0, 0.3, 0, 0, 45)
        .add(slab(0.24, 0.03, 0.42), PAPER, 0, 0.21, 0)
        .add(slab(0.015, 0.2, 0.06), WAX, 0.05, 0.36, -0.03, -20);
      tool
        .add(tube(0.028, 0.028, 0.72, 6), GILT, 0, 0.24, 0)
        .add(spike(0.03, 0.12, 6), PAPER, 0, 0.66, 0)
        .add(spike(0.012, 0.05, 6), BLACK, 0, 0.7, 0)
        .add(tube(0.03, 0.03, 0.07, 6), WAX, 0, -0.14, 0);
    }
    arms(0.17, 0.24, 0.36, 0.042, loaf ? SUGAR : SOOT);
  } else if (kind === 3) {
    set('hips', 0, 0.22);
    set('torso', 0, 0.34);
    set('head', 0, 0.24);
    legs(0.08, 0, 0.22, 0.05, BLACK, BLACK);
    if (loaf) {
      hips
        .add(
          turned([
            [0.0, -0.13],
            [0.29, -0.13],
            [0.3, -0.06],
            [0.2, 0.2],
            [0.16, 0.36],
            [0, 0.4],
          ]),
          SUGAR,
        )
        .add(hoopOf(0.285, 0.028), JAM, 0, -0.08, 0, 90)
        .add(slab(0.12, 0.46, 0.02), JAM, 0, 0.1, 0.235, -14);
      torso.add(ball(0.17, 1, 0.95, 0.85), SUGAR, 0, 0.1, 0).add(hoopOf(0.12, 0.045), JAM, 0, 0.21, 0, 90);
      skull(0.135);
      face(0.135);
      for (const s of [-1, 1]) head.add(ball(0.17, 1, 1.5, 0.42), CREAM, 0, 0.45, s * 0.055, s * 13);
      head
        .add(slab(0.05, 0.26, 0.02), JAM, 0, 0.42, 0.135, 10)
        .add(slab(0.17, 0.05, 0.02), JAM, 0, 0.45, 0.142, 10)
        .add(hoopOf(0.135, 0.032), CRUST, 0, 0.27, 0, 90);
      tool
        .add(tube(0.018, 0.018, 0.8, 8), CRUST, 0, 0.12, 0)
        .add(
          turned(
            [
              [0, 0],
              [0.07, 0],
              [0.075, 0.06],
              [0.04, 0.13],
              [0.055, 0.2],
              [0.03, 0.25],
              [0, 0.26],
            ],
            14,
          ),
          CRUST,
          0,
          0.5,
          0,
        )
        .add(ball(0.035), GILT, 0, 0.79, 0);
    } else {
      hips
        .add(tube(0.15, 0.33, 0.5, 4), SOOT, 0, 0.12, 0, 0, 45)
        .add(slab(0.11, 0.48, 0.02), PAPER, 0, 0.12, 0.185, -14)
        .add(slab(0.05, 0.03, 0.03), WAX, 0, 0.0, 0.215);
      torso.add(tube(0.13, 0.16, 0.26, 4), SOOT, 0, 0.1, 0, 0, 45).add(slab(0.27, 0.05, 0.24), PAPER, 0, 0.215, 0);
      skull(0.125, 1.08);
      face(0.125);
      for (const s of [-1, 1])
        head
          .add(tube(0.001, 0.21, 0.44, 4).scale(1, 1, 0.22), s > 0 ? SLATE : SOOT, 0, 0.48, s * 0.05, s * 9, 45 * 0)
          .add(slab(0.024, 0.3, 0.012), PAPER, 0, 0.42, s * 0.095, s * -2);
      head.add(slab(0.26, 0.05, 0.25), PAPER, 0, 0.285, 0);
      tool
        .add(tube(0.016, 0.016, 0.9, 6), GILT, 0, 0.14, 0)
        .add(spike(0.09, 0.17, 8), GILT, 0.09, 0.56, 0)
        .add(slab(0.12, 0.02, 0.02), GILT, 0.045, 0.63, 0);
    }
    arms(0.17, 0.17, 0.4, 0.045, loaf ? SUGAR : SOOT);
  } else if (kind === 4) {
    set('hips', 0, 0.2);
    set('torso', 0, 0.02);
    set('head', 0, 0.76);
    legs(0.14, 0, 0.2, 0.075, loaf ? CRUST : SOOT, BLACK);
    const brick = mix(CRUST, JAM, 0.35);
    const pale = mix(CRUST, CREAM, 0.72);
    if (loaf) {
      torso.add(
        turned(
          [
            [0, 0],
            [0.33, 0],
            [0.36, 0.06],
            [0.33, 0.4],
            [0.3, 0.74],
            [0, 0.76],
          ],
          24,
        ),
        pale,
        0,
        0,
        0,
      );
      for (let row = 0; row < 5; row++)
        for (let i = 0; i < 9; i++)
          if ((row > 2 || Math.abs(((i * 40 + row * 20 + 180) % 360) - 180) > 45) && (i + row) % 2 === 0)
            torso.add(
              slab(0.13, 0.08, 0.03),
              brick,
              Math.sin((i * 40 + row * 20) * RAD) * (0.352 - row * 0.01),
              0.09 + row * 0.14,
              Math.cos((i * 40 + row * 20) * RAD) * (0.352 - row * 0.01),
              0,
              i * 40 + row * 20,
            );
      torso
        .add(slab(0.3, 0.22, 0.04), BLACK, 0, 0.18, 0.315)
        .add(tube(0.15, 0.15, 0.04, 18), BLACK, 0, 0.29, 0.315, 90)
        .add(ball(0.09, 1.2, 0.8, 0.4), EMBER, 0, 0.17, 0.33);
      set('door', 0.16, 0.18, 0.35);
      lumpOf('door')
        .add(slab(0.32, 0.22, 0.035), CRUST, -0.16, 0, 0)
        .add(tube(0.16, 0.16, 0.035, 18), CRUST, -0.16, 0.11, 0, 90)
        .add(ball(0.03), GILT, -0.27, 0.02, 0.03)
        .add(slab(0.18, 0.02, 0.01), EMBER, -0.16, 0.06, 0.02)
        .add(slab(0.18, 0.02, 0.01), EMBER, -0.16, 0.12, 0.02);
      head.add(tube(0.36, 0.31, 0.12, 24), pale, 0, 0.05, 0).add(tube(0.3, 0.3, 0.02, 24), BLACK, 0, 0.115, 0);
      for (let i = 0; i < 6; i++)
        head.add(
          slab(0.17, 0.14, 0.1),
          i % 2 ? brick : pale,
          Math.sin((i * 60 + 30) * RAD) * 0.31,
          0.17,
          Math.cos((i * 60 + 30) * RAD) * 0.31,
          0,
          i * 60 + 30,
        );
      for (const s of [-1, 1])
        torso
          .add(ball(0.062, 1, 1.15, 0.6), WHITE, s * 0.1, 0.61, 0.295)
          .add(ball(0.034, 1, 1, 0.7), BLACK, s * 0.09, 0.605, 0.332)
          .add(slab(0.13, 0.035, 0.04), brick, s * 0.1, 0.7, 0.305, 0, 0, s * 12);
      torso.add(ball(0.05, 1.2, 0.9, 1), JAM, 0, 0.53, 0.33);
      tool.add(tube(0.02, 0.02, 0.6, 8), CRUST, 0, 0.18, 0).add(ball(0.13, 1, 1.3, 0.14), CREAM, 0, 0.58, 0);
    } else {
      torso
        .add(slab(0.62, 0.78, 0.5), SLATE, 0, 0.38, 0)
        .add(slab(0.64, 0.03, 0.52), STEEL, 0, 0.02, 0)
        .add(slab(0.64, 0.03, 0.52), STEEL, 0, 0.75, 0)
        .add(slab(0.54, 0.24, 0.02), SOOT, 0, 0.16, 0.25)
        .add(slab(0.54, 0.2, 0.03), STEEL, 0, 0.41, 0.255)
        .add(slab(0.2, 0.03, 0.05), PAPER, 0, 0.41, 0.28);
      for (const s of [-1, 1])
        torso
          .add(ball(0.055, 1, 1.05, 0.5), WHITE, s * 0.12, 0.62, 0.255)
          .add(slab(0.05, 0.05, 0.03), BLACK, s * 0.11, 0.615, 0.285)
          .add(slab(0.15, 0.035, 0.05), PAPER, s * 0.12, 0.69, 0.26, 0, 0, s * 20);
      set('door', 0, 0.16, 0.26);
      lumpOf('door')
        .add(slab(0.54, 0.24, 0.03), STEEL, 0, 0, 0)
        .add(slab(0.2, 0.03, 0.05), PAPER, 0, 0.02, 0.03)
        .add(slab(0.5, 0.2, 0.3), SOOT, 0, -0.01, -0.16)
        .add(slab(0.42, 0.06, 0.24), PAPER, 0, 0.1, -0.15);
      head.add(slab(0.66, 0.08, 0.54), SOOT, 0, 0.04, 0);
      for (const [x, z] of [
        [-0.25, -0.19],
        [0.25, -0.19],
        [-0.25, 0.19],
        [0.25, 0.19],
      ])
        head.add(slab(0.16, 0.16, 0.16), SLATE, x, 0.15, z);
      head.add(slab(0.15, 0.16, 0.13), SLATE, 0, 0.15, 0.205).add(slab(0.15, 0.16, 0.13), SLATE, 0, 0.15, -0.205);
      for (const z of [-0.06, 0.02, 0.1]) head.add(slab(0.24, 0.16, 0.012), PAPER, 0.02, 0.12, z - 0.02, 8);
      tool
        .add(slab(0.05, 0.2, 0.04), WAX, 0, 0, 0)
        .add(slab(0.16, 0.03, 0.05), GILT, 0, 0.11, 0)
        .add(tube(0.001, 0.09, 0.62, 4).scale(1, 1, 0.25), PAPER, 0, 0.43, 0);
    }
    arms(loaf ? 0.36 : 0.35, 0.52, 0.48, 0.066, loaf ? brick : STEEL, loaf ? pale : PAPER);
  } else if (kind === 5) {
    set('hips', 0, 0.2);
    set('torso', 0, 0.56);
    set('head', 0, 0.3);
    legs(0.08, 0, 0.2, 0.045, skin, loaf ? JAM : BLACK);
    if (loaf) {
      for (const [r, y, h, c] of [
        [0.36, -0.03, 0.2, CREAM],
        [0.28, 0.17, 0.2, SUGAR],
        [0.2, 0.36, 0.2, CREAM],
      ]) {
        hips.add(tube(r * 0.96, r, h, 26), c, 0, y, 0).add(hoopOf(r * 0.95, 0.03, 26), JAM, 0, y + h / 2 - 0.01, 0, 90);
        for (let i = 0; i < 9; i++)
          hips.add(
            ball(0.032, 1, i % 2 ? 1.9 : 1.2, 0.7),
            JAM,
            Math.sin(i * 0.7) * r * 0.97,
            y + h / 2 - 0.05,
            Math.cos(i * 0.7) * r * 0.97,
          );
      }
      torso
        .add(ball(0.135, 1, 1.2, 0.85), JAM, 0, 0.09, 0)
        .add(ball(0.1, 1.45, 0.5, 0.8), SUGAR, 0, 0.2, 0.02)
        .add(tube(0.04, 0.05, 0.1), skin, 0, 0.27, 0);
      skull(0.13, 1.02);
      face(0.13, { nose: 0.7 });
      head
        .add(new THREE.SphereGeometry(0.148, 16, 10, 0, 6.3, 0, 1.75), HAIR, 0, 0.145, -0.022, -18)
        .add(ball(0.09), HAIR, 0, 0.21, -0.15)
        .add(ball(0.02, 1.7, 0.45, 0.6), skin.clone().lerp(JAM, 0.4), 0, 0.055, 0.112);
      head.add(hoopOf(0.12, 0.024), GILT, 0, 0.27, 0, 90);
      for (let i = 0; i < 8; i++)
        head
          .add(tube(0.012, 0.012, 0.11, 6), GILT, Math.sin(i * 0.785) * 0.13, 0.32, Math.cos(i * 0.785) * 0.13)
          .add(ball(0.034), SUGAR, Math.sin(i * 0.785) * 0.142, 0.39, Math.cos(i * 0.785) * 0.142);
      tool.add(tube(0.022, 0.028, 0.26, 8), CRUST, 0, 0.06, 0);
      for (const a of [0, 60, 120]) tool.add(hoopOf(0.1, 0.009, 18).scale(0.8, 1.7, 1), STEEL, 0, 0.34, 0, 0, a);
    } else {
      hips.add(tube(0.1, 0.38, 0.72, 8), SOOT, 0, 0.21, 0);
      for (let i = 0; i < 8; i++)
        hips.add(
          slab(0.03, 0.72, 0.02),
          i % 2 ? PAPER : WAX,
          Math.sin((i * 45 + 22.5) * RAD) * 0.235,
          0.2,
          Math.cos((i * 45 + 22.5) * RAD) * 0.235,
          0,
          i * 45 + 22.5,
        );
      torso
        .add(tube(0.14, 0.09, 0.26, 6), WAX, 0, 0.1, 0)
        .add(slab(0.4, 0.05, 0.13), PAPER, 0, 0.21, 0)
        .add(tube(0.035, 0.04, 0.12, 6), skin, 0, 0.27, 0);
      for (const s of [-1, 0, 1]) torso.add(tube(0.001, 0.11, 0.3, 4).scale(1, 1, 0.12), PAPER, s * 0.12, 0.33, -0.12, -12, 0, s * -24);
      skull(0.115, 1.12);
      face(0.115, { nose: 0.8 });
      head
        .add(slab(0.22, 0.1, 0.22), BLACK, 0, 0.24, -0.01)
        .add(slab(0.05, 0.24, 0.2), BLACK, -0.1, 0.15, -0.02)
        .add(slab(0.05, 0.24, 0.2), BLACK, 0.1, 0.15, -0.02)
        .add(slab(0.2, 0.24, 0.04), BLACK, 0, 0.15, -0.105)
        .add(slab(0.06, 0.018, 0.02), WAX, 0, 0.05, 0.1);
      head.add(slab(0.25, 0.05, 0.25), GILT, 0, 0.3, 0);
      for (let i = 0; i < 8; i++)
        head.add(
          spike(0.038, 0.2 + (i % 2 ? 0 : 0.07)),
          GILT,
          Math.sin(i * 0.785) * 0.125,
          0.42 + (i % 2 ? 0 : 0.03),
          Math.cos(i * 0.785) * 0.125,
          Math.cos(i * 0.785) * 14,
          0,
          -Math.sin(i * 0.785) * 14,
        );
      tool
        .add(tube(0.036, 0.03, 0.62, 8), WAX, 0, 0.18, 0)
        .add(tube(0.04, 0.04, 0.05, 8), GILT, 0, 0.42, 0)
        .add(tube(0.001, 0.04, 0.2, 4).scale(1, 1, 0.4), GILT, 0, 0.59, 0)
        .add(ball(0.02), BLACK, 0, 0.69, 0);
    }
    arms(0.155, 0.19, 0.42, 0.038, loaf ? SUGAR : SOOT);
  } else {
    set('hips', 0, 0.36);
    set('torso', 0, loaf ? 0.08 : 0.12);
    set('head', 0, loaf ? 0.52 : 0.56);
    legs(loaf ? 0.13 : 0.1, 0, 0.36, 0.068, loaf ? CREAM : SOOT, loaf ? JAM : BLACK);
    const cape = loaf ? JAM : WAX;
    if (loaf) {
      torso
        .add(ball(0.29, 1, 1.02, 0.95), SUGAR, 0, 0.17, 0.02)
        .add(hoopOf(0.285, 0.035), CRUST, 0, 0.08, 0.02, 90)
        .add(slab(0.09, 0.08, 0.04), GILT, 0, 0.08, 0.31)
        .add(ball(0.2, 1.25, 0.7, 0.95), SUGAR, 0, 0.4, 0);
      for (const y of [0.2, 0.3]) torso.add(ball(0.025), JAM, 0, y, 0.3 - (y - 0.2) * 0.4);
      torso
        .add(new THREE.CylinderGeometry(0.2, 0.36, 0.72, 18, 1, true, Math.PI * 0.62, Math.PI * 0.76), cape, 0, 0.12, -0.02)
        .add(
          new THREE.CylinderGeometry(0.19, 0.345, 0.72, 18, 1, true, Math.PI * 0.62, Math.PI * 0.76).scale(-1, 1, 1),
          cape,
          0,
          0.12,
          -0.02,
        )
        .add(hoopOf(0.17, 0.055), SUGAR, 0, 0.47, 0, 90);
      skull(0.15);
      face(0.15, { nose: 1.3 });
      head.add(ball(0.13, 1.1, 0.85, 0.7), WHITE, 0, 0.05, 0.1);
      for (const s of [-1, 1]) head.add(ball(0.06, 1.7, 0.6, 0.7), WHITE, s * 0.07, 0.105, 0.17, 0, 0, s * -18);
      head.add(tube(0.15, 0.14, 0.09, 18), GILT, 0, 0.3, 0).add(ball(0.125, 1, 0.85, 1), JAM, 0, 0.35, 0);
      for (let i = 0; i < 4; i++) head.add(hoopOf(0.13, 0.018, 20), GILT, 0, 0.345, 0, 0, i * 45);
      head.add(slab(0.036, 0.19, 0.036), GILT, 0, 0.56, 0).add(slab(0.13, 0.036, 0.036), GILT, 0, 0.58, 0);
      tool.add(pill(0.058, 0.62), CRUST, 0, 0.24, 0);
      for (let i = 0; i < 5; i++) tool.add(slab(0.075, 0.018, 0.03), CREAM, 0, 0.02 + i * 0.11, 0.045, 0, 0, 28);
    } else {
      hips.add(tube(0.19, 0.29, 0.34, 4), SLATE, 0, 0.0, 0, 0, 45);
      torso
        .add(tube(0.25, 0.2, 0.52, 4), SLATE, 0, 0.24, 0, 0, 45)
        .add(slab(0.1, 0.46, 0.02), PAPER, 0, 0.26, 0.168, 4)
        .add(slab(0.5, 0.09, 0.3), SOOT, 0, 0.5, 0);
      for (const y of [0.12, 0.24, 0.36]) torso.add(slab(0.035, 0.035, 0.03), GILT, 0, y, 0.185);
      torso.add(slab(0.46, 0.9, 0.03), cape, 0, 0.04, -0.215, 9).add(slab(0.44, 0.1, 0.14), PAPER, 0, 0.54, -0.11);
      skull(0.135, 1.15);
      face(0.135, { nose: 1.2 });
      head
        .add(slab(0.2, 0.2, 0.08), PAPER, 0, 0.0, 0.1)
        .add(slab(0.24, 0.035, 0.05), PAPER, 0, 0.115, 0.125)
        .add(slab(0.27, 0.13, 0.27), GILT, 0, 0.36, 0);
      for (const [x, z] of [
        [-0.1, -0.1],
        [0.1, -0.1],
        [-0.1, 0.1],
        [0.1, 0.1],
      ])
        head.add(spike(0.055, 0.15), GILT, x, 0.49, z, 0, 45);
      head.add(slab(0.042, 0.28, 0.042), GILT, 0, 0.55, 0).add(slab(0.17, 0.042, 0.042), GILT, 0, 0.6, 0);
      tool
        .add(tube(0.03, 0.03, 0.46, 8), CRUST, 0, 0.12, 0)
        .add(ball(0.05), CRUST, 0, -0.12, 0)
        .add(slab(0.24, 0.11, 0.17), CRUST, 0, 0.38, 0)
        .add(slab(0.25, 0.035, 0.18), WAX, 0, 0.45, 0);
    }
    arms(loaf ? 0.27 : 0.25, loaf ? 0.41 : 0.47, 0.48, 0.056, loaf ? SUGAR : SLATE);
  }
  return { pieces: Object.fromEntries(Object.entries(lumps).map(([name, lump]) => [name, lump.done()])), put };
}

const _plans = new Map();
function person(kind, side) {
  const id = kind * 2 + side;
  if (!_plans.has(id)) _plans.set(id, planOf(kind, side));
  const { pieces, put } = _plans.get(id);
  const root = new THREE.Group();
  const frame = new THREE.Group();
  const j = { frame };
  root.add(frame);
  for (const [name, under] of Object.entries(TREE)) {
    if (!put[name]) continue;
    const joint = (j[name] = pieces[name] ? new THREE.Mesh(pieces[name], BODY) : new THREE.Group());
    joint.position.set(...put[name]);
    joint.castShadow = joint.receiveShadow = true;
    j[under].add(joint);
  }
  if (j.mane) j.mane.scale.setScalar(1.18);
  for (const name of ['armR', 'armL', 'legR', 'legL']) j[name].rotation.order = 'XZY';
  root.userData.person = true;
  return { root, j, kind, side, tall: HEIGHT[kind] };
}

// Puts a body into the pose `at` (see poses.js). Whole-body places are in board squares, turns in degrees.
function pose(body, at) {
  const { root, j } = body;
  root.visible = at.show > 0;
  root.position.set(at.x, at.y, at.z);
  root.rotation.y = at.yaw * RAD;
  j.frame.rotation.set(at.lean * RAD, 0, at.roll * RAD);
  j.frame.scale.set(at.wide * at.size, at.tall * at.size, at.wide * at.size);
  j.torso.rotation.set(at.tp * RAD, at.ty * RAD, at.tr * RAD);
  j.head.rotation.set(at.hp * RAD, at.hy * RAD, at.hr * RAD);
  j.head.scale.setScalar(at.hs);
  j.armR.rotation.set(-at.ra * RAD, 0, -at.rs * RAD);
  j.armL.rotation.set(-at.la * RAD, 0, at.ls * RAD);
  j.foreR.rotation.x = -at.re * RAD;
  j.foreL.rotation.x = -at.le * RAD;
  j.tool.rotation.x = (60 + at.ip) * RAD;
  j.tool.visible = at.tool > 0.5;
  j.legR.rotation.x = -at.rl * RAD;
  j.legL.rotation.x = -at.ll * RAD;
  j.shinR.rotation.x = at.rk * RAD;
  j.shinL.rotation.x = at.lk * RAD;
  if (j.mane) j.mane.rotation.x = at.mane * RAD;
  if (j.door) {
    if (body.side) j.door.position.z = 0.26 + at.door * 0.26;
    else j.door.rotation.y = at.door * 115 * RAD;
  }
}

// ---- The things they fight with
const THINGS = {
  carrot: () =>
    new Lump()
      .add(spike(0.05, 0.3, 10), EMBER, 0, 0, 0, 180)
      .add(spike(0.03, 0.12, 5), mix(PALETTE.green, '#2c8a30', 0.3), 0, 0.2, 0)
      .add(spike(0.03, 0.12, 5), mix(PALETTE.green, '#2c8a30', 0.3), 0.03, 0.19, 0, 0, 0, -30),
  hole: () => new Lump().add(tube(0.46, 0.46, 0.006, 30), BLACK).add(hoopOf(0.46, 0.022, 30), STEEL, 0, 0.004, 0, 90),
  mitre: (army, victim) => {
    const l = new Lump();
    if (victim) {
      for (const s of [-1, 1]) l.add(tube(0.001, 0.24, 0.5, 4).scale(1, 1, 0.3), s > 0 ? SLATE : SOOT, 0, 0.3, s * 0.07, s * 9);
      return l.add(slab(0.34, 0.06, 0.32), PAPER, 0, 0.03, 0);
    }
    for (const s of [-1, 1]) l.add(ball(0.2, 1, 1.45, 0.5), CREAM, 0, 0.24, s * 0.07, s * 13);
    return l.add(hoopOf(0.17, 0.04), CRUST, 0, 0.03, 0, 90).add(slab(0.05, 0.3, 0.02), JAM, 0, 0.24, 0.17, 10);
  },
  brick: () => new Lump().add(slab(0.2, 0.1, 0.12), mix(CRUST, JAM, 0.45)),
  drawer: () =>
    new Lump()
      .add(slab(0.3, 0.14, 0.2), STEEL)
      .add(slab(0.24, 0.05, 0.16), PAPER, 0, 0.06, 0)
      .add(slab(0.12, 0.03, 0.04), PAPER, 0, 0, -0.11),
  peel: () => {
    const l = new Lump().add(ball(0.05, 1, 0.8, 1), mix(PALETTE.yellow, '#ffd84a', 0.6), 0, 0.03, 0);
    for (let i = 0; i < 4; i++)
      l.add(
        ball(0.045, 1, 0.3, 3.2),
        mix(PALETTE.yellow, '#ffd84a', 0.6),
        Math.sin(i * 1.57) * 0.13,
        0.025,
        Math.cos(i * 1.57) * 0.13,
        8,
        i * 90,
      );
    return l;
  },
  flower: () => {
    const l = new Lump().add(tube(0.01, 0.01, 0.34, 6), mix(PALETTE.green, '#2c8a30', 0.3), 0, -0.1, 0).add(ball(0.05), GILT, 0, 0.08, 0);
    for (let i = 0; i < 6; i++) l.add(ball(0.055, 1, 0.5, 1), JAM, Math.sin(i * 1.047) * 0.08, 0.08, Math.cos(i * 1.047) * 0.08);
    return l;
  },
  rose: () => {
    const l = new Lump().add(slab(0.015, 0.34, 0.015), STEEL, 0, -0.1, 0);
    for (let i = 0; i < 5; i++)
      l.add(
        spike(0.07, 0.15),
        i % 2 ? PAPER : WAX,
        Math.sin(i * 1.257) * 0.05,
        0.1,
        Math.cos(i * 1.257) * 0.05,
        Math.cos(i * 1.257) * 150,
        0,
        -Math.sin(i * 1.257) * 150,
      );
    return l;
  },
  crown: () => {
    const l = new Lump().add(hoopOf(0.13, 0.03), GILT, 0, 0.04, 0, 90);
    for (let i = 0; i < 8; i++) l.add(spike(0.03, 0.14), GILT, Math.sin(i * 0.785) * 0.13, 0.12, Math.cos(i * 0.785) * 0.13);
    return l;
  },
  cloche: () =>
    new Lump()
      .add(new THREE.SphereGeometry(0.42, 24, 12, 0, 6.3, 0, 1.571).scale(1, 2.6, 1), PAPER)
      .add(hoopOf(0.42, 0.03), GILT, 0, 0.02, 0, 90)
      .add(ball(0.06), GILT, 0, 1.14, 0),
  snuffer: () =>
    new Lump()
      .add(tube(0.03, 0.42, 1.15, 10), STEEL, 0, 0.575, 0)
      .add(hoopOf(0.41, 0.03, 10), GILT, 0, 0.03, 0, 90)
      .add(hoopOf(0.08, 0.02), GILT, 0, 1.22, 0),
  scroll: () => {
    const l = new Lump()
      .add(slab(0.24, 0.72, 0.01), WHITE, 0, -0.36, 0)
      .add(tube(0.03, 0.03, 0.3, 8), CRUST, 0, 0, 0, 0, 0, 90)
      .add(tube(0.03, 0.03, 0.3, 8), CRUST, 0, -0.72, 0, 0, 0, 90);
    for (let i = 0; i < 11; i++) l.add(slab(0.14 + (i % 3) * 0.02, 0.012, 0.014), BLACK, 0, -0.07 - i * 0.055, 0);
    return l;
  },
  trumpet: () =>
    new Lump()
      .add(tube(0.018, 0.018, 0.4, 8), GILT, 0, 0.05, 0)
      .add(tube(0.14, 0.02, 0.18, 14), GILT, 0, 0.32, 0)
      .add(hoopOf(0.06, 0.012), GILT, 0, 0.08, 0.05, 0, 90),
  mirror: () =>
    new Lump()
      .add(ball(0.36, 1, 1.5, 0.07), GILT, 0, 0.72, 0)
      .add(ball(0.31, 1, 1.55, 0.1), mix(PAPER, PALETTE.blue, 0.25), 0, 0.72, 0)
      .add(slab(0.05, 0.45, 0.02), WHITE, -0.08, 0.78, 0.028, 0, 0, -24)
      .add(slab(0.4, 0.05, 0.2), GILT, 0, 0.12, 0),
  bun: () =>
    new Lump()
      .add(ball(0.12, 1, 0.75, 1), CRUST)
      .add(ball(0.09, 1, 0.6, 1), SUGAR, 0, 0.05, 0)
      .add(ball(0.03), JAM, 0, 0.115, 0),
  ball: () =>
    new Lump()
      .add(new THREE.IcosahedronGeometry(0.12, 0), PAPER)
      .add(new THREE.IcosahedronGeometry(0.115, 0), WHITE, 0.01, 0.01, 0, 40, 30, 20),
  hoop: () => {
    const l = new Lump().add(hoopOf(0.48, 0.035, 30), JAM);
    for (let i = 0; i < 12; i++)
      l.add(spike(0.05, 0.17, 6), i % 2 ? GILT : EMBER, Math.sin(i * 0.5236) * 0.56, Math.cos(i * 0.5236) * 0.56, 0, 0, 0, -i * 30);
    return l.add(slab(0.04, 0.5, 0.04), GILT, 0, -0.7, 0);
  },
  heart: () =>
    new Lump()
      .add(ball(0.09), JAM, -0.065, 0.05, 0)
      .add(ball(0.09), JAM, 0.065, 0.05, 0)
      .add(spike(0.138, 0.22, 16), JAM, 0, -0.09, 0, 180),
  shade: () => new Lump().add(tube(0.5, 0.5, 0.004, 26), BLACK),
  sack: () =>
    new Lump()
      .add(ball(0.46, 1, 1.05, 1), SUGAR, 0, 0.46, 0)
      .add(tube(0.16, 0.12, 0.2, 14), CREAM, 0, 1.0, 0)
      .add(hoopOf(0.13, 0.03), JAM, 0, 0.93, 0, 90)
      .add(slab(0.4, 0.24, 0.05), CRUST, 0, 0.5, 0.45),
  stamp: () =>
    new Lump()
      .add(slab(0.95, 0.12, 0.85), WAX, 0, 0.06, 0)
      .add(slab(0.95, 0.2, 0.85), CRUST, 0, 0.22, 0)
      .add(tube(0.1, 0.16, 0.6, 12), CRUST, 0, 0.6, 0)
      .add(ball(0.2), CRUST, 0, 1.0, 0),
  key: () =>
    new Lump()
      .add(tube(0.03, 0.03, 0.3, 8), GILT, 0, 0, 0.1, 90)
      .add(hoopOf(0.09, 0.028), GILT, -0.1, 0, -0.06)
      .add(hoopOf(0.09, 0.028), GILT, 0.1, 0, -0.06),
};

const _things = new Map();
function thing(what, army, victim) {
  const id = `${what}${army}${victim}`;
  if (!_things.has(id)) _things.set(id, THINGS[what](army, victim).done());
  const m = new THREE.Mesh(_things.get(id), BODY);
  m.castShadow = !['hole', 'shade'].includes(what);
  return m;
}

const poseThing = (m, at) => {
  m.visible = at.show > 0;
  m.position.set(at.x, at.y, at.z);
  m.rotation.set(at.lean * RAD, at.yaw * RAD, at.roll * RAD);
  m.scale.set(at.size * at.wide, at.size * at.tall, at.size);
};

// Flour and crumbs from the Loaf, ink and paper from the Ledger.
const DUST = 260;
let dust = null;
let dustAt = 0;
const grains = [];
function buildDust(home) {
  dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), DUST);
  dust.frustumCulled = false;
  for (let i = 0; i < DUST; i++) {
    grains.push({ left: 0 });
    dust.setColorAt(i, WHITE);
  }
  home.add(dust);
}

function puff(x, y, z, n, side) {
  if (calm()) n /= 3;
  const tints = side ? [SOOT, SLATE, PAPER, WAX] : [SUGAR, CREAM, WHITE, CRUST];
  for (let i = 0; i < n; i++) {
    const k = dustAt++ % DUST;
    const a = Math.random() * 7;
    const v = 0.3 + Math.random() * 1.3;
    Object.assign(grains[k], {
      left: 0.5 + Math.random() * 0.7,
      life: 1.2,
      x: x + Math.sin(a) * 0.14,
      y: y + Math.random() * 0.2,
      z: z + Math.cos(a) * 0.14,
      vx: Math.sin(a) * v,
      vy: 0.5 + Math.random() * 1.8,
      vz: Math.cos(a) * v,
      big: 0.7 + Math.random() * 1.3,
      flat: side && i % 3 === 2 ? 0.12 : 1,
    });
    dust.setColorAt(k, tints[i % 4]);
  }
  if (n) dust.instanceColor.needsUpdate = true;
}

const _gm = new THREE.Matrix4();
const _gq = new THREE.Quaternion();
const _ge = new THREE.Euler();
const _gp = new THREE.Vector3();
const _gs = new THREE.Vector3();
let dusty = 2;
function drawDust(dt) {
  if (grains.some(g => g.left > 0)) dusty = 2;
  if (!dusty) return false;
  dusty--;
  grains.forEach((g, i) => {
    g.left -= dt;
    if (g.left > 0) {
      g.vy -= 3.2 * dt;
      g.vx *= 1 - 1.6 * dt;
      g.vz *= 1 - 1.6 * dt;
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      g.y = Math.max(0.03, g.y + g.vy * dt);
      const s = g.big * Math.min(1, g.left * 2.4);
      _gs.set(s * (g.flat < 1 ? 1.5 : 1), s * g.flat, s);
      _ge.set(g.left * 5, i, g.left * 4);
    } else _gs.setScalar(0);
    _gm.compose(_gp.set(g.x || 0, g.y || 0, g.z || 0), _gq.setFromEuler(_ge), _gs);
    dust.setMatrixAt(i, _gm);
  });
  dust.instanceMatrix.needsUpdate = true;
  return true;
}
