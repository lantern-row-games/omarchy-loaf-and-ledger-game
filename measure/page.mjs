// Makes sounds.html from index.html: a page that plays every sound of the game, with a button for each, and measures them.
//   npm run build && node measure/page.mjs      then open sounds.html in a browser
//   npm run sounds                              the same, and prints the numbers (needs playwright-cli)
// For another game: copy this folder, and write its own list.js. The page needs three.min.js in the folder above, as the game does.
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = name => fs.readFileSync(new URL(name, root), 'utf8');
const swap = (text, from, to) => {
  if (!text.includes(from)) throw Error(`no "${from}" in the page`);
  return text.replace(from, () => to);
};

const page = read('index.html');
const [name] = /const NAME = '[^']+/.exec(page);
const own = swap(page, name, `${name}-sounds`); // its own saves, so that nobody's game is touched
fs.writeFileSync(
  new URL('sounds.html', root),
  swap(own, 'renderer.setAnimationLoop(frame);\n', `${read('measure/list.js')}\n${read('measure/render.js')}`),
);
