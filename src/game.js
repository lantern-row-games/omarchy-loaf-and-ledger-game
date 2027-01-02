// ---- Loaf and Ledger: choosing moves, the computer's turn, and what the page says -----------------
const rules = chessRules();
const match = chessMatch(rules);
const { save: saveOf, restore: goodSave } = match;
const tallyKey = () => `${opt.level}`;
let mind = null;
const SIDE_CSS = ['#' + SUGAR.getHexString(), '#' + SOOT.getHexString()];
const PIECES = KINDS.map(k => k && say(k));
const CHOICES = [5, 4, 3, 2];
const square = s => rules.squareName(s);
const showExtra = () =>
  goodRow(
    'times',
    CLOCKS.map(t => (t ? say('minutes', { n: t / 60 }) : say('noClock'))),
    opt.clock,
    n => choose('clock', n),
  );
const extraInput = key => key === 'b' && (choose('clock', (opt.clock + 1) % CLOCKS.length), true);
function work(job) {
  mind ??= chessMind(rules);
  if (job.book) {
    const m = mind.book(job.list, (job.seed / 1e9) % 1);
    if (m >= 0 && rules.legal(job.p).includes(m)) return { move: m, depth: 0, runs: 0 };
  }
  const { move, depth, count } = mind.think(job.p, {
    level: job.level,
    past: job.past,
    seed: job.seed,
    ...(job.brief ? { ms: 150 } : job.ms ? { ms: job.ms } : {}),
  });
  return { move, depth, runs: count };
}

const threadSource = () => `${chessRules}\n${chessMind}\nconst rules = chessRules(); let mind = null;\n${work}`;
let game = null;
let at = 12;
let sel = null;
let hint = null;
let promo = null;
let moving = true;
let told = '';
let drawn = '';
const flipped = () => !game.two && game.me === 1;
const mine = () => match.mine(game);
const sideNow = () => match.turn(game);
const how = () => FIGHT[opt.fights ?? (calm() ? 1 : 0)];
function build() {
  buildStage();
}

const keep = () => {
  if (!FIXED_SEED) saved.set('state', saveOf(game));
};

function reset() {
  hush();
  scenes = [];
  rushing = finished = false;
  const old = savedGame();
  game = (!fresh && old) || match.begin({ two: opt.two, level: opt.level, me: opt.side, clock: CLOCKS[opt.clock] });
  fresh = false;
  score = 0;
  at = flipped() ? 52 : 12;
  lastPointer.copy(pointer);
  layout();
  showChoices(old);
  nextTurn();
}

function nextTurn() {
  sel = hint = promo = null;
  $('promote').hidden = true;
  rushing = false;
}

const inCheck = () => rules.check(game.p, game.p.white);
function over() {
  const end = match.verdict(game);
  if (!end) return false;
  const { winner, why } = end;
  const says = say(`end_${why}`, { who: SIDES[sideNow()] });
  const detail = say('after', { why: says, n: Math.ceil(game.list.length / 2) });
  tell(why === 'mate' ? say('mate') : says);
  theEnd(winner, why);
  if (winner === null) finish(0, say('drawn'), detail);
  else
    finish(game.two || winner === game.me ? 1 : -1, game.two ? winsTitle(winner) : say(winner === game.me ? 'victory' : 'defeat'), detail);
  return true;
}

// The last moment is played on the board before the page with the result; see finale.
let moment = 0;
const lastMoment = () => moment;
function theEnd(winner, why) {
  finished = true;
  rushing = false;
  sel = hint = promo = null;
  $('promote').hidden = true;
  moment = calm() ? 2 : why === 'mate' ? 4 : 3;
  finale(winner, why, moment);
}

// Plays a move and stages it: the walk, the fight, and whatever else comes with it.
function commit(m) {
  const taken = [...game.p.b];
  const what = match.play(game, m);
  const { from, to, victim, passing, castles, promotion } = what;
  const actor = actors.get(from);
  const loser = victim ? actors.get(victim.at) : null;
  const style = how();
  sel = hint = promo = null;
  $('promote').hidden = true;
  tell(spokenMove(what));
  actors.delete(from);
  if (loser) actors.delete(victim.at);
  actor.sq = to;
  actors.set(to, actor);
  taken[from] = 0;
  sound(300, 0.05, 'triangle', 380, 0.1);
  if (!loser) walk(actor, wayRound(taken, from, to));
  else if (style === 'none') {
    const dir = approach(taken, from, victim.at);
    walk(actor, wayTo(taken, from, victim.at, dir));
    let start;
    step(
      0.3,
      k => {
        start ??= { ...loser.at };
        loser.at = { ...start, size: 1 - k * 0.95, y: 0.4 * k };
      },
      () => {
        if (!rushing) {
          puff(X(victim.at), 0.5, Z(victim.at), 40, loser.side);
          cue('pop');
        }
        leave(loser);
        bench(loser.kind, loser.side);
      },
    );
    walk(actor, [
      { x: (victim.at % 8) - dir.x, y: (victim.at >> 3) - dir.y },
      { x: to % 8, y: to >> 3 },
    ]);
  } else {
    const dir = approach(taken, from, victim.at);
    actors.set(-1, loser); // still on the stage, on no square
    setTheScene(actor, loser, victim.at, dir, style);
    walk(actor, wayTo(taken, from, victim.at, dir));
    awaitCamera();
    fighting(actor, loser, victim.at, dir, style, () => actors.delete(-1));
    if (passing)
      walk(actor, [
        { x: victim.at % 8, y: victim.at >> 3 },
        { x: to % 8, y: to >> 3 },
      ]);
  }
  turnHome(actor);
  if (castles) {
    const rook = actors.get(castles.from);
    actors.delete(castles.from);
    rook.sq = castles.to;
    actors.set(castles.to, rook);
    castling(rook, castles.from, castles.to);
    highFive(actor, rook);
  }
  if (promotion) promoting(actor, promotion, to);
  step(0, null, () => {
    nextTurn();
    if (over()) return;
    keep();
    if (inCheck()) {
      herald(say('check'), 1.2);
      cue('shopBell');
    }
  });
}

function spokenMove({ from, to, kind, side, victim, castles, passing, promotion }) {
  const who = SIDES[side];
  const piece = PIECES[kind];
  return sentences(
    [
      castles
        ? say(to > from ? 'castleShort' : 'castleLong', { who })
        : say(victim ? 'took' : 'moved', { who, piece, from: square(from), to: square(to), victim: victim && PIECES[victim.kind] }),
      passing && say('passing'),
      promotion && say('becomes', { piece: PIECES[promotion] }),
    ],
    LANG,
  );
}

// The squares as buttons for a screen reader, and what stands where. Row by row as seen.
const seen = i => (flipped() ? i ^ 7 : i ^ 56);
const pieceName = v => say('pieceOf', { piece: PIECES[v & 7], who: SIDES[v >> 3 ? 0 : 1] });
const standing = () =>
  sentences(
    [
      $('turn').textContent,
      inCheck() && say('check'),
      game.list.length && say('lastWas', { from: square(game.list.at(-1) & 63), to: square((game.list.at(-1) >> 6) & 63) }),
      game.clock && say('timeLeft', { a: SIDES[0], x: clockText(0), b: SIDES[1], y: clockText(1) }),
      ...[0, 1].map(side =>
        say('stand', {
          who: SIDES[side],
          list: listed(
            [6, 5, 4, 3, 2, 1].flatMap(kind =>
              [...game.p.b.keys()].filter(s => game.p.b[s] === (kind | (side ? 0 : 8))).map(s => `${PIECES[kind]} ${square(s)}`),
            ),
            LANG,
          ),
        }),
      ),
    ],
    LANG,
  );
function readOut(idle) {
  const froms = new Set(game.moves.map(m => m & 63));
  const lands = new Set(sel === null ? [] : open().map(m => (m >> 6) & 63));
  mirror(
    say('board'),
    Array.from({ length: 64 }, (_, i) => {
      const s = seen(i);
      const v = game.p.b[s];
      return listed(
        [
          square(s),
          v ? pieceName(v) : say('empty'),
          idle &&
            (s === sel ? say('chosen') : lands.has(s) ? say(v ? 'canTake' : 'canLand') : sel === null && froms.has(s) && say('canMove')),
        ],
        LANG,
      );
    }),
    seen(at),
    i => {
      if (state !== 'playing' || !mine() || scenes.length || promo) return;
      at = seen(i);
      press(at);
    },
  );
}

const resting = () => state === 'playing' && !moving && !fight;
// Choosing a move: a piece, then where it goes, then, at the far end, what the pawn becomes.
const open = () => (sel === null ? [] : game.moves.filter(m => (m & 63) === sel));
function press(s) {
  const list = open().filter(m => ((m >> 6) & 63) === s);
  if (list.length === 1) return commit(list[0]);
  if (list.length) return askPromotion(s);
  const v = game.p.b[s];
  const own = v && (v >> 3 ? 0 : 1) === sideNow();
  if (own && s !== sel) {
    sel = s;
    if (open().length) {
      sound(520, 0.05, 'triangle', 640, 0.1);
      urge(listed([pieceName(v), say('ways', { n: new Set(open().map(m => (m >> 6) & 63)).size })], LANG));
      return;
    }
    const why = say(inCheck() ? 'mustAnswer' : 'blockedPiece');
    sel = null;
    herald(why);
  } else if (sel !== null) {
    sel = null;
    hint = null;
    if (own) return;
  }
  sound(150, 0.09, 'triangle', 110, 0.12);
}

function askPromotion(s) {
  promo = { to: s, k: 0 };
  const side = sideNow();
  $('promote').hidden = false;
  $('promote').setAttribute('aria-label', say('promote'));
  $('promote').replaceChildren(
    ...CHOICES.map((kind, i) => {
      const b = document.createElement('button');
      const c = document.createElement('canvas');
      emblemOn(c, kind, side);
      b.append(c, PIECES[kind]);
      b.onclick = () => promoteTo(i);
      return b;
    }),
  );
  pointAt(0);
}

function pointAt(k) {
  promo.k = (k + 4) % 4;
  [...$('promote').children].forEach((b, i) => b.classList.toggle('on', i === promo.k));
  urge(listed([say('promote'), PIECES[CHOICES[promo.k]]], LANG));
}

function promoteTo(k) {
  const m = open().find(m => ((m >> 6) & 63) === promo.to && m >> 12 === CHOICES[k]);
  promo = null;
  commit(m);
}

function undo() {
  hush();
  const n = match.undo(game);
  if (!n) return void sound(150, 0.09, 'triangle', 110, 0.12);
  scenes = [];
  rushing = finished = false;
  layout();
  nextTurn();
  if (game.list.length) keep();
  else saved.remove_('state');
  sound(400, 0.1, 'triangle', 280, 0.12);
  tell(say('undone', { n }));
}

const think = (job, done) => ask({ p: game.p, past: game.past, list: game.list, seed: 1 + Math.floor(random() * 1e9), ...job }, done);
function askHint() {
  if (waiting || answer) return;
  think({ level: 3, ms: 700 }, r => {
    hint = r.move;
    sel = hint & 63;
    at = (hint >> 6) & 63;
    sound(880, 0.1, 'triangle', 990, 0.1);
    urge(say('hintSays', { piece: PIECES[game.p.b[sel] & 7], from: square(sel), to: square(at) }));
  });
}

// The mouse points at the person it touches first, or else at the square behind.
const _low = new THREE.Vector3();
const _high = new THREE.Vector3();
function pointed() {
  const p = pickPlane(0);
  if (!p) return null;
  const ray = _raycaster.ray;
  board.worldToLocal(p);
  const c = Math.floor(p.x + 4);
  const r = Math.floor(4 - p.z);
  const ground = r >= 0 && c >= 0 && r < 8 && c < 8 ? r * 8 + c : null;
  const lands = open().map(m => (m >> 6) & 63);
  let best = null;
  let near = Infinity;
  for (const a of actors.values()) {
    a.root.getWorldPosition(_low);
    _low.y = 0.15;
    _high.copy(_low).setY(a.tall - 0.1);
    if (ray.distanceSqToSegment(_low, _high) > 0.05) continue;
    const d = camera.position.distanceTo(_low);
    if (d < near) {
      near = d;
      best = a.sq;
    }
  }
  return best === null || (lands.length && !lands.includes(best) && lands.includes(ground)) ? ground : best;
}

function update(dt) {
  if (rushing) {
    while (scenes.length && rushing) runScenes(1e4);
    rushing = false;
  } else runScenes(dt);
  if (state !== 'playing') return;
  if (wasPressed('info')) return urge(standing());
  if (wasPressed('undo')) return undo();
  if (fight && (wasPressed('action') || wasPressed('cancel') || wasClicked(0))) {
    rushing = true;
    return;
  }
  hear();
  if (scenes.length) return;
  const left = game.time[sideNow()];
  if (match.pass(game, dt)) {
    hush();
    over();
    return;
  }
  if (game.clock && lastSeconds(left, game.time[sideNow()])) tock(game.time[sideNow()]);
  if (!mine()) {
    if (!waiting && !answer)
      think({ level: game.level, book: game.level > 0 }, r => commit(game.moves.includes(r.move) ? r.move : game.moves[0]));
    return;
  }
  const dc = (wasPressed('right') ? 1 : 0) - (wasPressed('left') ? 1 : 0);
  const dr = (wasPressed('up') ? 1 : 0) - (wasPressed('down') ? 1 : 0);
  if (promo) {
    if (dc) pointAt(promo.k + dc);
    else if (wasPressed('action')) promoteTo(promo.k);
    else if (wasPressed('cancel')) {
      promo = null;
      $('promote').hidden = true;
    }
    return;
  }
  if (wasPressed('hint')) return askHint();
  const s = flipped() ? -1 : 1;
  if (dc || dr) {
    at = clamp((at >> 3) + dr * s, 0, 7) * 8 + clamp((at % 8) + dc * s, 0, 7);
    sound(300, 0.025, 'triangle', 300, 0.05);
  }
  const click = wasClicked(0);
  if (pointerMoved() || click) {
    const p = pointed();
    if (p !== null) {
      at = p;
      if (click) press(p);
    }
  } else if (wasPressed('action')) press(at);
  else if (wasPressed('cancel')) {
    sel = hint = null;
  }
}

const pausesAway = () => !!game?.clock; // a clock never runs while the player is in another window
const clockText = side => {
  const t = Math.ceil(game.time[side]);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

// ---- Sound: a bakery and an office -------------------------------------------------------------
const SOUND_KINDS = { effects: 5, surroundings: 5, voices: 5, music: 5 };
const SOUND_SAMPLES = { voices: () => cue('mumble') };
const BAKERY = [
  { kind: 'hiss', low: 240, high: 60, volume: 0.0011, sway: [2, 0.4] }, // the oven
  { kind: 'drops', times: 30, tone: [900, 2600], decay: 300, volume: 0.002 }, // crusts
  { kind: 'drops', times: 5, tone: [180, 320], decay: 35, volume: 0.0049 }, // dough, slapped down
  { kind: 'drops', times: 3, tone: [2900, 3700], decay: 25, volume: 0.0016 }, // a bird, this early
];
const OFFICE = [
  { kind: 'hiss', low: 500, high: 150, volume: 0.00044 }, // the room
  { kind: 'hiss', low: 5500, high: 2800, volume: 0.00031, sway: [43, 1] }, // pens
  { kind: 'drops', times: 9, tone: [700, 1100], decay: 150, volume: 0.0036 }, // files put down
  { kind: 'drops', times: 1, tone: [880, 881], decay: 2.5, volume: 0.002 }, // a bell, far off
];
// The two play at once, the bakery to the left and the office to the right, each as loud as its side's share of the board.
let wards = null;
function surroundings(on, share) {
  if (_audio?.state !== 'running') return;
  wards ??= [-0.45, 0.45].map(pan => {
    const side = _audio.createStereoPanner();
    side.pan.value = pan;
    side.connect(speakers('surroundings'));
    return createPlaces(_audio, side);
  });
  const loud = _muted || document.hidden ? 0 : _audio.currentTime < _showPlace ? 1 : Number(on);
  wards[0].play('bakery', BAKERY, loud * share);
  wards[1].play('office', OFFICE, loud * (1 - share));
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) wards?.forEach(w => w.hush());
});

// The clock ticks through its last ten seconds, high and low in turn.
const tock = left => knockOn('wood', { volume: 0.13, pitch: Math.ceil(left) % 2 ? 2.7 : 2.2 });

// A win has a deep shop bell under its notes, a loss a deeper one. In a draw the stamp comes down on nothing.
function endSound(result) {
  if (!result) return cue('onNothing');
  knockOn(SHOP_BELL, { volume: 0.06, pitch: result > 0 ? 0.62 : 0.4 });
  if (result > 0) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sound(f, 0.3, 'triangle', f, 0.13), i * 110));
  else sound(330, 0.5, 'triangle', 220, 0.14);
}

let heard = ''; // Marks on the squares: the last move, where the chosen piece may go, check, the cursor and the hint.
function layMarks(idle) {
  const lay = (m, s) => {
    m.visible = s !== null && s !== undefined;
    if (m.visible) {
      m.position.x = X(s);
      m.position.z = Z(s);
    }
  };
  const last = game.list.at(-1);
  const lands = idle ? [...new Set(open().map(m => (m >> 6) & 63))] : [];
  const quiet = lands.filter(s => !game.p.b[s] && !(s === game.p.ep && (game.p.b[sel] & 7) === 1));
  const takes = lands.filter(s => !quiet.includes(s));
  const king = idle && inCheck() ? [...game.p.b].indexOf(6 | (game.p.white ? 8 : 0)) : null;
  marks.last.forEach((m, i) => lay(m, last === undefined || scenes.length ? null : i ? (last >> 6) & 63 : last & 63));
  marks.dots.forEach((m, i) => lay(m, quiet[i]));
  marks.takes.forEach((m, i) => lay(m, takes[i]));
  lay(marks.chosen, idle ? sel : null);
  lay(marks.check, king);
  marks.line.forEach((m, i) => lay(m, beaten[i]));
  lay(marks.cursor, idle ? at : null);
  marks.hint.forEach((m, i) => lay(m, hint === null || !idle ? null : i ? (hint >> 6) & 63 : hint & 63));
  for (const m of labels) {
    m.visible = opt.letters === 1;
    m.rotation.z = flipped() ? Math.PI : 0;
  }
  return last;
}

function showStatus(last, idle) {
  $('lastmove').hidden = last === undefined;
  if (last !== undefined) put_('lastmove', `${square(last & 63)}–${square((last >> 6) & 63)}`);
  $('clocks').hidden = !game.clock;
  if (game.clock) put_('clocks', `${SIDES[0]} ${clockText(0)} · ${SIDES[1]} ${clockText(1)}`);
  put_('foe', game.two ? say('twoPlayers') : LEVEL_NAMES[game.level]);
  put_('tip', !idle ? '' : promo ? say('promote') : sel !== null ? say('tipLand') : say(inCheck() ? 'tipCheck' : 'tipPiece'));
}

// whose turn was last read out
function draw(dt) {
  if (state !== 'playing' && !scenes.length) hear();
  if (finished && state !== 'playing') runScenes(dt); // the last moment; update rests by then
  drawTable(dt);
  const playing = state === 'playing';
  const stirring = drawStage(state === 'paused' || state === 'options' || state === 'help' ? 0 : dt);
  const idle = playing && mine() && !scenes.length && !finished;
  const now = [game.list.length, sel, hint, promo?.to, at, idle, state].join();
  moving = stirring || now !== drawn || !!view.to || view.t < 1;
  drawn = now;
  shadows(stirring || !calm() || now !== told || !playing);
  music(98, [0, 2, 4, 5, 7, 9, 10], !!fight || (playing && inCheck()), playing || state === 'title');
  surroundings(playing || state === 'title', loafShare(game.p.b)); // first heard, and made, on the title
  const last = layMarks(idle);
  document.body.classList.toggle('playing', playing);
  if (heraldTimer > 0 && (heraldTimer -= dt) <= 0) $('herald').classList.remove('show');
  const text = say(game.two ? 'turnOf' : mine() ? 'yourTurn' : 'thinks', { who: SIDES[sideNow()] });
  if (!scenes.length) put_('turn', text);
  if (!playing) heard = '';
  else if (heard !== text && !scenes.length) {
    heard = text;
    tell(text);
  }
  if (!scenes.length) {
    $('turn').dataset.side = sideNow();
    $('check').hidden = !inCheck();
  }
  showStatus(last, idle);
  const reads = [game.list.length, sel, at, idle].join();
  if (reads !== told) {
    told = reads;
    readOut(idle);
  }
}

function gameOptions(row) {
  const pick_ = (key, n) => {
    opt[key] = n;
    saved.set('options', opt);
  };
  row(say('optFights'), [say('fightsFull'), say('fightsShort'), say('fightsNone')], opt.fights ?? (calm() ? 1 : 0), n =>
    pick_('fights', n),
  );
  row(say('optSigns'), [say('off'), say('on')], opt.signs, n => pick_('signs', n));
  row(say('optLetters'), [say('off'), say('on')], opt.letters, n => pick_('letters', n));
}
