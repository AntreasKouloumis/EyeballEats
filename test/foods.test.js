const test = require('node:test');
const assert = require('node:assert');
require('../foods.js');
const { LIST, QUADS } = globalThis.Foods;

test('every food has a full row', () => {
  for (const f of LIST) {
    assert.ok(f.id && f.name && QUADS.includes(f.quad), f.id);
    for (const key of ['kcal', 'p', 'c', 'f', 'serve']) assert.ok(Number.isFinite(f[key]) && f[key] >= 0, `${f.id} ${key}`);
    assert.ok(f.serve > 0 && f.p + f.c + f.f <= 100.5, `${f.id} fits into 100 g`);
  }
});
test('no id, name or spoken word is used twice', () => {
  assert.equal(new Set(LIST.map((f) => f.id)).size, LIST.length);
  const words = LIST.flatMap((f) => [f.name.toLowerCase(), ...f.say]), twice = words.filter((w, i) => words.indexOf(w) !== i);
  assert.deepEqual(twice, []);
});
test('the calories fit the protein, carbs and fat', () => {
  // Alcohol has calories of its own
  for (const f of LIST.filter((x) => !['beer', 'wine'].includes(x.id))) {
    const sum = 4 * f.p + 4 * f.c + 9 * f.f;
    assert.ok(Math.abs(sum - f.kcal) <= Math.max(12, f.kcal * .15), `${f.id}: ${f.kcal} against ${sum.toFixed(0)}`);
  }
});
