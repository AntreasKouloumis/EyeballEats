// The food table. Every number is a rounded guess for food as it lies on the plate, so cooked where it is cooked.
(function (root) {
  // The four corners of the screen
  const QUADS = ['protein', 'carbs', 'plants', 'extras'];
  // id | name | calories, protein, carbs and fat in 100 g | grams in a normal portion | other words for it
  const TABLE = {
    protein: `
      chicken | Chicken | 165 31 0 3.6 | 150 | chicken breast, chicken fillet
      chickenleg | Chicken thigh | 210 26 0 11 | 150 | chicken leg, drumstick, chicken wings, wings, roast chicken
      turkey | Turkey | 150 29 0 3 | 150 | turkey breast
      beef | Beef | 230 27 0 13 | 150 | roast beef, stew meat
      steak | Steak | 220 28 0 12 | 200 | sirloin, rib eye
      mince | Minced meat | 240 25 0 15 | 150 | ground beef, mince, minced beef, meatball
      pork | Pork | 230 27 0 13 | 150 | pork chop, souvlaki, tenderloin
      lamb | Lamb | 260 25 0 17 | 150 | lamb chop
      sausage | Sausage | 290 13 3 25 | 120 | hot dog, bratwurst
      bacon | Bacon | 450 33 1 35 | 30 |
      ham | Ham | 120 19 2 4 | 50 | prosciutto, cold cuts
      salami | Salami | 400 22 2 34 | 40 | pepperoni, chorizo
      salmon | Salmon | 205 22 0 13 | 150 |
      tuna | Tuna | 120 27 0 1 | 120 | tinned tuna, canned tuna
      whitefish | White fish | 110 23 0 2 | 150 | fish, cod, sea bass, sea bream, tilapia
      shrimp | Shrimp | 100 22 1 1 | 120 | prawn
      squid | Squid | 170 18 8 7 | 150 | calamari, octopus
      eggs | Eggs | 150 13 1 10.5 | 110 | egg, boiled egg, scrambled egg, fried egg, omelette, omelet
      tofu | Tofu | 145 15 3 8 | 150 | tempeh
      yoghurt | Greek yoghurt | 95 9 4 5 | 200 | yoghurt, yogurt, greek yogurt
      skyr | Skyr | 63 11 4 0.2 | 200 | low fat yoghurt, low fat yogurt
      cottage | Cottage cheese | 98 11 3.5 4.5 | 150 | quark
      shake | Protein shake | 36 7.3 0.9 0.5 | 330 | shake, whey, protein powder
      bar | Protein bar | 360 33 35 11 | 60 |
    `,
    carbs: `
      rice | Rice | 130 2.7 28 0.3 | 250 | white rice, brown rice, basmati
      pasta | Pasta | 157 5.8 31 0.9 | 250 | spaghetti, macaroni, penne, noodle
      potatoes | Potatoes | 87 2 20 0.1 | 250 | potato, boiled potato, mash, mashed potato, baked potato
      fries | Fries | 300 3.5 39 15 | 150 | french fries, chips
      sweetpotato | Sweet potato | 88 1.8 20 0.2 | 200 |
      bread | Bread | 260 9 49 3 | 60 | toast, baguette, bun, roll, rye bread
      pita | Pita | 275 9 55 1.5 | 80 | pitta, flatbread, tortilla, wrap
      oats | Porridge | 85 3.2 13 2.2 | 300 | oats, oatmeal, oat
      cereal | Cereal | 380 8 78 4 | 50 | cornflakes
      muesli | Muesli | 420 10 62 14 | 60 | granola
      quinoa | Quinoa | 120 4.4 21 1.9 | 200 | bulgur, couscous
      lentils | Lentils | 116 9 20 0.4 | 250 | lentil soup
      beans | Beans | 120 8 21 0.6 | 200 | bean, baked beans, kidney beans
      chickpeas | Chickpeas | 160 8.5 26 2.6 | 180 | chickpea
      corn | Corn | 96 3.4 19 1.5 | 120 | sweetcorn
      pizza | Pizza | 265 11 32 10 | 350 |
      burger | Burger | 250 13 21 13 | 250 | hamburger, cheeseburger
      sandwich | Sandwich | 240 11 27 10 | 200 | club sandwich
      gyros | Gyros | 220 12 18 11 | 350 | kebab, doner, shawarma
      lasagne | Lasagne | 145 8 13 7 | 350 | lasagna, moussaka
      sushi | Sushi | 145 6 27 1.5 | 250 |
      soup | Soup | 50 2.5 6.5 1.6 | 350 |
      ricecakes | Rice cakes | 385 8 81 3 | 20 | rice cake, cracker
      pancakes | Pancakes | 225 6 30 9 | 150 | pancake, crepe, waffle
    `,
    plants: `
      broccoli | Broccoli | 35 2.4 7 0.4 | 100 |
      salad | Salad | 20 1.2 3.5 0.2 | 150 | green salad, lettuce, rocket
      greeksalad | Greek salad | 105 3 4.5 8.5 | 250 | village salad
      tomato | Tomatoes | 18 0.9 3.9 0.2 | 120 | tomato
      cucumber | Cucumber | 15 0.7 3.6 0.1 | 100 |
      carrots | Carrots | 40 0.9 9 0.2 | 80 | carrot
      peppers | Peppers | 28 1 6 0.3 | 100 | pepper, bell pepper
      spinach | Spinach | 23 2.9 3.6 0.4 | 100 | kale, greens
      greenbeans | Green beans | 35 1.9 7.5 0.2 | 120 | green bean
      peas | Peas | 82 5.4 14.5 0.4 | 100 | pea
      cauliflower | Cauliflower | 25 1.9 5 0.3 | 120 | cabbage
      courgette | Courgette | 20 1.2 3.2 0.3 | 120 | zucchini, aubergine, eggplant
      mushrooms | Mushrooms | 27 3 4 0.4 | 80 | mushroom
      onion | Onion | 42 1.2 9.5 0.1 | 50 |
      vegetables | Mixed vegetables | 50 2.2 9 0.5 | 150 | vegetable, veg, veggie, veggies, stir fry
      banana | Banana | 89 1.1 23 0.3 | 120 |
      apple | Apple | 52 0.3 14 0.2 | 180 |
      orange | Orange | 47 0.9 12 0.1 | 160 | mandarin, clementine, grapefruit
      pear | Pear | 57 0.4 15 0.1 | 180 |
      grapes | Grapes | 69 0.7 18 0.2 | 150 | grape
      berries | Berries | 45 0.8 10 0.4 | 125 | berry, strawberry, blueberry, raspberry
      melon | Melon | 33 0.7 8 0.2 | 250 | watermelon
      peach | Peach | 42 0.9 10 0.3 | 150 | nectarine, apricot
      kiwi | Kiwi | 61 1.1 15 0.5 | 80 |
      pineapple | Pineapple | 50 0.5 13 0.1 | 150 | mango
      dates | Dates | 280 2 75 0.3 | 30 | date, raisin, dried fruit
      fruit | Fruit | 55 0.7 14 0.2 | 150 | fruit salad
    `,
    extras: `
      oil | Olive oil | 884 0 0 100 | 10 | oil
      butter | Butter | 740 1 0.5 82 | 10 | margarine
      cheese | Cheese | 370 25 1.5 30 | 30 | cheddar, gouda, mozzarella, parmesan
      feta | Feta | 265 14 4 21 | 50 |
      halloumi | Halloumi | 320 22 2 25 | 60 |
      avocado | Avocado | 160 2 8.5 14.7 | 80 | guacamole
      nuts | Nuts | 610 20 20 53 | 30 | nut, almond, walnut, cashew, peanut
      peanutbutter | Peanut butter | 600 24 21 50 | 20 | almond butter
      hummus | Hummus | 240 7.5 15 17 | 50 | houmous
      tahini | Tahini | 600 18 20 53 | 15 |
      olives | Olives | 145 1 4 15 | 30 | olive
      tzatziki | Tzatziki | 95 4 4 7 | 50 |
      mayo | Mayonnaise | 680 1 1 75 | 15 | mayo, aioli
      ketchup | Ketchup | 105 1.2 26 0.1 | 20 | barbecue sauce
      sauce | Sauce | 90 2 8 5.5 | 60 | gravy, dressing, tomato sauce, curry sauce
      honey | Honey | 305 0.3 82 0 | 15 | jam, marmalade, syrup
      sugar | Sugar | 400 0 100 0 | 8 |
      chocolate | Chocolate | 540 6 57 32 | 40 | nutella
      cookies | Cookies | 480 6 65 22 | 40 | cookie, biscuit
      cake | Cake | 370 5 50 17 | 100 | brownie, muffin, pastry, croissant, doughnut
      icecream | Ice cream | 205 3.5 24 11 | 100 | gelato
      crisps | Crisps | 535 6 53 34 | 40 | potato chips, crisp, popcorn
      milk | Milk | 50 3.4 4.8 1.8 | 250 | glass of milk
      latte | Latte | 45 3 4.2 1.7 | 300 | cappuccino, flat white, coffee with milk
      juice | Juice | 45 0.6 10.5 0.1 | 250 | orange juice, apple juice, smoothie
      cola | Soft drink | 42 0 10.6 0 | 330 | cola, coke, soda, lemonade
      beer | Beer | 43 0.5 3.6 0 | 500 |
      wine | Wine | 84 0.1 2.7 0 | 150 | red wine, white wine
      else | Something else | 150 6 17 6.5 | 100 | other stuff, the rest, other
    `,
  };
  const LIST = QUADS.flatMap((quad) => TABLE[quad].trim().split('\n').map((line) => {
    const [id, name, per, serve, say] = line.split('|').map((x) => x.trim()), [kcal, p, c, f] = per.split(' ').map(Number);
    return { id, name, quad, kcal, p, c, f, serve: +serve, say: say ? say.split(',').map((x) => x.trim()) : [] };
  }));
  root.Foods = { QUADS, LIST };
})(globalThis);
