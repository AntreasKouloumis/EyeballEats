const test = require('node:test');
const assert = require('node:assert');
require('../foods.js');
require('../powers.js');
require('../logic.js');
const L = globalThis.Logic;
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();
const near = (a, b, by) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
const food = (...ids) => ids.map((id) => globalThis.Foods.LIST.find((f) => f.id === id));
const plate = (...ids) => L.plate(food(...ids));
// Made up: 75 kg, 180 cm, 30 years old
const person = () => { const s = L.freshState(); L.setMe(s, at(1), { weight: 75, height: 180, born: 1996, sex: 'm' }); return s; };
const shares = (x) => x.parts.map((p) => p.share);

test('30% chicken, 50% rice and 20% broccoli on a normal plate', () => {
  const x = L.plate(food('chicken', 'rice', 'broccoli'), { chicken: 30, rice: 50, broccoli: 20 });
  assert.equal(x.grams, 500);
  const c = L.content({ ...x, size: 'normal' });
  near(c.kcal, 610, 5); near(c.p, 56, 1);
});
test('without shares, normal portions decide', () => {
  assert.deepEqual(shares(plate('chicken', 'rice', 'broccoli')), [30, 50, 20]);
  assert.equal(plate('banana').grams, 120);
  assert.equal(plate('chicken', 'rice', 'potatoes', 'salad').grams, 500, 'a plate has a limit');
  const x = plate('chicken', 'rice', 'oil'); assert.ok(x.parts[2].share <= 3, 'a spoon of oil is no third of a plate');
});
test('shares always add up to 100', () => {
  const sum = (x) => shares(x).reduce((a, b) => a + b, 0);
  for (const said of [{}, { chicken: 30 }, { chicken: 99 }, { chicken: 20, rice: 20, oil: 20 }, { chicken: 90, rice: 90 }, { chicken: 90, rice: 90, oil: 90 }]) {
    const x = L.plate(food('chicken', 'rice', 'oil'), said); assert.equal(sum(x), 100); assert.ok(shares(x).every((n) => n >= 1));
  }
  assert.equal(sum(L.plate(globalThis.Foods.LIST)), 100);
  assert.deepEqual(L.plate([]), { grams: 0, parts: [] });
});
test('pulling a border moves two foods and never loses one', () => {
  const { parts } = plate('chicken', 'rice', 'broccoli'), s = (x) => x.map((p) => p.share);
  assert.deepEqual(s(L.pull(parts, 0, 10)), [40, 40, 20]);
  assert.deepEqual(s(L.pull(parts, 0, 500)), [79, 1, 20]);
  assert.deepEqual(s(L.pull(parts, 2, -500)), [49, 50, 1]);
  assert.deepEqual(s(L.pull(plate('rice').parts, 0, 9)), [100]);
});
test('foods come onto the plate and leave it one by one', () => {
  const [chicken, rice, broccoli] = food('chicken', 'rice', 'broccoli'), empty = { grams: 0, parts: [] };
  const x = [chicken, rice, broccoli].reduce(L.withFood, empty);
  assert.deepEqual(x, plate('chicken', 'rice', 'broccoli'));
  assert.equal(L.withFood(x, rice).parts.length, 3, 'nothing lies there twice');
  const less = L.without(x, 'broccoli'); assert.equal(less.grams, 400); assert.equal(shares(less)[0] + shares(less)[1], 100);
  assert.deepEqual(L.without(L.without(less, 'rice'), 'chicken'), empty);
});
test('maintenance needs the whole person', () => {
  assert.equal(L.maintenance(L.freshState(), at(1)), null);
  near(L.maintenance(person(), at(1)), (750 + 1125 - 150 + 5) * 1.4, .01);
  assert.equal(L.proteinGoal(person()), 120);
});
test('a meal belongs to the nearest usual meal that is free', () => {
  const s = person(), lunch = L.addMeal(s, at(23, 13, 20), { ...plate('rice') });
  assert.equal(lunch.plan.name, 'Lunch');
  assert.equal(L.addMeal(s, at(23, 13, 40), { ...plate('banana') }).plan.name, 'Extra', 'lunch is taken, the snack is too far away');
  assert.equal(L.changeMeal(s, at(23, 14), lunch.id, { ate: at(23, 9) }).plan.name, 'Breakfast');
  assert.equal(L.addMeal(s, at(24, 13), { ...plate('rice') }).plan.name, 'Lunch', 'the next day starts empty');
});
test('the score rewards the usual', () => {
  const s = person(), kcal = L.maintenance(s, at(23)) * .35, m = (grams, h = 13) => L.score({ kind: 'meal', ate: at(23, h), size: 'normal', grams, parts: plate('chicken', 'rice', 'broccoli').parts, plan: { name: 'Lunch', time: 780, kcal, p: 42 } });
  const usual = kcal / 1.216;
  assert.equal(m(usual).total, 100);
  assert.equal(m(usual, 16).time, 0);
  near(m(usual * .6).amount, m(usual * 1.4).amount, 1);
  // Below the usual, less food never scores more
  let last = -1; for (let g = 0; g <= usual; g += 10) { const { total } = m(g); assert.ok(total >= last); last = total; }
  assert.equal(L.score({ parts: [], grams: 0 }), null);
});
test('a half hour walk is 3,000 steps and about 98 calories more', () => {
  const x = L.walked(person(), 30); assert.equal(x.steps, 3000); near(x.kcal, 98.4, .1);
});
test('the day answers times, amounts, protein and calories', () => {
  const s = person();
  L.addMeal(s, at(23, 9), plate('eggs', 'bread')); L.addWalk(s, at(23, 10), 30);
  const x = L.today(s, at(23, 14));
  assert.deepEqual(x.slots.map((q) => q.state), ['eaten', 'due', 'later', 'later']);
  assert.equal(x.over, false, 'the day is not judged at noon');
  near(x.target, L.maintenance(s, at(23)) + 98.4, .1);
  const night = L.today(s, at(23, 23));
  assert.deepEqual(night.slots.map((q) => q.state), ['eaten', 'missed', 'missed', 'missed']);
  assert.ok(night.over); assert.equal(night.balance.side, 'under');
  assert.equal(L.today(L.freshState(), at(23)).balance, null);
});
test('within a tenth of the target counts as on target', () => {
  assert.equal(L.balance(2200, 2400).text, 'on target');
  assert.equal(L.balance(2090, 2400).text, 'about 300 under');
  assert.equal(L.balance(3620, 2400).text, 'about 1,200 over');
});
test('usual meals come back, the one of this time of day first', () => {
  const s = person();
  for (const d of [20, 21, 22]) { L.addMeal(s, at(d, 9), plate('oats', 'banana')); L.addMeal(s, at(d, 13), plate('chicken', 'rice')); }
  const names = (h) => L.usualMeals(s, at(23, h)).map((m) => m.parts[0].food);
  assert.deepEqual(names(9), ['oats', 'chicken']); assert.deepEqual(names(13), ['chicken', 'oats']);
  const m = L.again(s, at(23, 13), L.usualMeals(s, at(23, 13))[0].id);
  assert.equal(m.ate, at(23, 13)); assert.equal(L.meals(s, '2026-12-23').length, 1);
});
test('foods can be changed and added, and old meals keep their numbers', () => {
  const s = person(), m = L.addMeal(s, at(23, 13), plate('rice')), get = (id) => L.foods(s).find((f) => f.id === id);
  L.setFood(s, at(23, 14), 'rice', { serve: 180, kcal: 999, usual: true }); L.setFood(s, at(23, 15), 'rice', { serve: 200 });
  assert.deepEqual([get('rice').serve, get('rice').kcal, get('rice').name], [200, 999, 'Rice']);
  near(L.content(L.find(s, m.id)).kcal, 325, .1);
  const own = L.addFood(s, at(23, 16), { name: 'Trahana', quad: 'carbs', kcal: 90, p: 4, c: 14, f: 2, serve: 300 });
  L.setFood(s, at(23, 17), own.id, { serve: 320 });
  assert.equal(get(own.id).serve, 320);
  assert.deepEqual(L.usualFoods(s).map((f) => f.name), ['Rice', 'Trahana']);
});
test('undo brings back what was there', () => {
  const s = person(), a = L.addMeal(s, at(23), plate('rice')), before = structuredClone(s);
  L.scrub(s, at(23, 10), a.id); const b = L.addMeal(s, at(23, 10), plate('pasta'));
  L.undo(s, at(23, 11), L.undoOf(before, s));
  assert.ok(L.find(s, a.id)); assert.equal(L.find(s, b.id), undefined);
});
test('old marks and old meals are forgotten, the person and the foods are not', () => {
  const s = person(), m = L.addMeal(s, at(1), plate('rice')); L.addMeal(s, at(2), plate('rice')); L.addFood(s, at(1), { name: 'x' }); L.scrub(s, at(1), m.id);
  assert.equal(L.tidy(s, at(20)), false); assert.equal(L.tidy(s, at(40)), true); assert.equal(s.items.length, 3);
  L.tidy(s, at(400)); assert.deepEqual(s.items.map((x) => x.kind).sort(), ['food', 'me']);
});
test('damaged storage gives an empty start', () => {
  for (const text of [null, '', '{', '{"items":3}', '[]']) assert.deepEqual(L.revive(text), L.freshState());
  const s = person(); assert.ok(L.same(L.revive(JSON.stringify(s)), s));
});
test('the bubble hears about protein and usual meals', () => {
  const s = person(); L.addMeal(s, at(23, 13), plate('chicken'));
  const b = L.brief(s, at(23, 14));
  assert.deepEqual([b.day, b.protein, b.goal], ['2026-12-23', 47, 120]);
  assert.deepEqual(b.slots.map((q) => q.eaten), [false, true, false, false]);
  assert.equal(L.brief(L.freshState(), at(23)).goal, null);
});

test('a meal counts as eaten before the body data is known, and gets no score', () => {
  const s = L.freshState(), now = new Date(2026, 11, 23, 13, 5).getTime(); L.setMe(s, now, {});
  const m = L.addMeal(s, now, L.plate([L.foods(s)[0]]));
  assert.equal(m.plan.name, 'Lunch'); assert.equal(L.score(m), null);
  assert.deepEqual(L.brief(s, now).slots.filter((q) => q.eaten).map((q) => q.name), ['Lunch']);
});

// Three days of the four usual meals. Luck is taken out, so the sums stay readable.
const eat = (s, d, h, m = 0) => L.addMeal(s, at(d, h, m), plate('chicken', 'rice', 'broccoli'));
const plain = (s, id, x) => { const { eyes, luck, full } = x.of.get(id); return (eyes - (full ? 10 : 0)) / luck; };
test('usual meals in a row raise the pay up to five times, and a missed one starts again', () => {
  const s = person(), ids = []; for (const d of [2, 3]) for (const h of [9, 13, 16, 19]) ids.push(eat(s, d, h, 30).id);
  let x = L.pay(s, at(3, 20)); assert.deepEqual(ids.map((id) => x.of.get(id).times), [1, 2, 3, 4, 5, 5, 5, 5]); assert.equal(x.run, 8);
  assert.deepEqual(ids.map((id) => x.of.get(id).full), [false, false, false, true, false, false, false, true]);
  for (const id of ids) { const k = plain(s, id, x) / x.of.get(id).times; assert.ok(k >= 1 && k <= 5 && Number.isInteger(k)); }
  assert.equal(x.sum, [...x.of.values()].reduce((n, y) => n + y.eyes, 0));
  L.scrub(s, at(3, 21), ids[5]); x = L.pay(s, at(3, 21)); assert.equal(x.of.get(ids[6]).times, 1); assert.equal(x.of.get(ids[7]).full, false);
  assert.equal(L.pay(s, at(4, 9)).run, 2); assert.equal(L.pay(s, at(4, 20)).run, 0); assert.equal(L.pay(s, at(6, 8)).run, 0);
});
test('an extra meal earns nothing and does not end the row', () => {
  const s = person(); eat(s, 2, 9); const extra = eat(s, 2, 9, 30), lunch = eat(s, 2, 13), x = L.pay(s, at(2, 14));
  assert.equal(extra.plan.name, 'Extra'); assert.equal(x.of.has(extra.id), false); assert.equal(x.of.get(lunch.id).times, 2);
});
test('luck is the same on both devices, and rare', () => {
  const n = { 1: 0, 2: 0, 5: 0 }; for (let i = 0; i < 20000; i++) n[L.luckOf(`m${i.toString(36)}-x`)]++;
  near(n[2] / 20000, .125, .015); near(n[5] / 20000, .025, .008);
});
test('the rack judges past days in full and today only so far', () => {
  const s = person(); for (const h of [9, 13]) { eat(s, 2, h); eat(s, 3, h); }
  const c = L.chart(s, at(3, 14), 28); assert.equal(c.length, 28); assert.equal(c[0].day, '2026-12-03'); assert.equal(c[2].score, null);
  near(c[0].score, c[1].score * 2, 1); assert.equal(L.chart(s, at(3, 14), 28, 1)[0].day, '2026-11-05'); assert.deepEqual([100, 95, 94, 80, 79, 60, 59, 40, 39, 0].map(L.verdict), ['It lives!', 'It lives!', 'Stable', 'Stable', 'Fizzing', 'Fizzing', 'Leaking', 'Leaking', 'Evacuate!', 'Evacuate!']);
});
