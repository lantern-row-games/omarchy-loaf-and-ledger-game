import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  blend,
  caller,
  contrast,
  listed,
  logbook,
  onWeb,
  pacer,
  padKeys,
  pickLanguage,
  readable,
  sentences,
  speaker,
  toward,
} from '../src/shared/kit.js';

const WORDS = {
  en: { hi: 'Hi {who}', n: { one: '{n} tile', other: '{n} tiles' }, only: 'Only here {Space}' },
  pt: { hi: 'Olá {who}', n: { one: '{n} pedra', other: '{n} pedras' } },
};

test('the first language on the list that the game speaks is used, whatever its country', () => {
  assert.deepEqual(
    [['pt-BR', 'en'], ['ja', 'PT'], ['en-GB', 'pt'], ['ja'], []].map(l => pickLanguage(WORDS, l)),
    ['pt', 'pt', 'en', 'en', 'en'],
  );
});

test('Chinese is spoken to every Chinese system, those that write Traditional too', () => {
  const words = { ...WORDS, zh: {} };
  assert.deepEqual(
    ['zh', 'zh-CN', 'zh-Hans-CN', 'zh-SG', 'zh-TW', 'zh-HK', 'zh-Hant-TW'].map(tag => pickLanguage(words, [tag, 'en'])),
    Array(7).fill('zh'),
  );
});

test('a language with one form uses it for every number', () => {
  const zh = speaker({ en: WORDS.en, zh: { n: { other: '{n} 张牌' } } }, 'zh');
  assert.deepEqual(
    [0, 1, 2, 12345].map(n => zh('n', { n })),
    ['0 张牌', '1 张牌', '2 张牌', '12,345 张牌'],
  );
});

test('pieces are put together the way the language does it', () => {
  assert.deepEqual([listed(['3-5', '', 'fits'], 'en'), listed(['3-5', undefined, '可以接'], 'zh')], ['3-5, fits', '3-5，可以接']);
  assert.equal(sentences(['One', null, 'Two.', 'Three!', 'Four?', 'Five:'], 'en'), 'One. Two. Three! Four? Five:');
  assert.equal(
    sentences(['“Go.”', '«Va !»', '„Geh!“', '‘No?’', '(So.)', '"Stop."', "'Go!'", '« Oui. »', 'Un « non »', 'He said “no”', '”.”x'], 'en'),
    '“Go.” «Va !» „Geh!“ ‘No?’ (So.) "Stop." \'Go!\' « Oui. » Un « non ». He said “no”. ”.”x.',
  );
  assert.equal(sentences(['“走。”', '「好！」', '（完。）', '他说“不”'], 'zh'), '“走。”「好！」（完。）他说“不”。');
  assert.equal(sentences(['一', '', '二。', '三！', '四？', '五：', '六…', '七'], 'zh'), '一。二。三！四？五：六…七。');
});

test('gaps are filled, and numbers written the way the language does', () => {
  const en = speaker(WORDS, 'en');
  const pt = speaker(WORDS, 'pt');
  assert.deepEqual(
    [en('hi', { who: 'Ana' }), pt('hi', { who: 'Ana' }), en('n', { n: 1 }), en('n', { n: 2 }), pt('n', { n: 1 }), pt('n', { n: 12345 })],
    ['Hi Ana', 'Olá Ana', '1 tile', '2 tiles', '1 pedra', '12.345 pedras'],
  );
  assert.equal(pt('n', { n: 1000000 }), '1.000.000 pedras'); // a plural form this text doesn't give
});

test('a text that is missing falls back to English, and then to its name', () => {
  const pt = speaker(WORDS, 'pt');
  assert.deepEqual([pt('only'), pt('nowhere')], ['Only here {Space}', 'nowhere']);
});

test('contrast is measured as the accessibility guidelines do', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#ffffff', '#000000'), 21);
  assert.equal(contrast('#336699', '#336699'), 1);
  assert.deepEqual(
    [
      ['#777777', '#ffffff'],
      ['#ff0000', '#ffffff'],
      ['#00ff00', '#000000'],
      ['#0000ff', '#ffffff'],
      ['#050505', '#000000'],
    ].map(([a, b]) => contrast(a, b).toFixed(2)),
    ['4.48', '4.00', '15.30', '8.59', '1.03'],
  );
});

test('dark colours are measured on the straight part of the curve', () => {
  assert.equal(contrast('#0a0a0a', '#000000').toFixed(7), (1 + 10 / 255 / 12.92 / 0.05).toFixed(7));
  assert.equal(contrast('#0b0b0b', '#000000').toFixed(7), (1 + ((11 / 255 + 0.055) / 1.055) ** 2.4 / 0.05).toFixed(7));
});

test('blending goes evenly from one colour to the other', () => {
  assert.deepEqual(
    [0, 0.5, 1].map(k => blend('#000a10', '#ff0a00', k)),
    ['#000a10', '#800a08', '#ff0a00'],
  );
});

test('a colour that can be read is left alone, and any other moves only as far as it must', () => {
  assert.equal(readable('#7aa2f7', '#1a1b26', 4.5), '#7aa2f7');
  for (const [color, ground] of [
    ['#414868', '#1a1b26'],
    ['#df8e1d', '#eff1f5'],
    ['#808080', '#808080'],
    ['#777777', '#767676'],
  ]) {
    const better = readable(color, ground, 4.5);
    assert.match(better, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(better, ground) >= 4.5 && contrast(better, ground) < 6, `${better} on ${ground}`);
  }
  assert.equal(readable('#000000', '#ffffff', 21), '#000000');
});

test('the log keeps its last lines, with the time and what they were about', () => {
  let t = 0;
  const book = logbook(() => (t += 1500), 2);
  assert.deepEqual(book.lines(), []);
  book.add('info', 'start');
  assert.deepEqual(book.lines(), ['1.5 info start']);
  book.add('info', 'move', { n: 1 });
  book.add('warn', 'slow', 7);
  assert.deepEqual(book.lines(), ['3.0 info move {"n":1}', '4.5 warn slow 7']);
  book.lines().push('mine');
  assert.equal(book.lines().length, 2);
});

test('the log leaves out where files are', () => {
  const book = logbook(() => 0, 5);
  for (const text of [
    'at frame (file:///home/ana/Games/x/index.html#palette={a}:12:3)',
    'at http://127.0.0.2:47322/go/index.html?a=1:4:5',
    'no /home/ana/secret.txt here',
    'a/b',
    'won 3/4',
  ])
    book.add('e', 'x', text);
  assert.deepEqual(
    book.lines().map(l => l.slice(8)),
    ['"at frame (index.html:12:3)"', '"at index.html:4:5"', '"no secret.txt here"', '"a/b"', '"won 3/4"'],
  );
});

const run = (pace, dt, seconds) => {
  let share;
  for (let t = 0; t < seconds; t += dt) share = pace(dt);
  return Math.round(share * 100);
};

test('sharpness falls step by step while frames come late, but only so far', () => {
  const pace = pacer();
  assert.equal(run(pace, 1 / 60, 10), 100);
  assert.deepEqual(
    [2.1, 2.1, 2.1, 2.1, 2.1].map(s => run(pace, 1 / 30, s)),
    [85, 70, 55, 55, 55],
  );
});

test('it judges every two seconds', () => {
  const pace = pacer();
  const shares = Array.from({ length: 64 }, () => pace(1 / 32));
  assert.deepEqual([shares[62], shares[63]], [1, 0.85]);
});

test('a few late frames change nothing', () => {
  const pace = pacer();
  for (let k = 0; k < 400; k++) assert.equal(pace(k % 2 ? 0.04 : 0.01), 1);
  assert.equal(run(pacer(), 0.022, 9), 100);
});

test('it tries finer again after a while, and waits longer when that failed', () => {
  const pace = pacer();
  const until = goal => {
    let t = 0;
    while (pace(1 / 64) < goal && t < 200) t += 1 / 64;
    return Math.round(t);
  };
  run(pace, 1 / 32, 2);
  assert.equal(until(0.9), 16);
  run(pace, 1 / 32, 2);
  assert.equal(until(0.9), 32);
  assert.equal(run(pace, 1 / 64, 300), 100);
});

test('lines for a screen reader wait a moment, then go together', () => {
  const voice = caller(0.5);
  assert.equal(voice.next(1), null);
  voice.say('Left passes');
  voice.say('Left passes');
  voice.say('');
  voice.say('Your turn!');
  assert.equal(voice.next(0.1), 'Left passes. Your turn!');
  voice.say('Won 3.5 to 2');
  assert.equal(voice.next(1), 'Won 3.5 to 2.');
  voice.say('One');
  assert.deepEqual([voice.next(0.25), voice.next(0.125), voice.next(0.125)], [null, null, 'One.']);
  voice.say('One');
  assert.equal(voice.next(0.5), 'One.\u00a0');
  voice.say('One');
  assert.equal(voice.next(0.5), 'One.');
});

test('lines for a screen reader end the Chinese way in Chinese', () => {
  const voice = caller(0.5, 'zh');
  voice.say('左家跳过');
  voice.say('轮到你了！');
  assert.equal(voice.next(1), '左家跳过。轮到你了！');
});

test('a gamepad stands for keys', () => {
  const pad = (down, x = 0, y = 0) => ({ buttons: Array.from({ length: 4 }, (_, i) => ({ pressed: down.includes(i) })), axes: [x, y] });
  const map = { 0: 'Space', 1: 'x' };
  const keys = (...pads) => [...padKeys(pads, map)];
  assert.deepEqual(keys(null, pad([0, 2])), ['Space']);
  assert.deepEqual(keys(pad([1], -0.6, 0.6)), ['x', 'ArrowLeft', 'ArrowDown']);
  assert.deepEqual(keys(pad([], 0.6, -0.6)), ['ArrowRight', 'ArrowUp']);
  assert.deepEqual([keys(pad([], 0.5, 0.5)), keys(pad([], -0.5, -0.5)), keys()], [[], [], []]);
});

test('the stick goes from button to button on a screen', () => {
  // two rows of three and a wide one below: 0 1 2 / 3 4 5 / 6
  const spots = [
    [10, 0],
    [20, 4],
    [30, 0],
    [12, 30],
    [22, 30],
    [32, 30],
    [18, 60],
  ].map(([x, y]) => ({ x, y }));
  const go = way => spots.map((_, at) => toward(spots, at, way));
  assert.deepEqual(go('ArrowRight'), [1, 2, 3, 4, 5, 6, 0]);
  assert.deepEqual(go('ArrowLeft'), [6, 0, 1, 2, 3, 4, 5]);
  assert.deepEqual(go('ArrowDown'), [3, 4, 5, 6, 6, 6, 1]);
  assert.deepEqual(go('ArrowUp'), [6, 6, 6, 0, 1, 2, 4]);
  assert.deepEqual(
    ['ArrowDown', 'ArrowUp'].map(way => toward(spots.slice(0, 3), 1, way)),
    [1, 1],
  ); // only one row
  assert.equal(
    toward(
      [
        [15, 0],
        [10, 30],
        [20, 30],
      ].map(([x, y]) => ({ x, y })),
      0,
      'ArrowDown',
    ),
    1,
  ); // two just as near: the first
  assert.equal(toward(spots, -1, 'ArrowLeft'), 0);
});

test('a website is told from Game Vibes, which opens a file or this computer', () => {
  const web = url => onWeb(new URL(url));
  for (const url of [
    'https://example.org/dominoes/',
    'http://example.org/',
    'https://localhost.example.org/',
    'https://my-localhost/',
    'http://127.0.0.10/',
    'http://1.127.0.0.1.example/',
  ])
    assert.equal(web(url), true, url);
  for (const url of [
    'file:///home/someone/index.html',
    'http://localhost:8080/',
    'http://127.0.0.1:9000/x',
    'http://[::1]:80/',
    'blob:https://example.org/1',
  ])
    assert.equal(web(url), false, url);
  assert.equal(onWeb({ protocol: 'xhttp:', hostname: 'example.org' }), false);
  assert.equal(onWeb({ protocol: 'https:x', hostname: 'example.org' }), false);
});
