// The plate: foods in four quadrants, and shares set by pulling the borders between them.
(function (root) {
  const L = root.Logic, { make, button, QUADS } = root.Forms, $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2, R = 100, HUBS = { small: 36, normal: 40, big: 45 }, NS = 'http://www.w3.org/2000/svg';
  // How far from a border a finger still takes hold of it, in units of the plate
  const GRAB = 30;
  let on = null, host = null, drag = null, chip = null, quiet = false;

  const svg = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const at = (share, r) => { const a = share / 100 * TAU - TAU / 4; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const xy = (p) => p.map((v) => v.toFixed(2)).join(' ');

  // ---- The plate ----
  function drawPlate() {
    const { parts } = on.meal, HUB = HUBS[on.meal.size] || HUBS.normal, all = [svg('circle', { r: 108, class: 'rim' })], x = L.content({ ...on.meal, parts }), secret = !on.id && !L.knows(host.state(), parts);
    if (!parts.length) all.push(svg('circle', { r: R, class: 'bare' }));
    let from = 0; const ends = [];
    for (const p of parts) {
      const to = from + p.share, big = p.share > 50 ? 1 : 0;
      all.push(parts.length === 1 ? svg('circle', { r: R, class: `wedge ${p.quad}` }) : svg('path', { class: `wedge ${p.quad}`, d: `M0 0L${xy(at(from, R))}A${R} ${R} 0 ${big} 1 ${xy(at(to, R))}Z` }));
      ends.push(to); from = to;
    }
    from = 0;
    for (const p of parts) {
      const [tx, ty] = parts.length === 1 ? [0, -68] : at(from + p.share / 2, 70); from += p.share;
      // In a narrow piece only the share fits. Its name stands on the lit food below.
      if (p.share >= 6) { const room = p.share >= 14, name = p.name.length > 11 ? `${p.name.slice(0, 10)}.` : p.name; if (room) all.push(svg('text', { x: tx, y: ty - 2, class: 'name' }, name)); all.push(svg('text', { x: tx, y: ty + (room ? 11 : 4), class: 'share' }, `${p.share}%`)); }
    }
    all.push(svg('circle', { r: HUB, class: 'hub' }), svg('text', { y: parts.length ? -6 : -2, class: 'kcal' }, parts.length ? (secret ? '?' : `${Math.round(x.kcal / 10) * 10}`) : 'Empty'), svg('text', { y: parts.length ? 7 : 12, class: 'unit' }, parts.length ? 'kcal' : 'pick a food'));
    if (parts.length) all.push(svg('text', { y: 23, class: 'gram' }, secret ? 'you guess first' : `${Math.round(x.p)} g protein`));
    if (parts.length > 1) ends.forEach((end, i) => {
      const [hx, hy] = at(end, R), next = parts[(i + 1) % parts.length], h = svg('circle', { cx: hx.toFixed(2), cy: hy.toFixed(2), r: 7.5, class: 'grip', tabindex: 0, role: 'slider', 'aria-label': `Border between ${parts[i].name} and ${next.name}`, 'aria-valuemin': 1, 'aria-valuemax': parts[i].share + next.share - 1, 'aria-valuenow': parts[i].share, 'aria-valuetext': `${parts[i].name} ${parts[i].share}%, ${next.name} ${next.share}%` });
      h.dataset.i = i; if (drag?.i === i) h.classList.add('held'); all.push(h);
    });
    const kept = document.activeElement?.dataset?.i; $('ink').replaceChildren(...all); Holo.plate(parts, HUB, drag?.i);
    if (kept != null) $('ink').querySelector(`[data-i="${kept}"]`)?.focus();
  }
  function spot(e) { const r = $('plate').getBoundingClientRect(), k = 236 / Math.min(r.width, r.height); return [(e.clientX - r.left - r.width / 2) * k, (e.clientY - r.top - r.height / 2) * k]; }
  const shareAt = ([x, y]) => ((Math.atan2(y, x) + TAU / 4 + TAU) % TAU) / TAU * 100;
  $('plate').addEventListener('pointerdown', (e) => {
    const p = spot(e), far = Math.hypot(...p), { parts } = on.meal;
    if (e.button || drag || parts.length < 2 || far < 28 || far > 125) return;
    // The nearest border, measured along the circle the finger is on
    let end = 0, best = null;
    parts.forEach((x, i) => { end += x.share; const d = Math.abs(shareAt(p) - end), away = Math.min(d, 100 - d) / 100 * TAU * far; if (away < GRAB && (!best || away < best.away)) best = { i, away }; });
    if (!best) return;
    e.preventDefault(); $('plate').setPointerCapture(e.pointerId);
    drag = { i: best.i, last: shareAt(p), sum: 0, parts, id: e.pointerId }; host.buzz(10); drawPlate();
  });
  $('plate').addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = shareAt(spot(e)), d = (now - drag.last + 150) % 100 - 50;
    drag.last = now; drag.sum += d;
    const was = on.meal.parts[drag.i].share; on.meal.parts = L.pull(drag.parts, drag.i, drag.sum);
    if (on.meal.parts[drag.i].share !== was) { drawPlate(); drawShares(); }
  });
  const loose = (e) => { if (!drag || e.pointerId !== drag.id) return; drag = null; drawPlate(); };
  $('plate').addEventListener('pointerup', loose); $('plate').addEventListener('pointercancel', loose);
  $('plate').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key], i = e.target.dataset?.i;
    if (!step || i == null) return;
    e.preventDefault(); on.meal.parts = L.pull(on.meal.parts, +i, step); drawPlate(); drawShares();
  });

  // ---- The foods ----
  function toggle(f, b) {
    const there = on.meal.parts.some((x) => x.food === f.id);
    if (!there && on.meal.parts.length >= 12) { host.say('Twelve foods fit on a plate.'); return; }
    Object.assign(on.meal, there ? L.without(on.meal, f.id) : L.withFood(on.meal, f)); if (there) Sound.thump(); else Sound.plop(); host.buzz(12); if (!there) { const [x, y] = Fx.middle(b); Fx.crumbs(x, y, 9, getComputedStyle(b).getPropertyValue('--c'), .7); }
    if ($('seek').value) $('seek').value = '';
    draw(); if (!there) tell(f);
  }
  // What a food can do shows over the plate for a moment, and touches go through it
  let tellTimer = 0;
  function tell(f) { const p = Kitchen.powerOf(f), box = $('power'); box.replaceChildren(make('b', '', `${f.name}: ${p.name}`), make('span', '', p.line)); box.hidden = false; clearTimeout(tellTimer); tellTimer = setTimeout(() => { box.hidden = true; }, 2800); }
  function drawFoods() {
    const all = L.foods(host.state()), word = $('seek').value.trim(), usual = all.filter((f) => f.usual), there = new Map(on.meal.parts.map((x) => [x.food, x]));
    // A food that was deleted since still lies on this plate
    const gone = on.meal.parts.filter((x) => !all.some((f) => f.id === x.food)).map((x) => ({ ...x, id: x.food, serve: 100, say: [] }));
    const show = word ? Forms.find(all, word) : [...(usual.length ? all.filter((f) => f.usual || there.has(f.id)) : all), ...gone];
    $('quads').replaceChildren(...Object.entries(QUADS).map(([quad, title]) => {
      const s = make('section', quad), box = make('div', 'chips'); s.dataset.quad = quad;
      box.append(...show.filter((f) => f.quad === quad).map((f) => {
        const b = button(f.name, `chip ${quad}`, () => { if (!quiet) toggle(f, b); }); b.dataset.food = f.id; b.ariaPressed = there.has(f.id); b.append(make('i')); return b;
      }));
      s.append(make('h3', '', title), box); return s;
    }));
    drawShares();
  }
  function drawShares() { for (const b of $('quads').querySelectorAll('.chip')) { const p = on.meal.parts.find((x) => x.food === b.dataset.food); b.lastChild.textContent = p ? ` ${p.share}%` : ''; } }
  function drawSize() {
    $('size').replaceChildren(...Object.keys(L.SIZES).map((size) => { const b = button(size.charAt(0).toUpperCase() + size.slice(1), '', () => { on.meal.size = size; drawSize(); drawPlate(); }); b.setAttribute('role', 'radio'); b.ariaChecked = on.meal.size === size; return b; }));
  }
  function drawStrange() {
    const box = $('strange'); box.hidden = !on.unknown.length;
    box.replaceChildren('New to me: ', ...on.unknown.map((word) => button(word, 'chip', () => place(word))));
  }
  function drawHead() {
    const plan = L.planFor(host.state(), on.meal.ate, on.id);
    $('mealName').textContent = on.id && on.meal.ate === on.was ? on.name : plan ? plan.name : 'Meal';
    $('eat').disabled = !on.meal.parts.length; $('eat').textContent = on.id ? 'Save' : 'Eat'; $('mealGone').hidden = !on.id;
  }
  function draw() { drawHead(); drawPlate(); drawSize(); drawFoods(); drawStrange(); }

  // ---- The four corners: where a new food belongs, or one that lies in the wrong one ----
  const corners = $('corners');
  corners.append(...Object.entries(QUADS).map(([quad, title]) => { const b = button(title, quad, () => { const act = corners.act; shut(); act?.(quad); }); b.dataset.quad = quad; return b; }));
  function ask(text, act) { corners.firstElementChild.textContent = text; corners.act = act; corners.hidden = false; }
  function shut() { corners.hidden = true; corners.act = null; }
  corners.addEventListener('click', (e) => { if (e.target === corners || e.target.tagName === 'P') shut(); });
  function place(word) {
    ask(`Where does ${word} belong?`, (quad) => {
      const { id } = host.change((s, now) => L.addFood(s, now, Forms.typical(word, quad)));
      on.unknown = on.unknown.filter((x) => x !== word); Object.assign(on.meal, L.withFood(on.meal, L.foods(host.state()).find((f) => f.id === id))); Sound.thump(); draw();
    });
    corners.querySelector('button').focus();
  }
  $('quads').addEventListener('pointerdown', (e) => { const b = e.target.closest('.chip'); quiet = false; if (b && !e.button) chip = { b, id: b.dataset.food, x: e.clientX, y: e.clientY, pointer: e.pointerId }; });
  document.addEventListener('pointermove', (e) => {
    if (!chip || e.pointerId !== chip.pointer) return;
    const x = e.clientX - chip.x, y = e.clientY - chip.y;
    if (!chip.ghost) {
      // On a touch screen up and down scrolls, and the browser takes the finger over
      if (Math.hypot(x, y) < 12 || (e.pointerType !== 'mouse' && Math.abs(x) < Math.abs(y))) return;
      quiet = true; chip.ghost = make('div', `chip ${chip.b.parentNode.parentNode.dataset.quad}`, chip.b.firstChild.data); chip.ghost.id = 'ghost'; document.body.append(chip.ghost);
      Holo.hold(chip.ghost, chip.b.parentNode.parentNode.dataset.quad, e.clientX, e.clientY); corners.classList.add('drop'); ask(`Drop ${chip.b.firstChild.data} where it belongs.`); Sound.whoosh(); host.buzz(20);
    }
    if (!Holo.moveTo(e.clientX, e.clientY)) chip.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    const over = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.parentNode === corners && el.dataset.quad) || null;
    if (over !== chip.over) { chip.over?.classList.remove('over'); over?.classList.add('over'); chip.over = over; if (over) host.buzz(10); }
  });
  function drop(e) {
    if (!chip || e.pointerId !== chip.pointer) return;
    const { id, ghost, over } = chip; chip = null; if (!ghost) return;
    ghost.remove(); Holo.drop(); over?.classList.remove('over'); corners.classList.remove('drop'); shut(); setTimeout(() => { quiet = false; });
    const quad = e.type === 'pointerup' && over?.dataset.quad, f = L.foods(host.state()).find((x) => x.id === id);
    if (!quad || !f || f.quad === quad) return;
    host.change((s, now) => L.setFood(s, now, id, { quad })); on.meal.parts = on.meal.parts.map((x) => (x.food === id ? { ...x, quad } : x)); Sound.thump(); draw();
  }
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);

  // ---- Open and shut ----
  /** [meal] is an existing one to change, or null. [how] may hold ate and what was understood from speech. */
  function open(meal, how = {}) {
    hush(); if (meal) on = { id: meal.id, was: meal.ate, name: meal.plan ? meal.plan.name : 'Meal', unknown: [], meal: structuredClone({ ate: meal.ate, size: meal.size, grams: meal.grams, parts: meal.parts }) };
    else on = { id: null, unknown: [], meal: { ate: how.ate || host.now(), size: 'normal', grams: 0, parts: [] } };
    $('seek').value = ''; const d = new Date(on.meal.ate); $('mealTime').value = L.clock(d.getHours() * 60 + d.getMinutes());
    $('table').hidden = false; $('app').inert = true; add(how);
  }
  /** Puts what was said onto the open plate. */
  function add({ foods = [], shares = {}, size, unknown = [], ate } = {}) {
    if (Object.keys(shares).length) { const known = L.foods(host.state()), old = on.meal.parts.map((x) => known.find((f) => f.id === x.food)).filter(Boolean); Object.assign(on.meal, L.plate([...old, ...foods], shares)); } else for (const f of foods) Object.assign(on.meal, L.withFood(on.meal, f));
    if (size) on.meal.size = size;
    if (ate) { on.meal.ate = ate; $('mealTime').value = L.clock(L.minuteOf(ate)); }
    on.unknown = [...new Set([...on.unknown, ...unknown])]; draw();
  }
  function close() { hush(); shut(); on = null; drag = null; clearTimeout(tellTimer); $('power').hidden = true; Holo.clear(); $('table').hidden = true; $('app').inert = false; }
  $('tableShut').onclick = () => close();
  $('mealTime').onchange = () => {
    const [h, m] = $('mealTime').value.split(':').map(Number); if (!Number.isFinite(h + m)) return;
    // A time still to come was yesterday
    const d = new Date(on.id ? on.was : host.now()); d.setHours(h, m, 0, 0); if (d > host.now()) d.setDate(d.getDate() - 1);
    on.meal.ate = d.getTime(); drawHead();
  };
  $('seek').oninput = drawFoods;
  $('seek').onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const said = $('seek').value.trim(); if (!said) return; $('seek').value = ''; add(Speech.parse(said, L.foods(host.state()), host.now())); };
  $('eat').onclick = () => { const { id, meal } = on; if (id || L.knows(host.state(), meal.parts)) { close(); host.eat(id, meal); return; } ask4(meal, (how) => { close(); host.eat(null, { ...meal, ...how }); }); };

  // ---- The guess ----
  // The reading stays hidden until the person has said a number. [then] hears { guess } and, with a kitchen scale, the true weight.
  let asked = null;
  function ask4(meal, then) {
    asked = { meal, then }; $('guessWhat').textContent = `${{ small: 'Small: ', big: 'Big: ' }[meal.size] || ''}${meal.parts.map((p) => p.name).join(', ')}`;
    $('guessKcal').value = 400; $('guessP').value = 20; $('scale').value = ''; $('guess').hidden = false; $('table').inert = $('app').inert = true; says(); $('guessKcal').focus({ preventScroll: true });
  }
  function says() { $('kcalSays').replaceChildren(Number($('guessKcal').value).toLocaleString('en-US'), make('small', '', ' kcal')); $('pSays').replaceChildren($('guessP').value, make('small', '', ' g')); }
  function hush() { if (!asked) return false; asked = null; $('guess').hidden = true; $('table').inert = false; $('app').inert = !!on; return true; }
  for (const id of ['guessKcal', 'guessP']) $(id).oninput = says;
  $('guess').addEventListener('click', (e) => { const b = e.target.closest('[data-of]'); if (e.target === $('guess')) hush(); if (!b) return; $(b.dataset.of).value = Number($(b.dataset.of).value) + Number(b.dataset.by); Sound.key(); says(); });
  function answer(guess) {
    if (!asked) return; const { meal, then } = asked, w = Math.round(Number($('scale').value)); hush();
    // The scale knows the weight of the whole plate, so the size says nothing anymore
    then({ guess, ...(w >= 1 && w <= 3000 && { grams: w, size: 'normal', weighed: true }) });
  }
  $('guess').querySelector('form').onsubmit = (e) => { e.preventDefault(); answer({ kcal: Number($('guessKcal').value), p: Number($('guessP').value) }); };
  $('guessNot').onclick = () => answer(null);
  $('mealGone').onclick = () => { const { id } = on; close(); host.remove(id); };

  root.Table = {
    start(h) { host = h; }, open, add, close, guess: ask4, isOpen: () => !!(on || asked), busy: () => !!(drag || chip?.ghost),
    /** The back key: first the corners, then the plate. */
    back() { if (hush()) return true; if (!corners.hidden) { shut(); return true; } if (on) { close(); return true; } return false; },
  };
})(globalThis);
