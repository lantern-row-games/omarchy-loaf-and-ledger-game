async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // Every screen, in one language after another, and in Chinese in a light theme too (repeat 9): nothing cut off or squeezed, nothing left in English, no letter the fonts lack.
  const turns = ['', 'en', 'pt', 'es', 'fr', 'de', 'zh', 'zh light', ''];
  const turn = Number(localStorage.getItem('turn') ?? 0);
  const [now, light] = turns[turn].split(' ');
  const next = turns[turn + 1]?.split(' ');
  const errs = [];
  const $ = id => document.getElementById(id);
  const key = `omarchy-game:${T.name}:lang`;
  const said = JSON.parse(localStorage.getItem('said') ?? '{}');
  const lang = document.documentElement.lang;
  const family = getComputedStyle(document.body).fontFamily;
  const short = e => e.textContent.trim().slice(0, 30);
  const theme = getComputedStyle(document.documentElement).getPropertyValue('--background');
  if (light && theme !== '#eff1f5') errs.push(`the theme isn't light but ${theme}`);
  if (now && lang !== (now === 'zh' ? 'zh-CN' : now)) errs.push(`speaks ${lang}, not ${now}`);

  // The play screen first: what lies along its edges must be inside the window. Then T.end() ends the round, so that the end screen has its words.
  T.show('playing');
  await wait(150);
  for (const e of document.querySelectorAll('#hud > span, #tip, #panel button')) {
    const r = e.getBoundingClientRect();
    if (
      r.width &&
      (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2)
    )
      errs.push(`playing: "${short(e)}" is cut off`);
  }
  T.show('playing');
  T.end();
  await wait(30);
  if (!$('over-title').textContent || !$('over-detail').textContent) errs.push('the end screen says nothing');
  const lines = e => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return new Set([...range.getClientRects()].filter(r => r.width).map(r => Math.round(r.bottom / 8))).size;
  };
  for (const id of ['over', 'title', 'options', 'paused', 'help']) {
    if (id === 'options') $('to-options').click();
    else T.show(id);
    await wait(30);
    const box = document.querySelector(`#${id} > div`);
    const text = box.textContent;
    if (!box.offsetParent && !box.getClientRects().length) errs.push(`${id} doesn't show`);
    for (const e of [box, ...box.querySelectorAll('button, p, h1, td, .row > span')])
      if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline')
        errs.push(`${id}: "${short(e)}" is cut off`);
    const r = box.getBoundingClientRect();
    if (r.top < 0 || (['title', 'paused', 'over'].includes(id) && r.bottom > innerHeight))
      errs.push(`${id} is ${Math.round(r.height)} high, more than the window`);
    if (r.left < 0 || r.right > innerWidth) errs.push(`${id} is wider than the window`);
    if (now === 'zh')
      for (const e of box.querySelectorAll('h1, button, td.key, .row > span'))
        if (e.getClientRects().length && [...e.textContent.trim()].length <= 8 && lines(e) > 1)
          errs.push(`${id}: "${short(e)}" is squeezed onto ${lines(e)} lines`);
    if (/\{|undefined|NaN/.test(text)) errs.push(`${id}: ${text.match(/.{0,20}(\{|undefined|NaN).{0,20}/)[0]}`);
    if (id === 'options' && ![...box.querySelectorAll('button')].some(b => b.textContent === '简体中文' && b.lang === 'zh-CN'))
      errs.push('Chinese is not among the languages');
    if (now === 'en') said[id] = text;
    else if (now && said[id] === text) errs.push(`${id} is still in English`);
  }

  // Every letter of every text, drawn and compared with two that no font has.
  const paper = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  paper.canvas.width = paper.canvas.height = 40;
  const ink = (letter, font = family) => {
    paper.clearRect(0, 0, 40, 40);
    paper.font = `28px ${font}`;
    paper.fillText(letter, 4, 30);
    return paper
      .getImageData(0, 0, 40, 40)
      .data.filter((_, i) => i % 4 === 3)
      .join();
  };
  const lacking = new Set([ink(' '), ink('\u{10FFFF}'), ink('\u0378')]);
  const letters = new Set([
    ...Object.values(T.words)
      .flatMap(w => (typeof w === 'string' ? [w] : Object.values(w)))
      .join('')
      .replace(/\s/g, ''),
  ]);
  const missing = [...letters].filter(c => lacking.has(ink(c)));
  if (missing.length) errs.push(`no letter for ${missing.join(' ')}`);
  // Chinese must have its own shapes, not the Japanese ones. Only a computer with both fonts can tell.
  const [sc, jp] = ['SC', 'JP'].map(k => ink('骨', `"Noto Sans CJK ${k}"`));
  const told = sc !== jp;
  if (now === 'zh' && told && ink('骨') !== sc) errs.push('Chinese in the shapes of another language');

  T.show('title');
  localStorage.setItem('said', JSON.stringify(said));
  localStorage.setItem('turn', turn + 1);
  if (next?.[0]) localStorage.setItem(key, JSON.stringify(next[0]));
  else localStorage.removeItem(key);
  if (!next) {
    localStorage.removeItem('said');
    localStorage.removeItem('turn');
  }
  const palette = {
    mode: 'light',
    background: '#eff1f5',
    foreground: '#4c4f69',
    accent: '#1e66f5',
    muted: '#bcc0cc',
    red: '#d20f39',
    green: '#40a02b',
    yellow: '#df8e1d',
    blue: '#1e66f5',
    magenta: '#ea76cb',
    cyan: '#179299',
    orange: '#fe640b',
  };
  const plain = location.hash.replace(/&palette=.*/, '');
  history.replaceState(null, '', next?.[1] ? `${plain}&palette=${encodeURIComponent(JSON.stringify(palette))}` : plain);
  return JSON.stringify({ ok: !errs.length, lang, chosen: turns[turn], letters: letters.size, shapes: told, errs: errs.slice(0, 8) });
};
