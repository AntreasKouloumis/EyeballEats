// The forms about the person, the usual day and the usual foods. The first start and the settings both use them.
// Each one draws into a box and returns save(state, now), which writes only what was changed.
(function (root) {
  const L = root.Logic;
  const make = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text != null) e.textContent = text; return e; };
  const button = (text, name, act) => { const b = make('button', name, text); b.type = 'button'; b.onclick = act; return b; };
  const field = (type, value, more = {}) => Object.assign(make('input'), { type, value: value ?? '', ...more });
  const row = (label, input) => { const l = make('label', '', label + ' '); l.append(input); return l; };
  const choice = (options, value) => { const s = make('select'); for (const [v, text] of options) s.add(new Option(text, v, false, v === value)); return s; };
  const card = (...inside) => { const c = make('div', 'card'); c.append(...inside); return c; };
  const number = (input) => { const n = parseFloat(input.value); return Number.isFinite(n) && n >= +input.min && n <= +input.max ? n : null; };
  const QUADS = { protein: 'Protein', carbs: 'Carbs', plants: 'Fruit and vegetables', extras: 'Fats and extras' };

  function person(box, state) {
    const x = L.me(state) || {}, year = new Date().getFullYear();
    const weight = field('number', x.weight, { min: 30, max: 300, step: .1, inputMode: 'decimal' }), height = field('number', x.height, { min: 120, max: 230, inputMode: 'numeric' }), born = field('number', x.born, { min: year - 110, max: year - 16, inputMode: 'numeric' });
    const sex = choice([['', 'Rather not say'], ['f', 'Female'], ['m', 'Male']], x.sex || ''), activity = choice([['desk', 'Mostly sitting'], ['normal', 'A bit of everything'], ['feet', 'On my feet']], x.activity || 'normal');
    const note = make('p', 'note');
    const read = () => ({ weight: number(weight), height: number(height), born: number(born), sex: sex.value, activity: activity.value });
    function tell() {
      const s = L.freshState(); L.setMe(s, 1, read()); const keep = L.maintenance(s, Date.now());
      note.textContent = keep ? `About ${(Math.round(keep / 50) * 50).toLocaleString('en-US')} calories a day keep your weight. The protein goal is ${Math.round(L.proteinGoal(s))} g.` : 'Weight, height and year of birth give your calories. They stay on your devices.';
    }
    for (const e of [weight, height, born, sex, activity]) e.addEventListener('input', tell);
    box.append(card(row('Weight in kg', weight), row('Height in cm', height), row('Year of birth', born), row('Sex, for the formula', sex), row('Ordinary day, without walks', activity), note)); tell();
    const was = JSON.stringify(read());
    return (s, now) => { if (JSON.stringify(read()) !== was) L.setMe(s, now, read()); };
  }

  function day(box, state) {
    let slots = structuredClone(L.me(state)?.slots || L.SLOTS);
    const list = make('ul', 'slots'), minutes = (t) => { const [h, m] = t.split(':').map(Number); return Number.isFinite(h + m) ? h * 60 + m : null; };
    function draw() {
      list.replaceChildren(...slots.map((q, i) => {
        const li = make('li'), name = field('text', q.name, { maxLength: 20, ariaLabel: 'Meal' }), time = field('time', L.clock(q.time), { ariaLabel: 'Usual time' }), share = field('number', q.share, { min: 1, max: 100, ariaLabel: 'Percent of the day', inputMode: 'numeric' });
        name.oninput = () => { q.name = name.value; }; time.oninput = () => { q.time = minutes(time.value) ?? q.time; }; share.oninput = () => { q.share = number(share) ?? q.share; };
        const gone = button('×', 'x', () => { slots.splice(i, 1); draw(); }); gone.ariaLabel = `Remove ${q.name}`; gone.disabled = slots.length < 2;
        const part = make('span', 'part'); part.append(share, '%'); li.append(name, time, part, gone); return li;
      }));
      add.disabled = slots.length >= 8;
    }
    const add = button('Add a meal', '', () => { slots.push({ name: 'Meal', time: 720, share: 10 }); draw(); list.lastChild.firstChild.select(); });
    const head = make('p', '', 'Usual meals, with their share of the day '); head.append(add);
    box.append(card(head, list)); draw();
    /** Sorted, with names that differ and shares that add up to 100. */
    function read() {
      const names = new Set(), out = slots.map((q) => { let name = q.name.trim() || 'Meal'; for (let n = 2; names.has(name); n++) name = `${name.replace(/ \d+$/, '')} ${n}`; names.add(name); return { ...q, name }; }).sort((a, b) => a.time - b.time);
      const shares = L.whole(out.map((q) => q.share)); return out.map((q, i) => ({ ...q, share: shares[i] }));
    }
    const was = JSON.stringify(read());
    return (s, now) => { if (JSON.stringify(read()) !== was) L.setMe(s, now, { slots: read() }); };
  }

  function foods(box, state) {
    const all = L.foods(state), picked = new Map(all.filter((f) => f.usual).map((f) => [f.id, { ...f }])), was = new Map(structuredClone([...picked])), fresh = [];
    const list = make('ul', 'picked'), seek = field('text', '', { maxLength: 40, placeholder: 'Find or add a food', ariaLabel: 'Find or add a food', autocomplete: 'off' }), chips = make('div', 'chips'), head = make('p', 'note');
    const KEYS = ['serve', 'quad', 'kcal', 'p'];
    let open = null;
    function item(f) {
      const li = make('li'), serve = field('number', f.serve, { min: 1, max: 1500, ariaLabel: `Normal portion of ${f.name} in grams`, inputMode: 'numeric' }), part = make('span', 'part');
      serve.oninput = () => { f.serve = number(serve) ?? f.serve; }; part.append(serve, 'g');
      const name = button(f.name, 'name', () => { open = open === f.id ? null : f.id; draw(); }); name.ariaExpanded = open === f.id; name.title = 'Change its values';
      const gone = button('×', 'x', () => { picked.delete(f.id); draw(); }); gone.ariaLabel = `Remove ${f.name}`;
      li.append(name, part, gone);
      if (open === f.id) {
        const quad = choice(Object.entries(QUADS), f.quad), kcal = field('number', f.kcal, { min: 0, max: 900, inputMode: 'numeric' }), p = field('number', f.p, { min: 0, max: 100, step: .1, inputMode: 'decimal' });
        quad.onchange = () => { f.quad = quad.value; }; kcal.oninput = () => { f.kcal = number(kcal) ?? f.kcal; }; p.oninput = () => { f.p = number(p) ?? f.p; };
        const more = make('div', 'more'); more.append(row('Kind', quad), row('Calories in 100 g', kcal), row('Protein in 100 g', p)); li.append(more);
      }
      return li;
    }
    function draw() {
      head.textContent = picked.size ? 'Your usual foods, with a normal portion as you guess it.' : 'Tap what you usually eat.';
      list.replaceChildren(...[...picked.values()].map(item)); list.hidden = !picked.size; drawChips();
    }
    function drawChips() {
      const word = seek.value.trim(), left = [...all, ...fresh].filter((f) => !picked.has(f.id)), hits = word ? find(left, word) : left;
      chips.replaceChildren(...Object.entries(QUADS).flatMap(([quad, title]) => {
        const here = hits.filter((f) => f.quad === quad); if (!here.length) return [];
        const div = make('div'); div.append(make('h3', '', title), ...here.map((f) => button(f.name, `chip ${quad}`, () => { picked.set(f.id, { ...f }); seek.value = ''; draw(); }))); return [div];
      }));
      if (word && !all.some((f) => f.name.toLowerCase() === word.toLowerCase())) {
        const div = make('div'); div.append(make('h3', '', `Add "${word}" as`), ...Object.entries(QUADS).map(([quad, title]) => button(title, `chip ${quad}`, () => {
          const f = { ...typical(word, quad), id: `new-${fresh.length}`, fresh: true }; fresh.push(f); picked.set(f.id, f); open = f.id; seek.value = ''; draw();
        }))); chips.append(div);
      }
    }
    seek.oninput = drawChips; seek.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); chips.querySelector('.chip')?.click(); } };
    box.append(card(head, list), seek, chips); draw();
    return (s, now) => {
      for (const f of picked.values()) {
        if (f.fresh) { const { id, fresh: _, ...food } = f; L.addFood(s, now, food); continue; }
        const old = was.get(f.id), base = old || all.find((x) => x.id === f.id), next = Object.fromEntries(KEYS.filter((k) => f[k] !== base[k]).map((k) => [k, f[k]]));
        if (!old || Object.keys(next).length) L.setFood(s, now, f.id, { ...next, usual: true });
      }
      for (const id of was.keys()) if (!picked.has(id)) L.setFood(s, now, id, { usual: false });
    };
  }

  /** Foods whose name or other name has a word that starts like this. */
  function find(list, word) {
    const w = word.toLowerCase(), starts = (name) => (` ${name.toLowerCase()}`).includes(` ${w}`);
    return list.filter((f) => starts(f.name) || f.say.some(starts));
  }
  /** A new food starts with the values that are usual for its corner. */
  const TYPICAL = { protein: [190, 24, 1, 10, 150], carbs: [150, 5, 29, 1.5, 200], plants: [45, 1.5, 9, .3, 120], extras: [250, 6, 22, 15, 40] };
  function typical(name, quad) { const [kcal, p, c, f, serve] = TYPICAL[quad]; return { name: name.charAt(0).toUpperCase() + name.slice(1), quad, kcal, p, c, f, serve, say: [], usual: true }; }

  root.Forms = { make, button, QUADS, person, day, foods, find, typical };
})(globalThis);
