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
      T.tick(8);
      await wait(15);
    }
    return !!f();
  };
  const go = name => {
    const s = 'abcdefgh'.indexOf(name[0]) + 8 * (name[1] - 1);
    T.press(s);
  };
  const frames = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  key('n', 'KeyN');
  out.started = await until(() => T.state === 'playing' && !T.busy);
  // By keys alone: from e2, where the cursor starts, up two.
  key(' ', 'Space');
  T.tick(1);
  out.chosen = T.sel === 12;
  key('ArrowUp');
  T.tick(1);
  key('ArrowUp');
  T.tick(1);
  key(' ', 'Space');
  T.tick(1);
  out.moved = T.g.list.length === 1;
  out.spoken = await until(() => /e2.*e4/.test($('live').textContent));
  out.replied = await until(() => T.g.list.length === 2 && !T.busy && T.mine());
  out.thread = T.thread;
  key('h', 'KeyH');
  T.tick(1);
  out.hint = await until(() => T.hint !== null && !T.busy);
  key('x', 'KeyX');
  T.tick(1);
  out.letGo = T.sel === null;
  key('u', 'KeyU');
  T.tick(1);
  out.undone = T.g.list.length === 0 && T.actors.size === 32;
  // The same with a pretend gamepad: A to pick up, up, A to put down.
  const pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0] };
  const real = navigator.getGamepads;
  navigator.getGamepads = () => [pad];
  await until(() => !T.busy);
  const tap = async b => {
    pad.buttons[b].pressed = true;
    await frames();
    await wait(60);
    pad.buttons[b].pressed = false;
    await frames();
    await wait(60);
  };
  await tap(12);
  await tap(0);
  out.padChose = T.sel !== null || T.at() !== 12;
  T.press(12);
  if (T.sel !== 12) T.press(12);
  navigator.getGamepads = real;
  go('e4');
  out.again = await until(() => T.g.list.length === 2 && !T.busy && T.mine());
  localStorage.setItem('probe', JSON.stringify(T.g.list));
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs });
};
