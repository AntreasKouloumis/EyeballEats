// Meals, walks, the usual day and what they add up to, without any screen code.
if (typeof module !== 'undefined') require('./game.js');
(function (root) {
  const Game = root.Game;
  const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
  // A plate holds about this much, however many foods are on it
  const PLATE = 500, SIZES = { small: .7, normal: 1, big: 1.4 };
  // Ordinary days only. Walks are logged on top, so a higher factor would count them twice.
  const ACTIVITY = { desk: 1.3, normal: 1.4, feet: 1.6 };
  const PROTEIN = 1.6, BAND = .10, WALK_MET = 3.5, STEPS = 100;
  // A meal this far from a usual time belongs to none
  const REACH = 150;
  const SCORE = { protein: 40, amount: 35, time: 25 };
  // The usual day until it is edited: minutes after midnight, and percent of the day's calories
  const SLOTS = [
    { name: 'Breakfast', time: 540, share: 20 }, { name: 'Lunch', time: 780, share: 35 },
    { name: 'Snack', time: 990, share: 10 }, { name: 'Dinner', time: 1170, share: 35 },
  ];
  const pad = (n) => String(n).padStart(2, '0'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dayKey = (now) => { const d = new Date(now); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const minuteOf = (at) => { const d = new Date(at); return d.getHours() * 60 + d.getMinutes(); };
  /** 14:05 */
  const clock = (minute) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

  // ---- Items ----
  // Everything is an item with an id, a kind and the time of its last change: meal, walk, food, and "me" for the person.
  // New kinds and fields go on the items, never beside the list, so an old and a new version stay in step.
  // `game` holds the streak's freezes and the wardrobe, see game.js. What the guesses paid follows from the meals.
  const freshState = () => ({ v: 1, items: [], game: Game.fresh() });
  function revive(text) {
    try {
      const s = JSON.parse(text);
      return s && Array.isArray(s.items) ? { v: 1, items: s.items.filter((x) => x && typeof x.id === 'string').sort(byId), game: Game.revive(s.game) } : freshState();
    } catch { return freshState(); }
  }
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  /** Later than the change before it, even when a clock was set back. */
  const after = (now, before) => Math.max(now, (before || 0) + 1);
  const newId = (now) => `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const find = (s, id) => s.items.find((x) => x.id === id && !x.gone);
  const all = (s, kind) => s.items.filter((x) => x.kind === kind && !x.gone);
  /** Adds the item, or replaces the one with its id. */
  function put(s, now, item) {
    const old = s.items.find((x) => x.id === item.id), next = { ...item, at: after(now, old && old.at) };
    s.items = [...s.items.filter((x) => x !== old), next].sort(byId);
    return next;
  }
  /** A mark stays behind, so the other device removes it too. */
  function scrub(s, now, id) { if (find(s, id)) put(s, now, { id, gone: true }); }
  /** Forgets marks after 30 days, and meals and walks after a year. What those meals paid and taught the eye stays in the "bank". */
  function tidy(s, now) {
    const old = s.items.filter((x) => x.kind === 'meal' && !x.gone && x.ate <= now - 365 * DAY);
    if (old.length) {
      const e = eye(s), had = find(s, 'bank'), paid = old.reduce((n, m) => n + (e.of.get(m.id)?.pay || 0), 0), last = old.reduce((a, m) => (m.ate > a.ate ? m : a));
      put(s, now, { id: 'bank', kind: 'bank', upto: Math.max(last.ate, had?.upto || 0), sum: (had?.sum || 0) + paid, foods: [...new Set([...(had?.foods || []), ...old.flatMap((m) => e.of.get(m.id)?.fresh || [])])].sort(), stage: e.of.get(last.id)?.stage ?? had?.stage ?? 0 });
    }
    const kept = s.items.filter((x) => (x.gone ? x.at > now - 30 * DAY : !x.ate || x.ate > now - 365 * DAY));
    const changed = kept.length !== s.items.length; s.items = kept; return changed;
  }

  // ---- The person ----
  const me = (s) => find(s, 'me') || null;
  /** weight in kg, height in cm, born as a year, sex m, f or empty, activity, and the usual day in slots. */
  function setMe(s, now, next) {
    const old = me(s) || { activity: 'normal', sex: '', slots: SLOTS };
    return put(s, now, { ...old, ...next, id: 'me', kind: 'me' });
  }
  /** Calories that keep the weight where it is on an ordinary day (Mifflin-St Jeor), or null while something is unknown. */
  function maintenance(s, now) {
    const x = me(s);
    if (!x || !(x.weight > 0 && x.height > 0 && x.born > 0)) return null;
    const age = new Date(now).getFullYear() - x.born, base = 10 * x.weight + 6.25 * x.height - 5 * age + ({ m: 5, f: -161 }[x.sex] ?? -78);
    return base * (ACTIVITY[x.activity] || ACTIVITY.normal);
  }
  const proteinGoal = (s) => { const x = me(s); return x && x.weight > 0 ? x.weight * PROTEIN : null; };

  // ---- Foods ----
  /** The table with the person's own changes and foods on top. An edited food is stored as "food-" and its id. */
  function foods(s) {
    const own = new Map(all(s, 'food').map((x) => [x.food || x.id, x])), table = root.Foods.LIST;
    const lay = (base, x) => { const { id, kind, at, food, ...rest } = x; return { ...base, ...rest }; };
    return [...table.map((f) => (own.has(f.id) ? lay(f, own.get(f.id)) : f)),
      ...[...own.values()].filter((x) => !x.food).map((x) => lay({ id: x.id, quad: 'extras', serve: 100, kcal: 0, p: 0, c: 0, f: 0, say: [] }, x))];
  }
  /** Changes a food of the table: its portion, its corner, or [usual] for the short list. */
  function setFood(s, now, id, next) {
    const own = find(s, id), key = own ? id : `food-${id}`;
    return put(s, now, { ...(own ? {} : { food: id }), ...find(s, key), ...next, id: key, kind: 'food' });
  }
  const addFood = (s, now, food) => put(s, now, { usual: true, ...food, id: newId(now), kind: 'food' });
  const usualFoods = (s) => foods(s).filter((f) => f.usual);

  // ---- The plate ----
  /** Whole percents that add up to 100, at least 1 each. */
  function whole(weights) {
    const sum = weights.reduce((a, b) => a + b, 0), exact = weights.map((w) => (sum > 0 ? w / sum : 1 / weights.length) * 100), out = exact.map((x) => Math.max(1, Math.floor(x)));
    let left = 100 - out.reduce((a, b) => a + b, 0);
    const order = exact.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
    while (left < 0) { out[out.indexOf(Math.max(...out))]--; left++; }
    return out;
  }
  /** Foods become a plate. [shares] holds percents that were said, by food id. The rest splits by normal portions. */
  function plate(list, shares = {}) {
    const one = list.filter((f, i) => list.findIndex((g) => g.id === f.id) === i).slice(0, 12);
    if (!one.length) return { grams: 0, parts: [] };
    const said = one.reduce((n, f) => n + (shares[f.id] || 0), 0), free = one.filter((f) => !shares[f.id]), serves = free.reduce((n, f) => n + f.serve, 0);
    const rest = free.length ? Math.max(100 - said, free.length) : 0;
    const parts = whole(one.map((f) => shares[f.id] || rest * f.serve / serves));
    return {
      grams: Math.min(PLATE, one.reduce((n, f) => n + f.serve, 0)),
      // A copy of the values, so changing a food later leaves old meals alone
      parts: one.map((f, i) => partOf(f, parts[i])),
    };
  }
  const partOf = ({ id, name, quad, kcal, p, c, f }, share) => ({ food: id, name, quad, kcal, p, c, f, share });
  /** One more food in a normal portion. The others keep their weight, until the plate is full. */
  function withFood({ grams, parts }, food) {
    if (parts.length >= 12 || parts.some((x) => x.food === food.id)) return { grams, parts };
    const next = whole([...parts.map((x) => grams * x.share / 100), food.serve]);
    return { grams: Math.min(PLATE, grams + food.serve), parts: [...parts, partOf(food, 0)].map((x, i) => ({ ...x, share: next[i] })) };
  }
  /** One food less. The others keep their weight. */
  function without({ grams, parts }, id) {
    const rest = parts.filter((x) => x.food !== id);
    if (!rest.length) return { grams: 0, parts: [] };
    const next = whole(rest.map((x) => x.share)), kept = rest.reduce((n, x) => n + x.share, 0);
    return { grams: Math.round(grams * kept / 100), parts: rest.map((x, i) => ({ ...x, share: next[i] })) };
  }
  /** Pulls the border between food [i] and the one after it by [by] percent. The others stay as they are. */
  function pull(parts, i, by) {
    const j = (i + 1) % parts.length;
    if (i === j) return parts;
    const d = clamp(Math.round(by), 1 - parts[i].share, parts[j].share - 1);
    return parts.map((x, k) => (k === i ? { ...x, share: x.share + d } : k === j ? { ...x, share: x.share - d } : x));
  }
  /** What is in a meal: grams, calories, protein, carbs and fat. */
  function content(meal) {
    const grams = meal.grams * (SIZES[meal.size] || 1), sum = (key) => meal.parts.reduce((n, x) => n + grams * x.share / 100 * x[key] / 100, 0);
    return { grams, kcal: sum('kcal'), p: sum('p'), c: sum('c'), f: sum('f') };
  }

  // ---- The usual day ----
  const onDay = (s, kind, day) => all(s, kind).filter((x) => dayKey(x.ate) === day).sort((a, b) => a.ate - b.ate || byId(a, b));
  const meals = (s, day) => onDay(s, 'meal', day);
  /** What a meal at this time is measured against: the nearest usual meal that is still free, or a small extra. Without calories it still says which meal it was. */
  function planFor(s, ate, except) {
    const x = me(s), kcal = maintenance(s, ate), goal = proteinGoal(s);
    if (!x) return null;
    const taken = meals(s, dayKey(ate)).filter((m) => m.id !== except && m.plan).map((m) => m.plan.name), minute = minuteOf(ate);
    const free = x.slots.filter((q) => !taken.includes(q.name) && Math.abs(q.time - minute) <= REACH).sort((a, b) => Math.abs(a.time - minute) - Math.abs(b.time - minute));
    const q = free[0] || { name: 'Extra', time: null, share: 10 };
    return { name: q.name, time: q.time, kcal: Math.round(kcal * q.share / 100), p: Math.round(goal * q.share / 100) };
  }
  /** [guess] is what the person said before the reading: kcal and p in grams. Without one, foods the eye knows count by themselves. */
  function addMeal(s, now, { grams, parts, size = 'normal', ate = now, guess = null, weighed = false }) {
    if (!parts.length) return null;
    const x = content({ grams, parts, size }), said = guess ? { kcal: guess.kcal, p: guess.p, was: { kcal: x.kcal, p: x.p } } : knows(s, parts) ? { known: true } : null;
    return put(s, now, { id: newId(now), kind: 'meal', ate, grams, size, parts, plan: planFor(s, ate), guess: said, ...(weighed && { weighed: true }) });
  }
  /** Changes the size, the parts or the time. Only a new time looks for another usual meal. */
  function changeMeal(s, now, id, next) {
    const m = find(s, id);
    if (!m) return m;
    return put(s, now, { ...m, ...next, ...(next.ate && next.ate !== m.ate && { plan: planFor(s, next.ate, id) }) });
  }
  /** The same meal once more. */
  const again = (s, now, id, ate = now, guess = null) => { const m = find(s, id); return m ? addMeal(s, now, { ...structuredClone({ grams: m.grams, parts: m.parts }), size: m.size, ate, guess }) : null; };
  /** A usual meal that was left out. It fills its place without a plate, so nobody has to eat for the streak. */
  const skip = (s, now, name, ate = now) => put(s, now, { id: `none-${dayKey(ate)}-${name}`, kind: 'none', ate, name });
  const skipped = (s, day) => onDay(s, 'none', day).map((x) => x.name);
  /** Meals to repeat with one tap, best first: often eaten, and at this time of day. */
  function usualMeals(s, now, most = 6) {
    const groups = new Map();
    for (const m of all(s, 'meal').sort((a, b) => a.ate - b.ate || byId(a, b))) {
      const key = m.parts.map((x) => x.food).sort().join(), g = groups.get(key) || { n: 0 }, apart = Math.abs(minuteOf(m.ate) - minuteOf(now));
      // Around midnight, 23:50 and 0:10 are close
      groups.set(key, { n: g.n + (Math.min(apart, 1440 - apart) <= REACH ? 1 : .2), meal: m });
    }
    return [...groups.values()].sort((a, b) => b.n - a.n || b.meal.ate - a.meal.ate || byId(a.meal, b.meal)).slice(0, most).map((g) => g.meal);
  }

  /** Out of 100, against the person's own usual meal. Null while the usual day is unknown. More protein than usual costs nothing. */
  function score(meal) {
    const q = meal.plan;
    if (!q || !q.kcal) return null;
    const { kcal, p } = content(meal), off = Math.abs(kcal / q.kcal - 1), late = q.time == null ? Infinity : Math.abs(minuteOf(meal.ate) - q.time);
    // Full marks near the usual, then a straight way down. Too little costs as much as too much.
    const fall = (x, fine, none) => 1 - clamp((x - fine) / (none - fine), 0, 1);
    const protein = Math.round(SCORE.protein * Math.min(1, q.p ? p / q.p : 1)), amount = Math.round(SCORE.amount * fall(off, .15, .75)), time = Math.round(SCORE.time * fall(late, 45, 180));
    return { total: protein + amount + time, protein, amount, time };
  }

  const LEVELS = [95, 80, 60, 40, 0];
  /** What a score is called in the lab. */
  const verdict = (total) => root.Powers.VERDICTS[LEVELS.findIndex((n) => total >= n)];

  // ---- The eye ----
  // The person guesses first, then the eye shows its reading. Pay, combo and streak depend on the guess alone, never on what was eaten.
  const PAY = [[.10, 5], [.20, 3], [.35, 1]], HIT = .2, FOCUS = 5, SCALE = 10, LEARNED = 10, LESSON = 50, KNOWN = 3, PLATES = 30, FIRST = 5;
  const STAGES = [['Prototype', 0], ['Lab trial', 60], ['Human trial', 70], ['Approved', 80], ['Commercial implant', 85]];
  // Below these amounts a miss of a few grams says nothing, so it is measured against them
  const FLOOR = { kcal: 50, p: 10 }, miss = (said, was, floor) => Math.min(1, Math.abs(said - was) / Math.max(was, floor));
  const wage = (off) => (PAY.find(([k]) => off <= k + 1e-9) || [0, 0])[1];
  let seen = null, seenItems = null;
  /**
   * Everything the guesses add up to, worked out from the meals in the order they were eaten:
   * `of` per meal { pay, times, off, kcalOff, pOff, hit, fresh, stage }, `sum` all pay, `run` guesses in a row within 20%, `bad` misses in a row,
   * `accuracy` over the last 30 plates or null, `stage` 0 to 4, `known` the calibrated foods, `streaks` how far the others are.
   */
  function eye(s) {
    if (seen && seenItems === s.items) return seen;
    const bank = find(s, 'bank'), upto = bank?.upto || 0, list = all(s, 'meal').filter((m) => m.ate > upto).sort((a, b) => a.ate - b.ate || byId(a, b)), old = oldPay(s, list.filter((m) => m.guess === undefined));
    const e = { of: old.of, sum: old.sum + (bank?.sum || 0), run: 0, bad: 0, accuracy: null, stage: bank?.stage || 0, known: new Set(bank?.foods || []), streaks: new Map(), plates: 0, checks: [], calibrated: false }, last = [];
    const usual = regulars(s, list);
    for (const m of list) {
      const g = m.guess, row = { pay: m.weighed ? SCALE : 0, times: 1, fresh: [], stage: e.stage }; if (g === undefined) continue; e.of.set(m.id, row);
      if (g?.known) row.pay += KNOWN;
      if (g?.was) {
        row.kcalOff = miss(g.kcal, g.was.kcal, FLOOR.kcal); row.pOff = miss(g.p, g.was.p, FLOOR.p); row.off = (row.kcalOff + row.pOff) / 2; row.hit = row.off <= HIT + 1e-9;
        e.run = row.hit ? e.run + 1 : 0; e.bad = row.hit ? 0 : e.bad + 1; row.times = clamp(e.run, 1, FOCUS); row.pay += (wage(row.kcalOff) + wage(row.pOff)) * row.times;
        // A crumb on the plate says nothing about the food
        for (const p of m.parts) if (p.share >= 10 && !e.known.has(p.food)) { const n = row.hit ? (e.streaks.get(p.food) || 0) + 1 : 0; e.streaks.set(p.food, n); if (n >= LEARNED) { e.known.add(p.food); e.streaks.delete(p.food); row.fresh.push(p.food); row.pay += LESSON; } }
        e.plates++; last.push(row.off); if (last.length > PLATES) last.shift(); e.accuracy = 100 * (1 - last.reduce((a, b) => a + b, 0) / last.length); e.checks.push([dayKey(m.ate), row]);
        // One stage at a time in both directions
        if (last.length >= FIRST) { const next = e.stage + 1; if (e.accuracy < STAGES[e.stage][1]) { e.stage--; row.moved = -1; } else if (STAGES[next] && e.accuracy >= STAGES[next][1] && (next < 4 || learned(usual, e.known))) { e.stage = next; row.moved = 1; } }
      }
      row.stage = e.stage; e.sum += row.pay;
    }
    seen = e; seenItems = s.items; return e;
  }
  /** The foods that count as usual: the short list, or whatever was on three plates while nobody made one. */
  function regulars(s, list = all(s, 'meal')) {
    const chosen = usualFoods(s).map((f) => f.id); if (chosen.length) return chosen;
    const n = new Map(); for (const m of list) for (const p of m.parts) n.set(p.food, (n.get(p.food) || 0) + 1); return [...n].filter(([, k]) => k >= 3).map(([id]) => id);
  }
  const learned = (usual, known) => usual.length > 0 && usual.every((id) => known.has(id));
  /** Does the eye know every food on this plate? Then one tap is enough. */
  const knows = (s, parts) => { const { known } = eye(s); return parts.length > 0 && parts.every((p) => known.has(p.food)); };
  /** What a guess is called, by its accuracy in percent. */
  const sharp = (n) => (n >= 98 ? '20/20' : n >= 90 ? 'Sharp' : n >= 80 ? 'In focus' : n >= 65 ? 'Blurry' : 'Blind spot');
  /** How full each day is for the streak: every usual meal guessed, known, or left out. On the market, one check a week is enough. */
  function daily(s) {
    const e = eye(s), days = new Map(), names = (me(s)?.slots || []).map((q) => q.name); let first = '';
    const at = (day) => { if (!days.has(day)) days.set(day, { done: new Map(), any: 0, extra: [] }); return days.get(day); };
    for (const m of all(s, 'meal')) {
      const day = dayKey(m.ate), g = m.guess; if (g === null) continue; if (!first || day < first) first = day;
      const v = g === undefined ? .5 : g.known ? 1 : 1 - (e.of.get(m.id)?.off ?? 0), d = at(day); if (m.plan && names.includes(m.plan.name)) d.done.set(m.plan.name, Math.max(v, d.done.get(m.plan.name) || 0)); else d.extra.push(v); d.any++;
    }
    for (const x of all(s, 'none')) { const d = at(dayKey(x.ate)); if (names.includes(x.name)) d.done.set(x.name, 1); }
    return {
      first,
      of(day) {
        const d = days.get(day), free = onMarket(e, day), sum = d ? [...d.done.values()].reduce((a, b) => a + b, 0) : 0;
        if (!names.length) return { v: d?.any ? d.extra.reduce((a, b) => a + b, 0) / d.extra.length : free ? 1 : 0, met: free || !!d?.any };
        return { v: free && !d ? 1 : sum / names.length, met: free || (!!d && d.any + d.done.size > 0 && d.done.size >= names.length) };
      },
    };
  }
  function onMarket(e, day) { for (let i = e.checks.length - 1; i >= 0; i--) if (e.checks[i][0] <= day) return e.checks[i][1].stage === 4 && Game.daysBetween(e.checks[i][0], day) < 7; return false; }
  /** What the achievements ask for. */
  function feats(s) {
    const e = eye(s), days = new Map(); let sight = false, week = 0, best = 0, was = '', back = false; const mealDays = [...new Set(all(s, 'meal').map((m) => dayKey(m.ate)))].sort();
    for (const [day, row] of e.checks) { if (row.kcalOff <= .02 + 1e-9) sight = true; days.set(day, (days.get(day) ?? true) && row.pOff <= .1 + 1e-9); }
    for (const [day, good] of days) { week = good ? (was && Game.daysBetween(was, day) === 1 ? week : 0) + 1 : 0; best = Math.max(best, week); was = good ? day : ''; }
    mealDays.forEach((day, i) => { if (i && Game.daysBetween(mealDays[i - 1], day) > 7 && e.checks.find(([d]) => d === day)?.[1].hit) back = true; });
    return { sight, bionic: e.known.size >= 10, protein: best >= 7, back };
  }
  /** More of a plate shows with every stage of the eye. */
  function sees(meal, stage) {
    const x = content(meal), top = meal.parts.map((p) => [p.name, p.share * p.kcal]).sort((a, b) => b[1] - a[1])[0], all = meal.parts.reduce((n, p) => n + p.share * p.kcal, 0), out = [];
    if (stage >= 1) out.push(`${Math.round(x.c)} g carbs, ${Math.round(x.f)} g fat`);
    if (stage >= 2 && meal.parts.length > 1 && all) out.push(`${Math.round(top[1] / all * 100)}% of it is ${top[0].toLowerCase()}`);
    if (stage >= 3 && x.kcal) out.push(`${Math.round(x.p * 4 / x.kcal * 100)}% protein`);
    return out;
  }

  // ---- The pay from before the guesses ----
  // Meals from an older version have no guess. They keep the eyeballs they earned, one nutrient each.
  const RUN = 5, FULL = 10, LUCK = [[1 / 40, 5], [1 / 40 + 1 / 8, 2]];
  /** Drawn from the id, so both devices see the same luck. */
  function luckOf(id) {
    let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507); const u = ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; return (LUCK.find(([k]) => u < k) || [0, 1])[1];
  }
  const dayNumber = (at) => { const d = new Date(at); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
  /** 1 to 5 for a meal's score, times the usual meals in a row (up to 5), times luck. The last usual meal of a day adds [FULL]. */
  function oldPay(s, list) {
    const slots = (me(s)?.slots || []).map((q) => q.name), of = new Map(), days = new Map(); let sum = 0, run = 0, last = null;
    for (const m of list.filter((x) => x.plan && slots.includes(x.plan.name)).map((x) => [dayNumber(x.ate) * slots.length + slots.indexOf(x.plan.name), x]).sort((a, b) => a[0] - b[0] || byId(a[1], b[1]))) {
      const [place, x] = m; if (place === last) continue;
      run = last != null && place === last + 1 ? run + 1 : 1; last = place;
      const day = dayNumber(x.ate), n = (days.get(day) || 0) + 1, got = score(x), times = Math.min(RUN, run), luck = luckOf(x.id), full = n === slots.length && n > 1; days.set(day, n);
      const eyes = Math.max(1, Math.round((got ? got.total : 60) / 20)) * times * luck + (full ? FULL : 0); of.set(x.id, { pay: eyes, times, luck, full, fresh: [], stage: 0 }); sum += eyes;
    }
    return { of, sum };
  }
  /** How well a day went, out of 100: the scores of its usual meals, where a missed one counts 0. Null without a meal. */
  function dayScore(s, day, now) {
    const left = skipped(s, day), slots = (me(s)?.slots || []).filter((q) => !left.includes(q.name)), names = new Set(), got = [];
    for (const m of meals(s, day)) if (m.plan && m.plan.time != null && !names.has(m.plan.name)) { names.add(m.plan.name); got.push(score(m)?.total ?? 100); }
    const open = day === dayKey(now) ? slots.filter((q) => !names.has(q.name) && minuteOf(now) > q.time + REACH).length : slots.filter((q) => !names.has(q.name)).length;
    if (!meals(s, day).length || !(got.length + open)) return null;
    return Math.round(got.reduce((a, b) => a + b, 0) / (got.length + open));
  }
  /** The days on the rack, newest first. [back] pages into the past. */
  function chart(s, now, count, back = 0) {
    return Array.from({ length: count }, (_, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back * count - i); const day = dayKey(d); return { day, at: d.getTime(), score: dayScore(s, day, now) }; });
  }

  // ---- Walks ----
  const addWalk = (s, now, min, ate = now) => put(s, now, { id: newId(now), kind: 'walk', ate, min });
  /** Steps, and the calories on top of what the body burns at rest anyway. */
  function walked(s, min) { const x = me(s); return { steps: min * STEPS, kcal: x && x.weight > 0 ? (WALK_MET - 1) * 3.5 * x.weight / 200 * min : 0 }; }

  // ---- The day ----
  /** The four answers: times, amounts, protein, and above or below maintenance. */
  function today(s, now) {
    const day = dayKey(now), minute = minuteOf(now), eaten = meals(s, day), sum = { kcal: 0, p: 0, c: 0, f: 0 };
    for (const m of eaten) { const x = content(m); for (const k in sum) sum[k] += x[k]; }
    const steps = onDay(s, 'walk', day).reduce((n, w) => { const x = walked(s, w.min); return { steps: n.steps + x.steps, kcal: n.kcal + x.kcal }; }, { steps: 0, kcal: 0 });
    const keep = maintenance(s, now), goal = proteinGoal(s), target = keep && keep + steps.kcal;
    const left = skipped(s, day), slots = (me(s)?.slots || []).map((q) => {
      const meal = eaten.find((m) => m.plan && m.plan.name === q.name);
      return { ...q, meal: meal ? meal.id : null, state: meal ? 'eaten' : left.includes(q.name) ? 'none' : minute < q.time - 45 ? 'later' : minute <= q.time + REACH ? 'due' : 'missed' };
    });
    // The day is judged once no usual meal is left to come. Before that, being under says nothing.
    const over = !!target && (!slots.some((q) => q.state === 'due' || q.state === 'later') || sum.kcal > target * (1 + BAND));
    return { ...sum, walk: steps, target, goal, left: goal && Math.max(0, goal - sum.p), slots, meals: eaten, over, balance: target ? balance(sum.kcal, target) : null };
  }
  /** A band, because guessed portions cannot support an exact number. */
  function balance(kcal, target) {
    const off = kcal - target, about = Math.round(Math.abs(off) / 50) * 50;
    if (Math.abs(off) <= target * BAND) return { side: 'on', about, text: 'on target' };
    return { side: off < 0 ? 'under' : 'over', about, text: `about ${about.toLocaleString('en-US')} ${off < 0 ? 'under' : 'over'}` };
  }

  // ---- Undo ----
  /** What to put back to undo the step from [before] to [s]. Changes from the other device in the meantime stay. */
  function undoOf(before, s) {
    const old = new Map(before.items.map((x) => [x.id, x]));
    return s.items.filter((x) => !same(x, old.get(x.id))).map((x) => old.get(x.id) || { id: x.id, gone: true });
  }
  function undo(s, now, step) { for (const old of step) put(s, now, old); }

  // ---- Two devices ----
  const plain = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
  const same = (a, b) => plain(a) === plain(b);
  // A tie is settled by a fixed rule, so both devices make the same choice
  const newer = (a, b) => (a.at > b.at ? a : b.at > a.at ? b : plain(a) > plain(b) ? a : b);
  /** Both devices get the same result, whatever the order. The newer change of each item wins. [b] may hold only some. */
  function merge(a, b) {
    const items = new Map(a.items.map((x) => [x.id, x]));
    for (const x of b.items) items.set(x.id, items.has(x.id) ? newer(items.get(x.id), x) : x);
    return structuredClone({ v: 1, items: [...items.values()].sort(byId), game: Game.merge(a.game, b.game) });
  }
  /** What the other device still misses after its message, or null. Items it did not send count only when it sent [all]. */
  function missing(merged, theirs, all) {
    const known = new Map(theirs.items.map((x) => [x.id, x]));
    const items = merged.items.filter((x) => (known.has(x.id) ? !same(x, known.get(x.id)) : all));
    return items.length || !Game.agrees(merged.game, theirs.game) ? { v: 1, items, game: merged.game } : null;
  }

  /** What the bubble and the reminders need while no page is running. They compare [day] with the date, so a new day starts at zero. */
  function brief(s, now = Date.now()) {
    const { p, goal, slots } = today(s, now);
    return { day: dayKey(now), protein: Math.round(p), goal: goal && Math.round(goal), slots: slots.map((q) => ({ name: q.name, time: q.time, eaten: !!q.meal || q.state === 'none' })) };
  }

  root.Logic = {
    SLOTS, SIZES, ACTIVITY, REACH, dayKey, minuteOf, clock, freshState, revive, find, all, put, scrub, tidy, me, setMe, maintenance, proteinGoal,
    foods, setFood, addFood, usualFoods, whole, plate, withFood, without, pull, content, meals, planFor, addMeal, changeMeal, again, usualMeals, skip, skipped, score, verdict, STAGES, PAY, SCALE, LESSON, LEARNED, FOCUS, regulars, eye, knows, sharp, daily, feats, sees, luckOf, dayScore, chart, addWalk, walked,
    today, balance, undoOf, undo, same, merge, missing, brief,
  };
})(globalThis);
