window.T = {
  tick(n) {
    for (let i = 0; i < n && state === 'playing'; i++) {
      update(1 / 120);
      for (const keys of [_pressed, _stepPressed, _stepClicks]) keys.clear();
    }
  },
  get g() {
    return game;
  },
  get state() {
    return state;
  },
  get busy() {
    return scenes.length + (answer ? 1 : 0) + (waiting ? 1 : 0);
  },
  get thread() {
    return !!thread;
  },
  get fight() {
    return fight;
  },
  get actors() {
    return actors;
  },
  get promo() {
    return promo;
  },
  get hint() {
    return hint;
  },
  get sel() {
    return sel;
  },
  press,
  commit,
  mine,
  rules,
  match,
  opt,
  at: () => at,
  set: fen => {
    hush();
    scenes = [];
    finished = false;
    const n = match.begin(game);
    n.p = rules.position(fen);
    n.moves = rules.legal(n.p);
    n.keys = [rules.key(n.p)];
    game = n;
    layout();
    nextTurn();
    if (state !== 'playing') show('playing');
  },
  layout,
  show,
  calm,
  set audio(context) {
    _audio = context;
    _places = null;
    wards = null;
    score_.bus = null;
  },
  get muted() {
    return _muted;
  },
  speakers,
  sound,
  noise,
  volumes,
  name: NAME,
  words: WORDS[LANG],
  // The last moment of a game: how long it still lasts, and the way past it.
  get moment() {
    return state === 'ending' ? _momentLeft : 0;
  },
  skip: () => {
    _momentLeft = 0;
  },
  end: () => {
    scenes = [];
    resign();
  },
  view: () => view,
  sceneFor,
  sceneAt,
  near(x, z, deg) {
    scenes = [{ t: 0, length: 1e9 }];
    view = { t: 1, from: null, to: { x, z, turn: deg } };
  },
  scene,
  camera,
  renderer,
  freeze(attacker, victim, t, side = 0) {
    hush();
    scenes = [];
    endFight();
    const s = rules.position(side ? '4k3/8/8/8/8/8/8/4K3 b - - 0 1' : '4k3/8/8/8/8/8/8/4K3 w - - 0 1');
    game = { ...match.begin({ two: 1 }), p: s, moves: [] };
    layout();
    const a = enter(attacker, side, side ? 35 : 28);
    const v = enter(victim, 1 - side, side ? 28 : 35);
    actors.delete(v.sq);
    actors.set(-1, v);
    const dir = { x: 0, y: side ? -1 : 1 };
    setTheScene(a, v, v.sq, dir, 'full');
    fighting(a, v, v.sq, dir, 'full');
    state === 'playing' || show('playing');
    runScenes(t);
    view.t = 1;
    scenes = [{ t: 0, length: 1e9 }];
  },
};
