// The mad chemist's side of a meal: every food has a power, and foods that meet in the flask react. No screen code.
// A reaction is decoration. It never changes the score, the calories or the day, so nothing here rewards eating more or less.
// Nothing is stored either: the lab book is worked out from the meals, so the PC and the phone always agree on it.
(function (root) {
  const POWERS = {
    lift: ['Liftoff', 'Flaps when nobody is looking.', 'chicken, turkey, duck, goose, poultry, nuggets, schnitzel'],
    sight: ['Second Sight', 'The yolk blinked first.', 'egg, omelette, omelet, frittata'],
    horn: ['Stampede', 'Charges at red things. Mostly ketchup.', 'beef, steak, burger, mince, minced meat, meatball, lamb, pork, ham, bacon, sausage, salami, gyros, souvlaki, kebab, veal'],
    gill: ['Gills', 'Breathes underwater. Smells like it too.', 'fish, tuna, salmon, cod, shrimp, prawn, sardine, mackerel, herring, squid, calamari, octopus, mussel, sushi, trout, sea bass'],
    bone: ['Bone Armour', 'Your skeleton just got a skeleton.', 'milk, yoghurt, yogurt, skyr, quark, cheese, feta, halloumi, mozzarella, cottage cheese, cream cheese, kefir, whey, protein shake, protein powder, shake'],
    jet: ['Jet Propulsion', 'Do not stand behind it.', 'bean, lentil, chickpea, hummus, falafel, tofu, tempeh, edamame, pea'],
    clone: ['Multiply', 'There was one grain. Look away. Now there are nine hundred.', 'rice, couscous, quinoa, bulgur, barley, risotto, corn, sweetcorn, popcorn'],
    stretch: ['Elastic Limbs', 'Reaches the top shelf from the sofa.', 'pasta, spaghetti, macaroni, noodle, lasagna, lasagne, ramen, gnocchi, penne'],
    rise: ['Inflate', 'Leave it somewhere warm and it doubles.', 'bread, toast, pita, wrap, tortilla, bun, bagel, baguette, croissant, pizza, sandwich, cracker, rice cake, pancake'],
    burrow: ['Burrow', 'It already has eyes. Nobody asked why.', 'potato, sweet potato, fries, chips, crisps, mash, carrot, beetroot, parsnip, turnip, radish'],
    stick: ['Superglue', 'Holds until lunch. Then it holds the bowl.', 'oat, oatmeal, porridge, granola, muesli, cereal, cornflakes'],
    leaf: ['Photosynthesis', 'Runs on sunlight and smugness.', 'broccoli, spinach, salad, lettuce, kale, cabbage, green bean, cauliflower, asparagus, rocket, sprout, brussels sprout, celery, leek, mixed vegetables'],
    splash: ['Splash Damage', 'Aims for the white shirt.', 'tomato, cucumber, watermelon, melon, pepper, bell pepper, courgette, zucchini, aubergine, eggplant, soup, tomato sauce, sauce, gravy, ketchup'],
    volt: ['Voltage', 'One lemon can run a clock. Imagine a bowl.', 'fruit, apple, orange, lemon, lime, mandarin, grapefruit, berry, strawberry, blueberry, raspberry, grape, kiwi, pineapple, mango, peach, pear, plum, cherry, orange juice, apple juice, juice, smoothie'],
    slip: ['Zero Friction', 'Stops for nothing. Not even the wall.', 'banana, olive oil, oil, butter, margarine, avocado, guacamole, mayo, mayonnaise, dressing, cream'],
    shell: ['Hard Shell', 'Never cracks under questioning.', 'nut, almond, walnut, cashew, peanut, pistachio, hazelnut, peanut butter, almond butter, seed, chia, tahini'],
    rush: ['Time Skip', 'You blink and it is Tuesday.', 'chocolate, cake, cookie, biscuit, ice cream, candy, sweets, honey, jam, sugar, muffin, donut, doughnut, brownie, dessert, pastry, waffle, protein bar, syrup, dates'],
    hyper: ['Hyperspeed', 'Can hear colours. Is answering emails.', 'coffee, espresso, cappuccino, latte, iced coffee, frappe, tea, green tea, matcha, cola, coke, soda, lemonade, soft drink, energy drink'],
    ward: ['Force Field', 'Nobody comes within two metres.', 'garlic, onion, tzatziki, garlic sauce, pickle, olive, spring onion'],
    dragon: ['Dragon Breath', 'Lights candles from across the room.', 'chili, chilli, curry, hot sauce, sriracha, mustard, kimchi, jalapeno, salsa, ginger'],
    spore: ['Spores', 'It is in the walls now. It likes you.', 'mushroom, truffle'],
    chorus: ['Karaoke', 'Knows all the words. Does not.', 'beer, wine, cocktail, cider'],
    // What a food gets when no word fits, by its corner on the plate
    flex: ['Muscle', 'Flexes in the fridge.', ''],
    pack: ['Battery Pack', 'Charges you. No cable.', ''],
    goo: ['Mystery Goo', 'The label fell off. Into it.', ''],
  };
  const CORNER = { protein: 'flex', carbs: 'pack', plants: 'leaf', extras: 'goo' };

  // Which powers meet, how rare it is (1 fizz, 2 rare, 3 mythic), the name and what the chemist writes down.
  const REACTIONS = [
    ['horn rise bone', 3, 'The Cheeseburger Awakens', 'It looked at the menu and ordered a person.'],
    ['rise splash bone', 3, 'Pizza Portal', 'Opens in Naples. One way only.'],
    ['lift clone leaf', 3, 'The Personal Trainer', 'Chicken, rice, greens. He climbed out of the flask and corrected my posture.'],
    ['jet clone dragon', 3, 'Burrito Nova', 'Visible from the next town. Audible from the one after.'],
    ['stick volt bone', 3, 'Breakfast Golem', 'It eats you, but only the most important meal of the day.'],
    ['lift sight', 3, 'Which Came First', 'Both of them say they did. There is a fight in the flask.'],
    ['lift dragon', 3, 'Phoenix', 'It was already cooked. It came back anyway.'],
    ['lift bone', 3, 'Pterodactyl', 'We skipped a few million years.'],
    ['horn jet', 3, 'Rodeo Rocket', 'Eight seconds is the record. So is the altitude.'],
    ['gill volt', 3, 'Electric Eel', 'Fish and citrus. We should have known.'],
    ['volt bone', 3, 'Frankenyoghurt', 'It is alive! It has cultures.'],
    ['stick slip', 3, 'The Paradox', 'Perfect glue met perfect grease. The bowl has left this dimension.'],
    ['burrow bone', 3, 'Mash Golem', 'Gravy for blood. It only wants a hug.'],
    ['sight horn', 2, 'Fryclops', 'One eye. Zero regrets.'],
    ['sight rise', 2, 'Toast Soldiers', 'They attack at dawn. At breakfast, so, dawn.'],
    ['sight burrow', 2, 'All Eyes', 'Potatoes have eyes. Eggs have eyes. You are outnumbered.'],
    ['sight spore', 2, 'Omelette Colony', 'It votes now.'],
    ['sight hyper', 2, 'Insomnia', 'It has not blinked since Sunday.'],
    ['sight leaf', 1, 'Spy Salad', 'Something in there is taking notes.'],
    ['sight bone', 1, 'Room with a View', 'Folded once. Still staring.'],
    ['lift clone', 2, 'The Flock', 'One chicken went in. Nine hundred came out.'],
    ['lift leaf', 2, 'Airborne Greens', 'Your greens can fly now. Close the window.'],
    ['lift rise', 2, 'Hot Air Balloon', 'Rose with the dough. Landed in the neighbours’ garden.'],
    ['lift burrow', 1, 'Flying Mole', 'It flies, but only downwards.'],
    ['lift stretch', 1, 'Bungee Hen', 'Jumped twice. Laughed once.'],
    ['lift slip', 1, 'Runway Incident', 'It took off sideways.'],
    ['lift hyper', 1, 'Early Rooster', 'It is four in the morning. He knows.'],
    ['horn rise', 2, 'Minotoast', 'Half bull, half bread. Lost in its own kitchen.'],
    ['horn burrow', 2, 'Earthquake', 'Steak and potatoes. The downstairs neighbours felt it.'],
    ['horn stretch', 1, 'Bull Lasso', 'The noodles caught it on the first throw.'],
    ['horn leaf', 1, 'Grazing Incident', 'The steak ate the salad. Circle of life.'],
    ['horn clone', 1, 'Small Stampede', 'Very many. Very tiny. Very angry.'],
    ['horn dragon', 2, 'Hell’s Barbecue', 'It grills itself. It also reviews itself.'],
    ['gill clone', 2, 'Sushi Storm', 'Cloudy, with rolls in the afternoon.'],
    ['gill burrow', 2, 'The Walkout', 'The fish and the chips left together. They took the vinegar.'],
    ['gill splash', 1, 'Tidal Wave', 'The kitchen has a coast now.'],
    ['gill leaf', 1, 'Clever Seaweed', 'The salad has opinions about boats.'],
    ['gill ward', 2, 'Personal Space', 'The whole train carriage is yours.'],
    ['jet rise', 2, 'Toast Missile', 'Beans on toast, now with guidance.'],
    ['jet clone', 2, 'Cluster Launch', 'Rice and beans. Ten thousand tiny rockets.'],
    ['jet leaf', 1, 'Crop Duster', 'Low pass over the living room.'],
    ['jet stretch', 1, 'Tow Cable', 'It pulls. We are not sure what.'],
    ['clone leaf', 1, 'Overgrowth', 'The kitchen is a jungle. Bring a fork.'],
    ['clone dragon', 2, 'Rice Volcano', 'Small eruptions. Nine hundred of them.'],
    ['stretch splash', 2, 'Red Tentacles', 'You hugged the spaghetti. The spaghetti hugged back.'],
    ['stretch bone', 2, 'Cheese Bridge', 'Longest string on record. Still attached.'],
    ['stretch ward', 1, 'Long Distance', 'Reaches everyone. Repels everyone.'],
    ['rise slip', 2, 'Butter Side Up', 'The toast landed on the ceiling. Physics has resigned.'],
    ['rise bone', 1, 'Haunted Toastie', 'It melts. It moans.'],
    ['rise ward', 2, 'Vampire Alarm', 'Garlic bread. No vampires since Thursday.'],
    ['rise hyper', 1, 'Overclocked Toaster', 'Ready before you put it in.'],
    ['rise shell', 1, 'Armoured Loaf', 'Bulletproof. Also knifeproof. Lunch is late.'],
    ['burrow leaf', 1, 'Vegetable Uprising', 'They have elected a turnip.'],
    ['burrow dragon', 2, 'Hot Potato', 'Nobody wants to hold it. It enjoys that.'],
    ['stick volt', 2, 'Thunder Porridge', 'Do not use a metal spoon.'],
    ['stick bone', 1, 'Cement', 'Good for the bones. Better for the bathroom tiles.'],
    ['stick shell', 1, 'Gravel Path', 'You can hear yourself chew from outside.'],
    ['splash bone', 2, 'Mount Olympus', 'Tomato and cheese. Zeus called, he wants the recipe.'],
    ['splash leaf', 1, 'Salad Flood', 'Technically it is a lake.'],
    ['slip leaf', 1, 'Dressed to Escape', 'The salad slid off the plate and kept going.'],
    ['volt leaf', 1, 'Self Made Smoothie', 'It blended itself. It is very proud.'],
    ['volt slip', 1, 'Fruit Hockey', 'The bowl is the goal. Nobody is the keeper.'],
    ['volt shell', 2, 'Squirrel Signal', 'Eleven of them at the window already.'],
    ['volt rush', 2, 'Sugar Storm', 'Lightning, with sprinkles.'],
    ['shell rush', 1, 'Meteorite', 'Small, crunchy, from space.'],
    ['hyper rush', 2, 'Warp Breakfast', 'You arrived before you left.'],
    ['hyper bone', 1, 'Foam Party', 'The milk is dancing. The coffee started it.'],
    ['dragon bone', 2, 'Tame Dragon', 'Fire met yoghurt. They are engaged.'],
    ['spore horn', 1, 'Forest Ambush', 'The steak never saw them coming.'],
    ['spore stretch', 1, 'Underground Network', 'The noodles found the mushrooms. They talk at night.'],
    ['chorus rise', 1, 'Duet', 'Same yeast. They grew up together.'],
  ].map(([needs, tier, name, line]) => ({ id: needs.split(' ').sort().join('+'), needs: needs.split(' '), tier, name, line }));

  // The most words win, then the longest word, then the first one: "green beans" is a leaf, "peanut butter" a shell, "chicken curry" a bird.
  const WORDS = [], known = new Map();
  for (const [id, [, , words]] of Object.entries(POWERS)) for (const w of words.split(', ')) if (w) WORDS.push({ id, w: stem(w), n: w.split(' ').length });
  function stem(text) {
    return ` ${String(text).toLowerCase().normalize('NFD').replace(/[^a-z ]+/g, ' ').trim().split(/\s+/)
      .map((w) => w.length < 4 ? w : w.replace(/ies?$/, 'y').replace(/(o|ch|sh|ss)es$/, '$1').replace(/([^s])s$/, '$1')).join(' ')} `;
  }
  /** The power of a food: { id, name, line }. A food is anything with a name and a kind: protein, carbs, plants or extras. */
  function of(food) {
    const key = `${food.kind}|${food.name}`, was = known.get(key); if (was) return was;
    const said = stem(food.name); let best = null;
    for (const x of WORDS) {
      const at = said.indexOf(x.w); if (at < 0) continue;
      if (!best || x.n > best.n || (x.n === best.n && at < best.at)) best = { ...x, at };
    }
    const id = best ? best.id : CORNER[food.kind] || 'goo';
    const power = { id, name: POWERS[id][0], line: POWERS[id][1] }; known.set(key, power); return power;
  }

  /**
   * What happens when these foods meet. The rarest reaction wins, then the one that uses more foods, then the one with more on the plate.
   * One food is a pure sample. Foods without a listed reaction make an unlisted compound, named after their two powers.
   */
  function react(foods) {
    const have = new Map();
    for (const f of foods) { const p = of(f), was = have.get(p.id); have.set(p.id, { ...p, share: (was ? was.share : 0) + (f.share || 1), food: was ? was.food : f.name }); }
    if (!have.size) return null;
    const all = [...have.values()].sort((a, b) => b.share - a.share || (a.id < b.id ? -1 : 1));
    const weight = (r) => r.needs.reduce((s, id) => s + have.get(id).share, 0);
    const hit = REACTIONS.filter((r) => r.needs.every((id) => have.has(id))).sort((a, b) => b.tier - a.tier || b.needs.length - a.needs.length || weight(b) - weight(a) || (a.id < b.id ? -1 : 1))[0];
    if (hit) return { ...hit, listed: true };
    const [a, b] = all;
    if (!b) return { id: a.id, needs: [a.id], tier: 0, name: a.name, line: a.line, listed: false };
    return { id: [a.id, b.id].sort().join('+'), needs: [a.id, b.id], tier: 1, name: `${a.name} ${b.name}`, line: 'Not in any textbook. The textbook has been eaten.', listed: false };
  }

  /** The lab book: every listed reaction, with the first time and how often. `foodsOf` says where a meal keeps its foods. */
  function book(meals, foodsOf = (meal) => meal.foods) {
    const seen = new Map();
    for (const meal of meals) {
      const r = react(foodsOf(meal) || []); if (!r || !r.listed) continue;
      const was = seen.get(r.id); seen.set(r.id, { first: was ? Math.min(was.first, meal.at) : meal.at, times: (was ? was.times : 0) + 1 });
    }
    return REACTIONS.map((r) => ({ ...r, times: 0, first: 0, ...seen.get(r.id) }));
  }

  // The meal score in the chemist's words, best first.
  const VERDICTS = ['It lives!', 'Stable', 'Fizzing', 'Leaking', 'Evacuate!'];

  root.Powers = { POWERS, REACTIONS, VERDICTS, of, react, book };
})(globalThis);
