const test = require('node:test');
const assert = require('node:assert');
require('../foods.js');
require('../logic.js');
const L = globalThis.Logic;
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();
const both = (a, b) => { const x = L.merge(a, b), y = L.merge(b, a); assert.ok(L.same(x, y), 'the order does not matter'); assert.ok(L.same(L.merge(x, a), x)); return x; };
const rice = L.plate(globalThis.Foods.LIST.filter((f) => f.id === 'rice'));
const pair = () => { const a = L.freshState(), m = L.addMeal(a, at(23), rice); return [a, structuredClone(a), m.id]; };

test('meals from both sides are kept', () => {
  const a = L.freshState(), b = L.freshState();
  L.addMeal(a, at(23), rice); L.addMeal(b, at(23), rice);
  assert.equal(L.all(both(a, b), 'meal').length, 2);
});
test('the newer change wins, and a removed meal stays away', () => {
  const [a, b, id] = pair();
  L.changeMeal(a, at(23, 10), id, { size: 'big' }); L.changeMeal(b, at(23, 11), id, { size: 'small' });
  assert.equal(L.find(both(a, b), id).size, 'small');
  L.scrub(a, at(23, 12), id);
  assert.equal(L.find(both(a, b), id), undefined);
});
test('two changes in the same millisecond end the same on both sides', () => {
  const [a, b, id] = pair();
  L.changeMeal(a, at(23, 10), id, { size: 'big' }); L.changeMeal(b, at(23, 10), id, { size: 'small' });
  both(a, b);
});
test('an undo leaves later changes of the other side alone', () => {
  const [a, b, id] = pair(), before = structuredClone(a);
  L.scrub(a, at(23, 10), id);
  const step = L.undoOf(before, a), c = both(a, b), other = L.addMeal(c, at(23, 11), rice);
  L.undo(c, at(23, 11), step);
  assert.deepEqual(L.all(both(c, a), 'meal').map((m) => m.id).sort(), [id, other.id].sort());
});
test('only what is missing travels', () => {
  const [a, b] = pair();
  assert.equal(L.missing(a, b, true), null);
  const m = L.addMeal(a, at(23), rice);
  assert.deepEqual(L.missing(a, b, true).items.map((x) => x.id), [m.id]);
  assert.equal(L.missing(a, b, false), null);
});
test('an older version keeps items it does not know, and both fall silent', () => {
  const [a, b] = pair();
  a.later = 'a field of a newer version'; L.put(a, at(23, 10), { id: 'x', kind: 'scale', kg: 75 });
  const c = both(a, b);
  assert.equal(L.find(c, 'x').kg, 75);
  assert.equal(L.missing(c, a, true), null);
});
