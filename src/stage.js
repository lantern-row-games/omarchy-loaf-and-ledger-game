// ---- The stage: the board, everyone on it, walking, fighting, and where the camera stands ---------
const LIGHT_SQUARE = mix(WOOD, DARK ? PALE : '#ffffff', DARK ? 0.32 : 0.4);
const DARK_SQUARE = mix(mix(WOOD, PALETTE.green, 0.42), DARK ? PALETTE.background : '#000000', DARK ? 0.55 : 0.36);
const X = s => (s % 8) - 3.5;
const Z = s => 3.5 - (s >> 3);
const homeYaw = side => (side ? 0 : 180);
const FIGHT = ['full', 'short', 'none'];
const marksShapes = [];
let board;
let actors = new Map();
let benched = [];
let signs;
let marks;
let labels = [];
let stageTime = 0;
let fight = null;
let view = { k: 0, to: null };

function buildStage() {
  buildTable(9.4);
  buildGlow(0.28, 0.8);
  candle(-7.4, -4.4, 1.1);
  candle(7.4, -4.7, 0.7);
  board = new THREE.Group();
  scene.add(board);
  const frame = matte(mix(WOOD, '#000000', 0.5));
  put(board, new THREE.BoxGeometry(9.3, 0.42, 9.3), frame, 0, -0.24, 0);
  put(board, new THREE.BoxGeometry(8.2, 0.05, 8.2), matte(PALETTE.yellow, 0.4), 0, -0.035, 0);
  const S = 128;
  const face = canvasTexture(1024, x => {
    for (let r = 0; r < 8; r++)
      for (let c = 0; c < 8; c++) {
        x.save();
        x.beginPath();
        x.rect(c * S, r * S, S, S);
        x.clip();
        x.translate(c * S, r * S);
        grain(x, S, (r + c) % 2 ? DARK_SQUARE : LIGHT_SQUARE, 12);
        x.restore();
      }
  });
  const top = put(board, new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: face, roughness: 0.7 }), 0, 0, 0);
  top.rotation.x = -Math.PI / 2;
  top.castShadow = false;
  const letter = (text, x, z) => {
    const sign = put(
      board,
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({
        transparent: true,
        map: canvasTexture(96, c => {
          c.fillStyle = '#' + mix(LIGHT_SQUARE, '#ffffff', 0.4).getHexString();
          c.font = `bold 66px ${FACE}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(text, 48, 52);
        }),
      }),
      x,
      0.0,
      z,
      false,
    );
    sign.position.y = -0.02;
    sign.rotation.x = -Math.PI / 2;
    labels.push(sign);
  };
  for (let i = 0; i < 8; i++)
    for (const s of [-1, 1]) {
      letter('abcdefgh'[i], i - 3.5, s * 4.33);
      letter(String(i + 1), s * 4.33, 3.5 - i);
    }
  const flat = (geometry, color, y, opacity = 1) => {
    const m = put(board, geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), 0, y, 0, false);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    return m;
  };
  const square = new THREE.PlaneGeometry(0.98, 0.98);
  // A dot where a piece may go, four corners round one it may take: shape says it, not only colour.
  {
    const outer = 0.49;
    const inner = 0.42;
    const l = 0.2;
    for (const [sx, sy] of [
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ]) {
      const p = [
        [outer, outer],
        [outer, outer - l],
        [inner, outer - l],
        [inner, inner],
        [outer - l, inner],
        [outer - l, outer],
      ].map(([a, b]) => new THREE.Vector2(a * sx, b * sy));
      marksShapes.push(new THREE.Shape(p));
    }
  }
  const take = new THREE.ShapeGeometry(marksShapes);
  const ring = new THREE.RingGeometry(0.4, 0.49, 4, 1, Math.PI / 4).scale(1.38, 1.38, 1);
  const vivid = c => mix(c, DARK ? '#ffffff' : '#000000', 0.12);
  marks = {
    last: [0, 1].map(() => flat(square, PALETTE.yellow, 0.004, 0.36)),
    dots: Array.from({ length: 28 }, () => flat(new THREE.CircleGeometry(0.16, 24), vivid(PALETTE.green), 0.012, 0.95)),
    takes: Array.from({ length: 16 }, () => flat(take, vivid(PALETTE.red), 0.012, 1)),
    chosen: flat(square, PALETTE.accent, 0.006, 0.5),
    check: flat(square, PALETTE.red, 0.005, 0.62),
    hint: [0, 1].map(() => flat(ring, vivid(PALETTE.magenta), 0.014, 1)),
    cursor: flat(ring, vivid(PALETTE.accent), 0.016, 1),
  };
  // What each person stands on, except in a fight: pale and round for the Loaf, dark and square for the Ledger.
  signs = {
    stands: [0, 1].map(side => {
      const disc = new THREE.InstancedMesh(
        side ? new THREE.BoxGeometry(0.78, 0.035, 0.78) : new THREE.CylinderGeometry(0.42, 0.44, 0.035, 32),
        matte(side ? mix(SOOT, '#000000', 0.25) : SUGAR, 0.5),
        20,
      );
      const rim = new THREE.InstancedMesh(
        side ? new THREE.BoxGeometry(0.84, 0.02, 0.84) : new THREE.CylinderGeometry(0.46, 0.47, 0.02, 32),
        matte(side ? PAPER : CRUST, 0.5),
        20,
      );
      for (const o of [disc, rim]) {
        o.frustumCulled = false;
        o.receiveShadow = true;
        board.add(o);
      }
      return [disc, rim];
    }),
    art: [0, 1].map(side =>
      [0, 1, 2, 3, 4, 5, 6].map(
        kind =>
          kind &&
          new THREE.SpriteMaterial({ map: canvasTexture(128, (x, s) => emblem(x, s, kind, side)), depthTest: false, transparent: true }),
      ),
    ),
  };
  buildDust(board);
}

// The usual chess signs, drawn, for heads, buttons and lists.
function emblem(x, size, kind, side) {
  const k = size / 32;
  x.save();
  x.scale(k, k);
  x.lineWidth = 1.7;
  x.lineJoin = 'round';
  x.fillStyle = side ? '#1b1e2b' : '#fffdf6';
  x.strokeStyle = side ? '#f2f4f8' : '#2a211c';
  const shape = f => {
    x.beginPath();
    f();
    x.closePath();
    x.fill();
    x.stroke();
  };
  const line = (...p) => {
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
  };
  const foot = () => shape(() => x.rect(7, 25, 18, 3.6));
  if (kind === 1) {
    shape(() => line(12, 25, 14, 15, 18, 15, 20, 25));
    shape(() => x.arc(16, 11, 4.8, 0, 7));
  }
  if (kind === 2) {
    shape(() => line(10, 25, 12, 18, 16, 14, 11, 16.5, 7.5, 15, 9, 11, 14, 6, 15, 3, 18, 6, 22, 10, 23.5, 17, 22, 25));
    x.beginPath();
    x.arc(15, 9.6, 0.9, 0, 7);
    x.stroke();
  }
  if (kind === 3) {
    shape(() => {
      x.moveTo(11, 25);
      x.bezierCurveTo(6, 17, 11, 11, 16, 6);
      x.bezierCurveTo(21, 11, 26, 17, 21, 25);
    });
    x.beginPath();
    line(16, 12, 16, 20);
    x.moveTo(12.5, 15.5);
    x.lineTo(19.5, 15.5);
    x.stroke();
    shape(() => x.arc(16, 4.8, 1.9, 0, 7));
  }
  if (kind === 4)
    shape(() =>
      line(10, 25, 11, 13, 8, 11, 8, 4, 12, 4, 12, 7, 14.4, 7, 14.4, 4, 17.6, 4, 17.6, 7, 20, 7, 20, 4, 24, 4, 24, 11, 21, 13, 22, 25),
    );
  if (kind === 5) {
    shape(() => line(9, 25, 5, 9, 11, 16, 11.5, 6, 16, 15, 20.5, 6, 21, 16, 27, 9, 23, 25));
    for (const [a, b] of [
      [5, 8],
      [11.5, 5],
      [20.5, 5],
      [27, 8],
    ])
      shape(() => x.arc(a, b, 1.7, 0, 7));
  }
  if (kind === 6) {
    shape(() => {
      x.moveTo(9, 25);
      x.bezierCurveTo(1, 13, 12, 9, 16, 15);
      x.bezierCurveTo(20, 9, 31, 13, 23, 25);
    });
    shape(() => line(14.8, 13, 14.8, 8, 12, 8, 12, 5.4, 14.8, 5.4, 14.8, 2.6, 17.2, 2.6, 17.2, 5.4, 20, 5.4, 20, 8, 17.2, 8, 17.2, 13));
  }
  foot();
  x.restore();
}

function emblemOn(canvas, kind, side) {
  canvas.width = canvas.height = 64;
  emblem(canvas.getContext('2d'), 64, kind, side);
}

// Everyone's own idle way of standing: a breath, a glance, a shift of weight.
const settled = a => ({ ...REST, ...PLACE, x: X(a.sq), z: Z(a.sq), yaw: homeYaw(a.side) });
function idling(a, at) {
  if (calm()) return at;
  const t = stageTime + a.quirk;
  const look = Math.sin(t * 0.37) + Math.sin(t * 0.23 + 2);
  at.tp += 1.6 * Math.sin(t * 1.9);
  at.hy += 14 * Math.max(-1, Math.min(1, look * 1.4 - (look > 0 ? 0.6 : -0.6))) * (Math.abs(look) > 0.45);
  at.ra += 3 * Math.sin(t * 1.9 + 1);
  at.la += 3 * Math.sin(t * 1.7);
  at.hr += 2 * Math.sin(t * 0.9);
  return at;
}

function enter(kind, side, sq) {
  const p = person(kind, side);
  const a = { ...p, sq, quirk: ((sq * 7919) % 97) / 3, aside: [0, 0], duck: 0 };
  board.add(a.root);
  a.sign = new THREE.Sprite(signs.art[side][kind]);
  a.sign.scale.setScalar(0.5);
  a.sign.renderOrder = 5;
  a.sign.visible = false;
  a.root.add(a.sign);
  pose(a, (a.at = settled(a)));
  actors.set(sq, a);
  return a;
}

const leave = a => {
  a.root.removeFromParent();
};

// The taken sit along the sides of the board, on the side of whoever took them.
function bench(kind, side) {
  const count = benched.filter(b => b.side === side).length;
  const p = person(kind, side);
  const right = side ? 1 : -1;
  const small = 0.72;
  const actor = {
    ...p,
    at: {
      ...REST,
      ...PLACE,
      ...POSES.sit,
      tool: 0,
      x: right * (5.15 + (count > 7 ? 0.85 : 0)),
      z: right * (3.6 - (count % 8) * 0.98),
      y: -0.5 - small * p.j.hips.position.y * 0.55,
      yaw: right * -90,
      size: small,
    },
  };
  actor.quirk = count * 3.3;
  board.add(actor.root);
  pose(actor, actor.at);
  benched.push(actor);
}

function layout() {
  for (const a of [...actors.values(), ...benched]) leave(a);
  actors.clear();
  benched = [];
  endFight();
  view.k = 0;
  board.rotation.y = flipped() ? Math.PI : 0;
  game.p.b.forEach((v, s) => {
    if (v) enter(v & 7, v >> 3 ? 0 : 1, s);
  });
  for (const side of [0, 1]) for (const kind of game.gone[side]) bench(kind, side);
}

// ---- Walking
const STRIDE = 2.7;
function walk(actor, way, { gait = 0.9, before } = {}) {
  const length = lengthOf(way);
  const time = length ? Math.min(2.4, 0.15 + length / STRIDE) : 0;
  let from;
  let stepped = 0;
  if (length)
    step(
      time,
      k => {
        from ??= { ...actor.at };
        const e = k < 0.1 ? k * k * 5 : k > 0.9 ? 1 - (1 - k) ** 2 * 5 : 0.05 + (k - 0.1) * 1.125;
        const p = along(way, length * e);
        const yaw = 180 - p.toward / RAD;
        const share = Math.min(1, (k * time) / 0.16);
        const at = { ...REST, ...PLACE, x: p.x - 3.5, z: 3.5 - p.y };
        at.yaw = actor.at.yaw + (((((yaw - actor.at.yaw) % 360) + 540) % 360) - 180) * Math.min(1, 0.09 + (k > 0.98 ? 1 : 0));
        if (actor.kind === 2) {
          at.lean = 7;
          at.mane = 8 * Math.sin(stageTime * 13);
          at.y = 0.1 * Math.abs(Math.sin(stageTime * 9));
        }
        stride(at, gait * Math.min(1, Math.sin(Math.min(1, k) * Math.PI) * 4), stageTime);
        actor.at = at;
        if (share < 1) for (const key of ['ra', 'la', 'tp']) at[key] = from[key] + (at[key] - from[key]) * share;
        const beat = Math.floor((stageTime * 13) / Math.PI);
        if (beat !== stepped && !rushing) {
          stepped = beat;
          tread(actor);
        }
      },
      before,
    );
  return time;
}

const tread = a => (a.kind === 4 ? noise(0.07, 0.16, 260) : a.kind === 2 ? noise(0.03, 0.12, 1500) : noise(0.03, 0.06, 700));
function turnHome(a, seconds = 0.22) {
  let from;
  step(seconds, k => {
    from ??= { ...a.at };
    a.at = mixed(from, settled(a), k * k * (3 - 2 * k));
  });
}

// ---- Fighting. A scene has its own place, turned so that the attacker comes from its -z.
let rushing = false;
function endFight() {
  if (!fight) return;
  for (const t of fight.props) t.removeFromParent();
  fight = null;
  $('caption').className = '';
  $('skip').hidden = true;
  for (const a of actors.values()) {
    a.aside = [0, 0];
    a.duck = 0;
  }
}

// dir: the way the attacker goes, in squares, as { x, y } of length 1. at: the square of the fight.
function fighting(actor, victim, at, dir, how, done) {
  const scene_ = sceneFor(actor.kind, victim.kind);
  const short = how === 'short';
  const start = startOf(scene_, short);
  const length = lengthFor(scene_, short);
  const heading = 180 - Math.atan2(dir.x, dir.y) / RAD;
  const sin = Math.sin(heading * RAD);
  const cos = Math.cos(heading * RAD);
  const cx = X(at);
  const cz = Z(at);
  const placed = b => ({ ...b, x: cx + b.x * cos + b.z * sin, z: cz - b.x * sin + b.z * cos, yaw: b.yaw + heading });
  let from = null;
  let last = -1;
  step(
    length,
    k => {
      if (!from) {
        from = [{ ...actor.at }, { ...victim.at }];
        fight = {
          a: actor,
          v: victim,
          scene: scene_,
          props: scene_.things.map(({ what }) => {
            const m = thing(what[actor.side] ?? what[0], actor.side, victim.side);
            board.add(m);
            return m;
          }),
          at,
          dir,
        };
        $('caption').textContent = say(`f_${scene_.name}`);
        $('caption').className = 'show';
        $('skip').hidden = false;
        tell(say(`f_${scene_.name}`));
        if (!rushing) makeRoom(cx, cz, sin, cos);
        if (!calm() && !short) lookAt(cx - sin * 0.45, cz - cos * 0.45, heading);
      }
      const t = start + k * (scene_.end - start);
      const now = sceneAt(scene_, t, actor.side, calm());
      const blend = Math.min(1, (k * length) / 0.28);
      const out = Math.min(1, ((1 - k) * length) / 0.2);
      const home = settled({ ...actor, sq: at });
      actor.at = placed(now.a);
      victim.at = placed(now.v);
      if (blend < 1) {
        actor.at = mixed(from[0], actor.at, blend);
        victim.at = mixed(from[1], victim.at, blend);
      }
      if (out < 1) actor.at = mixed(home, actor.at, out);
      now.things.forEach((o, i) => poseThing(fight.props[i], placed(o)));
      if (!rushing)
        for (const [, sound_, { dust: d, shake: s } = {}] of cuesIn(scene_, last < 0 ? start - 0.001 : last, t)) {
          cue(sound_);
          if (d) puff(cx + d[0] * sin, d[1], cz + d[0] * cos, d[2], victim.side);
          if (s && !calm()) shake = Math.max(shake, s);
        }
      last = t;
    },
    () => {
      leave(victim);
      bench(victim.kind, victim.side);
      endFight();
      view.to = null;
      done?.();
    },
  );
}

// Whoever stands too near steps aside, and whoever stands before the camera ducks.
function makeRoom(cx, cz, sin, cos) {
  for (const o of actors.values()) {
    if (o === fight.a || o === fight.v) continue;
    const dx = o.at.x - cx;
    const dz = o.at.z - cz;
    const along_ = Math.max(-1.1, Math.min(0.2, dx * sin + dz * cos));
    const px = dx - along_ * sin;
    const pz = dz - along_ * cos;
    const d = Math.hypot(px, pz);
    if (d < 0.8) {
      const k = (0.85 - d) / (d || 1);
      o.aside = d < 0.05 ? [cos * 0.6, -sin * 0.6] : [px * k * 0.75, pz * k * 0.75];
    }
  }
}

function lookAt(x, z, heading) {
  // The camera goes to the side of the fight, never behind anyone's back, and as near to its usual place as that allows.
  const home = flipped() ? 180 : 0;
  const side = [heading + 68, heading - 68, heading + 112, heading - 112]
    .map(a => ((((a - home) % 360) + 540) % 360) - 180)
    .sort((p, q) => Math.abs(p) - Math.abs(q))[0];
  const turn = (side + home) * RAD;
  view.to = { x, z, turn };
  const dx = Math.sin(turn);
  const dz = Math.cos(turn);
  for (const o of actors.values()) {
    if (o === fight.a || o === fight.v) continue;
    const ox = o.at.x + o.aside[0] - x;
    const oz = o.at.z + o.aside[1] - z;
    const ahead = ox * dx + oz * dz;
    const off = Math.abs(ox * dz - oz * dx);
    o.duck = ahead > 0.25 && ahead < 3.6 && off < 0.95 + ahead * 0.16 ? 1 : 0;
  }
}

const _home = { at: new THREE.Vector3(), look: new THREE.Vector3(0, 0, 0.1) };
const _near = { at: new THREE.Vector3(), look: new THREE.Vector3() };
const _lookNow = new THREE.Vector3();
function resized() {
  fitCamera(11.6, 9.9, { tilt: 0.93, target: [0, 0, 0.1], margin: 0.93 });
  _home.at.copy(camera.position);
  view.k = 0;
  fitPixels();
  shadows(true);
}

function drawCamera(dt) {
  view.k = calm() ? 0 : damp(view.k, view.to ? 1 : 0, view.to ? 3.2 : 4, dt);
  if (!view.to && view.k < 0.002) view.k = 0;
  if (view.to) {
    const { x, z, turn } = view.to;
    const far = 5 * Math.max(1, 1.25 / camera.aspect);
    _near.look.set(x, 0.62, z);
    board.localToWorld(_near.look);
    _near.at.set(x + Math.sin(turn) * far * 0.82, far * 0.66, z + Math.cos(turn) * far * 0.82);
    board.localToWorld(_near.at);
  }
  const k = view.k * view.k * (3 - 2 * view.k);
  camera.position.lerpVectors(_home.at, _near.at, k);
  _lookNow.lerpVectors(_home.look, _near.look, k);
  camera.lookAt(_lookNow);
}

// ---- Sounds of the fights
const CUES = {
  knock: () => {
    noise(0.06, 0.4, 900);
    sound(180, 0.09, 'triangle', 90, 0.24);
  },
  thud: () => {
    noise(0.18, 0.45, 260);
    sound(90, 0.2, 'sine', 45, 0.35);
  },
  crash: () => {
    noise(0.7, 0.5, 700);
    noise(0.25, 0.4, 3000);
    sound(70, 0.5, 'sine', 32, 0.4);
  },
  boom: () => {
    noise(0.9, 0.6, 420);
    sound(80, 0.7, 'sine', 28, 0.45);
  },
  splat: () => {
    noise(0.16, 0.45, 1200);
    sound(300, 0.14, 'sine', 70, 0.25);
  },
  squeak: () => sound(900, 0.12, 'sine', 1500, 0.1),
  swish: () => noise(0.18, 0.16, 2600),
  creak: () => sound(210, 0.3, 'sawtooth', 150, 0.05),
  whistle: () => sound(1500, 0.6, 'sine', 320, 0.1),
  pop: () => {
    sound(420, 0.07, 'sine', 900, 0.25);
    noise(0.05, 0.25, 3000);
  },
  boing: () => {
    sound(140, 0.45, 'triangle', 620, 0.24);
  },
  ding: () => {
    sound(1760, 0.5, 'sine', 1760, 0.1);
    sound(2640, 0.3, 'sine', 2640, 0.05);
  },
  tick: () => {
    noise(0.02, 0.22, 4200);
    sound(1200, 0.02, 'square', 1200, 0.04);
  },
  ratchet: () => {
    for (let i = 0; i < 4; i++) setTimeout(() => noise(0.02, 0.2, 3600), i * 45);
  },
  laugh: () => {
    for (let i = 0; i < 4; i++) setTimeout(() => sound(230 - i * 14, 0.1, 'sawtooth', 170 - i * 12, 0.06), i * 130);
  },
  mumble: () => {
    for (let i = 0; i < 5; i++)
      setTimeout(() => sound(150 + Math.random() * 90, 0.08, 'sawtooth', 130 + Math.random() * 90, 0.045), i * 85);
  },
  neigh: () => {
    sound(900, 0.45, 'sawtooth', 420, 0.05);
    setTimeout(() => sound(700, 0.25, 'sawtooth', 380, 0.04), 180);
  },
  gallop: () => {
    for (const t of [0, 90, 180]) setTimeout(() => noise(0.04, 0.26, 900), t);
  },
  crunch: () => {
    noise(0.1, 0.35, 1700);
    setTimeout(() => noise(0.08, 0.3, 1300), 80);
  },
  burp: () => sound(130, 0.35, 'sawtooth', 70, 0.12),
  gulp: () => sound(420, 0.2, 'sine', 110, 0.25),
  clang: () => {
    for (const f of [620, 930, 1480]) sound(f, 0.5, 'triangle', f * 0.99, 0.09);
    noise(0.05, 0.3, 4000);
  },
  bell: () => {
    for (const f of [330, 662, 905, 1320]) sound(f, 1.4, 'sine', f, 0.09);
  },
  drill: () => sound(120, 0.4, 'sawtooth', 340, 0.07),
  rumble: () => {
    noise(0.5, 0.35, 160);
  },
  fizz: () => noise(0.5, 0.14, 5000),
  shake: () => {
    noise(0.07, 0.16, 5000);
  },
  sneeze: () => {
    noise(0.3, 0.45, 2400);
    sound(500, 0.25, 'sawtooth', 160, 0.07);
  },
  snore: () => {
    sound(70, 0.6, 'sawtooth', 95, 0.07);
  },
  slurp: () => {
    sound(300, 0.4, 'sine', 1200, 0.15);
    noise(0.3, 0.1, 3000);
  },
  trumpet: () => {
    for (const f of [392, 494, 588]) sound(f, 0.7, 'sawtooth', f, 0.05);
  },
  zap: () => {
    sound(1300, 0.25, 'square', 300, 0.07);
    noise(0.12, 0.2, 5000);
  },
  whip: () => {
    noise(0.04, 0.5, 6000);
    sound(2400, 0.05, 'square', 600, 0.06);
  },
  kiss: () => {
    sound(700, 0.09, 'sine', 1300, 0.2);
    setTimeout(() => noise(0.03, 0.2, 3500), 80);
  },
  slap: () => noise(0.06, 0.6, 2200),
  waltz: () => {
    sound(196, 0.2, 'triangle', 196, 0.14);
    for (const t of [200, 400])
      setTimeout(() => {
        sound(494, 0.12, 'triangle', 494, 0.07);
        sound(588, 0.12, 'triangle', 588, 0.07);
      }, t);
  },
};

const cue = name => CUES[name]();

// ---- The rest of the staging
function castling(rook, from, to) {
  const home = Z(from);
  const back = home > 0 ? 1 : -1;
  const x0 = X(from);
  const x1 = X(to);
  let start;
  step(0.95, k => {
    start ??= { ...rook.at };
    const e = k * k * (3 - 2 * k);
    const at = { ...REST, ...PLACE, x: x0 + (x1 - x0) * e, z: home, yaw: 0 };
    at.yaw = (x1 > x0 ? 90 : -90) * Math.sin(Math.PI * Math.min(1, k * 1.15)) ** 0.4 + homeYaw(rook.side) * (k > 0.94 ? 1 : 0);
    at.z = home + back * 0.55 * Math.sin(k * Math.PI);
    stride(at, 0.7, stageTime);
    rook.at = at;
  });
}

function highFive(a, b) {
  step(
    0.7,
    k => {
      const up = Math.sin(k * Math.PI);
      const at = o => {
        const s = settled(o);
        s.y = 0.25 * up;
        s.ra = s.ra + 140 * up;
        s.la = s.la + 140 * up;
        s.yaw += (o === a ? 1 : -1) * (a.at.x < b.at.x ? 1 : -1) * 60 * up * (o.side ? 1 : -1);
        return s;
      };
      a.at = at(a);
      b.at = at(b);
      if (k > 0.45 && !a.clapped && !rushing) {
        a.clapped = true;
        cue('slap');
      }
    },
    () => {
      a.clapped = false;
    },
  );
}

function promoting(actor, kind, square) {
  let after;
  step(
    0.7,
    k => {
      actor.at = settled(actor);
      Object.assign(actor.at, { yaw: actor.at.yaw + 900 * k * k, tall: 1 + 0.3 * k, wide: 1 - 0.5 * k, y: 0.2 * k }, { ra: 170, la: 170 });
    },
    () => {
      if (!rushing) {
        puff(actor.at.x, 0.6, actor.at.z, 50, actor.side);
        cue('zap');
        cue('ding');
      }
      leave(actor);
      after = enter(kind, actor.side, square);
    },
  );
  step(0.6, k => {
    after.at = settled(after);
    const e = 1 - (1 - k) ** 3;
    Object.assign(after.at, { yaw: after.at.yaw + 720 * (1 - e), size: 0.4 + 0.6 * e, ra: 18 + 150 * Math.sin(k * Math.PI) });
  });
}

// The end, once for all: winners jump, the beaten king kneels; in a draw everyone nods off.
function finale(winner) {
  const start = new Map();
  const king = winner === null ? null : [...actors.values()].find(a => a.kind === 6 && a.side !== winner);
  if (king) {
    const z = Z(king.sq);
    const x = X(king.sq);
    step(0, null, () => {
      if (!calm() && !rushing) view.to = { x: x * 0.8, z: z * 0.8, turn: flipped() ? Math.PI : 0 };
    });
  }
  step(
    2.8,
    k => {
      const t = k * 2.8;
      for (const actor of actors.values()) {
        if (!start.has(actor)) start.set(actor, { ...actor.at });
        const home = settled(actor);
        const to = { ...home };
        const into = Math.min(1, t * 2.2);
        let p;
        if (winner === null) {
          p = actor.kind === 6 ? 'sit' : 'doze';
          if (actor.kind === 6) to.y = -0.24;
        } else if (actor === king) {
          p = 'kneel';
          to.y = -0.22;
        } else if (actor.side === winner) {
          p = 'cheer';
          if (!calm()) to.y = 0.3 * Math.abs(Math.sin(t * 5 + actor.quirk)) * Math.min(1, t) * Math.min(1, (2.8 - t) * 3);
        } else p = 'doze';
        actor.at = mixed(start.get(actor), { ...to, ...POSES[p] }, into);
      }
    },
    () => {
      view.to = null;
    },
  );
}

let _ms = new THREE.Matrix4();
function drawStage(dt) {
  stageTime += dt;
  const busy = scenes.length > 0;
  let n = [0, 0];
  for (const actor of actors.values()) {
    let at = actor.at;
    if (!busy) at = actor.at = settled(actor);
    at = { ...at };
    const inFight = fight && (actor === fight.a || actor === fight.v);
    if (!inFight && at.gait === 0 && !finished) idling(actor, at);
    if (!inFight) {
      actor.sx = damp(actor.sx ?? 0, actor.aside[0], 9, dt);
      actor.sz = damp(actor.sz ?? 0, actor.aside[1], 9, dt);
      actor.low = damp(actor.low ?? 0, actor.duck, 9, dt);
      at.x += actor.sx;
      at.z += actor.sz;
      at.tall *= 1 - 0.62 * actor.low;
      if (fight) {
        const dx = fight.a.at.x - at.x;
        const dz = fight.a.at.z - at.z;
        const want = ((((Math.atan2(dx, dz) / RAD - at.yaw) % 360) + 540) % 360) - 180;
        at.hy = clamp(want, -70, 70);
      }
    }
    if (actor.sq === sel && !busy) {
      at.y += calm() ? 0.12 : 0.1 + 0.05 * Math.sin(stageTime * 5);
      at.tp -= 6;
    }
    pose(actor, at);
    actor.sign.visible = opt.signs === 1 && at.show > 0;
    actor.sign.position.y = actor.tall + 0.35;
    if (at.show && at.y > -0.3 && !inFight) {
      const m = n[actor.side]++;
      for (const [i, o] of signs.stands[actor.side].entries()) o.setMatrixAt(m, _ms.makeTranslation(at.x, i ? 0.012 : 0.02, at.z));
    }
  }
  for (const [side, pair] of signs.stands.entries())
    for (const o of pair) {
      o.count = n[side];
      o.instanceMatrix.needsUpdate = true;
    }
  drawCamera(dt);
  return drawDust(dt) || busy;
}

let finished = false;
