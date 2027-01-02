// =============================================================================
// THE FRAME, PART TWO: screens, rounds and the loop. The same in every one of these games.
// =============================================================================
$('best').textContent = best === null ? '—' : formatScore(best);

function show(next) {
  if (state !== next) log('info', 'screen', next);
  state = next;
  for (const id of SCREENS) $(id).classList.toggle('show', id === next || (id === 'over' && next === 'won'));
  _attend();
}

function startRound() {
  reset();
  log('info', 'round', { seed: FIXED_SEED });
  _stepPressed.clear(); // the key that started the round is not its first move
  _stepClicks.clear();
  show('playing');
  sound(440, 0.12, 'square', 880);
}

function endRound(won, { title, detail } = {}) {
  if (state !== 'playing') return;
  // A first round that scored nothing sets no best worth cheering.
  const isBest = BEST_IS === 'lower' ? won && (best === null || score < best) : score > (best ?? 0);
  if (isBest) {
    best = score;
    saved.set(typeof bestKey === 'function' ? bestKey() : 'best', best);
    $('best').textContent = formatScore(best);
  }
  $('over-title').textContent = title;
  $('over-detail').textContent = detail;
  $('over-best').textContent = isBest ? say('newBest') : '';
  log('info', 'ended', { won, title, score });
  _keepLog();
  _afterMoment = won ? 'won' : 'over';
  _momentLeft = typeof lastMoment === 'function' ? lastMoment(won) : 0;
  _sinceEnd = 0;
  show(_momentLeft > 0 ? 'ending' : _afterMoment);
}

// What happened last deserves a look before the page with the words covers it. A game that wants this says for how many
// seconds, `const lastMoment = won => (won ? 3 : 2);`, and draws it while `state` is 'ending'; sinceEnd() counts up from 0.
// Everything is saved by then. Any of the main keys goes on to the page.
let _momentLeft = 0;
let _sinceEnd = 0;
let _afterMoment = 'over';
const sinceEnd = () => _sinceEnd;

function _holdMoment(dt) {
  _sinceEnd += dt;
  _momentLeft -= dt;
  // The key that ended the round may still be hammered: it does not count at once.
  const skip = _sinceEnd > 0.6 && (wasPressed('action') || wasPressed('pause') || wasClicked(0));
  if (_momentLeft <= 0 || skip) show(_afterMoment);
}

for (const line of document.querySelectorAll('.leave')) line.hidden = !canLeave();

// A game with a clock, or that never stands still, says `const pausesAway = () => true;` and pauses when the player
// turns to another window.
const _away = () => {
  if (state === 'playing' && typeof pausesAway === 'function' && pausesAway()) show('paused');
};

addEventListener('blur', _away);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) _away();
});

// The loop: keys → fixed-step simulation → draw → render. Game rules never run in draw.
const STEP = 1 / 120;
const _clock = new THREE.Clock();
let _accumulator = 0;

function frame() {
  const dt = Math.min(_clock.getDelta(), 0.1); // a hidden window must not leap ahead
  try {
    _frame(dt);
  } catch (error) {
    _failed(error);
  }
}

let _rest = 0;
function _frame(dt) {
  _readPad();

  if (wasPressed('mute')) {
    _muted = !_muted;
    saved.set('muted', _muted);
  }
  if (state === 'ending') _holdMoment(dt);
  else if (state === 'help') {
    const way = (_pressed.has('ArrowDown') ? 1 : 0) - (_pressed.has('ArrowUp') ? 1 : 0);
    if (way && $('help').scrollHeight > $('help').clientHeight + 1)
      $('help').scrollBy(0, way * 100); // more than fits: these keys read on
    else if (_pressed.size || wasClicked(0)) show(_helpFrom);
  } else if (state === 'options') {
    if (wasPressed('pause') || wasPressed('options')) closeOptions();
  } else if (wasPressed('options') && state !== 'playing') {
    openOptions();
  } else if (wasPressed('help') && state !== 'playing') {
    _helpFrom = state;
    show('help');
  } else if ((state === 'title' || state === 'over' || state === 'won') && wasPressed('pause') && canLeave()) {
    leaveGame(); // back to Game Vibes, which opened the game
  } else if (state === 'title' || state === 'over' || state === 'won') {
    const kept = typeof screenInput === 'function' && [..._pressed].some(key => screenInput(key));
    if (!kept && (wasPressed('action') || wasClicked(0))) startRound();
  } else if (state === 'paused') {
    if (wasPressed('pause')) show('playing');
    else if (wasPressed('leave') && canLeave())
      leaveGame(); // back to Game Vibes, mid-round
    else if (typeof pausedInput === 'function') for (const key of _pressed) pausedInput(key);
  } else if (wasPressed('pause')) {
    show('paused');
  } else {
    _accumulator += dt;
    for (let steps = 0; _accumulator >= STEP && steps < 12 && state === 'playing'; steps++) {
      _inStep = true;
      update(STEP);
      _inStep = false;
      _stepPressed.clear();
      _stepClicks.clear();
      _accumulator -= STEP;
    }
  }
  if (state !== 'playing') {
    _accumulator = 0;
    _stepPressed.clear();
    _stepClicks.clear();
  }
  _pressed.clear();
  _clicks.clear();

  if (typeof draw === 'function') draw(dt, _accumulator / STEP);
  _announce(dt);
  const points = formatScore(score);
  if ($('score').textContent !== points) $('score').textContent = points;
  _sharpen(dt);
  shake = Math.max(0, shake - dt);
  // Nothing moves behind a still screen, so it needs few pictures; and half as many while a board only waits.
  const still = ['paused', 'help', 'options'].includes(state);
  const easy = typeof resting === 'function' && resting();
  _rest += dt;
  if (_rest < (still ? 0.1 : easy ? 0.03 : 0)) return;
  _rest = 0;
  const rattle = calm() ? 0 : shake;
  const shakeX = (Math.random() - 0.5) * rattle;
  const shakeY = (Math.random() - 0.5) * rattle;
  camera.position.x += shakeX;
  camera.position.y += shakeY;
  if (composer && comfort.glow) composer.render();
  else renderer.render(scene, camera);
  camera.position.x -= shakeX;
  camera.position.y -= shakeY;
}

build();
if (typeof resized === 'function') resized();
reset();
_attend();
renderer.setAnimationLoop(frame);
