// The rack: four weeks as test tubes, today first. The better the day, the fuller its tube.
(function (root) {
  const L = root.Logic, { make } = root.Forms, $ = (id) => document.getElementById(id);
  const WEEK = 7, DAYS = 28, NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let host = null, back = 0, days = [], at = 0, held = null;
  const many = (n) => Math.round(n).toLocaleString('en-US');
  const date = (d) => new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  /** A test tube with the letter of its weekday. Its goo stands as high as the score of the day. A day without a meal is an empty tube. */
  function tube(d, tag = 'button') {
    const b = make(tag, d.score == null ? 'tube none' : 'tube'), glass = make('u'); glass.style.setProperty('--k', d.score == null ? 0 : (.12 + d.score / 100 * .78).toFixed(3));
    b.append(glass, make('span', '', NAMES[new Date(d.at).getDay()][0])); return b;
  }
  const racks = (list, tag) => Array.from({ length: list.length / WEEK }, (_, r) => { const p = make('p'); p.append(...list.slice(r * WEEK, (r + 1) * WEEK).map((d) => tube(d, tag))); return p; });

  function drawDay() {
    const d = days[at], s = host.state(), key = d.day, now = host.now(), today = key === L.dayKey(now), end = new Date(d.at).setHours(23, 59, 0, 0), x = L.today(s, today ? now : end), pays = L.pay(s, now).of, box = $('dayCard'), top = make('header'), list = make('ul');
    top.append(make('b', '', `${today ? 'Today' : NAMES[new Date(d.at).getDay()]}, ${date(d)}`), make('span', '', d.score == null ? 'Nothing logged' : `${d.score}, ${L.verdict(d.score)}`));
    const facts = !x.meals.length ? '' : `${Math.round(x.p)} g protein, ${many(Math.round(x.kcal / 50) * 50)} kcal${x.over ? `, ${x.balance.text}` : ''}`;
    for (const m of x.meals) {
      const got = L.score(m), li = make('li'), eyes = pays.get(m.id)?.eyes;
      li.append(make('time', '', L.clock(L.minuteOf(m.ate))), make('b', '', m.plan ? m.plan.name : 'Meal'), make('span', '', m.parts.map((p) => p.name).join(', ')), make('i', '', got ? got.total : ''), make('em', '', eyes ? `+${eyes}` : '')); list.append(li);
    }
    box.replaceChildren(top, make('p', '', facts), list);
    const all = [...$('sheet').querySelectorAll('button')]; all.forEach((b, i) => { b.classList.toggle('on', i === at); b.tabIndex = i === at ? 0 : -1; b.ariaPressed = i === at; });
  }
  function draw() {
    days = L.chart(host.state(), host.now(), DAYS, back); at = Math.min(at, days.length - 1);
    $('sheet').replaceChildren(...racks(days));
    $('sheet').querySelectorAll('button').forEach((b, i) => { b.type = 'button'; b.ariaLabel = `${NAMES[new Date(days[i].at).getDay()]}, ${date(days[i])}: ${days[i].score == null ? 'nothing logged' : L.verdict(days[i].score)}`; b.onclick = () => pick(i); });
    $('chartSpan').textContent = `${date(days.at(-1))} to ${back ? date(days[0]) : 'today'}`; $('newer').disabled = !back; $('older').disabled = back >= 12;
    drawDay();
  }
  function pick(i) { if (i === at || !days[i]) return; at = i; Sound.click(i); host.buzz(8); drawDay(); }
  // Tubes are narrow, so the nearest one counts
  function near(e) {
    let best = 0, far = Infinity; $('sheet').querySelectorAll('button').forEach((b, i) => { const r = b.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < far) { far = d; best = i; } });
    pick(best);
  }
  $('sheet').addEventListener('pointerdown', (e) => { if (e.button) return; held = e.pointerId; $('sheet').setPointerCapture(held); near(e); });
  $('sheet').addEventListener('pointermove', (e) => { if (e.pointerId === held) near(e); });
  for (const type of ['pointerup', 'pointercancel']) $('sheet').addEventListener(type, () => { held = null; });
  $('sheet').addEventListener('keydown', (e) => { const step = { ArrowRight: 1, ArrowDown: WEEK, ArrowLeft: -1, ArrowUp: -WEEK }[e.key]; if (!step) return; e.preventDefault(); pick(Math.max(0, Math.min(DAYS - 1, at + step))); $('sheet').querySelector('.on')?.focus(); });

  const turn = (by) => { back += by; at = 0; Sound.whoosh(); draw(); };
  $('older').onclick = () => turn(1); $('newer').onclick = () => turn(-1);
  function close() { if ($('chart').hidden) return false; $('chart').hidden = true; $('app').inert = false; return true; }
  $('chartShut').onclick = close;
  root.Chart = {
    start(h) { host = h; }, close, isOpen: () => !$('chart').hidden,
    open() { back = at = 0; $('chart').hidden = false; $('app').inert = true; Sound.whoosh(); draw(); },
    draw() { if (!$('chart').hidden && held == null) draw(); },
    /** The last seven days, small, for the pane on the shelf. */
    peek(box, state, now) { box.replaceChildren(...racks(L.chart(state, now, WEEK), 'i')); },
  };
})(globalThis);
