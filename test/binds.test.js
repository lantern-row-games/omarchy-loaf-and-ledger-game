import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bindButton,
  bindKey,
  bindable,
  buttonName,
  buttonOf,
  buttonsFor,
  canBind,
  keepBinds,
  keyName,
  keysOf,
  gameKey,
  makeOf,
} from '../src/shared/binds.js';

const A = {
  left: ['ArrowLeft', 'a'],
  right: ['ArrowRight', 'd'],
  action: ['Space', 'Enter'],
  strike: ['Space'],
  use: ['e', 'Enter'],
  pause: ['Escape', 'p'],
  tale: ['Digit1', 'Digit2', 'Digit3', 'Digit4'],
  hand: ['r', 'ShiftLeft', 'ShiftRight', 'PadHand'],
  gas: ['PadGas'],
};

const MAP = { 0: 'Space', 3: 'PadHand', 7: 'PadGas', 8: '?', 9: 'Escape', 14: 'ArrowLeft', 15: 'ArrowRight' };
const NONE = { keys: {}, pad: {} };

test('what can be changed: all but a row of digits, and each first key once', () => {
  assert.deepEqual(
    bindable({
      few: ['Digit1', 'Digit2', 'Digit3'],
      many: ['Digit4', 'Digit5', 'Digit6', 'Digit7'],
      fire: ['f', 'j', 'Digit8', 'Numpad8'],
    }),
    ['few', 'fire'],
  );
  assert.deepEqual(bindable(A), ['left', 'right', 'action', 'use', 'pause', 'hand', 'gas']);
  assert.deepEqual(
    [keysOf(A, NONE, 'left'), keysOf(A, NONE, 'pause'), keysOf(A, NONE, 'hand'), keysOf(A, NONE, 'gas')],
    [['ArrowLeft', 'a'], ['p'], ['r', 'ShiftLeft'], []],
  );
});

test('with nothing changed every key is itself', () => {
  for (const key of [...Object.values(A).flat(), 'z']) assert.equal(gameKey(A, NONE, key), key);
});

test('a new key does what the old one did, and the old one nothing', () => {
  const b = bindKey(A, NONE, 'left', 1, 'j');
  assert.deepEqual(b, { keys: { left: ['ArrowLeft', 'j'] }, pad: {} });
  assert.deepEqual(NONE, { keys: {}, pad: {} });
  assert.deepEqual(
    ['j', 'ArrowLeft', 'a', 'd', 'z'].map(k => gameKey(A, b, k)),
    ['ArrowLeft', 'ArrowLeft', null, 'd', 'z'],
  );
});

test("two actions swap when one takes the other's key", () => {
  const b = bindKey(A, NONE, 'left', 0, 'd');
  assert.deepEqual(b.keys, { left: ['d', 'a'], right: ['ArrowRight', 'ArrowLeft'] });
  assert.equal(gameKey(A, b, 'd'), 'ArrowLeft');
  assert.equal(gameKey(A, b, 'ArrowLeft'), 'ArrowRight');
  assert.deepEqual(bindKey(A, NONE, 'left', 0, 'a').keys, { left: ['a', 'ArrowLeft'] });
  assert.deepEqual(bindKey(A, NONE, 'left', 0, 'ArrowLeft').keys, { left: ['ArrowLeft', 'a'] });
});

test('an empty place takes a key without giving one back', () => {
  const b = bindKey(A, NONE, 'gas', 0, 'd');
  assert.deepEqual(b.keys, { gas: ['d'], right: ['ArrowRight'] });
  assert.equal(gameKey(A, b, 'd'), 'PadGas');
  assert.deepEqual(bindKey(A, NONE, 'pause', 1, 'a').keys, { pause: ['p', 'a'], left: ['ArrowLeft'] });
  assert.deepEqual(bindKey(A, NONE, 'gas', 1, 'x').keys, { gas: ['x'] });
});

test('a key two actions share stays with the one that was not changed', () => {
  const b = bindKey(A, NONE, 'use', 1, 'f');
  assert.deepEqual(b.keys, { use: ['e', 'f'] });
  assert.equal(gameKey(A, b, 'Enter'), 'Enter');
  assert.equal(gameKey(A, bindKey(A, b, 'action', 1, 'g'), 'Enter'), null);
});

test("Escape always pauses, and keys of the browser can't be given away", () => {
  assert.equal(gameKey(A, { keys: { pause: ['x'] }, pad: {} }, 'Escape'), 'Escape');
  assert.equal(gameKey(A, { keys: { pause: ['x'] }, pad: {} }, 'x'), 'Escape');
  for (const key of ['Escape', 'Tab', 'F1', 'F11', 'ControlLeft', 'AltRight', 'MetaLeft', 'OSLeft', 'ContextMenu', 'CapsLock', ''])
    assert.equal(canBind(key), false, key);
  for (const key of ['f', 'Space', 'Enter', 'ShiftLeft', 'Numpad0', 'ArrowUp', 'xTab', 'Tabx']) assert.equal(canBind(key), true, key);
});

test('buttons: found, moved, swapped and left free', () => {
  assert.deepEqual(
    ['left', 'action', 'hand', 'gas', 'use'].map(a => buttonOf(A, MAP, NONE, a)),
    [14, 0, 3, 7, -1],
  );
  assert.deepEqual(buttonsFor(A, MAP, NONE), MAP);
  const b = bindButton(A, MAP, NONE, 'gas', 5);
  assert.deepEqual(b, { keys: {}, pad: { gas: 5 } });
  const { 7: gone, ...rest } = MAP;
  assert.equal(gone, 'PadGas');
  assert.deepEqual(buttonsFor(A, MAP, b), { ...rest, 5: 'PadGas' });
  const c = bindButton(A, MAP, NONE, 'hand', 7);
  assert.deepEqual(c.pad, { hand: 7, gas: 3 });
  assert.deepEqual(buttonsFor(A, MAP, c), { ...MAP, 3: 'PadGas', 7: 'PadHand' });
  const d = bindButton(A, MAP, NONE, 'use', 3);
  assert.deepEqual(d.pad, { use: 3, hand: -1 });
  assert.deepEqual(buttonsFor(A, MAP, d), { ...MAP, 3: 'e' });
  assert.equal(bindButton(A, MAP, NONE, 'gas', 0).pad.action, 7);
  assert.deepEqual(bindButton(A, MAP, b, 'hand', 6).pad, { gas: 5, hand: 6 });
  assert.equal(buttonsFor(A, MAP, { keys: {}, pad: { action: 4 } })[0], 'Space');
  assert.deepEqual(bindButton(A, MAP, NONE, 'gas', 7).pad, { gas: 7 });
  assert.deepEqual(buttonsFor(A, MAP, { keys: {}, pad: { use: 0 } })[0], 'e');
});

test('what was saved is kept only as far as it makes sense', () => {
  const good = { keys: { left: ['j'], right: ['k', 'l'], use: [] }, pad: { gas: 5, hand: -1, use: 63 } };
  assert.deepEqual(keepBinds(good, A), good);
  for (const bad of [null, undefined, {}, { keys: 7, pad: null }]) assert.deepEqual(keepBinds(bad, A), NONE);
  assert.deepEqual(
    keepBinds(
      {
        keys: { fly: ['j'], tale: ['j'], left: 'j', right: ['a', 'b', 'c'], use: [7], pause: ['Escape'] },
        pad: { fly: 1, left: '3', right: 1.5, use: -2, gas: 64 },
      },
      A,
    ),
    NONE,
  );
});

test('names of keys and of the buttons on each make', () => {
  assert.deepEqual(
    [
      'a',
      '?',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Period',
      'Comma',
      'ShiftLeft',
      'ShiftRight',
      'Digit4',
      'Numpad7',
      'Space',
      'XDigit1',
      'XNumpad1',
    ].map(keyName),
    ['A', '?', '←', '→', '↑', '↓', '.', ',', 'L Shift', 'R Shift', '4', 'Num 7', 'Space', 'XDigit1', 'XNumpad1'],
  );
  for (const [id, make] of [
    ['Sony Interactive Entertainment DualSense Wireless Controller (Vendor: 054c)', 'sony'],
    ['PLAYSTATION(R)3', 'sony'],
    ['DualShock 4', 'sony'],
    ['Wireless Controller (STANDARD GAMEPAD)', 'sony'],
    ['Xbox Wireless Controller', 'xbox'],
    ['Microsoft X-Box 360 pad', 'xbox'],
    ['045e-02ea', 'xbox'],
    ['XInput', 'xbox'],
    ['Pro Controller (Vendor: 057e)', 'nintendo'],
    ['Nintendo Switch', 'nintendo'],
    ['Joy-Con (L)', 'nintendo'],
    ['8BitDo', ''],
  ])
    assert.equal(makeOf(id), make, id);
  const name = (n, id, mapping = 'standard') => buttonName(n, { id, mapping });
  assert.deepEqual(
    [
      name(0, 'DualSense'),
      name(0, 'Xbox'),
      name(0, 'Nintendo'),
      name(0, '8BitDo'),
      name(0, 'DualSense', ''),
      name(30, 'Xbox'),
      buttonName(0),
      buttonName(-1),
    ],
    ['✕', 'A', 'B', '1', '1', '31', 'A', '—'],
  );
  const all = id => Array.from({ length: 18 }, (_, n) => name(n, id)).join(' ');
  assert.equal(all('DualSense'), '✕ ○ □ △ L1 R1 L2 R2 Create Options L3 R3 ↑ ↓ ← → PS Touchpad');
  assert.equal(all('Xbox'), 'A B X Y LB RB LT RT View Menu LS RS ↑ ↓ ← → Xbox Share');
  assert.equal(all('Nintendo'), 'B A Y X L R ZL ZR − + LS RS ↑ ↓ ← → Home Capture');
});
