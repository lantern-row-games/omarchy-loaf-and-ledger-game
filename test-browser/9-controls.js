async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // The controls are the player's (repeat 2): a new key and a new button work, the old ones don't, texts name the new key, all of it is kept, and it can be undone. The same in every game.
  const out = {};
  const errs = [];
  const $ = id => document.getElementById(id);
  const frames = async n => {
    for (; n; n--) await new Promise(requestAnimationFrame);
  };
  const until = async f => {
    for (let i = 0; i < 300 && !f(); i++) await wait(30);
    return !!f();
  };
  addEventListener('error', e => errs.push(e.message));
  const key = async (k, c) => {
    for (const type of ['keydown', 'keyup'])
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
    await frames(3);
  };
  const pad = {
    id: 'DualSense Wireless Controller (Vendor: 054c)',
    mapping: 'standard',
    connected: true,
    axes: [0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
  };
  navigator.getGamepads = () => [pad];
  const press = async b => {
    pad.buttons[b] = { pressed: true, value: 1 };
    await frames(4);
    pad.buttons[b] = { pressed: false, value: 0 };
    await frames(4);
  };
  const kept = name => {
    const k = Object.keys(localStorage).find(k => k.endsWith(`:${name}`));
    return k ? JSON.parse(localStorage.getItem(k)) : null;
  };
  const at = (action, slot = 0) => document.querySelector(`#settings [data-at="${action} ${slot}"]`);
  const page = async n => {
    if (T.state !== 'options') $('to-options').click();
    await until(() => T.state === 'options');
    $('to-keys').querySelectorAll('button')[n].click();
    await frames(2);
  };
  const again = !!kept('binds')?.keys.mute;
  const cut = () =>
    [...document.querySelectorAll('#settings button, #settings .row')]
      .filter(e => e.scrollWidth > e.clientWidth + 1)
      .map(e => e.textContent.slice(0, 24));
  await frames(5);
  if (!again) {
    await page(0);
    out.many = document.querySelectorAll('#settings [data-at]').length >= 16;
    errs.push(...cut().map(t => `cut off: ${t}`));
    at('mute').click();
    await key('Escape', 'Escape');
    out.cancels = T.state === 'options' && at('mute').textContent === 'M';
    at('mute').click();
    await key('Tab', 'Tab');
    out.notThat = !kept('binds');
    await key('y', 'KeyY');
    out.takes = at('mute').textContent === 'Y' && document.activeElement === at('mute');
    const was = at('options').textContent;
    at('options').click();
    await key('u', 'KeyU');
    out.options = was === 'O' && at('options').textContent === 'U';
    const left = at('left').textContent;
    at('right').click();
    await key('ArrowLeft', 'ArrowLeft');
    out.swaps = at('right').textContent === left && at('left').textContent === '→';
    await key('Escape', 'Escape');
    out.back = T.state === 'options' && !!$('to-keys');
    await page(1);
    errs.push(...cut().map(t => `cut off: ${t}`));
    out.names = [...document.querySelectorAll('#settings [data-at]')].some(b => b.textContent === '✕');
    at('mute').click();
    await frames(2);
    await press(5);
    out.button = at('mute').textContent === 'R1';
    await frames(3);
    out.still = T.state === 'options';
    await key('Escape', 'Escape');
    await key('Escape', 'Escape');
  }
  out.title = await until(() => T.state === 'title');
  document.activeElement.blur();
  const muted = () => kept('muted') === true;
  const m = muted();
  out.says = /U/.test($('to-options').querySelector('.key')?.textContent ?? '');
  await key('m', 'KeyM');
  out.oldKey = muted() === m;
  await key('y', 'KeyY');
  out.newKey = muted() !== m;
  await press(5);
  out.newButton = muted() === m;
  await key('o', 'KeyO');
  out.oldOptions = T.state === 'title';
  await key('u', 'KeyU');
  out.newOptions = await until(() => T.state === 'options');
  if (again) {
    for (const n of [0, 1]) {
      await page(n);
      [...document.querySelectorAll('#settings .wide')][0].click();
      await frames(2);
      await key('Escape', 'Escape');
    }
    out.undone = !Object.keys(kept('binds').keys).length && !Object.keys(kept('binds').pad).length;
    await key('Escape', 'Escape');
    await until(() => T.state === 'title');
    out.saysO = $('to-options').querySelector('.key')?.textContent === 'O';
    document.activeElement.blur();
    await key('m', 'KeyM');
    out.oldAgain = muted() !== m;
    await key('m', 'KeyM');
  }
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), again, out, errs: errs.slice(0, 6) });
};
