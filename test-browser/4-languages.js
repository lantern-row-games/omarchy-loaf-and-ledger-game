async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 100 && !window.T; i++) await wait(100);
  // Every screen, in one language after another (repeat 6): nothing cut off, nothing left in English.
  const errs = [], langs = ['', 'en', 'pt', 'es', 'fr', 'de', ''], key = `omarchy-game:${T.name}:lang`, now = JSON.parse(localStorage.getItem(key)) ?? '', next = langs[langs.indexOf(now) + 1], said = JSON.parse(localStorage.getItem('said') ?? '{}'), lang = document.documentElement.lang;
  if (now && lang !== now) errs.push(`speaks ${lang}, not ${now}`);
  for (const id of ['title', 'paused', 'over', 'help']) {
    T.show(id); await wait(30); const box = document.querySelector(`#${id} > div`), text = box.textContent;
    for (const e of [box, ...box.querySelectorAll('button, p, h1, td')]) if (e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') errs.push(`${id}: "${e.textContent.trim().slice(0, 30)}" is cut off`);
    if (/\{|undefined|NaN/.test(text)) errs.push(`${id}: ${text.match(/.{0,20}(\{|undefined|NaN).{0,20}/)[0]}`);
    if (now === 'en') said[id] = text; else if (now && said[id] === text && id !== 'over') errs.push(`${id} is still in English`);
  }
  T.show('title'); localStorage.setItem('said', JSON.stringify(said)); if (next) localStorage.setItem(key, JSON.stringify(next)); else { localStorage.removeItem(key); localStorage.removeItem('said'); }
  return JSON.stringify({ ok: !errs.length, lang, chosen: now, errs: errs.slice(0, 8) }); }
