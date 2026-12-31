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
  L.tidy(s, at(400)); assert.deepEqual(s.items.map((x) => x.kind).sort(), ['bank', 'food', 'me']);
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

const eat = (s, d, h, m = 0, how = {}) => L.addMeal(s, at(d, h, m), { ...plate('chicken', 'rice', 'broccoli'), ...how });
const TRUE = L.content({ ...plate('chicken', 'rice', 'broccoli'), size: 'normal' }), off = (k, q = k) => ({ guess: { kcal: TRUE.kcal * (1 + k), p: TRUE.p * (1 + q) } });

test('a guess pays for how close it is, whatever is on the plate', () => {
  const pay = (k, q) => { const s = person(), m = eat(s, 2, 13, 0, off(k, q)); return L.eye(s).of.get(m.id).pay; };
  assert.equal(pay(.05), 10); assert.equal(pay(-.05), 10, 'too low is as good as too high'); assert.equal(pay(.15), 6); assert.equal(pay(.3), 2); assert.equal(pay(.5), 0); assert.equal(pay(.05, .3), 6);
  const s = person(), m = L.addMeal(s, at(2, 13), { ...plate('banana'), guess: { kcal: 107, p: 4 } }); assert.ok(L.eye(s).of.get(m.id).pOff <= .3, 'a few grams of protein are no big miss');
});
test('guesses within 20% in a row pay up to five times, and a miss starts again', () => {
  const s = person(), ids = [1, 2, 3, 4, 5, 6].map((d) => eat(s, d, 13, 0, off(.05)).id); assert.deepEqual(ids.map((id) => L.eye(s).of.get(id).times), [1, 2, 3, 4, 5, 5]);
  eat(s, 7, 13, 0, off(.6)); assert.equal(L.eye(s).run, 0); assert.equal(L.eye(s).bad, 1); const next = eat(s, 8, 13, 0, off(0)); assert.equal(L.eye(s).of.get(next.id).times, 1);
});
test('changing a meal later never changes what its guess paid, removing it does', () => {
  const s = person(), m = eat(s, 2, 13, 0, off(.5)); L.changeMeal(s, at(2, 14), m.id, { grams: 750 }); assert.equal(L.eye(s).sum, 0);
  const n = eat(s, 3, 13, 0, off(0)); assert.equal(L.eye(s).sum, 10); L.scrub(s, at(3, 14), n.id); assert.equal(L.eye(s).sum, 0);
});
test('ten good guesses in a row calibrate a food, then one tap is enough', () => {
  const s = person(); for (let d = 1; d <= 9; d++) eat(s, d, 13, 0, off(.1)); assert.equal(L.eye(s).known.size, 0); assert.equal(L.eye(s).streaks.get('rice'), 9);
  const m = eat(s, 10, 13, 0, off(.1)); assert.deepEqual([...L.eye(s).known].sort(), ['broccoli', 'chicken', 'rice']); assert.equal(L.eye(s).of.get(m.id).pay, 10 * 5 + 150);
  const n = eat(s, 11, 13); assert.deepEqual(n.guess, { known: true }); assert.equal(L.eye(s).of.get(n.id).pay, 3); assert.equal(L.addMeal(s, at(11, 19), plate('rice', 'pasta')).guess, null);
});
test('the stage follows the accuracy, one step at a time', () => {
  const s = person(); L.setFood(s, at(1), 'pasta', { usual: true }); for (let d = 1; d <= 4; d++) eat(s, d, 13, 0, off(.05)); assert.equal(L.eye(s).stage, 0, 'five plates first');
  for (let d = 5; d <= 7; d++) eat(s, d, 13, 0, off(.05)); assert.equal(L.eye(s).stage, 3); assert.ok(L.eye(s).accuracy > 94);
  eat(s, 8, 13, 0, off(.05)); assert.equal(L.eye(s).stage, 3, 'the implant needs every usual food calibrated');
  for (let d = 9; d <= 12; d++) eat(s, d, 13, 0, off(1)); assert.ok(L.eye(s).stage < 3, 'recalled');
});
test('on the market one check a week keeps the streak', () => {
  const s = person(); for (const id of ['chicken', 'rice', 'broccoli']) L.setFood(s, at(1), id, { usual: true });
  for (let d = 1; d <= 12; d++) eat(s, d, 13, 0, off(.05)); assert.equal(L.eye(s).stage, 4);
  const x = L.daily(s); assert.equal(x.of('2026-12-18').met, true); assert.equal(x.of('2026-12-19').met, false); assert.equal(x.of('2026-12-01').met, false);
});
test('the day is won when every usual meal is guessed or left out', () => {
  const s = person(), met = () => L.daily(s).of('2026-12-02').met; for (const h of [9, 13, 16]) eat(s, 2, h, 30, off(.1)); assert.equal(met(), false);
  L.skip(s, at(2, 21), 'Dinner', at(2, 19)); assert.equal(met(), true); assert.ok(Math.abs(L.daily(s).of('2026-12-02').v - .925) < .01);
  assert.equal(L.today(s, at(2, 23)).slots[3].state, 'none'); assert.equal(L.brief(s, at(2, 23)).slots[3].eaten, true);
  const t = person(); eat(t, 2, 9); assert.equal(L.daily(t).of('2026-12-02').v, 0, 'a meal without a guess is a blind spot');
});
test('meals from before the guesses keep their eyeballs, and a year later the pay is still there', () => {
  const s = person(); for (const d of [1, 2]) for (const h of [9, 13]) { const m = eat(s, d, h); delete m.guess; } s.items = [...s.items]; const old = L.eye(s).sum; assert.ok(old > 4);
  for (let d = 3; d <= 12; d++) eat(s, d, 13, 0, off(.1)); eat(s, 13, 13, 0, { ...off(0), weighed: true }); const sum = L.eye(s).sum, stage = L.eye(s).stage; assert.equal(L.tidy(s, at(13 + 366)), true);
  assert.equal(L.all(s, 'meal').length, 0); assert.equal(L.eye(s).sum, sum); assert.equal(L.eye(s).stage, stage); assert.equal(L.eye(s).known.size, 3); assert.equal(L.tidy(s, at(13 + 367)), false);
});
test('the achievements', () => {
  const s = person(); eat(s, 1, 13, 0, off(.01, .05)); assert.deepEqual(L.feats(s), { sight: true, bionic: false, protein: false, back: false });
  for (let d = 2; d <= 7; d++) eat(s, d, 13, 0, off(.3, .05)); assert.equal(L.feats(s).protein, true); eat(s, 15, 13, 0, off(.1)); assert.equal(L.feats(s).back, true);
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
