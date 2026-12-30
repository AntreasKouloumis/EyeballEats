const test = require('node:test');
const assert = require('node:assert');
require('../foods.js');
require('../logic.js');
require('../speech.js');
const LIST = globalThis.Foods.LIST, now = new Date(2026, 11, 23, 14, 30).getTime();
const hear = (said, foods = LIST) => { const x = globalThis.Speech.parse(said, foods, now); return { ...x, ids: x.foods.map((f) => f.id) }; };
const clock = (t) => { const d = new Date(t); return `${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };

test('three words are three foods', () => {
  for (const said of ['chicken, rice, broccoli', 'Chicken rice broccoli', 'I had some grilled chicken with rice and a bit of steamed broccoli for lunch.']) {
    const x = hear(said); assert.deepEqual(x.ids, ['chicken', 'rice', 'broccoli'], said); assert.deepEqual(x.unknown, []); assert.deepEqual(x.shares, {});
  }
});
test('every name and every other word finds its own food', () => {
  for (const f of LIST) for (const word of [f.name, ...f.say]) assert.deepEqual(hear(word).ids, [f.id], word);
});
test('shares work in front of the food and behind it', () => {
  const want = { chicken: 30, rice: 50, else: 20 };
  for (const said of ['30% chicken, 50% rice, 20% something else', '30 percent chicken 50 per cent rice 20 percent something else', 'chicken 30% rice 50% something else 20%', 'thirty percent chicken, fifty percent rice and twenty percent something else']) assert.deepEqual(hear(said).shares, want, said);
  assert.deepEqual(hear('thirty five percent rice and chicken').shares, { rice: 35 });
});
test('the longest name wins', () => {
  assert.deepEqual(hear('greek salad, peanut butter and rice cakes').ids, ['greeksalad', 'peanutbutter', 'ricecakes']);
  assert.deepEqual(hear('roast beef and sweet potatoes').ids, ['beef', 'sweetpotato']);
});
test('one, many and small slips of the dictation', () => {
  assert.deepEqual(hear('two eggs, tomatoes, strawberries and brocoli').ids, ['eggs', 'tomato', 'berries', 'broccoli']);
  assert.deepEqual(hear('price').ids, []);
});
test('what it does not know is handed back', () => {
  const x = hear('chicken with dragon fruit jelly and rice');
  assert.deepEqual(x.ids.filter((id) => id !== 'fruit'), ['chicken', 'rice']); assert.ok(x.unknown.length);
  assert.deepEqual(hear('trahana'), { foods: [], ids: [], shares: {}, size: null, ate: null, walks: [], unknown: ['trahana'] });
  assert.deepEqual(hear('trahana', [...LIST, { id: 'mine', name: 'Trahana' }]).ids, ['mine']);
});
test('size, and starting over', () => {
  assert.equal(hear('a big plate of pasta').size, 'big'); assert.equal(hear('small salad').size, 'small'); assert.equal(hear('pasta').size, null);
  assert.deepEqual(hear('pasta, no wait, rice').ids, ['rice']);
});
test('the time is always in the past', () => {
  const when = (said) => clock(hear(said).ate);
  assert.equal(when('rice at one'), '23 13:00'); assert.equal(when('rice at 1:15 pm'), '23 13:15');
  assert.equal(when('rice at 9'), '23 9:00'); assert.equal(when('rice at 20:30'), '22 20:30'); assert.equal(when('rice at 12'), '23 12:00');
  assert.equal(when('rice an hour ago'), '23 13:30'); assert.equal(when('rice half an hour ago'), '23 14:00'); assert.equal(when('rice 20 minutes ago'), '23 14:10');
  assert.equal(hear('rice').ate, null); assert.equal(hear('rice at 99').ate, null);
});
test('walks', () => {
  for (const [said, min] of [['I walked for 30 minutes', 30], ['went for a 45 minute walk', 45], ['walked half an hour', 30], ['walked an hour and a half', 90], ['walk for two hours', 120], ['I went for a walk for twenty minutes', 20]]) {
    const x = hear(said); assert.deepEqual(x.walks, [min], said); assert.deepEqual([x.ids, x.unknown], [[], []], said);
  }
  const x = hear('chicken and rice, then I walked for 20 minutes'); assert.deepEqual([x.ids, x.walks], [['chicken', 'rice'], [20]]);
});
