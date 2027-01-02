async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // Every button of the title, pause, end and options screens with a gamepad alone. The same in every game.
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const shown = e => e && e.getClientRects().length > 0;
  const until = async f => {
    for (let i = 0; i < 1000 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const frames = async n => {
    for (; n; n--) await new Promise(requestAnimationFrame);
  };
  navigator.getGamepads = () => [pad];
  const press = async (b, n = 3) => {
    pad.buttons[b] = { pressed: true, value: 1 };
    await frames(n);
    pad.buttons[b] = { pressed: false, value: 0 };
    await frames(3);
  };
  const push = async (x, y) => {
    pad.axes = [x, y];
    await frames(3);
    pad.axes = [0, 0];
    await frames(3);
  };
  const A = 0;
  const B = 1;
  const START = 9;
  const DOWN = 13;
  const RIGHT = 15;
  // Goes round a screen with one button until it is back where it began: that must have passed every button there is.
  const all = id => [...document.querySelectorAll(`#${id} button`)].filter(e => shown(e) && !e.disabled);
  const round = async id => {
    const seen = new Set();
    for (let i = 0; i < 150; i++) {
      await press(RIGHT);
      if (seen.has(document.activeElement)) break;
      seen.add(document.activeElement);
    }
    const left = all(id).filter(e => !seen.has(e));
    if (left.length || !seen.size) errs.push(`${id}: out of reach: ${left.map(e => e.textContent)}`);
  };
  const to = async e => {
    for (let i = 0; i < 150 && document.activeElement !== e; i++) await press(RIGHT);
    return document.activeElement === e;
  };
  const options = async (from, id) => {
    await round(from);
    out[`${from}FindsOptions`] = await to($(id));
    const was = T.state;
    await press(A);
    out[`${from}Options`] = T.state === 'options';
    await press(B);
    out[`${from}Back`] = T.state === was && document.activeElement === $(id);
  };

  await frames(3);
  await push(0, 1);
  out.stickMoves = all('title').includes(document.activeElement);
  out.shows = getComputedStyle(document.activeElement).outlineStyle === 'solid';
  await options('title', 'to-options');
  await press(A);
  await round('options');
  const rows = [...document.querySelectorAll('#settings .row')];
  const glow = rows.find(r => r.nextSibling?.dataset.kind === 'all').querySelectorAll('button'); // sound on or off: it stands above the volumes
  const was = [...glow].findIndex(b => b.classList.contains('on'));
  await to(glow[1 - was]);
  await press(A);
  out.changes = glow[1 - was].classList.contains('on');
  await to(glow[was]);
  await press(A);
  out.changesBack = glow[was].classList.contains('on');
  await to(rows[0].querySelector('button'));
  const top = () => document.activeElement.getBoundingClientRect().top;
  const from = top();
  await press(DOWN);
  out.nextRow = top() > from + 10;
  await press(START);
  out.startCloses = T.state === 'title';
  out.findsBegin = await to([$('begin'), $('resume')].find(shown));
  await press(A, 12);
  out.begins = await until(() => T.state === 'playing');
  if (!out.begins) return JSON.stringify({ ok: false, stopped: T.state, out, errs });
  await frames(10);
  await press(START);
  out.pauses = T.state === 'paused';
  await options('paused', $('to-options-too') ? 'to-options-too' : 'to-options');
  await press(B);
  out.backGoesOn = T.state === 'playing';
  await press(START);
  await press(A);
  out.pressGoesOn = T.state === 'playing';
  T.end();
  await until(() => ['over', 'won'].includes(T.state));
  await frames(3);
  await options('over', document.querySelector('#over [data-say="optionsKey"]').id);
  out.endStays = ['over', 'won'].includes(T.state);
  await press(B);
  out.backStays = ['over', 'won'].includes(T.state);
  out.findsAgain = await to($('again'));
  await press(A);
  out.again = await until(() => T.state === 'playing');
  if (out.again) await press(START);
  T.show('title');
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs });
}
