// ---- The table, the thinker and the screens, shared by the board games ----------------------------
const { clamp, damp } = THREE.MathUtils;
const DARK = PALETTE.mode !== 'light';
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const INK = mix(DARK ? PALETTE.background : PALETTE.foreground, '#000000', 0.45);
const PALE = mix(DARK ? PALETTE.foreground : PALETTE.background, '#ffffff', DARK ? 0.6 : 0.5);
const WOOD = mix(mix(PALETTE.orange, PALETTE.yellow, 0.6), DARK ? PALETTE.background : '#ffffff', DARK ? 0.22 : 0.3);
const matte = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
const glowing = color => new THREE.MeshBasicMaterial({ color });
function put(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = shadow;
  parent.add(m);
  return m;
}

function canvasTexture(size, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function grain(x, size, color, lines = 90) {
  x.fillStyle = '#' + color.getHexString();
  x.fillRect(0, 0, size, size);
  const dark = '#' + mix(color, '#000000', 0.45).getHexString();
  for (let i = 0; i < lines; i++) {
    const y = Math.random() * size;
    const w = 4 + Math.random() * 14;
    x.strokeStyle = dark;
    x.globalAlpha = 0.05 + Math.random() * 0.12;
    x.lineWidth = 0.6 + Math.random() * 2;
    x.beginPath();
    x.moveTo(0, y);
    x.bezierCurveTo(size * 0.3, y + w, size * 0.6, y - w, size, y + w * 0.4);
    x.stroke();
  }
  x.globalAlpha = 1;
}

const flames = [];
let motes;
let cursor;
let clock = 0;
function buildTable(radius) {
  for (const [n, color] of SIDE_CSS.entries()) {
    const s = document.createElement('style');
    s.textContent = `#turn[data-side="${n}"] { --side: ${color}; }`;
    document.head.append(s);
  }
  const top = mix(WOOD, DARK ? PALETTE.background : PALETTE.muted, DARK ? 0.62 : 0.35);
  const wood = new THREE.MeshStandardMaterial({
    map: canvasTexture(1024, (x, s) => {
      grain(x, s, top, 170);
      x.fillStyle = '#000';
      for (let i = 1; i < 6; i++) {
        x.globalAlpha = 0.3;
        x.fillRect(0, (i * s) / 6, s, 2.5);
      }
    }),
    roughness: 0.85,
  });
  const t = put(scene, new THREE.CylinderGeometry(radius, radius * 0.97, 0.5, 72), wood, 0, -0.75, 0);
  t.castShadow = false;
  const rim = put(scene, new THREE.TorusGeometry(radius, 0.13, 10, 90), matte(mix(top, '#000000', 0.25)), 0, -0.6, 0);
  rim.rotation.x = Math.PI / 2;
  const dust = new Float32Array(180);
  for (let i = 0; i < 60; i++) dust.set([(Math.random() - 0.5) * radius * 2, Math.random() * 6, (Math.random() - 0.5) * radius * 2], i * 3);
  motes = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dust, 3)),
    new THREE.PointsMaterial({ color: PALETTE.yellow, size: 0.05, transparent: true, opacity: 0.5 }),
  );
  scene.add(motes);
}

function candle(x, z, height) {
  put(scene, new THREE.CylinderGeometry(0.5, 0.36, 0.14, 28), matte(PALETTE.yellow, 0.35), x, -0.43, z);
  put(scene, new THREE.CylinderGeometry(0.2, 0.22, height, 22), matte(PALE), x, -0.36 + height / 2, z);
  const f = put(
    scene,
    new THREE.SphereGeometry(0.1, 14, 12),
    glowing(mix(PALETTE.yellow, PALETTE.orange, 0.35)),
    x,
    -0.36 + height + 0.2,
    z,
    false,
  );
  f.scale.y = 2;
  flames.push(f);
  const l = new THREE.PointLight(PALETTE.orange, DARK ? 14 : 3, 12);
  l.position.set(x, height + 0.6, z);
  scene.add(l);
}

function drawTable(dt) {
  if (calm()) return;
  clock += dt;
  flames.forEach((f, i) => {
    f.scale.y = 2 + 0.25 * Math.sin(clock * 9 + i * 2) + 0.15 * Math.sin(clock * 23);
    f.scale.x = 1 + 0.08 * Math.sin(clock * 13 + i);
  });
  const p = motes.geometry.attributes.position;
  for (let i = 0; i < 60; i++) p.setY(i, (p.getY(i) + dt * (0.08 + (i % 5) * 0.02)) % 6);
  p.needsUpdate = true;
}

// Scenes play one after another and hold the rules up until they finish.
let scenes = [];
const step = (length, tick, end) => scenes.push({ t: 0, length, tick, end });
function runScenes(dt) {
  const was = finished;
  while (scenes.length && dt > 0) {
    const s = scenes[0];
    const used = Math.min(dt, s.length - s.t);
    s.t += used;
    dt -= used;
    s.tick?.(s.length ? s.t / s.length : 1);
    if (s.t < s.length - 1e-9) return;
    scenes.shift();
    s.end?.();
    if (finished !== was) return; // nobody hurries past the last moment by skipping the fight before it
    if (!s.length) dt -= 1e-4;
  }
}

// The computer thinks in a thread of its own, so nothing on the table ever stutters. If it can't have one, it thinks here, briefly.
let thread = null;
let asked = 0;
let waiting = null;
let answer = null;
function ask(job, done) {
  hush();
  const id = ++asked;
  waiting = done;
  const since = performance.now();
  const take = result => {
    if (id !== asked) return;
    log('info', 'thought', { ms: Math.round(performance.now() - since), depth: result.depth, runs: result.runs });
    const f = waiting;
    waiting = null;
    answer = { f, result, at: since + 500 };
  };
  const here = () =>
    setTimeout(() => {
      if (id === asked) take(work({ ...job, brief: true }));
    }, 60);
  if (thread === null)
    try {
      thread = new Worker(
        URL.createObjectURL(
          new Blob([threadSource() + '\nonmessage = e => postMessage({ id: e.data.id, result: work(e.data.job) });'], {
            type: 'text/javascript',
          }),
        ),
      );
    } catch {
      thread = false;
      log('warn', 'no thread');
    }
  if (!thread) return here();
  thread.onmessage = e => {
    if (e.data.id === id) take(e.data.result);
  };
  thread.onerror = e => {
    e.preventDefault?.();
    log('error', 'thread', { message: e.message });
    thread = false;
    here();
  };
  thread.postMessage({ id, job });
}

function hush() {
  asked++;
  answer = null;
  if (waiting) {
    waiting = null;
    if (thread) {
      thread.terminate();
      thread = null;
    }
  }
}

function hear() {
  if (answer && !scenes.length && performance.now() >= answer.at) {
    const { f, result } = answer;
    answer = null;
    f(result);
  }
}

const LEVELS = ['gentle', 'even', 'hard', 'master'];
const LEVEL_NAMES = LEVELS.map(l => say(l));
const SIDES = [say('side0'), say('side1')];
const winsTitle = side => say('wins', { who: SIDES[side].toLocaleUpperCase(LANG) });
// Choices on the title screen, remembered for next time.
const opt = { two: 0, level: 0, side: 0, clock: 0, signs: 0, letters: 1, fights: null, ...saved.get('options', {}) };
const tally = saved.get('tally', {});
let fresh = false;
function goodRow(id, names, at, act) {
  while ($(id).children.length < names.length) $(id).append(document.createElement('button'));
  names.forEach((name, n) => {
    const b = $(id).children[n];
    b.textContent = name;
    b.classList.toggle('on', n === at);
    b.setAttribute('aria-pressed', n === at);
    b.onclick = () => act(n);
  });
}

function choose(key, value) {
  opt[key] = value;
  saved.set('options', opt);
  fresh = true;
  reset();
  urge(chosen(key));
  sound(420 + value * 90, 0.07, 'triangle', 480 + value * 90, 0.12);
}

// What a choice on the title is and means, for a screen reader: the buttons don't say it when a key was used.
const chosen = key =>
  sentences(
    [
      $({ two: 'who', level: 'levels', side: 'sides', clock: 'times' }[key]).querySelector('.on').textContent,
      key === 'clock' ? '' : $('tally').textContent,
    ],
    LANG,
  );
function showChoices(waitingGame) {
  goodRow('who', [say('solo'), say('pair')], opt.two, n => choose('two', n));
  goodRow('levels', LEVEL_NAMES, opt.level, n => choose('level', n));
  goodRow(
    'sides',
    SIDES.map((who, n) => say(n ? 'goesSecond' : 'goesFirst', { who })),
    opt.side,
    n => choose('side', n),
  );
  showExtra();
  $('levels').hidden = $('sides').hidden = !!opt.two;
  $('resume').hidden = !waitingGame;
  $('begin').hidden = !!waitingGame;
  const t = tally[tallyKey()];
  $('tally').textContent = opt.two
    ? say('sharedSays')
    : t
      ? say(t[2] ? 'tallyDrawn' : 'tally', { won: t[0], lost: t[1], drew: t[2] ?? 0 })
      : say(`${LEVELS[opt.level]}Says`);
}

function screenInput(key) {
  if (key === 'Digit1' || key === 'Digit2') return (choose('two', +key[5] - 1), true);
  if (!opt.two && (key === 'ArrowLeft' || key === 'ArrowRight'))
    return (choose('level', clamp(opt.level + (key === 'ArrowLeft' ? -1 : 1), 0, LEVELS.length - 1)), true);
  if (!opt.two && key === 'c') return (choose('side', 1 - opt.side), true);
  if (extraInput(key)) return true;
  if (key !== 'n') return false;
  saved.remove_('state');
  startRound();
  return true;
}

saved.remove_ = key => {
  if (!FIXED_SEED) saved.remove(key);
};

const savedGame = () => (FIXED_SEED ? null : goodSave(saved.get('state', null)));
// result: 1 I won, -1 I lost, 0 drawn
function finish(result, title, detail) {
  hush();
  saved.remove_('state');
  if (!game.two) {
    const t = (tally[tallyKey()] ??= [0, 0, 0]);
    t[result > 0 ? 0 : result < 0 ? 1 : 2]++;
    if (!FIXED_SEED) saved.set('tally', tally);
  }
  endRound(result >= 0, { title, detail });
  if (result > 0) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sound(f, 0.3, 'triangle', f, 0.13), i * 110));
  else sound(330, 0.5, 'triangle', 220, 0.14);
}

let heraldTimer = 0;
function herald(text, seconds = 1.4) {
  tell(text);
  $('herald').textContent = text;
  $('herald').classList.add('show');
  heraldTimer = seconds;
}

$('yield').onclick = giveUp;
for (const id of ['hint', 'undo', 'skip']) $(id).onclick = () => _stepPressed.add(ACTIONS[id === 'skip' ? 'cancel' : id][0]);
const lastPointer = new THREE.Vector2();
const pointerMoved = () => {
  if (lastPointer.equals(pointer)) return false;
  lastPointer.copy(pointer);
  return true;
};

addEventListener('keydown', e => {
  if (state === 'paused' && e.key.toLowerCase() === 'g' && !e.repeat && !e.ctrlKey && !e.metaKey) giveUp();
});

// Giving up takes a second press, at least 0.4 s after the first. 5 seconds, or leaving the pause screen, takes the
// question back. A held key or button counts for nothing.
let givingUp = null;
function takeBack() {
  if (!givingUp) return;
  clearTimeout(givingUp.timer);
  givingUp = null;
  fill($('yield'), 'giveUp');
}

function sureToGiveUp() {
  if (!givingUp) {
    givingUp = { at: performance.now(), timer: setTimeout(takeBack, 5000) };
    fill($('yield'), 'giveUpSure');
    urge(spoken('giveUpSure'));
    return false;
  }
  if (performance.now() - givingUp.at < 400) return false;
  takeBack();
  return true;
}

new MutationObserver(() => $('paused').classList.contains('show') || takeBack()).observe($('paused'), { attributeFilter: ['class'] });
$('yield').addEventListener('keydown', e => {
  if (e.repeat) e.preventDefault();
});

function giveUp() {
  if (sureToGiveUp()) resign();
}

function resign() {
  show('playing');
  hush();
  scenes = [];
  layout();
  const loser = game.two ? match.turn(game) : game.me;
  theEnd(1 - loser, 'resign');
  finish(game.two ? 1 : -1, game.two ? winsTitle(1 - loser) : say('resigned'), say('gaveUp', { who: SIDES[loser] }));
}
