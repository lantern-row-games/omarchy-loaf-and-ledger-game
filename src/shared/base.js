// =============================================================================
// THE FRAME, PART ONE: what the game builds on. The same in every one of these games.
// The game may use: renderer, scene, camera, sun, fitCamera, saved,
// FIXED_SEED, random, isHeld, wasPressed, pointer, wasClicked, pick, pickPlane, sound, noise,
// score, best, state, shake, $. Names starting with _ are the frame's alone.
// =============================================================================

// omarchy-games-vibes-launch opens the game as index.html#palette=<the current theme as JSON>, and
// `omarchy agent look page --theme` does the same for another theme. #seed=1 replays the same round.
function launchParam(name) {
  return new URLSearchParams(location.hash.slice(1)).get(name);
}

function themed(fallback) {
  let current = {};
  try {
    current = JSON.parse(launchParam('palette') ?? '{}');
  } catch {}
  const palette = { ...fallback };
  for (const key of Object.keys(fallback)) {
    const value = current[key];
    if (key === 'mode' ? value === 'light' || value === 'dark' : /^#[0-9a-f]{6}$/i.test(value ?? '')) palette[key] = value;
  }
  return palette;
}

for (const [key, value] of Object.entries(PALETTE)) document.documentElement.style.setProperty(`--${key}`, value);

// Saved data. Storage can fail or hold junk; the game must still run.
const saved = {
  get(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(`omarchy-game:${NAME}:${key}`));
      return v ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`omarchy-game:${NAME}:${key}`, JSON.stringify(value));
    } catch (error) {
      log('warn', 'save failed', { key, error: error.name });
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(`omarchy-game:${NAME}:${key}`);
    } catch {}
  },
};

// A browser may go on reporting the language it was first opened in; Intl follows the desktop's.
const LANG = pickLanguage(
  WORDS,
  [saved.get('lang', null), Intl.DateTimeFormat().resolvedOptions().locale, ...navigator.languages].filter(Boolean),
);
const say = speaker(WORDS, LANG);
const tagOf = lang => (lang === 'zh' ? 'zh-CN' : lang); // for the page: it picks the shapes of the letters, and the reader's voice
document.documentElement.lang = tagOf(LANG);

// The way out: back to Game Vibes, which opened the game, or on a website to the page above it, with all the games.
const WEB = onWeb(location);
const canLeave = () => WEB || history.length > 1;
const leaveGame = () => {
  if (WEB) location.href = '../';
  else history.back();
};

// Seeded randomness, so #seed=1 plays the same round on every run.
const FIXED_SEED = launchParam('seed') !== null;
let _seed = Number(launchParam('seed') ?? Date.now()) >>> 0;
function random() {
  _seed = (_seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), _seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Without WebGL nothing can draw, so say so in the window rather than show a title screen that never starts.
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (error) {
  for (const screen of document.querySelectorAll('.screen, #hud')) screen.remove();
  document.body.insertAdjacentHTML('beforeend', '<div class="screen show"><div><h1></h1><p></p><p class="dim"></p></div></div>');
  const box = document.querySelector('.screen > div').children;
  box[0].textContent = say('no3d');
  box[1].textContent = say('no3dSays');
  document.querySelector('.screen .dim').textContent = error.message;
  addEventListener('keydown', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'Escape' || event.key.toLowerCase() === 'q') leaveGame();
  });
  throw error;
}

renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.background);
scene.fog = new THREE.Fog(PALETTE.background, 30, 70);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);

// Lit this way, a MeshStandardMaterial shows close to its PALETTE colour in dark and light themes alike.
const _light = PALETTE.mode === 'light';
scene.add(new THREE.HemisphereLight('#ffffff', PALETTE.background, _light ? 0.7 : 0.9));
const sun = new THREE.DirectionalLight('#ffffff', _light ? 1.2 : 1.5);
sun.position.set(6, 15, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 50 });
scene.add(sun);

// Aim the camera down at a width × depth area around target, tilted from the horizontal, and back it
// off until all four corners of the area are inside the window with a margin. Call it from resized().
function fitCamera(width, depth, { tilt = 0.9, target = [0, 0, 0], margin = 0.9 } = {}) {
  const corners = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([x, z]) => new THREE.Vector3(target[0] + (x * width) / 2, target[1], target[2] + (z * depth) / 2));
  const place = distance => {
    camera.position.set(target[0], target[1] + distance * Math.sin(tilt), target[2] + distance * Math.cos(tilt));
    camera.lookAt(...target);
    camera.updateMatrixWorld();
  };
  const fits = () =>
    corners.every(corner => {
      if (corner.clone().applyMatrix4(camera.matrixWorldInverse).z >= 0) return false; // behind the camera
      const p = corner.clone().project(camera);
      return Math.abs(p.x) <= margin && Math.abs(p.y) <= margin;
    });
  let near = 0.5;
  let far = 1000;
  for (let i = 0; i < 40; i++) {
    const distance = (near + far) / 2;
    place(distance);
    if (fits()) far = distance;
    else near = distance;
  }
  place(far);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (typeof resized === 'function') resized();
});

// Keys. isHeld() is what is down now. wasPressed() is what went down since it was last asked: once per
// frame for the screens, and once per simulation step inside update(), so a press is never lost or doubled.
const keyBinding = event => {
  const key = event.key.toLowerCase();
  return /^[a-z/?]$/.test(key) ? key : event.code;
};

// What the player changed: see binds.js. The game hears the keys it was written with, whatever was pressed.
let binds = keepBinds(saved.get('binds', null), ACTIONS);
const _held = new Map();
const _pressed = new Set();
const _stepPressed = new Set();
let _inStep = false;
const isHeld = action => [..._held.values()].some(key => ACTIONS[action].includes(key));
const wasPressed = action => ACTIONS[action].some(key => (_inStep ? _stepPressed : _pressed).has(key));
addEventListener('keydown', event => {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    (event.target.closest?.('button, select, textarea') && ['Enter', 'Space', 'Tab'].includes(event.code))
  )
    return; // that key is for the browser, or for the button in focus
  const key = (event.repeat && _held.get(event.code)) || gameKey(ACTIONS, binds, keyBinding(event));
  if (key === null) return;
  if (Object.values(ACTIONS).flat().includes(key)) event.preventDefault();
  const moving = ['left', 'right', 'up', 'down'].some(action => ACTIONS[action].includes(key));
  if (!event.repeat || (KEY_REPEAT && moving)) {
    _pressed.add(key);
    _stepPressed.add(key);
  }
  _held.set(event.code, key);
  _unlockSound();
});

addEventListener('click', () => _unlockSound());
addEventListener('keyup', event => _held.delete(event.code));
addEventListener('blur', () => _held.clear());

// A gamepad presses the keys PAD gives for its buttons, and the arrows for its stick. On the screens around the
// game it goes from button to button instead: see _menu in aid.js. What is held as one gives way to the other
// counts as held, not as pressed: the A that starts a round is not its first move.
const CROSS = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
const BUTTON_MAP = { 0: 'Space', 9: 'Escape', ...CROSS, ...PAD };
let _padHeld = new Set();
let _padMenu = true;
function _readPad() {
  let pads = [];
  try {
    pads = [...navigator.getGamepads()];
  } catch {}
  if (_padGrab(pads)) return; // the button belongs to the page that sets up the controls
  const menu = state !== 'playing';
  const mine = buttonsFor(ACTIONS, BUTTON_MAP, binds);
  const now = padKeys(pads, menu ? { 9: 'Escape', ...mine, ...CROSS, 0: 'press', 1: 'back' } : mine);
  const fresh = menu === _padMenu ? [...now].filter(key => !_padHeld.has(key)) : [];
  _padMenu = menu;
  if (menu) fresh.forEach(_menu);
  else
    for (const key of fresh) {
      _pressed.add(key);
      _stepPressed.add(key);
    }
  for (const key of now) _held.set(`pad ${key}`, key);
  for (const key of _padHeld) if (!now.has(key)) _held.delete(`pad ${key}`);
  _padHeld = now;
}

// The mouse, for games that want it. pointer.x/y run -1..1 across the window; wasClicked(button) works
// like wasPressed (0 left, 1 middle, 2 right); pick(objects) is the nearest hit under the pointer, or null.
const pointer = new THREE.Vector2();
const _clicks = new Set();
const _stepClicks = new Set();
const _raycaster = new THREE.Raycaster();
const wasClicked = (button = 0) => (_inStep ? _stepClicks : _clicks).has(button);
renderer.domElement.addEventListener('pointermove', event =>
  pointer.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1),
);
renderer.domElement.addEventListener('pointerdown', event => {
  _clicks.add(event.button);
  _stepClicks.add(event.button);
  _unlockSound();
});

renderer.domElement.addEventListener('contextmenu', event => event.preventDefault());
document.addEventListener('mousedown', event => {
  if (event.target.closest('button')) event.preventDefault();
}); // a clicked button must not keep focus for Space
function pick(objects) {
  _raycaster.setFromCamera(pointer, camera);
  return _raycaster.intersectObjects(objects, true)[0] ?? null;
}

function pickPlane(y = 0) {
  _raycaster.setFromCamera(pointer, camera);
  return _raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
}

// Sound, synthesized so the game stays one file. Browsers allow it only after a key press or click.
// A game names the kinds it has, and the step each starts at: `const SOUND_KINDS = { effects: 5, surroundings: 5, music: 5 };`
// (also `voices`). Only these show in the options. SOUND_SAMPLES, in effects.js, says what is played when one is changed.
let _audio = null;
let _muted = saved.get('muted', false);
let _volumes = null;
const _mixers = new Map(); // one for each audio context: a game's band may have its own
const volumes = () =>
  (_volumes ??= keepVolumes(saved.get('volumes', null), typeof SOUND_KINDS === 'undefined' ? { effects: 5, music: 5 } : SOUND_KINDS));
function _unlockSound() {
  try {
    _audio ??= new AudioContext();
    _audio.resume();
  } catch {}
}

// Where a game's own audio nodes connect: speakers('music').  Everything heard goes through here, so the volumes count and many
// sounds at once never crackle. A second context is not compressed again, since whoever needs one has a mix of its own.
function speakers(kind = 'effects', context = _audio) {
  if (!_mixers.has(context)) _mixers.set(context, createMixer(context, volumes(), _muted, context !== _audio));
  return _mixers.get(context).input(kind);
}

function _mix() {
  for (const mixer of _mixers.values()) mixer.set(volumes(), _muted);
}

function setMuted(muted) {
  _muted = muted;
  saved.set('muted', muted);
  _mix();
}

function setVolume(kind, step) {
  volumes()[kind] = step;
  saved.set('volumes', volumes());
  log('info', 'volume', { [kind]: step });
  _mix();
}

let _hiss = null; // one second of noise, made once
function sound(freq = 440, seconds = 0.1, type = 'square', slideTo = freq, volume = 0.15, kind = 'effects') {
  if (_muted || _audio?.state !== 'running') return;
  const t = _audio.currentTime;
  const osc = _audio.createOscillator();
  const gain = _audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(speakers(kind));
  osc.start(t);
  osc.stop(t + seconds);
}

// Noise for knocks, thuds, explosions and mechanical clicks: lower `tone` sounds duller.
function noise(seconds = 0.15, volume = 0.2, tone = 2000, kind = 'effects') {
  if (_muted || _audio?.state !== 'running') return;
  if (!_hiss) {
    _hiss = _audio.createBuffer(1, _audio.sampleRate, _audio.sampleRate);
    const data = _hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = _audio.currentTime;
  const source = _audio.createBufferSource();
  const filter = _audio.createBiquadFilter();
  const gain = _audio.createGain();
  source.buffer = _hiss;
  source.loop = true;
  filter.type = 'lowpass';
  filter.frequency.value = tone;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  source.connect(filter).connect(gain).connect(speakers(kind));
  source.start(t, Math.random());
  source.stop(t + seconds);
}

const $ = id => document.getElementById(id);
let state = 'title';
let score = 0;
let best = saved.get('best', null);
let shake = 0;
let _helpFrom = 'title';
