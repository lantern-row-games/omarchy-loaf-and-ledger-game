async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup'])
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
  };
  const until = async f => {
    for (let i = 0; i < 100 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  const cut = () =>
    [...document.querySelectorAll('.screen.show > div, .screen.show button, #hud > span, #panel button')]
      .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1)
      .map(e => e.id || e.textContent.slice(0, 20));
  out.titleFocus = document.activeElement.closest('#title') !== null;
  const button = document.querySelector('#title .row button:not(.on)');
  button.focus();
  key('Enter');
  await wait(100);
  out.enterStaysOnButton = T.state === 'title';
  document.activeElement.blur();
  key('o', 'KeyO');
  out.options = await until(() => T.state === 'options');
  out.optionsFocus = document.activeElement.closest('#options') !== null;
  out.behindIsShut = $('title').inert;
  const rows = [...document.querySelectorAll('#settings .row')];
  rows.find(r => r.querySelectorAll('button').length === 3).children[2].click();
  out.calm = T.calm();
  rows.at(-1).children[1].click();
  out.log = $('log').value.includes('screen') && !/file:|\/home\//.test($('log').value);
  if (cut().length) errs.push(`options cut off: ${cut()}`);
  key('Escape');
  await until(() => T.state === 'title');
  if (cut().length) errs.push(`title cut off: ${cut()}`);
  const heard = async f => {
    await wait(250);
    return f($('alert').textContent);
  }; // a choice on the title is read out, with what it means
  key('ArrowRight');
  out.saysLevel = await heard(t => t.includes(document.querySelector('#levels .on').textContent) && t.includes($('tally').textContent));
  key('c', 'KeyC');
  out.saysSide = await heard(t => t.includes(document.querySelector('#sides .on').textContent));
  key('c', 'KeyC');
  await wait(60);
  key('b', 'KeyB');
  out.saysClock = await heard(t => t.includes(document.querySelector('#times .on').textContent));
  for (let i = 0; i < 3; i++) {
    key('b', 'KeyB');
    await wait(60);
  }
  key('ArrowLeft');
  await wait(60);
  key('n', 'KeyN');
  out.started = await until(() => T.state === 'playing');
  await until(() => {
    T.tick(20);
    return !T.busy && T.mine();
  });
  await wait(700);
  out.told = $('live').textContent.length > 3;
  out.board = $('mirror').children.length > 0;
  const first = $('mirror').querySelector('[tabindex="0"]');
  first?.focus();
  key('ArrowRight');
  T.tick(2);
  await wait(150);
  out.focusFollows = document.activeElement.parentElement === $('mirror');
  key('i', 'KeyI');
  T.tick(2);
  await wait(250);
  out.info = $('alert').textContent.length > 10;
  key('h', 'KeyH');
  T.tick(2);
  out.saysHint = await until(() => {
    T.tick(2);
    return /[a-h][1-8].*[a-h][1-8]/.test($('alert').textContent);
  });
  T.opt.two = 1;
  T.set('4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1');
  T.g.two = 1;
  T.press(28);
  T.press(35);
  let ticks = 0;
  let seen = '';
  while (T.busy && ticks++ < 1500) {
    T.tick(1);
    if (T.fight) seen = $('caption').textContent;
  }
  out.short = ticks < 600;
  out.caption = seen.length > 5;
  out.fightSaid = await until(() => {
    T.tick(2);
    return $('live').textContent.includes(seen);
  });
  T.opt.two = 0;
  key('Escape');
  await until(() => T.state === 'paused');
  await wait(100);
  out.pauseFocus = document.activeElement.closest('#paused') !== null;
  if (cut().length) errs.push(`pause cut off: ${cut()}`);
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, lang: document.documentElement.lang, errs });
};
