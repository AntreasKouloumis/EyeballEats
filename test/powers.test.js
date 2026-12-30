const test = require('node:test');
const assert = require('node:assert');
require('../foods.js');
require('../logic.js');
require('../powers.js');
const P = globalThis.Powers, L = globalThis.Logic;
const plate = (...names) => names.map((name) => ({ name }));

test('every power word finds its own power', () => {
  for (const [id, [, , words]] of Object.entries(P.POWERS)) for (const w of words.split(', ')) if (w) assert.equal(P.of({ name: w }).id, id, w);
});
test('plurals and capitals do not matter', () => {
  const want = { Eggs: 'sight', Potatoes: 'burrow', Tomatoes: 'splash', Strawberries: 'volt', 'Sweet potatoes': 'burrow', Cherries: 'volt', 'Chicken breast': 'lift', Noodles: 'stretch', Olives: 'ward', Oats: 'stick', Peaches: 'volt', Radishes: 'burrow', Sandwiches: 'rise' };
  for (const [name, id] of Object.entries(want)) assert.equal(P.of({ name }).id, id, name);
});
test('two words beat one, and a word inside another word does not count', () => {
  const want = { 'Green beans': 'leaf', 'Peanut butter': 'shell', 'Ice cream': 'rush', 'Rice cakes': 'rise', Eggplant: 'splash', Pineapple: 'volt', 'Chicken curry': 'lift', 'Orange juice': 'volt' };
  for (const [name, id] of Object.entries(want)) assert.equal(P.of({ name }).id, id, name);
});
test('an unknown food takes the power of its corner', () => {
  const want = { protein: 'flex', carbs: 'pack', plants: 'leaf', extras: 'goo' };
  for (const [kind, id] of Object.entries(want)) assert.equal(P.of({ name: 'Zorblax', kind }).id, id);
  assert.equal(P.of({ name: 'Zorblax' }).id, 'goo');
});
test('reactions need known powers, and no two need the same', () => {
  for (const r of P.REACTIONS) for (const id of r.needs) assert.ok(P.POWERS[id], `${r.name}: ${id}`);
  assert.equal(new Set(P.REACTIONS.map((r) => r.id)).size, P.REACTIONS.length);
  assert.equal(new Set(P.REACTIONS.map((r) => r.name)).size, P.REACTIONS.length);
});
test('every listed reaction can happen', () => {
  const food = (id) => ({ name: P.POWERS[id][2].split(', ')[0] });
  for (const r of P.REACTIONS) assert.equal(P.react(r.needs.map(food)).id, r.id, r.name);
});
test('the rarest reaction wins, and three foods beat two', () => {
  assert.equal(P.react(plate('chicken', 'rice')).name, 'The Flock');
  assert.equal(P.react(plate('chicken', 'rice', 'broccoli')).name, 'The Personal Trainer');
  assert.equal(P.react(plate('burger', 'bun', 'cheese')).name, 'The Cheeseburger Awakens');
});
test('the order of the foods does not matter', () => {
  assert.deepEqual(P.react(plate('rice', 'broccoli', 'chicken')), P.react(plate('broccoli', 'chicken', 'rice')));
});
test('one food is a pure sample, and nothing is nothing', () => {
  assert.equal(P.react(plate('steak')).tier, 0);
  assert.equal(P.react(plate('steak')).listed, false);
  assert.equal(P.react([]), null);
});
test('unlisted foods still react', () => {
  const r = P.react(plate('beer', 'mushrooms'));
  assert.equal(r.listed, false); assert.equal(r.tier, 1); assert.equal(r.needs.length, 2);
});
test('the lab book comes from the meals alone, in any order', () => {
  const meals = [{ at: 30, foods: plate('chicken', 'rice') }, { at: 10, foods: plate('chicken', 'rice') }, { at: 20, foods: plate('steak') }];
  const flock = P.book(meals).find((r) => r.name === 'The Flock');
  assert.deepEqual([flock.first, flock.times], [10, 2]);
  assert.deepEqual(P.book(meals), P.book([...meals].reverse()));
  assert.equal(P.book(meals).filter((r) => r.times).length, 1);
  assert.equal(P.book([{ at: 1, plate: plate('fish', 'lemon') }], (m) => m.plate).find((r) => r.times).name, 'Electric Eel');
});
test('each food of the table has the power that fits it', () => {
  const want = {
    lift: 'chicken chickenleg turkey', sight: 'eggs', horn: 'beef steak mince pork lamb sausage bacon ham salami burger gyros', gill: 'salmon tuna whitefish shrimp squid sushi',
    bone: 'yoghurt skyr cottage shake cheese feta halloumi milk', jet: 'tofu lentils beans chickpeas peas hummus', clone: 'rice quinoa corn', stretch: 'pasta lasagne', rise: 'bread pita pizza sandwich ricecakes pancakes',
    burrow: 'potatoes fries sweetpotato carrots crisps', stick: 'oats cereal muesli', leaf: 'broccoli salad greeksalad spinach greenbeans cauliflower vegetables', splash: 'soup tomato cucumber peppers courgette melon ketchup sauce',
    volt: 'apple orange pear grapes berries peach kiwi pineapple fruit juice', slip: 'banana oil butter avocado mayo', shell: 'nuts peanutbutter tahini', rush: 'bar dates honey sugar chocolate cookies cake icecream', hyper: 'latte cola',
    ward: 'onion olives tzatziki', spore: 'mushrooms', chorus: 'beer wine', goo: 'else',
  };
  const list = globalThis.Foods.LIST, got = Object.fromEntries(list.map((f) => [f.id, P.of({ name: f.name, kind: f.quad }).id])), all = Object.entries(want).flatMap(([id, foods]) => foods.split(' ').map((f) => [f, id]));
  assert.equal(list.length, 104); assert.equal(all.length, 104); assert.deepEqual(got, Object.fromEntries(all));
});
test('a reaction leaves the meal, its score and the state alone', () => {
  const s = L.freshState(), now = new Date(2026, 11, 25, 13).getTime(); L.setMe(s, now, { weight: 75, height: 180, born: 1990 });
  const m = L.addMeal(s, now, L.plate(['chicken', 'rice', 'broccoli'].map((id) => globalThis.Foods.LIST.find((f) => f.id === id)))), before = JSON.stringify([s, L.score(m), L.today(s, now)]);
  const foods = (x) => x.parts.map((p) => ({ name: p.name, kind: p.quad, share: p.share }));
  assert.equal(P.react(foods(m)).name, 'The Personal Trainer'); assert.equal(P.book([m], foods).filter((r) => r.times).length, 1);
  assert.equal(JSON.stringify([s, L.score(m), L.today(s, now)]), before);
});
test('there are no long dashes in the texts', () => { assert.ok(!/[\u2013\u2014]/.test(JSON.stringify([P.POWERS, P.REACTIONS]))); });
