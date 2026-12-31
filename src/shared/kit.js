// ---- Kit: what every game shares and can be tested without a page ----------------------------------
// Languages. words: { en: { key: 'text with {gaps}' or { one, other } }, ... }. English has every key; a
// language that lacks one falls back to it. wanted: the languages the player prefers, best first. The country is
// left out, so zh-TW and zh-HK get Simplified Chinese: easier for their readers than English.
export function pickLanguage(words, wanted) {
  for (const tag of wanted) {
    const short = tag.toLowerCase().split('-')[0];
    if (words[short]) return short;
  }
  return 'en';
}

export function speaker(words, lang) {
  const plural = new Intl.PluralRules(lang);
  const number = new Intl.NumberFormat(lang);
  return (key, gaps = {}) => {
    const entry = words[lang][key] ?? words.en[key] ?? key;
    const text = typeof entry === 'string' ? entry : (entry[plural.select(gaps.n)] ?? entry.other);
    return text.replace(/\{(\w+)\}/g, (gap, name) => (typeof gaps[name] === 'number' ? number.format(gaps[name]) : (gaps[name] ?? gap)));
  };
}

// Pieces put together the way the language does it, leaving out the empty ones. listed: with commas. sentences:
// each with a full stop, unless it ends in a mark of its own. Chinese has marks as wide as a letter, and no spaces.
export const listed = (parts, lang) => parts.filter(Boolean).join(lang === 'zh' ? '，' : ', ');
export const sentences = (lines, lang) =>
  lines
    .filter(Boolean)
    .map(line => (/[.!?:。！？：…](\s?[”»“’」』)）"'])?$/.test(line) ? line : `${line}${lang === 'zh' ? '。' : '.'}`))
    .join(lang === 'zh' ? '' : ' ');

// Colours are '#rrggbb'. contrast: 1 for the same, 21 for black on white. readable: the colour itself, or as
// near to it as can be read on the ground it stands on. blend: k of the way from a to b.
const parts = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const light = hex =>
  parts(hex)
    .map(v => (v > 10 ? ((v / 255 + 0.055) / 1.055) ** 2.4 : v / 255 / 12.92))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

export const blend = (a, b, k) =>
  '#' +
  parts(a)
    .map((v, i) =>
      Math.round(v + (parts(b)[i] - v) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export function readable(color, ground, least) {
  const [goal] = ['#000000', '#ffffff'].sort((a, b) => contrast(b, ground) - contrast(a, ground));
  let k = 0;
  while (contrast(blend(color, goal, k), ground) < least) k += 0.05;
  return blend(color, goal, k);
}

// A log of what happened, kept short. It stays on this computer, and leaves out where files are.
export function logbook(clock, size) {
  const lines = [];
  const plain = text => text.replace(/(\w+:\/)?\/[^\s"'()]*\/([^\s"'()/#?]*)([#?][^\s"'():]*)?/g, '$2');
  return {
    add(level, event, data) {
      lines.push(`${(clock() / 1000).toFixed(1)} ${level} ${event}${data === undefined ? '' : ` ${plain(JSON.stringify(data))}`}`);
      if (lines.length > size) lines.shift();
    },
    lines: () => [...lines],
  };
}

// Draws a little coarser while the computer can't keep up, and tries finer again now and then, less often
// each time that fails. Give it the length of every frame; it answers with the share of full sharpness.
export function pacer() {
  let share = 1;
  let time = 0;
  let frames = 0;
  let late = 0;
  let good = 0;
  let patience = 4;
  return dt => {
    time += dt;
    frames++;
    if (dt > 0.022) late++;
    if (time < 2) return share;
    if (late * 2 > frames) {
      share = Math.max(0.55, share - 0.15);
      good = 0;
      patience *= 2;
    } else if (++good === patience) {
      share = Math.min(1, share + 0.15);
      good = 0;
    }
    time = frames = late = 0;
    return share;
  };
}

// Gathers lines for a screen reader and hands them over together, so that none cuts off the one before.
export function caller(wait, lang) {
  let lines = [];
  let since = 0;
  let last;
  return {
    say(text) {
      if (text && lines.at(-1) !== text) lines.push(text);
    },
    next(dt) {
      since += dt;
      if (!lines.length || since < wait) return null;
      const text = sentences(lines, lang);
      lines = [];
      since = 0;
      return (last = text === last ? `${text}\u00a0` : text); // the same words twice would not be read again
    },
  };
}

// The keys that a gamepad's buttons and stick stand for. map: button number to key.
export function padKeys(pads, map) {
  const keys = new Set();
  for (const pad of pads) {
    if (!pad) continue;
    pad.buttons.forEach((button, i) => {
      if (button.pressed && map[i]) keys.add(map[i]);
    });
    const [x, y] = pad.axes;
    if (x < -0.5) keys.add('ArrowLeft');
    if (x > 0.5) keys.add('ArrowRight');
    if (y < -0.5) keys.add('ArrowUp');
    if (y > 0.5) keys.add('ArrowDown');
  }
  return keys;
}

// Which button a push of the stick goes to, on a screen of them. spots: their middles, in reading order; at: the one
// chosen now, or -1. Left and right go through all of them; up and down to the nearest in the next row. Both go round.
export function toward(spots, at, way) {
  if (at < 0) return 0;
  if (way === 'ArrowRight') return (at + 1) % spots.length;
  if (way === 'ArrowLeft') return (at + spots.length - 1) % spots.length;
  const here = spots[at];
  const rows = spots.map(({ y }) => Math.round((y - here.y) / (way === 'ArrowDown' ? 10 : -10))); // less than half a row apart is the same row
  const far = i => (rows[i] > 0 ? rows[i] : rows[i] + 1000) * 10000 + Math.abs(spots[i].x - here.x);
  return spots.reduce((best, _, i) => (far(i) < far(best) ? i : best), at);
}

// Whether the game was opened from a website. Game Vibes opens it as a file, or from this computer.
export const onWeb = ({ protocol, hostname }) => /^https?:$/.test(protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname);
