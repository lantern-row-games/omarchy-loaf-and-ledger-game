// ---- For everyone: languages, options, screen readers, and when something breaks -----------------
const comfort = { motion: 'auto', glow: true, ...saved.get('comfort', {}) };
const _still = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => (comfort.motion === 'auto' ? _still.matches : comfort.motion === 'less');

// The fonts. FACE is for text drawn on a canvas too. HAN is named only for Chinese, so nothing else looks different:
// without it a computer may choose Japanese shapes, or an old bitmap font. In a font list of its own, a game adds it before the last.
const HAN = '"Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC", "PingFang SC", "Microsoft YaHei"';
const _face = han => `ui-monospace, "JetBrainsMono Nerd Font", ${han ? `${HAN}, ` : ''}monospace, sans-serif`;
const FACE = _face(LANG === 'zh');

// Texts name keys as {Space}, and those show as keys. Other gaps are filled in as usual.
const _KEY = /\{(Space|Esc|← →|\?|[A-Z])\}/;
function fill(el, key, gaps) {
  el.replaceChildren(
    ...say(key, gaps)
      .split(_KEY)
      .map((part, i) => {
        if (i % 2 === 0) return part;
        const k = document.createElement('span');
        k.className = 'key';
        k.textContent = _keyText(part);
        return k;
      }),
  );
}

const spoken = (key, gaps) =>
  say(key, gaps)
    .replace(new RegExp(_KEY, 'g'), (_, part) => _keyText(part))
    .replace(/[{}]/g, '');
// The key a text names, or the one the player put in its place.
function _nowKey(key) {
  const action = bindable(ACTIONS).find(a => binds.keys[a]?.length && ACTIONS[a].includes(key));
  return action ? keyName(binds.keys[action][0]) : null;
}

function _keyText(part) {
  return part === '← →'
    ? ['ArrowLeft', 'ArrowRight'].map(k => _nowKey(k) ?? keyName(k)).join(' ')
    : part === 'Esc'
      ? part
      : (_nowKey(part.length === 1 ? part.toLowerCase() : part) ?? part);
}

const put_ = (id, text) => {
  if ($(id).textContent !== text) $(id).textContent = text;
};

// Colours for words, moved toward black or white where the theme's own would be hard to read.
{
  const { background: ground, foreground, accent } = PALETTE;
  const text = readable(foreground, ground, 7);
  const root = document.documentElement.style;
  root.setProperty('--text', text);
  root.setProperty('--bright', readable(accent, ground, 4.5));
  root.setProperty('--soft', readable(blend(foreground, ground, 0.35), ground, 4.5));
  root.setProperty('--edge', readable(blend(foreground, ground, 0.6), ground, 3));
  for (const name of ['red', 'orange', 'yellow', 'green']) root.setProperty(`--${name}-text`, readable(PALETTE[name], ground, 4.5));
  const style = document.createElement('style');
  style.textContent = `
    body { color: var(--text); font-family: ${FACE}; } .key, .screen h1, button b { color: var(--bright); } .dim { color: var(--soft); }
    button { color: var(--text); border-color: var(--edge); } .row, #hud, #panel { flex-wrap: wrap; } .screen { overflow: auto; } .screen > div { margin: auto; max-width: min(92vw, 1000px); box-sizing: border-box; outline: none; }
    :focus-visible, .by-pad .screen :is(button, select, input, textarea, a):focus { outline: 3px solid var(--bright); outline-offset: 2px; } #settings.binds { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 0 26px; text-align: left; } #settings.binds > p { grid-column: 1 / -1; margin: 4px 0; } #options .binds .row { flex-wrap: nowrap; padding: 0; margin: 4px 0; } #options .binds .row > span { flex: 1; width: auto; margin: 0; text-align: left; } #settings.binds .row button { min-width: 4.6em; padding: 5px 9px; } #settings.binds .row .wide { min-width: 0; flex: 1; } .grab { outline: 3px solid var(--bright); } button.plain { background: none; border: none; padding: 4px 10px; font-size: 18px; } .away { position: fixed; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    #options .row { align-items: center; justify-content: flex-start; margin: 10px 0; padding-left: calc(7.5em + 18px); } #options .row > span { width: 7.5em; margin-left: calc(-7.5em - 18px); text-align: right; margin-inline-end: 8px; } #options .steps button { min-width: 3.9em; padding-inline: 6px; } #log { width: min(80vw, 860px); height: 34vh; font: 13px monospace; background: var(--background); color: var(--text); pointer-events: auto; }
    /* Chinese may break after any letter: short labels stay whole, and no line is left with one letter. */
    button:lang(zh) { font-family: ${_face(true)}; } :where(h1, h2, button, td.key, .row > span, #hud > span):lang(zh) { word-break: keep-all; overflow-wrap: break-word; } :where(p, td):lang(zh) { text-wrap: pretty; }
    @media (max-height: 640px) { .screen > div { padding: 12px 24px; } .screen h1 { font-size: 34px; margin-bottom: 4px; } .screen p, button { font-size: 15px; } .row { margin: 5px 0 !important; } }
    @media (max-height: 420px) { .screen > div { padding: 6px 16px; max-width: 97vw; } .screen h1 { font-size: 26px; margin: 0 !important; } .screen p, button, button.plain, #help table { font-size: 13px; } .screen p { margin: 2px 0 !important; } button { padding: 3px 10px; } button.plain { padding: 1px 8px; } .row { margin: 4px 0 !important; gap: 6px; } #options .row { gap: 6px 10px; font-size: 13px; } #help table { margin: 2px auto; border-spacing: 14px 1px; } }
    @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }`;
  document.head.append(style);
  document.body.insertAdjacentHTML(
    'beforeend',
    '<div id="live" class="away" aria-live="polite" aria-atomic="true"></div><div id="alert" class="away" aria-live="assertive" aria-atomic="true"></div><div id="mirror" class="away" role="group"></div><div id="options" class="screen"><div><h1 data-say="options"></h1><div id="settings"></div><p id="version" class="dim"></p><p id="log-says" class="dim" data-say="logSays" hidden></p><textarea id="log" readonly hidden></textarea><p class="dim" data-say="back"></p></div></div>',
  );
}

if (!document.querySelector('#over [data-say="optionsKey"]'))
  $('again').insertAdjacentHTML('afterend', '<p><button id="to-options-end" class="plain" data-say="optionsKey"></button></p>');
const SCREENS = ['title', 'paused', 'over', 'help', 'options'];
for (const id of SCREENS) {
  const box = $(id).firstElementChild;
  const head = box.querySelector('h1');
  head.id ||= `${id}-name`;
  box.tabIndex = -1;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-labelledby', head.id);
}

$('over').firstElementChild.setAttribute('aria-describedby', 'over-detail');
$('log').setAttribute('aria-label', say('optLog'));
$('version').textContent = `v${VERSION}`;
renderer.domElement.setAttribute('aria-hidden', 'true');
if (WEB) for (const el of document.querySelectorAll('[data-say="leave"]')) el.dataset.say = 'leaveWeb';
for (const el of document.querySelectorAll('[data-say]')) fill(el, el.dataset.say);

// Whatever is behind a screen can't be reached while it is up, and the screen is read out as it opens.
function _attend() {
  for (const el of document.body.children)
    if (el.id && !['live', 'alert'].includes(el.id))
      el.inert = SCREENS.includes(el.id) ? !el.classList.contains('show') : state !== 'playing';
  const open = document.querySelector('.screen.show > div');
  if (open) {
    if (!open.contains(document.activeElement)) open.focus({ preventScroll: true });
  } else if (_reading) _aimed();
  else document.activeElement?.blur();
}

// tell: read out when there is a pause. urge: read out at once, for the answer to a key.
const _polite = caller(0.5, LANG);
const _urgent = caller(0.05, LANG);
const tell = text => _polite.say(text);
const urge = text => _urgent.say(text);
function _announce(dt) {
  for (const [voice, id] of [
    [_polite, 'live'],
    [_urgent, 'alert'],
  ]) {
    const text = voice.next(dt);
    if (text) $(id).textContent = text;
  }
}

// The board again as buttons, for screen readers: name says what it is, cells what is on each spot. Arrow keys
// move the game's own cursor, and the focus follows it once the player has gone into the board.
let _reading = false;
let _spot = 0;
let _pressSpot = null;
$('mirror').addEventListener('focusin', () => {
  _reading = true;
});

$('mirror').addEventListener('focusout', event => {
  if (event.relatedTarget) _reading = false;
});

function mirror(name, cells, at, press) {
  const box = $('mirror');
  box.setAttribute('aria-label', name);
  _spot = at;
  _pressSpot = press;
  while (box.children.length > cells.length) box.lastChild.remove();
  while (box.children.length < cells.length) {
    const b = document.createElement('button');
    const i = box.children.length;
    b.onclick = () => _pressSpot(i);
    box.append(b);
  }
  cells.forEach((text, i) => {
    const b = box.children[i];
    if (b.textContent !== text) b.textContent = text;
    b.tabIndex = i === at ? 0 : -1;
  });
  if (_reading && state === 'playing') _aimed();
}

function _aimed() {
  $('mirror').children[_spot]?.focus({ preventScroll: true });
}

// Options, from the title, the pause screen and the end.
let _optionsFrom = 'title';
let _optionsBy = null;
function _setting(name, choices, at, act) {
  const row = document.createElement('div');
  const label = document.createElement('span');
  row.className = 'row';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', name);
  label.textContent = name;
  row.append(label);
  choices.forEach((text, n) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.onclick = () => {
      act(n);
      mark(n);
    };
    row.append(b);
  });
  const mark = on =>
    [...row.querySelectorAll('button')].forEach((b, n) => {
      b.classList.toggle('on', n === on);
      if (on >= 0) b.setAttribute('aria-pressed', n === on);
    });
  mark(at);
  $('settings').append(row);
  return row;
}

// How loud: everything, then each kind of sound the game has. A change plays a little of that kind.
let _soundRow = null;
function _volumeRow(kind) {
  const percent = new Intl.NumberFormat(tagOf(LANG), { style: 'percent' });
  const steps = Array.from({ length: VOLUME_STEPS + 1 }, (_, step) => (step ? percent.format(step / VOLUME_STEPS) : say('off')));
  const row = _setting(say(`vol_${kind}`), steps, volumes()[kind], step => {
    setVolume(kind, step);
    _playSample(kind);
    if (_muted) urge(say('soundIsOff'));
  });
  if (kind !== 'all') row.setAttribute('aria-label', say('volumeOf', { what: say(`vol_${kind}`) }));
  row.classList.add('steps');
  row.dataset.kind = kind;
}

// The sound may be turned on or off with its key while the options are open.
function _markSound() {
  if (state !== 'options' || !_soundRow?.isConnected) return;
  [..._soundRow.querySelectorAll('button')].forEach((b, n) => {
    b.classList.toggle('on', n === Number(_muted));
    b.setAttribute('aria-pressed', n === Number(_muted));
  });
}

const _comfortable = (key, value) => {
  comfort[key] = value;
  saved.set('comfort', comfort);
};

function openOptions() {
  if (state !== 'options') {
    _optionsFrom = state;
    _optionsBy = document.activeElement;
  }
  _drop();
  _onKeys = false;
  $('settings').className = '';
  $('settings').replaceChildren();
  $('log').hidden = $('log-says').hidden = true;
  const langs = Object.keys(SHARED_WORDS);
  const names = _setting(
    say('optLanguage'),
    [say('auto'), ...langs.map(l => SHARED_WORDS[l].language)],
    langs.indexOf(saved.get('lang', null)) + 1,
    n => {
      if (n) saved.set('lang', langs[n - 1]);
      else saved.remove('lang');
      location.reload();
    },
  );
  langs.forEach((l, i) => {
    names.querySelectorAll('button')[i + 1].lang = tagOf(l);
  });
  _setting(say('setKeys'), [say('keyboard'), say('gamepad')], -1, n => openKeys(n === 1)).id = 'to-keys';
  _setting(
    say('optMotion'),
    [say('motionAuto'), say('motionLess'), say('motionFull')],
    ['auto', 'less', 'full'].indexOf(comfort.motion),
    n => _comfortable('motion', ['auto', 'less', 'full'][n]),
  );
  if (PALETTE.mode === 'dark') _setting(say('optGlow'), [say('on'), say('off')], comfort.glow ? 0 : 1, n => _comfortable('glow', n === 0));
  _soundRow = _setting(say('optSound'), [say('on'), say('off')], _muted ? 1 : 0, n => setMuted(n === 1));
  for (const kind of Object.keys(volumes())) _volumeRow(kind);
  if (typeof gameOptions === 'function') gameOptions(_setting);
  _setting(say('optLog'), [say('showLog'), say('saveLog')], -1, n => {
    const text = _report();
    if (!n) {
      $('log').hidden = $('log-says').hidden = false;
      $('log').value = text;
      $('log').focus();
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = `${NAME}-log.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  show('options');
}

// The page where the player gives every action the keys and the gamepad button they like.
let _onKeys = false;
let _grab = null;
let _padWait = false;
const _helpKeys = [...$('help').querySelectorAll('td.key:not([data-say])')].map(td => ({
  td,
  keys: td.textContent.split(' / '),
  text: td.nextElementSibling,
}));
const _padNow = () => {
  try {
    return [...navigator.getGamepads()].find(Boolean);
  } catch {
    return undefined;
  }
};

// What an action is called: as the help says it, or by its usual key.
function _actionName(action) {
  const all = { ...SHARED_WORDS[LANG], ...WORDS[LANG] };
  const named = all[`a_${action}`];
  if (named) return named;
  const row = _helpKeys.find(({ keys }) => keys.some(k => ACTIONS[action].some(a => keyName(a) === k)));
  if (row) return row.text.textContent;
  const n = /^Digit(\d)$/.exec(ACTIONS[action][0]);
  return n ? say('a_pick', { n: n[1] }) : keyName(ACTIONS[action][0]);
}

function _drop() {
  if (_grab) {
    const { button, was } = _grab;
    _grab = null;
    button.textContent = was;
    button.classList.remove('grab');
  }
}

function openKeys(pad, back = null) {
  _drop();
  _onKeys = true;
  const box = $('settings');
  const one = _padNow();
  $('log').hidden = $('log-says').hidden = true;
  box.className = 'binds';
  box.replaceChildren();
  const says = document.createElement('p');
  says.className = 'dim';
  says.textContent = say('bindSays');
  box.append(says);
  const row = name => {
    const d = document.createElement('div');
    d.className = 'row';
    d.setAttribute('role', 'group');
    d.setAttribute('aria-label', name);
    box.append(d);
    return d;
  };
  const put = (where, text, label, act) => {
    const b = document.createElement('button');
    b.textContent = text;
    if (label) b.setAttribute('aria-label', label);
    b.onclick = () => act(b);
    where.append(b);
    return b;
  };
  for (const action of bindable(ACTIONS)) {
    const name = _actionName(action);
    const d = row(name);
    const span = document.createElement('span');
    const keys = keysOf(ACTIONS, binds, action);
    span.textContent = name;
    d.append(span);
    for (const slot of pad ? [0] : [0, 1]) {
      const text = pad ? buttonName(buttonOf(ACTIONS, BUTTON_MAP, binds, action), one) : keys[slot] ? keyName(keys[slot]) : '—';
      put(d, text, `${name}: ${text}`, b => {
        _drop();
        _grab = { pad, action, name, slot, button: b, was: text, since: performance.now() };
        b.textContent = say(pad ? 'pressPad' : 'pressKey');
        b.classList.add('grab');
        urge(b.textContent);
      }).dataset.at = `${action} ${slot}`;
    }
  }
  const last = row(say('setKeys'));
  put(last, say('resetKeys'), '', () => {
    binds = pad ? { ...binds, pad: {} } : { ...binds, keys: {} };
    _keepBinds();
    openKeys(pad);
  }).className = 'wide';
  put(last, say('keysDone'), '', () => closeOptions()).className = 'wide';
  box.querySelector(back ? `[data-at="${back}"]` : 'button').focus();
}

function _keepBinds() {
  saved.set('binds', binds);
  log('info', 'controls', binds);
  _relabel();
}

function _take(change, name) {
  const { action, slot, pad } = _grab;
  const what = _grab.name;
  _grab = null;
  binds = change;
  _keepBinds();
  openKeys(pad, `${action} ${slot}`);
  urge(say('nowIs', { what, key: name }));
}

// Everything on the screens that names a key says the one that counts now.
function _relabel() {
  for (const { td, keys } of _helpKeys)
    td.textContent = keys
      .map(k => (k === 'Esc' ? k : (_nowKey(k.length === 1 && /[A-Z]/.test(k) ? k.toLowerCase() : /^\d$/.test(k) ? `Digit${k}` : k) ?? k)))
      .join(' / ');
  for (const el of document.querySelectorAll('[data-say]')) {
    const { say: key } = el.dataset;
    if (key === 'arrows')
      el.textContent = ['left', 'right', 'up', 'down'].some(a => binds.keys[a])
        ? ['up', 'left', 'down', 'right'].map(a => keysOf(ACTIONS, binds, a).map(keyName).join('/')).join(' ')
        : say(key);
    else if (_KEY.test(say(key))) fill(el, key);
  }
}

if (Object.keys(binds.keys).length) queueMicrotask(_relabel);
addEventListener(
  'keydown',
  event => {
    if (!_grab) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    const key = keyBinding(event);
    if (key === 'Escape') {
      const { button } = _grab;
      _drop();
      button.focus();
    } else if (!_grab.pad && canBind(key)) _take(bindKey(ACTIONS, binds, _grab.action, _grab.slot, key), keyName(key));
  },
  true,
);
addEventListener('blur', _drop);
// While a button is awaited the gamepad does nothing else. The press that asked for it, and the one that answers, must end first.
function _padGrab(pads) {
  const down = pads.flatMap(p => (p ? [...p.buttons].flatMap((b, i) => (b.pressed ? [i] : [])) : []));
  if (_padWait) {
    _padWait = down.length > 0;
    return true;
  }
  if (!_grab?.pad) return false;
  if (!_grab.ready) _grab.ready = !down.length;
  else if (down.length) {
    _padWait = true;
    _take(bindButton(ACTIONS, BUTTON_MAP, binds, _grab.action, down[0]), buttonName(down[0], _padNow()));
  } else if (performance.now() - _grab.since > 10000) _drop();
  return true;
}

function closeOptions() {
  if (_onKeys) {
    openOptions();
    $('to-keys').querySelector('button').focus();
    return;
  }
  show(_optionsFrom);
  if (_optionsBy?.isConnected) _optionsBy.focus();
}

$('options').addEventListener('keydown', event => {
  if (!/^Arrow/.test(event.key) || event.target.id === 'log') return;
  _goTo([...$('settings').querySelectorAll('button')], event.key);
});

for (const [id, act] of [
  ['begin', () => startRound()],
  ['resume', () => startRound()],
  ['again', () => startRound()],
  ['go-on', () => show('playing')],
  ['leave', () => leaveGame()],
  ['to-options', () => openOptions()],
  ['to-options-too', () => openOptions()],
  ['to-options-end', () => openOptions()],
])
  if ($(id)) $(id).onclick = act;

// The focus goes from button to button: left and right through all of them, up and down to the next row.
function _goTo(items, way) {
  const spots = items.map(e => {
    const r = e.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  items[toward(spots, items.indexOf(document.activeElement), way)].focus();
}

// The screens with a gamepad: the stick or the cross moves the focus, A presses, B goes back. With nothing chosen, A
// does what Space does, or goes on from a pause. Start and the buttons in PAD do what they do for keys.
function _menu(key) {
  const items = [...document.querySelectorAll('.screen.show :is(button, select, input, textarea, a[href])')].filter(
    e => !e.disabled && e.getClientRects().length,
  );
  const at = items.indexOf(document.activeElement);
  document.body.classList.add('by-pad');
  if (key === 'back') {
    if (state === 'options') closeOptions();
    else if (state === 'help') show(_helpFrom);
    else if (state === 'paused') show('playing');
    else if (state === 'title' && canLeave()) leaveGame();
    return;
  }
  if (key.startsWith('Arrow') && items.length) return _goTo(items, key);
  if (key === 'press' && at >= 0) return items[at].click();
  if (key === 'press' && state === 'paused' && $('go-on')) return $('go-on').click();
  _pressed.add(key === 'press' ? 'Space' : key);
}

for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => document.body.classList.remove('by-pad'), true);
// A screen taller than the window scrolls with the wheel too, wherever the pointer is.
addEventListener(
  'wheel',
  event => {
    const open = document.querySelector('.screen.show');
    if (open && !open.contains(event.target)) open.scrollBy(0, event.deltaY);
  },
  { passive: true },
);

// When something breaks the player is told, once, and the game goes on if it can.
const _before = saved.get('log', []);
const _savedBy = saved.get('version', null); // which version wrote what is saved
if (_savedBy !== VERSION) log('info', 'version', { from: _savedBy, to: VERSION });
if (!FIXED_SEED) saved.set('version', VERSION);
const _faults = new Set();
function _report() {
  const gl = renderer.getContext();
  return [
    `${NAME} ${VERSION}, ${LANG}, ${PALETTE.mode}, ${gl.getParameter(gl.RENDERER)}, ${innerWidth}×${innerHeight} at ${renderer.getPixelRatio().toFixed(2)}`,
    '--- last time',
    ..._before,
    '--- now',
    ..._book.lines(),
  ].join('\n');
}

function _failed(error) {
  if (_faults.has(error.message)) return;
  _faults.add(error.message);
  log('error', error.message, { stack: error.stack?.split('\n').slice(0, 4) });
  _keepLog();
  console.error(error);
  if (typeof herald === 'function') herald(say('broken'), 6);
}

renderer.domElement.addEventListener('webglcontextlost', () => {
  log('warn', 'graphics lost');
  if (state === 'playing') show('paused');
});

renderer.domElement.addEventListener('webglcontextrestored', () => {
  log('info', 'graphics back');
  renderer.shadowMap.needsUpdate = true;
  tell(say('lostGraphics'));
});

// Less sharp while the computer can't keep up. Not with a fixed seed, whose pictures are compared.
let sharpness = 1;
const _pace = pacer();
function _sharpen(dt) {
  if (FIXED_SEED) return;
  const share = _pace(dt);
  if (share === sharpness) return;
  sharpness = share;
  log('info', 'sharpness', share);
  fitPixels();
}
