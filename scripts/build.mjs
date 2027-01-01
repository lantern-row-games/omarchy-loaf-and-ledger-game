// Puts the parts in src/ together into index.html, the one file Game Vibes opens.
//   node scripts/build.mjs            write index.html
//   node scripts/build.mjs --check    fail if index.html isn't what src/ makes
//   node scripts/build.mjs --scratch  also write scratch.html, for browser tests: its own saves, and window.T
// src/page.html is the page; each `// @include name.js` line in it becomes that file, without `import` lines and `export`,
// and each '@file name' that file's bytes as base64.
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const { version } = JSON.parse(fs.readFileSync(new URL('package.json', root), 'utf8'));
const read = name => fs.readFileSync(new URL(name, root), 'utf8').replace("'@version'", `'${version}'`);
const page = read('src/page.html').replace(/^\/\/ @include (\S+)\n/gm, (_, name) =>
  read(`src/${name}`)
    .replace(/^import [^;]*;\n/gm, '')
    .replace(/^export /gm, '')
    .replace(/'@file (\S+)'/g, (_, file) => `'${fs.readFileSync(new URL(`src/${file}`, root), 'base64')}'`),
);

new Function(`'use strict'; { ${/<script type="module">([\s\S]*)<\/script>/.exec(page)[1]}\n}`); // throws if the parts don't fit together, such as two using one name: two functions, too, in a strict block

if (process.argv.includes('--check')) {
  if (read('index.html') !== page) {
    console.error('index.html is out of date: run `npm run build`');
    process.exit(1);
  }
} else fs.writeFileSync(new URL('index.html', root), page);

if (process.argv.includes('--scratch')) {
  const swap = (text, from, to) => {
    if (!text.includes(from)) throw Error(`no "${from}" in the page`);
    return text.replace(from, to);
  };
  let scratch = swap(page, /const NAME = '[^']+/.exec(page)[0], `${/const NAME = '[^']+/.exec(page)[0]}-scratch`);
  scratch = swap(scratch, 'build();\nif (typeof', read('testlib/hooks.js') + 'build();\nif (typeof');
  fs.writeFileSync(
    new URL('scratch.html', root),
    scratch.replace(/(^|; |  )buildGlow\((?=[\d.)])/gm, "$1if (!location.hash.includes('flat')) buildGlow("),
  );
}
