// The scene in 3D: the kitchen with its flask, the eye that is a plate, the panes of glass and the score. The page lays things out and holds the words,
// and every frame each piece of text gets the same matrix as the object it sits on. Without WebGL the page stays flat and works the same.
(function (root) {
  const { EYE, mul, move, grow, rotX, rotY, rotZ, all, round, rect, disc, solid, ball, lid, hoop, lathe } = G3;
  const $ = (id) => document.getElementById(id), calm = Stage.calm, clamp = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const TAU = Math.PI * 2, G = G3.open($('scene')), none = () => {};
  if (!G) { root.Holo = { plate: none, day: none, hold: none, moveTo: none, drop: none, chomp: none, verdict: none, changed: none, jar: none, poke: none, react: none, hush: none, clear: none, fill: none, grow: none, flat: true, pay: (n, kinds, land) => land(n), spot: () => [innerWidth / 2, innerHeight / 3] }; return; }
  document.body.classList.add('deep');

  // ---- Where the eye looks: the mouse, a finger, the text field, or how the phone is held ----
  const target = { x: 0, y: 0 }, look = { x: 0, y: 0 }, mouse = { x: -1e4, y: -1e4 }, AWAKE = 12000;
  let seen = performance.now(), level = null;
  const stir = () => { seen = performance.now(); Stage.wake(); };
  const aim = (x, y) => { target.x = clamp(x / innerWidth * 2 - 1); target.y = clamp(y / innerHeight * 2 - 1); stir(); };
  function see(e) { mouse.x = e.clientX; mouse.y = e.clientY; aim(e.clientX, e.clientY); }
  addEventListener('pointermove', see, { passive: true }); addEventListener('pointerdown', (e) => { see(e); if (score) score.leave = true; }, { passive: true });
  const leave = () => { mouse.x = mouse.y = -1e4; };
  document.documentElement.addEventListener('pointerleave', leave); addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); });
  addEventListener('focusin', (e) => { const r = e.target.getBoundingClientRect(); aim(r.left + r.width / 2, r.top + r.height / 2); });
  function held(e) {
    if (e.gamma == null) return;
    // However the phone is held becomes level after a moment
    if (!level) level = { x: e.gamma, y: e.beta };
    const x = e.gamma - level.x, y = e.beta - level.y;
    level.x += x * .02; level.y += y * .02;
    // A hand is never quite still. Below this, the page may sleep.
    if (Math.abs(x) > 90 || Math.hypot(x / 22 - target.x, y / 22 - target.y) < .07) return;
    target.x = clamp(x / 22); target.y = clamp(y / 22); stir();
  }
  function feel() { removeEventListener('deviceorientation', held); level = null; if (!document.hidden && !calm.matches && matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', held); if (!document.hidden) stir(); }
  document.addEventListener('visibilitychange', feel);

  // ---- Movement ----
  let moving = false;
  /** Pulls o[key] to a value like a spring. Remembers its speed next to it. */
  function spring(o, key, to, dt, stiff = 260, damp = 20) {
    if (calm.matches) { o[key] = to; return; }
    const v = 'v' + key; o[v] = (o[v] || 0) + ((to - o[key]) * stiff - (o[v] || 0) * damp) * dt; o[key] += o[v] * dt;
    if (Math.abs(o[v]) < .02 && Math.abs(to - o[key]) < .002) { o[key] = to; o[v] = 0; } else moving = true;
  }

  // ---- Text on objects ----
  const LENS = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1 / EYE, 0, 0, 0, 1];
  /** Puts an element, whose middle lies at x, y from the middle of the screen, onto the face of an object. */
  function stick(el, x, y, M, z = 0, show = 1) {
    const F = mul(M, move(0, 0, z)), away = F[8] * -F[12] + F[9] * -F[13] + F[10] * (EYE - F[14]) <= 0, see = away || show < .02 ? 'hidden' : '';
    if (el.style.visibility !== see) el.style.visibility = see;
    if (see) return;
    el.style.transform = `matrix3d(${all(move(-x, -y), LENS, F).map((v) => +v.toFixed(6)).join()})`;
    if (el.fade !== show) { el.fade = show; el.style.opacity = show >= 1 ? '' : show.toFixed(2); }
  }
  /** Where the page puts an element, without its transform. */
  function place(el) {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
    return { x: x + el.offsetWidth / 2, y: y + el.offsetHeight / 2, w: el.offsetWidth, h: el.offsetHeight };
  }

  // ---- Materials: roughness, shine, film and glass edge ----
  const TEAL = [.08, .80, .74], GOO = [.46, .80, .10], WHITE = [.82, .79, .70, 1], BRASS = [.52, .34, .12, 1], STEEL = [.30, .8, .25, 0], PANE = [.05, 1.2, .5, 1], KINDS = { protein: [1, .30, .22], carbs: [1, .62, .14], plants: [.34, .85, .26], extras: [.42, .42, 1] }, ORDER = Object.keys(KINDS);
  const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k], blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  let bodies, glass, under, lights, cam, W2 = 0, H2 = 0;
  const put = (key, shape, M, how) => { (how.see ? glass : bodies).push({ mesh: G.mesh(key, shape), M, z: M[14], half: [1, 1], ...how }); };
  const slab = (w, h, d, c, b = Math.min(3, d / 2)) => [`s${Math.round(w)}/${Math.round(h)}/${d}/${c}/${b}`, () => solid(round(rect(w, h), c, 7), d, b, 3)];
  const glowAt = (M, w, h, color, k, kind = 0, clip) => { if (k > .005) lights.push({ M, w, h, color: [...color, k], kind, clip }); };
  const shadow = (M, w, h, k, clip) => { if (k > .01) under.push({ M, w: w / 2 + 26, h: h / 2 + 26, color: [0, 0, 0, k], kind: 2, clip }); };

  // ---- The page, measured ----
  // Every element here lies on a pane of its own
  const PANES = [
    ['day', '#app > #under', { r: 16, tilt: 2.5 }], ['day', '#day .row', { r: 13, tilt: 7, row: true }], ['day', '#said', { r: 13, tilt: 2, field: true }], ['day', '#empty', { r: 13, tilt: 9, key: true }], ['day', '#talk', { r: 15, tilt: 4, key: true, main: true }],
    ['table', '#size', { r: 12, tilt: 2 }], ['table', '#seek', { r: 12, tilt: 2, field: true }], ['table', '#quads section', { r: 13, tilt: 5 }], ['table', '#mealGone', { r: 14, tilt: 8, key: true }], ['table', '#eat', { r: 14, tilt: 4, key: true, main: true }],
    ['day', '#peek', { r: 14, tilt: 7, row: true, key: true }], ['chart', '#sheet', { r: 20, tilt: 3, board: true }], ['book', '#bookShut', { r: 14, tilt: 4, key: true }], ['day', '#bookOpen', { r: 12, tilt: 5, row: true, key: true }], ['chart', '#dayCard', { r: 15, tilt: 2 }], ['chart', '#older', { r: 14, tilt: 6, key: true }], ['chart', '#newer', { r: 14, tilt: 6, key: true }],
    ['corners', '#corners button', { r: 24, tilt: 5 }], ['first', '#firstBack', { r: 14, tilt: 8, key: true }], ['first', '#firstNext', { r: 14, tilt: 4, key: true, main: true }],
  ];
  const list = $('day'), shown = { day: () => !$('app').inert && $('first').hidden, table: () => !$('table').hidden, corners: () => !$('corners').hidden, first: () => !$('first').hidden, chart: () => !$('chart').hidden, book: () => !$('book').hidden }, enter = { chart: { v: 0 }, book: { v: 0 }, day: { v: 0 }, table: { v: 0 }, corners: { v: 0 }, first: { v: 0 } };
  let panes = new Map(), home = null, frame3 = null, dirty = true, scroll = 0, pull = 0;
  function measure() {
    dirty = false; W2 = innerWidth / 2; H2 = innerHeight / 2; const kept = new Map();
    for (const g in shown) if (!shown[g]()) enter[g] = { v: 0 };
    for (const [group, css, how] of PANES) if (shown[group]()) document.querySelectorAll(css).forEach((el, i) => {
      if (!el.offsetWidth) return;
      const key = css + (el.dataset.id || el.dataset.quad || i), now = place(el), old = panes.get(key), it = old || { z: 0, tx: 0, ty: 0, rx: 0, hot: 0, oy: 0 };
      if (old && how.row && !calm.matches) it.oy += it.y - now.y;
      if (el.classList.contains('new') && it.el !== el && !calm.matches) { it.z = 210; it.rx = -60; it.hot = 1; }
      kept.set(key, Object.assign(it, now, { el, group, how, state: how.row ? el.className : '', color: KINDS[el.dataset.quad] }));
    });
    panes = kept; frame3 = place(list); scroll = clamp(scroll, 0, most());
    const p = shown.table() ? place($('plate')) : null, c = [...$('corners').querySelectorAll('button')];
    if (shown.corners() && $('corners').classList.contains('drop')) { const y = c.reduce((n, el) => n + place(el).y, 0) / 4; home = { x: W2, y, r: 46, p: 0, up: 1, low: 1 }; } else if (p) home = { x: p.x, y: p.y, r: Math.min(p.w, p.h) / 236 * 106, p: 1, up: 1, low: 1 }; else { const el = shown.first() ? $('firstEye') : shown.book() ? $('bookEye') : shown.chart() ? $('chartEye') : $('dayEye'), q = place(el); home = { x: q.x, y: q.y, r: q.h / 2, p: 0, up: shown.first() ? .86 : .66, low: .84 }; }
    home.plate = p; jarBox = shown.day() ? place($('jar')) : null; shelfBox = jarBox && place($('shelf')); tags = jarBox ? [...document.querySelectorAll('#shelf .tag')].map((el) => ({ el, ...place(el) })) : [];
  }
  const changed = () => { dirty = true; Stage.wake(); };
  addEventListener('resize', changed); new ResizeObserver(changed).observe($('app')); document.fonts?.ready.then(changed);
  new MutationObserver(changed).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'inert'] });

  // The list scrolls together with the panes, so words and glass never drift apart
  let pan = null, slide = 0, dragged = false;
  const most = () => Math.max(0, list.scrollHeight - list.clientHeight);
  list.addEventListener('pointerdown', (e) => { slide = 0; dragged = false; if (!e.button) pan = { y: e.clientY, from: e.clientY, t: e.timeStamp, on: false }; });
  addEventListener('pointermove', (e) => {
    if (!pan) return;
    if (!pan.on && Math.abs(e.clientY - pan.from) > 10) { pan.on = dragged = true; pan.y = e.clientY; }
    if (!pan.on) return;
    const d = pan.y - e.clientY; scroll += d * (scroll < 0 || scroll > most() ? .4 : 1); slide = slide * .5 + d / Math.max(.008, (e.timeStamp - pan.t) / 1000) * .5; pan.y = e.clientY; pan.t = e.timeStamp; stir();
  });
  const loose = (e) => { if (pan && e.timeStamp - pan.t > 90) slide = 0; pan = null; setTimeout(() => { dragged = false; }); }; addEventListener('pointerup', loose); addEventListener('pointercancel', loose);
  // A finger that pulled the list did not mean the row under it
  list.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
  list.addEventListener('wheel', (e) => { pull += e.deltaY * (e.deltaMode ? 30 : 1); stir(); }, { passive: true });
  list.addEventListener('scroll', () => { if (Math.abs(list.scrollTop - clamp(scroll, 0, most())) > 2) { scroll = list.scrollTop; stir(); } });
  function roll(dt) {
    if (!pan && Math.abs(slide) > 6) { scroll += slide * dt; slide *= Math.exp(-3.2 * dt); moving = true; } else if (!pan) slide = 0;
    if (Math.abs(pull) > .3) { const k = pull * (1 - Math.exp(-16 * dt)); scroll += k; pull -= k; if (scroll < 0 || scroll > most()) pull *= .5; moving = true; }
    if (!pan?.on) { const end = clamp(scroll, 0, most()); if (end !== scroll) { scroll = mix(scroll, end, 1 - Math.exp(-14 * dt)); if (Math.abs(scroll - end) < .4) scroll = end; else moving = true; } }
    if (Math.abs(list.scrollTop - scroll) > .3) list.scrollTop = scroll;
  }

  // ---- Panes ----
  /** What a pane is made of: colour and thickness, light in its edge, and how much of both. */
  function stuff(it, on, press) {
    const { how, state, el } = it;
    if (it.group === 'corners') { const over = el.classList.contains('over') ? 1 : 0; return { base: [...blend(tint(it.color, .16), tint(it.color, .60), over), .72], glow: tint(it.color, .55 + over * .8), thick: 4 }; }
    if (it.color) return { base: [...tint(it.color, .10), .62], glow: tint(it.color, .42), thick: 3.4 };
    if (how.main) return { base: el.disabled ? [.04, .12, .12, .7] : [.03, .40 + on * .08, .38 + on * .08, .94], glow: tint(TEAL, el.disabled ? .15 : .7 + on * .4), thick: 6 };
    if (how.field) return { base: [.012, .030, .034, .80], glow: tint(TEAL, el.matches(':focus') ? .8 : .14 + on * .2), thick: 2.6 };
    if (how.board) return { base: [.030, .070, .076, .80], glow: tint(TEAL, .40), thick: 6 };
    if (how.key) return { base: [.07, .13, .15, .80], glow: tint(TEAL, .24 + on * .5), thick: 5 };
    if (/later|missed/.test(state)) return { base: [.020, .036, .040, .34], glow: tint(TEAL, .05 + on * .4), thick: 2, low: true };
    if (/due/.test(state)) return { base: [.03, .12, .12, .62], glow: tint(TEAL, .75 + on * .3), thick: 3.6 };
    return { base: [.055, .100, .112, .66], glow: tint(TEAL, .13 + on * .45), thick: 3.6 };
  }
  function drawPane(it, dt) {
    const { el, how } = it, v = enter[it.group].v, d = frame3, y = how.row ? it.y - list.scrollTop : it.y, stretch = how.row ? scroll - clamp(scroll, 0, most()) : 0;
    if (how.row && Math.abs(y - d.y) > d.h / 2 + it.h) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
    const mx = (mouse.x - it.x) / (it.w / 2), my = (mouse.y - y) / (it.h / 2), on = !hold && !el.disabled && Math.abs(mx) <= 1 && Math.abs(my) <= 1 ? 1 : 0, press = on && el.matches(':active') && !pan?.on ? 1 : 0;
    spring(it, 'z', press ? -9 : on && (how.row || how.key) ? 18 : 0, dt, 420, 24); spring(it, 'tx', on ? mx : 0, dt, 190, 17); spring(it, 'ty', on ? my : 0, dt, 190, 17); spring(it, 'rx', 0, dt, 170, 15); spring(it, 'oy', 0, dt, 210, 21);
    it.hot = Math.max(0, it.hot - dt * 1.3); if (it.hot) moving = true;
    let px = it.x - W2, py = y - H2 - stretch + it.oy, pz = it.z - (1 - v) * 150, rx = it.rx + it.ty * -how.tilt, ry = it.tx * how.tilt * .7, show = clamp(v * 1.4 - .2, 0, 1);
    if (it.group === 'corners') {
      // They swing in from the corners of the screen. The one under the finger comes closer.
      const side = Math.sign(px), end = it.y > home.y ? 1 : -1, off = (1 - v) * 90; spring(it, 'near', el.classList.contains('over') ? 1 : 0, dt, 300, 18); px += side * off; py += end * off; pz = (it.near || 0) * 34; rx = end * (1 - v) * 40; ry = side * (1 - v) * -40;
    } else if (it.group === 'table') show *= 1 - clamp(enter.corners.v * 1.5, 0, 1);
    if (show < .02) { if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden'; return; }
    const s = stuff(it, on, press), M = all(cam, move(px, py, pz), rotX(rx), rotY(ry)), w = it.w, h = it.h, dim = how.row || it.group === 'day' ? 1 - .6 * veil : 1; it.M = M;
    const inside = how.row && Math.abs(it.oy) < 6 && it.z < 60, clip = inside ? [innerHeight - (d.y + d.h / 2), innerHeight - (d.y - d.h / 2), 10, show] : [-1e6, 1e6, 1, show];
    if (!s.low && !how.field) shadow(all(cam, move(px + 8, py + 18 + it.z * .3, -60)), w * .98, h * .9, .62 * show * dim, clip);
    put(...slab(w, h, s.thick, how.r, Math.min(1.4, s.thick / 2)), mul(M, move(0, 0, -s.thick / 2)), { r: how.r, kind: 1, base: s.base, mat: s.low ? [.2, .7, .3, .35] : PANE, half: [w / 2, h / 2], glow: s.glow.map((c, i) => c + TEAL[i] * it.hot * 1.2), heat: it.hot * .3, clip, see: true, dim });
    stick(el, it.x - W2, y - H2, M, 1, show * (how.row || it.group === 'day' ? 1 - .94 * veil : 1));
  }

  // ---- The eye ----
  let meal = [], today = [], hub = 40, grip = null, share = 0;
  const eye = { x: null, y: 0, r: 20, p: 0, up: .66, low: .84, hub: .34, hot: 0, bar: 0, held: 0, last: 0, paying: 0 }, bites = { t: 9, n: 0 }, blink = { at: 2, t: 9 };
  let slices = [];
  /** The pieces of the iris grow and shrink into their new shares. */
  function feed(dt) {
    const want = shown.table() ? meal : today, old = slices, next = want.map((w) => { const s = old.find((x) => x.id === w.id) || { id: w.id, w: 0, lit: 1 }; return Object.assign(s, { to: w.share, k: ORDER.indexOf(w.quad), gone: false }); });
    old.forEach((s, i) => { if (!next.includes(s) && s.w > .4 && next.length < 12) { s.to = 0; next.splice(Math.min(i, next.length), 0, s); } }); slices = next;
    const k = calm.matches ? 1 : 1 - Math.exp(-(grip != null ? 45 : 11) * dt); let sum = 0;
    for (const s of slices) { s.w += (s.to - s.w) * k; if (Math.abs(s.to - s.w) < .05) s.w = s.to; else moving = true; s.lit = Math.max(0, s.lit - dt * 2.2); if (s.lit) moving = true; sum += s.w; }
    const parts = new Float32Array(48).fill(-1); let at = 0; slices.forEach((s, i) => { at += s.w / (sum || 1); s.end = i === slices.length - 1 ? 1.0001 : at; parts.set([s.end, s.k, s.lit, 0], i * 4); });
    if (sum < .5) parts[0] = -1;
    return { parts, bare: 1 - smooth(0, 70, sum) };
  }
  // ---- The flask behind everything: around the plate while one is open, in the free space of the other screens ----
  const flask = { x: null, y: 0, r: 100, core: 0 }, EGG = 1.15, inside = new Set(), lab = Lab.mount(G.gl, () => (flask.x == null ? { x: innerWidth / 2, y: innerHeight / 2, r: 120, core: 0 } : flask));
  function moveFlask(dt) {
    const p = home.plate, d = frame3, short = innerHeight < 700, to = p ? { x: p.x, y: p.y, r: Math.min(W2 * .97, home.r * 1.66) } : shown.first() ? { x: W2, y: H2 * 1.30, r: Math.min(W2 * .80, H2 * .46) } : shown.day() ? { x: W2, y: d.y + d.h * (short ? .02 : -.04), r: Math.min(W2 * .80, d.h * .36) } : { x: W2, y: H2 * 1.10, r: Math.min(W2 * .80, H2 * .48) };
    to.core = p ? home.r * EGG / to.r : 0; if (flask.x == null) Object.assign(flask, to); for (const k of ['x', 'y', 'r', 'core']) spring(flask, k, to[k], dt, 120, 21);
  }
  /** What lies on the plate also swims in the flask, as far as there is room. */
  function fillFlask(parts) {
    if (!lab) return; for (const id of inside) if (!parts.some((x) => x.food === id)) { inside.delete(id); lab.lift(id); }
    for (const x of parts) if (!inside.has(x.food) && inside.size < 8) { inside.add(x.food); lab.drop({ name: x.food, kind: x.quad, share: x.share }); }
  }
  /** The white of the egg around the plate. Its waves stand in the shader of kind 3 too. */
  const white = () => solid(Array.from({ length: 120 }, (_, i) => { const a = i / 120 * TAU, r = EGG + .042 * Math.sin(a * 3 + 1) + .026 * Math.sin(a * 5 - 2) + .012 * Math.sin(a * 9 + 5), c = Math.cos(a), s = Math.sin(a); return [c * r, s * r, c, s]; }), .11, .05, 4);

  /** How far the lids are shut, 0 to 1. A bite shuts them twice, hard. */
  function shut(dt) {
    let k = 0;
    if (bites.t < .17 * bites.n) { bites.t += dt; k = Math.abs(Math.sin(bites.t / .17 * Math.PI)) ** .6; moving = true; } else bites.n = 0;
    if (!calm.matches && home.p < .5) { blink.at -= dt; if (blink.at < 0) { blink.at = 2.2 + Math.random() * 4; blink.t = 0; } if (blink.t < .2) { blink.t += dt; k = Math.max(k, Math.sin(clamp(blink.t / .2, 0, 1) * Math.PI)); moving = true; } }
    return k;
  }
  function drawEye(t, dt) {
    if (eye.x == null || calm.matches) Object.assign(eye, { x: home.x, y: home.y, r: home.r, p: home.p });
    spring(eye, 'x', home.x, dt, 330, 28); spring(eye, 'y', home.y, dt, 330, 28); spring(eye, 'r', home.r, dt, 300, 23); spring(eye, 'p', home.p, dt, 300, 30); spring(eye, 'up', home.up, dt, 200, 20); spring(eye, 'low', home.low, dt, 200, 20);
    const { x, y } = eye, r = Math.max(4, eye.r), p = clamp(eye.p, 0, 1); spring(eye, 'hub', mix(.36, hub / 106, home.p), dt, 240, 13); spring(eye, 'held', grip != null ? 1 : 0, dt, 300, 22);
    eye.hot *= Math.exp(-3 * dt); if (eye.hot < .01) eye.hot = 0; else moving = true;
    const { parts, bare } = feed(dt), closed = shut(dt), gx = clamp(((look.x + 1) * W2 - x) / 240), gy = clamp(((look.y + 1) * H2 - y) / 240), quiet = 1 - .7 * eye.held;
    // In the header it stands a little in front of its pane, so it is moved to stay in its place
    const near = mix(22, 0, p), k0 = (EYE - near) / EYE, sink = .12 * r * p, flat = mix(.92, .36, p), base = all(cam, move((x - W2) * k0, (y - H2) * k0, near - sink), rotX(-gy * 9 * p * quiet), rotY(gx * 9 * p * quiet)), dim = 1 - .55 * veil * (1 - p);
    under.push({ M: all(cam, move(x - W2 + r * .10, y - H2 + r * .24, -40)), w: r * 1.42, h: r * 1.42, color: [0, 0, 0, .8 * dim], kind: 4 });
    glowAt(all(cam, move(x - W2, y - H2, -30)), r * 1.8, r * 1.8, TEAL, (.10 + eye.hot * .5) * dim);
    const top = eye.up * 88 * (1 - closed), low = eye.low * 88 * (1 - closed), end = grip != null && slices[grip] ? slices[grip].end % 1 : eye.last; eye.last = end;
    put('ball', ball, all(base, grow(r, r, r * flat), rotX(-gy * 27 * (1 - p)), rotY(gx * 31 * (1 - p))), { dim, heat: eye.hot, eye: { parts, look: [mix(.70, 100 / 106, p), eye.hub, p, bare], grip: [end, eye.held * 1.6], lids: [-Math.sin(top / 57.3), Math.sin(low / 57.3)], px: 1 / r } });
    const skin = { kind: 4, base: WHITE, mat: [.42, .7, .1, 0], dim }, wide = 1.05;
    if (p < .97 || closed > .01) { put('lid', lid, all(base, grow(r * wide, r * wide, r * flat * wide), rotX(top)), skin); put('lid', lid, all(base, grow(r * wide, r * wide, r * flat * wide), rotX(-low), rotZ(180)), skin); }
    // The plate is the yolk of a fried egg, with a scorch mark for every 5%
    if (p > .04) {
      const k = r * mix(1.5, 1, smooth(0, 1, p)); put('white', white, all(base, move(0, 0, -.02 * r), grow(k), rotZ((1 - p) * 120)), { kind: 3, base: WHITE, mat: [.35, .8, .1, 0], clip: [-1e6, 1e6, 1, smooth(.3, .9, p)], see: p < .95 });
      if (shown.table() && meal.length > 1) slices.forEach((s, i) => { if (s.gone || !s.to) return; const a = s.end * TAU, R = 100 / 106 * r, hot = grip === i ? eye.held : 0, g = r * (.062 + .030 * hot) * smooth(.6, 1, p); put('bead', () => ball(12), all(base, move(Math.sin(a) * R, -Math.cos(a) * R, .15 * r), grow(g)), { base: [.62, .72, .72, 1], mat: [.12, 2.2, .3, 0], glow: tint(TEAL, hot * .9) }); if (hot) glowAt(all(base, move(Math.sin(a) * R, -Math.cos(a) * R, .3 * r)), r * .3, r * .3, TEAL, hot * .8); });
    }
    if (home.plate) stick($('ink'), home.plate.x - W2, home.plate.y - H2, all(base, move(0, 0, .16 * r), grow(r / home.plate.r0)), 0, smooth(.6, .95, p) * (1 - clamp(closed * 2, 0, 1)));
    // At rest it wears the protein of the day as a ring
    if (p < .9 && shown.day()) { spring(eye, 'bar', share, dt, 60, 13); lights.push({ M: all(cam, move((x - W2) * k0, (y - H2) * k0, near)), w: r * 1.5, h: r * 1.5, kind: 5, full: clamp(eye.bar, 0, 1), color: [...(share >= 1 ? TEAL : KINDS.protein), (1 - p) * dim] }); }
  }

  // ---- The jar on the shelf: one eyeball for each one earned today, and they all look at you ----
  const MOST = 28, KIND = ORDER.map((_, k) => { const a = new Float32Array(48).fill(-1); a.set([1.0001, k, 0, 0]); return a; }).concat([new Float32Array(48).fill(-1)]), pile = [], falling = [];
  // Room under the plank for the words
  const FOOT = 36, REST = 3;
  let jarBox = null, shelfBox = null, tags = [], quietFor = 9, lean = 0;
  /** Radius of the jar, of an eye, and half the height it may fill. */
  const jarSize = () => { const J = Math.min(jarBox.w * .38, (jarBox.h - 64) * .46, 84), H = Math.min(J * 1.18, (jarBox.h - 64) / 2); return { J, H, e: J * .26, front: J + 8 }; };
  /** The top of the plank from the middle of the screen. Its front edge, which is nearer and so looks lower, ends right above the words. */
  const plank = (front) => (shelfBox.y + shelfBox.h / 2 - FOOT - H2 - list.scrollTop - (scroll - clamp(scroll, 0, most()))) * (EYE - front) / EYE;
  function settle(dt, { J, H, e }) {
    // Three seconds after the last knock everything lies still, so the page can sleep
    if (quietFor > REST) { if (Math.abs(look.x - lean) < .3) return; quietFor = 1; }
    quietFor += dt; moving = true;
    lean += (look.x - lean) * Math.min(1, dt * 3); const n = 3, h = Math.min(dt, .03) / n, wall = J * .95 - e;
    for (let step = 0; step < n; step++) {
      for (const p of pile) { p.vy += 1500 * h; p.vx += lean * 260 * h; const k = Math.exp(-(1.7 + 14 * Math.max(0, quietFor - 1.2)) * h); p.vx *= k; p.vy *= k; p.vz *= k; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; }
      for (let i = 0; i < pile.length; i++) for (let j = i + 1; j < pile.length; j++) {
        const a = pile[i], b = pile[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || .01; if (d >= 2 * e) continue;
        const nx = dx / d, ny = dy / d, nz = dz / d, push = (2 * e - d) / 2, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
        a.x -= nx * push; a.y -= ny * push; a.z -= nz * push; b.x += nx * push; b.y += ny * push; b.z += nz * push;
        if (v < 0) { const k = v * (v < -60 ? .62 : .5); a.vx += nx * k; a.vy += ny * k; a.vz += nz * k; b.vx -= nx * k; b.vy -= ny * k; b.vz -= nz * k; }
      }
      for (const p of pile) {
        const r = Math.hypot(p.x, p.z); if (r > wall) { const nx = p.x / r, nz = p.z / r, v = p.vx * nx + p.vz * nz; p.x = nx * wall; p.z = nz * wall; if (v > 0) { p.vx -= nx * v * 1.25; p.vz -= nz * v * 1.25; } }
        if (p.y > H - e - 4) { p.y = H - e - 4; if (p.vy > 0) p.vy *= p.vy > 90 ? -.32 : 0; p.vx *= .97; p.vz *= .97; }
      }
    }
  }
  const lone = (kind, M, e, x, y, clip, dim, heat = 0) => { const gx = clamp(((look.x + 1) * W2 - x) / 170), gy = clamp(((look.y + 1) * H2 - y) / 170); put('eye', () => ball(13), all(M, rotX(-gy * 42), rotY(gx * 46), grow(e)), { clip, dim, heat, eye: { parts: KIND[kind] || KIND[4], look: [.66, .33, 0, 0], grip: [0, 0], lids: [-1.4, 1.4], px: 1 / e } }); };
  function drawShelf(dt) {
    // Out of sight, behind the plate or the chart, the eyes stay where they are and settle again on return
    if (!jarBox) { quietFor = 0; return; }
    const d = frame3, down = list.scrollTop + scroll - clamp(scroll, 0, most()), size = jarSize(), { J, H, e, front } = size, v = clamp(enter.day.v, 0, 1); spring(eye, 'paying', falling.length ? 1 : 0, dt, 60, 15); const lit = clamp(eye.paying || 0, 0, 1), dim = 1 - .6 * veil * (1 - .8 * lit), clip = [innerHeight - (d.y + d.h / 2), innerHeight - (d.y - d.h / 2), 10, clamp(v * 1.4 - .2, 0, 1)];
    const board = plank(front), cx = jarBox.x - W2, cy = board - H - 1, seen_ = board - 2 * H < H2 - 40;
    for (const t of tags) stick(t.el, t.x - W2, t.y - H2 - list.scrollTop, all(cam, move(t.x - W2, t.y - H2 - down, 0)), 0, (1 - .94 * veil * (1 - (t.el.id || innerHeight < 700 ? 0 : lit))) * clip[3]);
    if (!seen_) return;
    // A plank of glass, seen a little from above
    const w = (shelfBox.w - 6) * (EYE - front) / EYE, deep = front * 2 - 6; put(`plank${w | 0}/${deep | 0}`, () => solid(round(rect(w, deep), 10, 5), 7, 2, 3), all(cam, move(shelfBox.x - W2, board + 4, front - deep / 2), rotX(90)), { kind: 0, base: [.10, .13, .09, .60], mat: [.10, 1.5, .5, 0], glow: tint(TEAL, .10), clip, see: true, dim });
    under.push({ M: all(cam, move(cx, board + 1, -20), rotX(78)), w: J * 1.5, h: J * 1.3, color: [0, 0, 0, .75 * dim], kind: 4, clip }); glowAt(all(cam, move(cx, cy, -J - 20)), J * 2.1, J * 1.9, TEAL, .12 * dim * clip[3], 0, clip);
    settle(dt, size); const base = all(cam, move(cx, cy, 0));
    for (const p of pile) { p.hot = Math.max(0, (p.hot || 0) - dt * 1.6); if (p.hot) moving = true; lone(p.kind, mul(base, move(p.x, p.y, p.z)), e, jarBox.x + p.x, cy + H2 + p.y, clip, dim, p.hot); }
    const glassy = { kind: 0, base: [.16, .22, .12, .07], mat: [.05, 2.1, .55, 0], clip, see: true, dim };
    put(`jar${J | 0}/${H | 0}`, () => lathe([[0, H], [J * .55, H], [J * .86, H], [J * .96, H - J * .05], [J, H - J * .16], [J * 1.01, 0], [J, -H + J * .42], [J * .95, -H + J * .28], [J * .82, -H + J * .16], [J * .78, -H + J * .08], [J * .78, -H]]), base, glassy);
    put(`lip${J | 0}`, () => hoop(J * .79, J * .045, J * .055, 56, 10), all(base, move(0, -H, 0), rotX(90)), { base: [.20, .30, .31, 1], mat: STEEL, clip, see: true, dim, glow: tint(TEAL, .05 + .5 * (falling.length ? 1 : 0)) });
  }
  function drawFalling(dt) {
    for (const f of [...falling]) {
      f.age += dt; moving = true; if (f.age < 0) continue;
      const k = clamp(f.age / f.life, 0, 1), box = jarBox && jarSize(), e = box ? box.e : 14, d = frame3, tx = jarBox ? jarBox.x - W2 : 0, ty = jarBox ? Math.min(plank(box.front) - box.H * 2 - e, d.y + d.h / 2 - H2) : H2;
      if (k >= 1) { falling.splice(falling.indexOf(f), 1); if (box && pile.length < MOST) pile.push({ x: f.sx * .1, y: -box.H - e, z: f.sz * .1, vx: f.sx * .4, vy: 420, vz: f.sz * .3, kind: f.kind, hot: 1 }); quietFor = 0; f.land(); continue; }
      // Out of the gauge in an arc, then straight into the jar
      const out = 1 - (1 - k) ** 2, x = mix(f.x + f.sx * Math.sin(k * Math.PI) * .9, tx, k * k), y = mix(f.y, ty, k * k) - Math.sin(k * Math.PI) * f.up, z = mix(40, 0, k) + Math.sin(k * Math.PI) * 130;
      lone(f.kind, all(cam, move(x, y, z), rotZ(f.turn * (1 - k)), rotX(f.turn * (1 - k))), e * mix(1.6, 1, k) * clamp(out * 5, .1, 1), x + W2, y + H2, undefined, 1, f.hot * (1 - k));
    }
  }

  // ---- What hangs on the finger ----
  let hold = null;
  function drawHeld(dt) {
    if (!hold) return;
    const far = 120, w = hold.w, h = hold.h, k = (EYE - far) / EYE, x = (clamp(hold.x, w / 2 + 6, innerWidth - w / 2 - 6) - W2) * k, y = (Math.max(hold.y - 38, h / 2 + 6) - H2) * k;
    if (hold.px == null) Object.assign(hold, { px: x, py: y, pz: 20, rz: 0 });
    const lag = x - hold.px, drop = y - hold.py; spring(hold, 'px', x, dt, 620, 36); spring(hold, 'py', y, dt, 620, 36); spring(hold, 'pz', far, dt, 200, 16); spring(hold, 'rz', clamp(lag * .3, -16, 16), dt, 200, 14);
    const M = all(move(hold.px, hold.py, hold.pz), rotX(clamp(-drop * .5, -30, 30) + 6), rotY(clamp(lag * .6, -34, 34)), rotZ(hold.rz));
    shadow(all(cam, move(hold.px + 16, hold.py + 60, -30)), w, h, .6);
    put(...slab(w, h, 7, h / 2 - 1, 2.6), mul(M, move(0, 0, -4)), { r: h / 2, base: [...tint(hold.color, .55), 1], mat: PANE, half: [w / 2, h / 2], kind: 1, glow: tint(hold.color, .8), see: true }); stick(hold.el, w / 2 - W2, h / 2 - H2, M, 1);
  }

  // ---- The score: a big gauge, with a small one for each of its three parts ----
  let score = null, veil = 0;
  /** The height of the big gauge. On a low screen it stands higher, so the pay below it stays clear of the buttons. */
  const middle = () => -H2 * (innerHeight < 700 ? .36 : .22);
  function gaugeAt(M, r, k, color, show, dim = 1) {
    const clip = [-1e6, 1e6, 1, show];
    put(`rim${r | 0}`, () => hoop(r, r * .055 + 1.4, r * .06 + 2, 72, 12), M, { base: BRASS, mat: STEEL, clip, see: true, dim });
    put(`dial${r | 0}`, () => solid(disc(r, 56), 6, 2.6, 4), mul(M, move(0, 0, -2)), { r, base: [.030, .042, .018, .90], mat: PANE, half: [r, r], kind: 1, glow: tint(color, .30), clip, see: true, dim });
    lights.push({ M: mul(M, move(0, 0, 6)), w: r * 1.06, h: r * 1.06, kind: 5, full: k, color: [...color, show] }); lights.push({ M: mul(M, move(0, 0, 6)), w: r, h: r, kind: 6, color: [.95, .88, .62, show] });
  }
  function drawScore(t, dt) {
    const to = score && !score.leave ? 1 : 0; veil += (to - veil) * (1 - Math.exp(-12 * dt)); if (Math.abs(to - veil) < .01) veil = to; else moving = true;
    if (!score) return;
    const s = score, still = calm.matches; s.age += dt; moving = true; if (s.age > (s.pay ? 3.6 : 3) || !shown.day()) s.leave = true;
    if (s.leave) s.out = still ? 1 : Math.min(1, s.out + dt / .34);
    // It ends in the row of the meal, where the same number stands
    const it = [...panes.values()].find((x) => x.el.dataset.id === s.id), tx = it ? it.x + it.w / 2 - 34 - W2 : 0, ty = it ? it.y - list.scrollTop - H2 : -H2 * .5, o = s.out ** 2.2, R = s.R, cy = middle(), big = clamp((s.age - .10) / .55, 0, 1), k = still ? 1 : 1 - (1 - big) ** 3;
    spring(s, 'z', 90, dt, 260, 19); spring(s, 'ry', 0, dt, 90, 11); const show = clamp(still ? 1 : s.age * 9, 0, 1) * (1 - smooth(.7, 1, s.out));
    const M = all(cam, move(mix(0, tx, o), mix(cy, ty, o), mix(s.z, 10, o)), rotX(look.y * -7), rotY(s.ry + look.x * 9), grow(mix(1, .16, o)));
    glowAt(all(cam, move(0, cy, -40)), R * 2.6, R * 2.6, s.color, .32 * show * (1 - o)); if (!still) lights.push({ M: all(cam, move(0, cy, -50), rotZ(t / 55)), w: R * 3.4, h: R * 3.4, kind: 1, color: [...s.color, .36 * show * (1 - o) * k] });
    gaugeAt(M, R, s.got.total / 100 * k, s.color, show); const n = String(Math.round(s.got.total * k)); if (s.main.firstChild.textContent !== n) s.main.firstChild.textContent = n; stick(s.main, s.mw / 2 - W2, s.mh / 2 - H2, M, 7, show);
    s.parts.forEach((q, i) => {
      if (s.age < .16 + i * .08 && !still) { q.el.style.visibility = 'hidden'; return; }
      spring(q, 'v', 1, dt, 330, 17); const r = R * .37, f = clamp((s.age - .3 - i * .08) / .4, 0, 1), fade = clamp(q.v * 1.5, 0, 1) * (1 - smooth(0, .5, s.out)), P = all(cam, move((i - 1) * R * .92, cy + R * 1.52 + (1 - q.v) * 60, 60), rotX((1 - q.v) * -60 + look.y * -6), rotY(look.x * 9), grow(Math.max(.05, q.v)));
      gaugeAt(P, r, q.k * (still ? 1 : 1 - (1 - f) ** 3), q.color, fade); stick(q.el, q.w / 2 - W2, q.h / 2 - H2, P, 6, fade);
    });
    if (s.pay) { spring(s.pay, 'v', s.age > .72 || still ? 1 : 0, dt, 420, 15); const q = s.pay; stick(q.el, q.w / 2 - W2, q.h / 2 - H2, all(cam, move(0, cy + R * 2.28, 70), rotX(look.y * -6), rotY(look.x * 9), grow(Math.max(.05, q.v))), 0, clamp(q.v * 1.5, 0, 1) * (1 - smooth(0, .5, s.out))); }
    if (s.out >= 1) { $('verdict').hidden = true; if (it) { it.hot = 1; if (!still) Fx.sparks(tx + W2, ty + H2, 16, .5); } score = null; }
  }

  // ---- One frame ----
  let odd = false, backLight = .62, wasDay = '', wasFound = -1; const pacing = { n: 0, sum: 0, was: 0, off: false };
  /** A phone that cannot keep up gets fewer pixels. When that does not help, something else holds the frames back, and the sharp picture returns. */
  function pace(dt) {
    const p = pacing; if (p.off) return;
    p.n++; p.sum += dt; if (p.n < 50) return;
    const mean = p.sum / p.n; p.n = p.sum = 0;
    if (p.was && mean > p.was * .85) { G.ease(false); p.off = true; return; }
    p.was = 0; if (mean > .025 && G.ease()) p.was = mean;
  }
  Stage.add(function (t, dt) {
    moving = false; if (dirty) measure(); moveFlask(dt); const brewing = lab ? lab.frame(dt) : false;
    const idle = t - seen, awake = idle < AWAKE && !calm.matches, drift = idle > 2500 && awake;
    if (drift) { const f = Math.min(1, (idle - 2500) / 1500) * Math.min(1, (AWAKE - idle) / 2500); target.x = Math.sin(t / 1100) * .6 * f; target.y = Math.sin(t / 1500) * .45 * f; } else if (calm.matches) target.x = target.y = 0;
    const ease = 1 - Math.exp(-(drift ? 2 : 9) * dt); look.x += (target.x - look.x) * ease; look.y += (target.y - look.y) * ease;
    // With nobody touching it, half the frames are enough
    odd = !odd; if (drift && odd && !score && !bites.n) return true;
    const j = Stage.jolt, kick = () => (Math.random() - .5) * j * 24; if (j) Stage.jolt = j < .03 ? 0 : j * Math.exp(-9 * dt);
    cam = all(move(kick(), kick(), j * 10), rotX(look.y * -2), rotY(look.x * 3), rotZ((Math.random() - .5) * j * 1.4)); bodies = []; glass = []; under = []; lights = [];
    for (const g in enter) if (shown[g]()) spring(enter[g], 'v', 1, dt, 330, 27);
    roll(dt); if (home.plate) home.plate.r0 = Math.min(home.plate.w, home.plate.h) / 236 * 106;
    for (const it of panes.values()) drawPane(it, dt);
    drawShelf(dt); drawEye(t, dt); drawHeld(dt); drawScore(t, dt); drawFalling(dt);
    const picture = lab && lab.picture(), quiet = shown.day() ? .62 : shown.table() ? 1 : .5; backLight += (quiet + (1 - quiet) * veil - backLight) * (calm.matches ? 1 : 1 - Math.exp(-6 * dt));
    G.draw({ time: t / 1000 % 1000, bodies, glass, under, lights, back: picture ? { picture, dim: backLight } : null }); pace(dt);
    return moving || brewing || j > 0 || awake || !!hold || grip != null || Math.hypot(target.x - look.x, target.y - look.y) > .004 || document.body.classList.contains('talking');
  });
  feel();

  root.Holo = {
    changed,
    /** What lies on the open plate. [size] is the radius of the pupil, [held] the border under the finger. */
    plate(parts, size, held) { fillFlask(parts); meal = parts.map((x) => ({ id: x.food, quad: x.quad, share: x.share })); hub = size; grip = held ?? null; stir(); },
    /** What was eaten today, by kind, and how much of the protein is done. */
    day(grams, done) { const now = JSON.stringify([grams, done]); if (now === wasDay) return; wasDay = now; const sum = ORDER.reduce((n, q) => n + (grams[q] || 0), 0); today = sum ? ORDER.filter((q) => grams[q]).map((q) => ({ id: `day ${q}`, quad: q, share: grams[q] / sum * 100 })) : []; share = done; stir(); },
    hold(el, quad, x, y) { hold = { el, x, y, w: el.offsetWidth, h: el.offsetHeight, color: KINDS[quad] }; stir(); return true; },
    moveTo(x, y) { if (hold) { hold.x = x; hold.y = y; } return !!hold; },
    drop() { hold = null; Stage.wake(); },
    /** The eye bites twice. */
    chomp() { eye.hot = 1; if (!calm.matches) Object.assign(bites, { t: 0, n: 2 }); stir(); },
    /** The plate is gone, so the flask empties too. */
    clear() { inside.clear(); lab?.clear(); },
    /** Foods that skip the plate, such as a usual meal, still fall into the flask first. */
    fill(parts) { fillFlask(parts); },
    react(tier) { inside.clear(); lab?.react(tier); }, hush() { lab?.hush(); }, grow(found) { if (found !== wasFound) { wasFound = found; lab?.grow(found); } },
    /** The eyeballs earned today, by kind of food. Eyes on their way into the jar are not in [kinds] yet. */
    jar(kinds) {
      const want = kinds.slice(0, MOST); while (pile.length > want.length) { pile.pop(); quietFor = 0; } const from = pile.length;
      for (let i = from; i < want.length; i++) { const a = i * 2.4; pile.push({ x: Math.cos(a) * 18, z: Math.sin(a) * 18, y: -90 - (i - from) * 26, vx: 0, vy: 0, vz: 0, kind: want[i] }); quietFor = 0; }
      if (calm.matches && jarBox) for (let i = 0; i < 160; i++) settle(.03, jarSize()); if (!quietFor) Stage.wake();
    },
    /** A knock on the jar, and everything in it jumps. */
    poke() { for (const p of pile) { p.vy -= 240 + Math.random() * 420; p.vx += (Math.random() - .5) * 420; p.vz += (Math.random() - .5) * 420; } quietFor = 0; stir(); },
    /** Eyeballs fall out of the gauge into the jar. [land] hears how many each one stands for. */
    pay(n, kinds, land, hot) {
      if (calm.matches || !n) { if (n) land(n); return; }
      const some = Math.min(n, 16); for (let i = 0; i < some; i++) { const a = Math.random() * TAU, worth = Math.floor((i + 1) * n / some) - Math.floor(i * n / some); falling.push({ x: 0, y: middle(), sx: Math.cos(a) * 90, sz: Math.sin(a) * 40, up: 30 + Math.random() * 90, turn: 200 + Math.random() * 500, age: -.75 - i * .055, life: .78 + Math.random() * .14, kind: kinds[Math.floor(i / some * kinds.length)], hot: hot ? 1.6 : .5, land: () => land(worth, i) }); } stir();
    },
    spot: () => (eye.x == null ? [innerWidth / 2, innerHeight / 3] : [eye.x, eye.y]),
    /** Shows how sharp a guess was: { total, word, parts: three of [value, share, label] }. It is never in the way: any touch sends it off, and the touch still counts. */
    verdict(got, id, paid) {
      const box = $('verdict'), color = got.total >= 80 ? TEAL : got.total >= 40 ? KINDS.carbs : KINDS.protein, [main, ...parts] = box.children, bill = parts.pop();
      main.lastChild.textContent = got.word; main.firstChild.textContent = got.total; main.style.width = ''; box.hidden = false; for (const p of box.children) p.style.visibility = 'hidden';
      const R = Math.min(104, innerWidth * .27, innerHeight * (innerHeight < 700 ? .13 : .125)); box.style.setProperty('--r', `${R}px`);
      const full = got.parts, tones = [KINDS.carbs, KINDS.protein, TEAL];
      // Wide enough for the final number, so the count never moves it off the middle
      main.style.width = `${main.offsetWidth + 2}px`;
      if (paid) { bill.firstChild.textContent = `+${paid.eyes}`; bill.lastChild.textContent = paid.text; }
      score = { got, id, pay: paid ? { el: bill, v: 0, w: bill.offsetWidth, h: bill.offsetHeight } : null, color, R, age: 0, out: 0, leave: false, z: 460, ry: -150, main, mw: main.offsetWidth, mh: main.offsetHeight, parts: parts.map((el, i) => { el.firstChild.textContent = full[i][0]; el.lastChild.textContent = full[i][2]; return { el, v: 0, k: full[i][1], color: tones[i], w: el.offsetWidth, h: el.offsetHeight }; }) }; stir();
    },
  };
})(window);
