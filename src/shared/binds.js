// Which key or gamepad button does what, as the player wants it. The game itself only ever hears the keys it was written
// with: what the player presses is turned into those first. Nothing here touches the page.
// actions: the game's ACTIONS. binds: { keys: { action: [key, key] }, pad: { action: button } }, only what was changed.
const hasKeys = (actions, action) => actions[action].filter(k => !k.startsWith('Pad') && k !== 'Escape');
// What can be changed: not an action that tells its many digits apart by itself, nor one that shares its key with an earlier one.
export const bindable = actions =>
  Object.keys(actions).filter(
    (a, n, all) =>
      !(actions[a].length > 3 && actions[a].every(k => k.startsWith('Digit'))) &&
      !all.slice(0, n).some(b => actions[b][0] === actions[a][0]),
  );
// The one or two keys of an action. Escape always pauses and is never among them.
export const keysOf = (actions, binds, action) => binds.keys[action] ?? hasKeys(actions, action).slice(0, 2);
// The key the game knows for a key that was pressed, or null for one that was given away.
export function gameKey(actions, binds, key) {
  if (key === 'Escape') return key;
  for (const [action, keys] of Object.entries(binds.keys)) if (keys.includes(key)) return actions[action][0];
  const owners = Object.keys(actions).filter(a => actions[a].includes(key));
  return owners.length && owners.every(a => binds.keys[a]) ? null : key;
}

// Whether a key can be given to something. The others belong to the browser or the desktop.
export const canBind = key => !/^(Escape|Tab|F\d+|(Control|Alt|Meta|OS)(Left|Right)|ContextMenu|CapsLock|)$/.test(key);
// Gives a key to an action, in place `slot`. Whatever had that key gets the one it replaces, so nothing is left without.
export function bindKey(actions, binds, action, slot, key) {
  const keys = { ...binds.keys };
  const had = keysOf(actions, binds, action);
  const was = had[slot];
  const swapped = list => list.map(k => (k === key ? was : k));
  const mine = swapped(had);
  for (const other of bindable(actions)) {
    const theirs = keysOf(actions, binds, other);
    if (theirs.includes(key)) keys[other] = swapped(theirs).filter(Boolean);
  }
  mine[slot] = key;
  keys[action] = mine.filter(Boolean);
  return { ...binds, keys };
}

// The gamepad. map: { button: key }, as the game was written. The button of an action, or -1.
export const buttonOf = (actions, map, binds, action) =>
  binds.pad[action] ?? Number(Object.keys(map).find(i => actions[action].includes(map[i])) ?? -1);
export function bindButton(actions, map, binds, action, button) {
  const pad = { ...binds.pad };
  const was = buttonOf(actions, map, binds, action);
  for (const other of bindable(actions)) if (buttonOf(actions, map, binds, other) === button) pad[other] = was;
  pad[action] = button;
  return { ...binds, pad };
}

// The map as the player changed it: a button that belonged only to changed actions is free again.
export function buttonsFor(actions, map, binds) {
  const now = {};
  for (const [i, key] of Object.entries(map)) {
    const owners = Object.keys(actions).filter(a => actions[a].includes(key));
    if (!owners.length || owners.some(a => binds.pad[a] === undefined)) now[i] = key;
  }
  for (const [action, button] of Object.entries(binds.pad))
    if (button >= 0) now[button] = actions[action].find(k => Object.values(map).includes(k)) ?? actions[action][0];
  return now;
}

// What was saved, without anything this game doesn't know.
export function keepBinds(kept, actions) {
  const can = bindable(actions);
  const pick = (from, fits) => Object.fromEntries(Object.entries(from ?? {}).filter(([a, v]) => can.includes(a) && fits(v)));
  return {
    keys: pick(kept?.keys, v => Array.isArray(v) && v.length <= 2 && v.every(k => typeof k === 'string' && canBind(k))),
    pad: pick(kept?.pad, v => Number.isInteger(v) && v >= -1 && v < 64),
  };
}

// Names to show. A key: as on most keyboards. A button: as printed on that make of gamepad.
const KEY_NAMES = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Period: '.',
  Comma: ',',
  ShiftLeft: 'L Shift',
  ShiftRight: 'R Shift',
};

export const keyName = key =>
  KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key.replace(/^Digit/, '').replace(/^Numpad/, 'Num '));
const BUTTONS = {
  sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→', 'PS', 'Touchpad'],
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→', 'Xbox', 'Share'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', '↑', '↓', '←', '→', 'Home', 'Capture'],
};

export const makeOf = id =>
  /054c|sony|playstation|dualsense|dualshock|^wireless controller/i.test(id)
    ? 'sony'
    : /057e|nintendo|joy-con|pro controller/i.test(id)
      ? 'nintendo'
      : /045e|xbox|xinput|x-box/i.test(id)
        ? 'xbox'
        : '';
// pad: { id, mapping } of a connected one. One the browser doesn't know has its buttons in an order of its own: numbers only.
export const buttonName = (button, pad) =>
  button < 0 ? '—' : ((pad && pad.mapping !== 'standard' ? undefined : BUTTONS[makeOf(pad?.id ?? 'xbox')]?.[button]) ?? String(button + 1));
