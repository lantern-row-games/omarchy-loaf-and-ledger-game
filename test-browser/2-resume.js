async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true }));
  };
  addEventListener('error', e => errs.push(e.message));
  const until = async (f, ms = 15000) => {
    const end = Date.now() + ms;
    while (!f() && Date.now() < end) {
      T.tick(16);
      await wait(8);
    }
    return !!f();
  };
  // The page with the result comes after the last moment on the board.
  const page = () =>
    until(() => {
      if (T.state === 'ending') T.skip();
      return ['won', 'over'].includes(T.state);
    });
  const sq = n => 'abcdefgh'.indexOf(n[0]) + 8 * (n[1] - 1);
  const play = (a, b) => {
    T.press(sq(a));
    T.press(sq(b));
  };
  const idle = () => !T.busy;
  // Everyone the rules have on the board must be on the stage, on the right square, and nobody else.
  const agree = what => {
    const g = T.g;
    const want = [...g.p.b].flatMap((v, s) => (v ? [`${s} ${v & 7} ${v >> 3 ? 0 : 1}`] : [])).join();
    const got = [...T.actors]
      .sort((a, b) => a[0] - b[0])
      .map(([s, a]) => `${s} ${a.kind} ${a.side}`)
      .join();
    if (want !== got) errs.push(`${what}: the stage and the rules disagree`);
    for (const [s, a] of T.actors) if (a.sq !== s) errs.push(`${what}: someone is lost`);
  };
  out.offered = !$('resume').hidden;
  key(' ', 'Space');
  await until(() => T.state === 'playing');
  out.resumed = JSON.stringify(T.g.list) === localStorage.getItem('probe');
  agree('resumed');
  key('Escape');
  await wait(200);
  out.paused = T.state === 'paused';
  const asked = $('yield').textContent;
  key('g', 'KeyG');
  key('g', 'KeyG');
  await wait(450);
  out.asks = T.state === 'paused' && $('yield').textContent !== asked;
  key('g', 'KeyG');
  await wait(200);
  // The king who gives up falls, on the board and with no box over it; then, by itself, the page.
  const king = [...T.actors.values()].find(a => a.kind === 6 && a.side === T.g.me);
  out.moment = T.state === 'ending' && !document.querySelector('.screen.show') && T.moment > 1;
  await until(() => T.state !== 'ending');
  out.fell = Math.abs(king.at.roll) > 60;
  out.resigned = T.state === 'over' && $('over-detail').textContent.length > 5;
  T.opt.two = 1;
  key('n', 'KeyN');
  await until(() => T.state === 'playing');
  // Every fight of both armies, whole, then once more cut short by a key.
  const LETTER = ' PNBRQK';
  const from = { 1: ['d4', 'e5'], 2: ['d4', 'e6'], 3: ['d4', 'f6'], 4: ['d4', 'd7'], 5: ['d4', 'd7'], 6: ['d4', 'd5'] };
  const seen = new Set();
  for (const side of [0, 1])
    for (let a = 1; a < 7; a++)
      for (let v = 1; v < 6; v++) {
        const [f, t] = side ? from[a].map(n => n[0] + (9 - n[1])) : from[a];
        const rows = Array.from({ length: 8 }, () => Array(8).fill(''));
        const set = (n, c) => {
          rows[8 - n[1]]['abcdefgh'.indexOf(n[0])] = c;
        };
        const put = (k, s) => (s ? LETTER[k].toLowerCase() : LETTER[k]);
        set(f, put(a, side));
        set(t, put(v, 1 - side));
        if (a !== 6) set(side ? 'h8' : 'h1', side ? 'k' : 'K');
        set(side ? 'a1' : 'a8', side ? 'K' : 'k');
        T.set(`${rows.map(r => r.map(c => c || '1').join('')).join('/')} ${side ? 'b' : 'w'} - - 0 1`);
        if (!T.g.moves.some(m => (m & 63) === sq(f) && ((m >> 6) & 63) === sq(t))) {
          errs.push(`no move for ${a} takes ${v}`);
          continue;
        }
        play(f, t);
        let shown = false;
        let guard = 0;
        while (T.busy && guard++ < 4000) {
          T.tick(1);
          if (T.fight) {
            shown = true;
            seen.add(T.fight.scene.name);
            if (v === 3 && a % 2) {
              key('x', 'KeyX');
            }
          }
          if (T.state !== 'playing') break;
        }
        if (!shown) errs.push(`${a} takes ${v}: no fight`);
        if (guard > 3999) errs.push(`${a} takes ${v}: it never ends`);
        agree(`${a} takes ${v}`);
        if (T.g.gone[1 - side][0] !== v) errs.push('nobody was taken');
        if (T.state !== 'playing') {
          await page();
          key('n', 'KeyN');
          await until(() => T.state === 'playing');
        }
        if (v === 5) await wait(0);
      }
  out.fights = seen.size === 30;
  T.set('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1');
  play('e1', 'g1');
  await until(idle);
  agree('castled');
  play('e8', 'c8');
  await until(idle);
  agree('castled long');
  out.castled = T.actors.get(sq('f1')).kind === 4 && T.actors.get(sq('d8')).kind === 4;
  T.set('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  play('e5', 'd6');
  await until(idle);
  agree('en passant');
  out.passed = T.actors.size === 3;
  T.set('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  play('a7', 'b8');
  out.asked = !!T.promo && !$('promote').hidden;
  key('ArrowRight');
  T.tick(1);
  out.points = T.promo.k === 1;
  key(' ', 'Space');
  T.tick(1);
  await until(idle);
  agree('promoted');
  out.promoted = T.actors.get(sq('b8')).kind === 4 && $('promote').hidden;
  T.set('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  play('a7', 'a8');
  $('promote').children[3].click();
  await until(idle);
  out.clicked = T.actors.get(sq('a8')).kind === 2;
  // With pictures, as a player sees it: no fight before the camera has come, and nobody left standing in front of it.
  T.set('r1bqk2r/pppp1ppp/2n2n2/4p3/1bBNP3/3P4/PPP2PPP/RNBQ1RK1 b kq - 0 5');
  play('c6', 'd4');
  let early = false;
  for (let i = 0; i < 400 && !T.fight; i++) {
    T.tick(2);
    await new Promise(requestAnimationFrame);
  }
  if (T.fight) early = T.view().t < 1;
  out.cameraFirst = !!T.fight && !early && !!T.view().to;
  await until(idle);
  out.cameraBack = !T.view().to && [...T.actors.values()].every(a => !a.duck);
  T.opt.fights = 2;
  T.set('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
  play('e4', 'd5');
  await until(idle);
  agree('no fight');
  out.noFight = T.actors.size === 3;
  T.opt.fights = 1;
  T.set('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
  play('e4', 'd5');
  await until(idle);
  agree('short fight');
  T.opt.fights = 0;
  const end = async (fen, a, b) => {
    T.set(fen);
    play(a, b);
    await until(() => T.state !== 'playing');
    out.seen = (out.seen ?? true) && T.state === 'ending';
    await page();
    const said = `${$('over-title').textContent}: ${$('over-detail').textContent}`;
    key('n', 'KeyN');
    await until(() => T.state === 'playing');
    return said;
  };
  out.mate = /LOAF/.test(await end('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1', 'a8'));
  out.stalemate = /DRAW/.test(await end('k7/8/8/2Q5/8/8/8/K7 w - - 0 1', 'c5', 'c7'));
  out.material = /enough/.test(await end('4k3/8/8/8/8/8/3p4/4K3 w - - 0 1', 'e1', 'd2'));
  T.opt.clock = 1;
  key('Escape');
  await wait(150);
  key('g', 'KeyG');
  await wait(450);
  key('g', 'KeyG');
  await wait(150);
  // A main key goes on to the page, once the moment has been there for a little while.
  key('Enter');
  await wait(60);
  out.notAtOnce = T.state === 'ending';
  await wait(700);
  key('Enter');
  await wait(100);
  out.skipped = ['won', 'over'].includes(T.state);
  key('n', 'KeyN');
  await until(() => T.state === 'playing');
  await wait(60);
  out.clock = !$('clocks').hidden && /5:00/.test($('clocks').textContent);
  dispatchEvent(new Event('blur'));
  const left = T.g.time[0];
  await wait(300);
  out.clockRests = T.state === 'paused' && T.g.time[0] === left;
  key('Escape');
  await until(() => T.state === 'playing');
  T.g.time[0] = 0.05;
  await until(() => T.state !== 'playing');
  await page();
  out.flag = /LEDGER/.test($('over-title').textContent);
  T.opt.clock = 0;
  // Whole games by chance, to the end, with the stage held against the rules after every move.
  T.opt.fights = 1;
  let ends = 0;
  let seed = 5;
  const rnd = n => {
    seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0;
    return (Math.imul(seed ^ (seed >>> 13), 0x297a2d39) >>> 0) % n;
  };
  const t0 = Date.now();
  for (let i = 0; i < 4 && Date.now() - t0 < 25000; i++) {
    key('n', 'KeyN');
    await until(() => T.state === 'playing' && !T.busy);
    let n = 0;
    while (T.state === 'playing' && n++ < 500) {
      T.commit(T.g.moves[rnd(T.g.moves.length)]);
      let guard = 0;
      while (T.busy && T.state === 'playing' && guard++ < 300) T.tick(20);
      if (guard > 299) {
        errs.push('stuck');
        break;
      }
      agree('by chance');
      if (errs.length) break;
      if (n % 25 === 0) await wait(0);
    }
    if (T.state !== 'playing') ends++;
    await page();
  }
  out.ends = ends;
  T.opt.two = 0;
  localStorage.removeItem('probe');
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs: errs.slice(0, 5) });
}
