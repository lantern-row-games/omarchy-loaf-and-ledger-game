// Puts one statement on each line, with Prettier, and proves that the program is still the same: the syntax trees before and after
// must be equal. A file that fails the proof is left as it was. `npm run tidy` runs it on everything, through tidy.sh.
//   node scripts/tidy.mjs <folder with Prettier and Acorn installed> <file.js>...
//   CHECK=1 changes nothing, and fails if a file isn't tidy
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [deps, ...files] = process.argv.slice(2);
const load = file => import(pathToFileURL(path.resolve(deps, 'node_modules', file)));
const prettier = await load('prettier/index.mjs');
const acorn = await load('acorn/dist/acorn.mjs');

const STYLE = { parser: 'babel', printWidth: 140, singleQuote: true, arrowParens: 'avoid', trailingComma: 'all', quoteProps: 'preserve' };
const parse = (text, more) => acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module', ...more });

// "Stryker disable next-line" holds for one line only. That line may become several, so it turns into a pair of comments around them.
function pairs(text) {
  const out = [];
  let open = [];
  for (const line of text.split('\n')) {
    const found = /^(\s*)\/\/ Stryker disable next-line ([^:]+)(:.*)?$/.exec(line);
    if (found) {
      const [, space, what, why = ''] = found;
      out.push(`${space}// Stryker disable ${what}${why}`);
      open.push(`${space}// Stryker restore ${what}`);
    } else {
      out.push(line, ...open);
      open = [];
    }
  }
  return out.join('\n');
}

// Stryker reads these comments only in front of a statement. At the end of a block a "restore" would be lost, and the exception
// would silently go on: so it moves to the next statement.
function restores(text) {
  const lines = text.split('\n');
  const closes = line => /^\s*([\])}][\])},;]*|(\} )?else \{|\} finally \{|)$/.test(line);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!/^\s*\/\/ Stryker restore (?!all)/.test(lines[i])) continue;
    let next = i + 1;
    while (next < lines.length && closes(lines[next])) next++;
    if (next === i + 1) continue;
    if (next < lines.length) lines.splice(next, 0, /^\s*/.exec(lines[next])[0] + lines[i].trim());
    lines.splice(i, 1);
  }
  return lines.join('\n');
}

// `const a = 1, b = 2;` becomes two statements, except in the head of a `for`.
function split(text) {
  const tokens = [];
  const cuts = [];
  const visit = (node, parent) => {
    if (Array.isArray(node)) {
      for (const n of node) visit(n, parent);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const inHead = parent?.type.startsWith('For') && parent.body !== node;
    if (node.type === 'VariableDeclaration' && !inHead) {
      const word = `${parent?.type === 'ExportNamedDeclaration' ? 'export ' : ''}${node.kind} `;
      node.declarations.slice(1).forEach((next, i) => {
        const comma = tokens.find(t => t.type.label === ',' && t.start >= node.declarations[i].end && t.end <= next.start);
        cuts.push({ at: comma.start, word });
      });
    }
    for (const key in node) visit(node[key], node.type ? node : parent);
  };
  visit(parse(text, { onToken: tokens }), null);
  cuts.sort((a, b) => b.at - a.at);
  for (const { at, word } of cuts) text = `${text.slice(0, at)};\n${word}${text.slice(at + 1)}`;
  return text;
}

// Air between the parts of a file.
const spread = text => text.replace(/^(\}|\};|\}\);|\]\);)\n(?=[^\s})\]])/gm, '$1\n\n');

// The program as text, without what tidying may change: positions, spelling of numbers, joined declarations, and the brackets
// in a && (b && c), which is the same as a && b && c whatever a, b and c do.
function meaning(text, onComment) {
  const plain = node => {
    if (Array.isArray(node)) return node.flatMap(n => apart(n).map(plain));
    if (node instanceof RegExp || typeof node === 'bigint') return String(node);
    if (!node || typeof node !== 'object') return node;
    if (node.type === 'LogicalExpression') return { operator: node.operator, parts: chain(node, node.operator).map(plain) };
    return Object.fromEntries(
      Object.entries(node)
        .filter(([key]) => !['start', 'end', 'raw'].includes(key))
        .map(([key, value]) => [key, plain(value)]),
    );
  };
  const chain = (node, operator) =>
    node.type === 'LogicalExpression' && node.operator === operator
      ? [...chain(node.left, operator), ...chain(node.right, operator)]
      : [node];
  const apart = node => {
    if (node?.type === 'VariableDeclaration') return node.declarations.map(d => ({ ...node, declarations: d }));
    if (node?.type === 'ExportNamedDeclaration' && node.declaration?.type === 'VariableDeclaration')
      return node.declaration.declarations.map(d => ({ ...node, declaration: { ...node.declaration, declarations: d } }));
    return [node];
  };
  return JSON.stringify(plain(parse(text, { onComment })));
}

const said = comments =>
  comments
    .map(c => c.value.trim().replace('Stryker disable next-line', 'Stryker disable'))
    .filter(c => !/^Stryker restore (?!all)/.test(c))
    .join('\n');

async function tidy(text) {
  const once = async before => restores(spread(await prettier.format(split(pairs(before)), STYLE)));
  const now = await once(await once(text)); // a comment that moved may need its place tidied
  const before = [];
  const after = [];
  if (meaning(text, before) !== meaning(now, after)) throw Error('the program would change');
  if (said(before) !== said(after)) throw Error('a comment would be lost');
  return now;
}

let bad = 0;
for (const file of files) {
  const was = fs.readFileSync(file, 'utf8');
  // A browser script is one function, not a program: it goes through in brackets, and comes out without them.
  const isFunction = path.basename(path.dirname(path.resolve(file))) === 'test-browser';
  try {
    let now = await tidy(isFunction ? `(${was.trim().replace(/;$/, '')});` : was);
    if (isFunction) {
      now = `${now.trim().replace(/;$/, '')}\n`;
      if (acorn.parseExpressionAt(now, 0, { ecmaVersion: 'latest' }).end !== now.trimEnd().length)
        throw Error('it must stay a plain function');
    }
    if (now === was) continue;
    console.log(process.env.CHECK ? `${file} isn't tidy: run \`npm run tidy\`` : `${file} tidied`);
    if (process.env.CHECK) bad++;
    else fs.writeFileSync(file, now);
  } catch (error) {
    bad++;
    console.error(`${file} left as it was: ${error.message.split('\n')[0]}`);
  }
}

process.exit(bad ? 1 : 0);
