async () => {
  // The volumes in the options, what they do to what is heard, and that nothing is louder or quieter than before by itself.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  const out = {};
  const errs = [];
  addEventListener('error', e => errs.push(e.message));
  const key = (k, c = k) => {
    for (const type of ['keydown', 'keyup'])
      (document.activeElement ?? window).dispatchEvent(new KeyboardEvent(type, { key: k, code: c, bubbles: true, cancelable: true }));
  };
  const until = async f => {
    for (let i = 0; i < 100 && !f(); i++) await wait(30);
    return !!f();
  };
  const kept = name => JSON.parse(localStorage.getItem(`omarchy-game:${T.name}:${name}`));
  const near = (a, b, by) => Math.abs(a - b) <= by;
  // What the game plays, recorded in memory instead of played. The game believes the sound is running while `live` is true.
  let live = true;
  const ears = seconds => {
    const offline = new OfflineAudioContext(2, 48000 * seconds, 48000);
    T.audio = new Proxy(offline, {
      get: (target, name) => {
        if (name === 'state') return live ? 'running' : 'suspended';
        if (name === 'resume') return () => {};
        const value = target[name];
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    return offline;
  };
  const peak = buffer => [0, 1].reduce((most, n) => buffer.getChannelData(n).reduce((m, v) => Math.max(m, Math.abs(v)), most), 0);
  // A compressor that has just begun damps everything for a moment, and in silence it stands still. In a game it has been
  // running for a while, so a signal nobody could hear keeps it awake until the sound comes.
  const START = 1;
  const awake = (context, to) => {
    const faint = context.createConstantSource();
    faint.offset.value = 1e-5;
    faint.connect(to);
    faint.start();
  };
  const heard = async (work, seconds = 0.5) => {
    const offline = ears(START + seconds);
    live = false; // pictures drawn meanwhile add no music or surroundings of their own, however slow the computer
    awake(offline, T.speakers());
    offline.suspend(START).then(() => {
      live = true;
      work();
      live = false;
      offline.resume();
    });
    const all = await offline.startRendering();
    live = true;
    return all;
  };

  // At full volume a sound is what it was before there were volumes: a compressor and nothing else.
  const old = new OfflineAudioContext(2, 48000 * (START + 0.5), 48000);
  const press = old.createDynamicsCompressor();
  for (const [name, value] of Object.entries({ threshold: -14, ratio: 8, attack: 0.003, release: 0.2 })) press[name].value = value;
  press.connect(old.destination);
  const tone = (context, to, volume) => {
    const o = context.createOscillator();
    const g = context.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(440, START);
    o.frequency.exponentialRampToValueAtTime(880, START + 0.12);
    g.gain.setValueAtTime(volume, START);
    g.gain.exponentialRampToValueAtTime(0.0001, START + 0.12);
    o.connect(g).connect(to);
    o.start(START);
    o.stop(START + 0.12);
  };
  awake(old, press);
  tone(old, press, 0.15);
  const was = (await old.startRendering()).getChannelData(0);
  const is = (await heard(() => T.sound(440, 0.12, 'square', 880))).getChannelData(0);
  const apart = was.reduce((most, v, i) => Math.max(most, Math.abs(v - is[i])), 0);
  out.sameAsBefore = was.some(v => Math.abs(v) > 0.05) && apart < 1e-5;
  if (!out.sameAsBefore) errs.push(`the same sound differs by ${apart}`);
  const crowd = await heard(() => {
    for (let i = 0; i < 40; i++) T.noise(0.3, 0.9, 6000);
    for (let i = 0; i < 20; i++) T.sound(200 + i * 40, 0.3, 'square', 90, 0.5);
  });
  out.neverClips = peak(crowd) > 0.8 && peak(crowd) <= 1;
  if (!out.neverClips) errs.push(`many sounds at once reach ${peak(crowd)}`);

  // The options.
  key('o', 'KeyO');
  await until(() => T.state === 'options');
  const rows = () => [...document.querySelectorAll('#settings .steps')];
  const lit = row => [...row.children].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent);
  out.kinds =
    rows()
      .map(r => r.dataset.kind)
      .join() === 'all,effects,surroundings,voices,music';
  out.named = rows().every(r => r.getAttribute('role') === 'group' && r.getAttribute('aria-label').includes(r.firstChild.textContent));
  out.allFull = rows().every(r => lit(r).length === 1 && r.lastChild.textContent === lit(r)[0]);
  const box = document.querySelector('#options > div');
  out.fits = box.scrollWidth <= box.clientWidth + 1 && rows().every(r => r.getBoundingClientRect().right <= innerWidth);
  const oneLine = rows().every(
    r => new Set([...r.querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().y))).size === 1,
  );
  out.oneLine = oneLine;
  // With the keys: down goes to the next row, right to the next step; the one in focus can be seen.
  const [all, effects, places, voices, music] = rows();
  all.lastChild.focus();
  key('ArrowDown');
  out.down = document.activeElement === effects.lastChild;
  key('ArrowLeft');
  out.left = document.activeElement === effects.children[5];
  const seen = document.activeElement.getBoundingClientRect();
  out.inSight = seen.top >= 0 && seen.bottom <= innerHeight;
  const changed = async (button, seconds = 1) => {
    const offline = ears(seconds);
    button.click();
    await wait(60);
    return peak(await offline.startRendering());
  };
  const loud = await changed(effects.lastChild);
  const soft = await changed(effects.children[2]); // 20 %
  out.softer = loud > 0.02 && soft > 0 && soft < loud / 5;
  if (!out.softer) errs.push(`the sample: ${loud} at full volume, ${soft} at the lowest`);
  out.keptStep = kept('volumes').effects === 1 && T.volumes().effects === 1 && lit(effects).length === 1;
  const offNow = await changed(effects.children[1]);
  out.off = offNow === 0;
  if (offNow) errs.push(`off, but the sample reaches ${offNow}`);
  out.musicPlays = (await changed(music.children[4])) > 0.001;
  out.placePlays = (await changed(places.lastChild, 2)) > 0.0005;
  out.voicePlays = (await changed(voices.lastChild)) > 0.005;
  // The key for the sound: the row follows it, and what is saved is what earlier versions saved.
  const sound = all.previousSibling;
  key('m', 'KeyM');
  out.keyMutes = await until(() => T.muted && lit(sound)[0] === sound.lastChild.textContent);
  out.savedMuted = kept('muted') === true;
  out.silentWhenOff = (await changed(all.children[3])) === 0;
  out.saysOff = await until(() => document.getElementById('alert').textContent.length > 3);
  sound.children[1].click();
  out.onAgain = !T.muted && kept('muted') === false;
  // With a gamepad.
  const pad = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  navigator.getGamepads = () => [pad];
  const frames = async n => {
    for (; n; n--) await new Promise(requestAnimationFrame);
  };
  const press_ = async n => {
    pad.buttons[n].pressed = true;
    await frames(4);
    pad.buttons[n].pressed = false;
    await frames(4);
  };
  effects.lastChild.focus();
  await frames(3);
  await press_(13);
  out.padDown = document.activeElement === places.lastChild;
  await press_(14);
  await press_(0);
  out.padSets = T.volumes().surroundings === 4 && kept('volumes').surroundings === 4;
  // Opened again, the choices are there.
  await press_(1);
  await until(() => T.state === 'title');
  key('o', 'KeyO');
  await until(() => T.state === 'options');
  out.stays =
    rows()
      .map(r => [...r.querySelectorAll('button')].findIndex(b => b.classList.contains('on')))
      .join() === '2,0,4,5,3';
  key('Escape');
  await until(() => T.state === 'title');
  localStorage.removeItem(`omarchy-game:${T.name}:volumes`);
  return JSON.stringify({ ok: !errs.length && Object.values(out).every(Boolean), out, errs });
}
