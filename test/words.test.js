// Every language says everything, and everything the game asks for is there to be said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = new URL('../src/', import.meta.url), read = name => fs.readFileSync(new URL(name, src), 'utf8');
const WORDS = new Function(`${read('words.js')}\nconst OWN = Object.fromEntries(Object.entries(WORDS).map(([l, w]) => [l, Object.keys(w)]));\n${read('shared/words.js')}\nreturn { WORDS, SHARED_WORDS, OWN };`)();
const forms = entry => typeof entry === 'string' ? [entry] : Object.values(entry);
const gaps = entry => [...new Set(forms(entry).flatMap(text => text.match(/\{[^}]+\}/g) ?? []))].sort().join(' ');

for (const [name, all] of [['the game', Object.fromEntries(Object.entries(WORDS.OWN).map(([l, keys]) => [l, Object.fromEntries(keys.map(k => [k, WORDS.WORDS[l][k]]))]))], ['every game', WORDS.SHARED_WORDS]]) {
  for (const lang of Object.keys(all)) test(`${lang} has all the words of ${name}, with the same gaps and keys`, () => {
    assert.deepEqual(Object.keys(all[lang]).sort(), Object.keys(all.en).sort());
    for (const [key, entry] of Object.entries(all[lang])) {
      assert.equal(gaps(entry), gaps(all.en[key]), `${lang} ${key}`);
      for (const text of forms(entry)) assert.ok(text.trim() === text && text.length, `${lang} ${key}`);
      if (typeof entry !== 'string') assert.ok(entry.one && entry.other, `${lang} ${key} needs one and other`);
    }
  });
}
test('every text the page asks for exists', () => {
  const files = ['page.html', ...fs.readdirSync(src).filter(f => f.endsWith('.js')), ...fs.readdirSync(new URL('shared/', src)).map(f => `shared/${f}`)], asked = new Set();
  for (const file of files) for (const [, a, b, c, d] of read(file).matchAll(/data-say="(\w+)"|(?<![\w$])say\('(\w+)'|(?<![\w$])say\([^'()]*\? '(\w+)' : '(\w+)'|fill\([^,]+, '(\w+)'/g)) for (const key of [a, b, c, d]) if (key) asked.add(key);
  assert.ok(asked.size > 20);
  assert.deepEqual([...asked].filter(key => !WORDS.WORDS.en[key]), []);
});
