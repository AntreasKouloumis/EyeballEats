// Turns what was said into foods, shares, a size, a time and walks, with plain rules: no model, no network.
(function (root) {
  const TENS = { ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const ONES = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, eleven: 11, twelve: 12, fifteen: 15 };
  const SIZE = { small: 'small', little: 'small', light: 'small', tiny: 'small', normal: 'normal', medium: 'normal', regular: 'normal', big: 'big', large: 'big', huge: 'big', double: 'big' };
  // Words around a meal that name no food
  const FILLER = new Set(('a an the and with of some plus also then i we had have has having ate eat eaten eating just my for at on in to it was is were be about around roughly maybe like um uh erm hmm okay ok so please add log '
    + 'breakfast lunch dinner supper snack brunch meal plate portion serving bowl cup glass piece slice bit today now this morning afternoon evening tonight noon half quarter third percent '
    + 'grilled fried boiled baked roasted roast steamed cooked raw fresh homemade leftover mixed whole plain pan oven lean went go took '
    + Object.keys(ONES).join(' ')).split(' '));

  const tidy = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/\bper ?cent\b/g, '%').replace(/\s*%/g, '% ')
    .replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})(?:[ -](${Object.keys(ONES).join('|')}))?(?=%| min)`, 'g'), (_, t, o) => TENS[t] + (ONES[o] || 0))
    .replace(new RegExp(`\\b(${Object.keys(ONES).join('|')})(?=%| min| hour)`, 'g'), (_, o) => ONES[o])
    .replace(new RegExp(`\\bat (${Object.keys(ONES).join('|')})\\b`, 'g'), (_, o) => `at ${ONES[o]}`);
  /** One form for one and many: berries and berry, tomatoes and tomato. */
  const stem = (w) => (w.length < 4 || /ss$|us$/.test(w) ? w : w.replace(/ies$/, 'y').replace(/(o|ch|sh)es$/, '$1').replace(/s$/, ''));

  /** True when one letter was changed, added or lost. */
  function close(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let j = 0; while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  }

  /** Every way to say a food, by its stemmed words. The person's own foods come last in the list and win. */
  function words(foods) {
    const map = new Map();
    for (const f of foods) for (const name of [...(f.say || []), f.name]) { const key = tidy(name).split(/[^a-z0-9]+/).filter(Boolean).map(stem).join(' '); if (key) map.set(key, f); }
    return map;
  }
  function look(map, key) {
    if (map.has(key)) return map.get(key);
    // Dictation misspells long words. A short one would turn into another food.
    if (key.length < 6) return null;
    for (const [k, f] of map) if (k.length >= 6 && k[0] === key[0] && close(k, key)) return f;
    return null;
  }

  /** The last time the clock showed this. Without am or pm, one o'clock is whichever came last. */
  function lastAt(now, hour, minute, half) {
    const hours = half ? [hour % 12 + (half === 'pm' ? 12 : 0)] : hour > 0 && hour < 13 ? [hour % 12, hour % 12 + 12] : [hour], d = new Date(now), all = [];
    for (const back of [0, 1]) for (const h of hours) all.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, h, minute).getTime());
    return Math.max(...all.filter((t) => t <= now));
  }

  /** foods, shares by food id, size, ate, walks in minutes, and unknown words. What was not said is null or empty. */
  function parse(said, foods, now) {
    // "scratch that" and "no wait" start over
    let text = ` ${tidy(said).split(/\b(?:no,? wait|scratch that|start over)\b/).at(-1)} `, ate = null, size = null;
    const walks = [], take = (rule, act) => { text = text.replace(rule, (...m) => { const keep = act(...m); return keep === false ? m[0] : ' , '; }); };

    const LONG = '(?:(\\d+)[ -]?min(?:ute)?s?|(half an hour)|(?:an|(\\d+(?:\\.\\d+)?)) hours?( and a half)?)';
    const minutes = (m, half, h, more) => (m ? +m : half ? 30 : (h ? +h : 1) * 60 + (more ? 30 : 0));
    const walk = (...m) => { const n = Math.round(minutes(...m.slice(1, 5))); if (!(n > 0 && n <= 1440)) return false; walks.push(n); };
    take(new RegExp(`\\b(?:i )?(?:went (?:for|on) an? )?walk(?:ed|ing)?(?: for)?(?: about| around)? ${LONG}`, 'g'), walk);
    take(new RegExp(`\\b${LONG}(?: of)?(?: walk(?:ing)?)\\b`, 'g'), walk);
    take(new RegExp(`\\b${LONG} ago\\b`), (...m) => { ate = now - minutes(...m.slice(1, 5)) * 60e3; });
    take(/\bat (\d{1,2})(?:[:.](\d{2}))? ?(?:([ap])\.?m\b\.?|oclock\b)?(?!\d|%)/, (_, h, m, half) => { if (+h > 23 || +(m || 0) > 59 || (half && +h > 12)) return false; ate = lastAt(now, +h, +(m || 0), half && `${half}m`); });

    const list = text.replace(/%/g, ' % ').split(/[^a-z0-9%.]+/).map((x) => x.replace(/^\.+|\.+$/g, '')).filter(Boolean), map = words(foods);
    const found = [], shares = {}, unknown = [];
    let waiting = null, before = null, last = null, stray = [];
    const flush = () => { if (stray.length) unknown.push(stray.join(' ')); stray = []; };
    for (let i = 0; i < list.length;) {
      if (/^\d+(\.\d+)?$/.test(list[i]) && list[i + 1] === '%') {
        flush();
        const n = Math.min(99, Math.round(+list[i])); i += 2;
        // "30% chicken" or "chicken 30%": the first one shows which way round it goes
        if (before == null) before = !last;
        if (n < 1) continue;
        if (before) waiting = n; else if (last) shares[last.id] = n;
        continue;
      }
      let hit = null, n = Math.min(4, list.length - i);
      for (; n > 0 && !hit; n--) hit = look(map, list.slice(i, i + n).map(stem).join(' '));
      if (hit) {
        flush(); i += n + 1; last = hit;
        if (!found.includes(hit)) found.push(hit);
        if (waiting) { shares[hit.id] = waiting; waiting = null; }
        continue;
      }
      const w = list[i++];
      if (SIZE[w]) { size = SIZE[w]; flush(); } else if (FILLER.has(w) || FILLER.has(stem(w)) || /^[\d%.]+$/.test(w)) flush(); else stray.push(w);
    }
    flush();
    return { foods: found, shares, size, ate, walks, unknown };
  }

  root.Speech = { parse };
})(globalThis);
