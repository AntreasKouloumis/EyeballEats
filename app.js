// The screen: today, what was said, the first start and the settings.
(function () {
  const L = Logic, KEY = 'eyeballeats', { make, button } = Forms;
  // In the Windows app an open pane lives in a window of its own, see openPane
  let away = null;
  const $ = (id) => document.getElementById(id) || (away && away.document.getElementById(id));
  // The Android and Windows apps put this object in the page. A browser does not have it.
  const phone = window.EyeballEatsApp, onPc = !!phone && phone.kind() === 'pc', hears = !!phone && (!onPc || phone.canHear());

  let lab = false, offset = 0, state, talk = null, step = null, undoTimer, lineTimer = 0, sync = null, linkOn = false;
  const now = () => Date.now() + offset;
  function load() { try { return L.revive(localStorage.getItem(KEY)); } catch { return L.freshState(); } }
  function save() {
    if (lab) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { say('Not saved. Storage is full.', 8000); }
    if (phone) phone.brief(JSON.stringify(L.brief(state)));
    if (sync) sync.push();
  }
  // What the other device or the other page did. A newer change here is never lost, because both are merged.
  function absorb(other) {
    const mine = lab ? load() : state, merged = L.merge(mine, other);
    if (L.same(mine, merged)) return;
    if (lab) { try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch { /* storage is off */ } return; }
    state = merged; save(); drawAll();
    // The person arrived from the other device, so there is nothing left to ask here
    if (L.me(state) && !$('first').hidden) endFirst();
  }
  const buzz = (ms) => { if (phone) phone.buzz(String(ms)); else if (navigator.vibrate) navigator.vibrate(ms); };
  const many = (n) => Math.round(n).toLocaleString('en-US'), about = (n) => many(Math.round(n / 50) * 50);

  // ---- The line ----
  function standing() {
    const x = L.today(state, now()), due = x.slots.find((q) => q.state === 'due');
    if (x.over) return x.balance.side === 'on' ? 'On target today.' : `Today is ${x.balance.text}.`;
    if (due) return `${due.name} is due.`;
    if (!x.meals.length) return 'The flask is empty.';
    const next = x.slots.find((q) => q.state === 'later'); return next ? `${next.name} at ${L.clock(next.time)}.` : 'Looking good.';
  }
  const print = (text) => { $('line').textContent = text; };
  function say(text, ms = 4000) { print(text); clearTimeout(lineTimer); lineTimer = setTimeout(() => { lineTimer = 0; print(standing()); }, ms); }

  // ---- Today ----
  function figure(id, value, text) { const [b, span] = $(id).children; b.textContent = value; span.textContent = text; }
  function mealRow(m, name) {
    const x = L.content(m), eye = L.eye(state).of.get(m.id), li = make('li', 'row eaten'), b = button('', 'open', () => Table.open(m)), what = make('span', 'what'), sum = make('span', 'sum');
    what.append(make('b', '', name), make('small', '', m.parts.map((p) => p.name).join(', ')));
    sum.append(make('span', '', `${about(x.kcal)} kcal`), make('small', '', `${Math.round(x.p)} g protein`));
    b.append(make('time', '', L.clock(L.minuteOf(m.ate))), what, sum);
    // How sharp the guess was. A food the eye knows needs none.
    const total = eye?.off != null ? Math.round(100 * (1 - eye.off)) : m.guess?.known ? '✓' : ''; if (total !== '') { const s = make('span', 'score', total); s.title = m.guess.known ? 'Calibrated' : `You said ${many(m.guess.kcal)} kcal and ${Math.round(m.guess.p)} g protein`; s.style.setProperty('--k', total === '✓' ? 1 : total / 100); b.append(s); }
    li.dataset.id = m.id; li.append(b); return li;
  }
  function slotRow(q) {
    if (q.state === 'none') { const id = `none-${L.dayKey(now())}-${q.name}`, li = make('li', 'row walk'), d = make('div', 'open'), what = make('span', 'what'), gone = button('×', 'x', () => remove(id)); what.append(make('b', '', q.name), make('small', '', 'Nothing eaten')); gone.ariaLabel = `Take back: no ${q.name}`; d.append(make('time', '', L.clock(q.time)), what, gone); li.dataset.id = id; li.append(d); return li; }
    const li = make('li', `row ${q.state}`), b = button('', 'open', () => Table.open(null, { ate: q.state === 'missed' ? atMinute(q.time) : now() })), what = make('span', 'what');
    what.append(make('b', '', q.name), make('small', '', { later: '', due: 'About now', missed: 'Not logged yet' }[q.state]));
    b.append(make('time', '', L.clock(q.time)), what, make('span', 'plus', '+')); li.dataset.id = `at ${q.time}`; li.append(b);
    if (q.state !== 'later') { const no = button('Not eaten', 'skip', () => { change((s, t) => L.skip(s, t, q.name, Math.min(t, atMinute(q.time)))); Sound.thump(); say(`No ${q.name.toLowerCase()} today. The eye noted it.`); }); li.append(no); } return li;
  }
  function walkRow(w) {
    const x = L.walked(state, w.min), li = make('li', 'row walk'), d = make('div', 'open'), what = make('span', 'what');
    what.append(make('b', '', `Walk, ${w.min} min`), make('small', '', `about ${many(x.steps)} steps`));
    const gone = button('×', 'x', () => remove(w.id)); gone.ariaLabel = 'Remove this walk';
    d.append(make('time', '', L.clock(L.minuteOf(w.ate))), what, make('span', 'sum', x.kcal ? `+${many(x.kcal)} kcal` : ''), gone); li.dataset.id = w.id; li.append(d); return li;
  }
  const atMinute = (minute) => { const d = new Date(now()); d.setHours(0, minute, 0, 0); return d.getTime(); };
  // ---- The jar and the shelf ----
  const shelf = $('shelf'), WHICH = ['protein', 'carbs', 'plants', 'extras']; let sum = null, owed = 0;
  /** What can be spent. The wardrobe takes from it, the guesses fill it. */
  const purse = () => Game.wallet(Game.revive(state.game), L.eye(state).sum).have;
  /** Which foods the eyes of a meal come from, by their share. */
  const irises = (m, n) => Array.from({ length: n }, (_, i) => { let k = (i + .5) / n * 100; return WHICH.indexOf((m.parts.find((p) => (k -= p.share) <= 0) || m.parts[0]).quad); });
  function drawJar() {
    const x = L.eye(state), list = L.meals(state, L.dayKey(now())).flatMap((m) => { const got = x.of.get(m.id); return got?.pay ? irises(m, Math.min(60, got.pay)) : []; });
    $('points').textContent = Game.short(Math.max(0, purse() - owed)); $('jar').querySelector('b').textContent = Game.short(Math.max(0, list.length - owed)); Holo.jar(list.slice(0, Math.max(0, list.length - owed)));
    $('runTag').replaceChildren(...(x.run ? [make('b', '', `×${Math.min(L.FOCUS, x.run + 1)}`), ' next guess'] : [x.accuracy == null ? L.STAGES[x.stage][0] : `${L.STAGES[x.stage][0]}, ${Math.round(x.accuracy)}%`])); Kitchen.draw(); return x;
  }
  $('jar').onclick = () => { Holo.poke(); buzz(15); for (let i = 0; i < 4; i++) setTimeout(() => Sound.clink(i * 3), i * 45); };
  $('peek').onclick = () => Chart.open();
  let drawnDay = '';
  function drawAll(fresh) {
    // A finger on the plate keeps what it holds
    if (Table.busy()) { setTimeout(drawAll, 300, fresh); return; }
    const day = L.dayKey(now()); if (day !== drawnDay) { drawnDay = day; if (L.tidy(state, now())) save(); }
    const x = L.today(state, now()), rows = [];
    if (x.goal) figure('protein', x.left ? Math.ceil(x.left) : Math.round(x.p), x.left ? 'g protein left' : 'g protein, done'); else figure('protein', Math.round(x.p), 'g protein');
    if (!x.target) figure('energy', about(x.kcal), 'kcal'); else if (x.over) figure('energy', x.balance.side === 'on' ? 'On target' : `${many(x.balance.about)}`, x.balance.side === 'on' ? '' : `kcal ${x.balance.side}`); else figure('energy', about(x.kcal), `of ${about(x.target)} kcal`);
    const done = x.goal ? Math.min(1, x.p / x.goal) : 0, kinds = {}; $('bar').style.setProperty('--k', done);
    for (const m of x.meals) for (const p of m.parts) kinds[p.quad] = (kinds[p.quad] || 0) + m.grams * (L.SIZES[m.size] || 1) * p.share;
    Holo.day(kinds, done);
    for (const m of x.meals) rows.push([L.minuteOf(m.ate), mealRow(m, m.plan ? m.plan.name : 'Meal')]);
    for (const q of x.slots) if (!q.meal) rows.push([q.time, slotRow(q)]);
    for (const w of L.all(state, 'walk')) if (L.dayKey(w.ate) === day) rows.push([L.minuteOf(w.ate), walkRow(w)]);
    const ul = make('ul'); ul.append(...rows.sort((a, b) => a[0] - b[0]).map((r) => r[1])); const top = $('day').scrollTop; $('day').replaceChildren(ul, shelf); $('day').scrollTop = top;
    if (fresh) { const li = ul.querySelector(`[data-id="${fresh}"]`); li?.classList.add('new'); li?.scrollIntoView({ block: 'nearest' }); }
    // Only what this step earned still has to fall into the jar
    const paid = L.eye(state).sum; owed = fresh && sum != null ? Math.max(0, paid - sum) : 0; sum = paid; drawJar(); Chart.peek($('peek'), state, now()); Chart.draw();
    // Eaten again with one tap
    const usual = L.usualMeals(state, now()); $('again').hidden = !usual.length;
    $('again').replaceChildren(...usual.map((m) => { const b = button(m.parts.map((p) => p.name).join(', '), 'meal', () => eatAgain(m.id)); b.title = `${m.size === 'normal' ? 'Eat' : `Eat, ${m.size}`}: ${b.textContent}`; return b; }));
    if (!lineTimer) print(standing()); game.update(); growth();
  }

  // ---- Changing something ----
  /** Every change goes through here: it is saved, drawn, and can be undone for six seconds. */
  function change(act, fresh) {
    const before = structuredClone(state), got = act(state, now()); save();
    step = L.undoOf(before, state); $('undo').hidden = !step.length; clearTimeout(undoTimer); undoTimer = setTimeout(() => { $('undo').hidden = true; }, 6000);
    drawAll(fresh && got ? got.id : undefined); return got;
  }
  $('undo').onclick = () => { L.undo(state, now(), step); $('undo').hidden = true; save(); say('Never happened.'); drawAll(); };
  /** The words from the bubble are dealt with, so the phone may close its sheet. An open plate still waits for a tap. */
  const done = () => { if (phone && phone.done && !Table.isOpen()) phone.done(); };
  function cheer(m, dropped) {
    const all = L.eye(state), x = all.of.get(m.id), name = m.plan ? m.plan.name : 'Meal', real = L.content(m), good = x.off != null ? Math.round(100 * (1 - x.off)) : 0, great = good >= 98 || x.fresh.length > 0;
    Sound.hit(x.hit ? x.times : 0, great ? 2 : 1); buzz([40, 30, 40]);
    // The eye bites, crumbs fly in the colours of the food, and the protein flies to its number
    const [ex, ey] = Holo.spot(), css = getComputedStyle(document.documentElement); Holo.chomp(); Fx.shake(good >= 95 ? 1.1 : .5);
    for (const p of m.parts) Fx.crumbs(ex, ey, Math.ceil(p.share / 4), css.getPropertyValue(`--${p.quad}`), 1.1);
    Fx.fly(ex, ey, Fx.middle($('protein').firstChild), Math.max(1, Math.min(9, Math.round(L.content(m).p / 6))), (i) => Sound.star(i));
    const more = L.sees(m, x.stage), names = x.fresh.map((id) => L.foods(state).find((f) => f.id === id)?.name).filter(Boolean), why = [x.times > 1 && `×${x.times} Sharp Focus`, m.weighed && 'scale +10', names.length && `calibrated: ${names.join(', ')}`].filter(Boolean).join(', '), earned = owed;
    if (x.off != null) Holo.verdict({ total: good, word: L.sharp(good), parts: [[many(Math.round(real.kcal / 10) * 10), 1 - x.kcalOff, 'kcal'], [Math.round(real.p), 1 - x.pOff, 'g protein'], [`${Math.round(all.accuracy)}%`, all.accuracy / 100, 'your eye']] }, m.id, { eyes: x.pay, text: `${why ? `${why}. ` : ''}You said ${many(m.guess.kcal)} and ${Math.round(m.guess.p)}` }); Kitchen.react(m, dropped);
    game.mood(x.off == null || x.hit ? 'win' : 'sad', great ? 1 : .6);
    if (great) setTimeout(() => { Fx.shake(1.1); Fx.sparks(innerWidth / 2, innerHeight * .38, 70, 1.1); Fx.ring(innerWidth / 2, innerHeight * .38, 240, '#ffc163'); buzz([30, 40, 90]); }, 720);
    if (all.bad >= 3) { document.body.classList.remove('static'); void document.body.offsetWidth; document.body.classList.add('static'); setTimeout(() => document.body.classList.remove('static'), 1000); }
    Holo.pay(earned, irises(m, Math.max(1, Math.min(16, earned))), (n, i) => { owed = Math.max(0, owed - n); drawJar(); if (i != null) { Sound.clink(i); buzz(6); } }, great);
    say(names.length ? `Calibrated: ${names.join(', ')}. One tap from now on.` : all.bad >= 3 ? 'Static. Look at the next plate twice.' : x.off != null ? `${name}: ${good}% sharp${more.length ? `. ${more.join(', ')}` : ''}.` : m.guess?.known ? `${name} logged. The eye knows it by heart.` : `${name} logged without a guess.`, 6000); done();
  }
  /** The eye moved up or was recalled. Each device tells it once. */
  let wasStage = {};
  function growth() {
    const e = L.eye(state), key = KEY + '.stage', where = lab ? 'lab' : 'real'; let old = wasStage[where];
    if (old == null) { old = e.stage; if (!lab) try { old = Number(localStorage.getItem(key) ?? e.stage); } catch { /* storage is off */ } }
    wasStage[where] = e.stage; if (!lab) try { localStorage.setItem(key, String(e.stage)); } catch { /* storage is off */ }
    if (old === e.stage) return; const name = L.STAGES[e.stage][0], up = e.stage > old, rows = [['Accuracy', `${Math.round(e.accuracy || 0)}%`], ['Foods calibrated', String(e.known.size)]];
    const news = ['', 'It now reads carbs and fat too.', 'It now sees which food carries the plate.', 'It now sees how much of a plate is protein.', 'Your implant is on sale, with your name on it. One check a week is enough.'][e.stage];
    const show = () => game.tell({ top: up ? 'Your invention passed' : 'Your invention was recalled', title: name, text: up ? news : 'The eye sees worse than it should. Train it with sharper guesses.', rows, close: up ? 'Naturally' : 'Back to the lab', mood: up ? 'win' : 'sad', tone: up ? '#3fc9c0' : '#e8776a' }); if (flash) setTimeout(show, 4200); else show();
  }
  let flash = false;
  /** One step that adds or changes a meal. The eye's stage may change with it, and that waits until the reading was seen. */
  const step1 = (act) => { flash = true; const m = change(act, true); flash = false; return m; };
  function eat(id, meal) { const m = step1((s, t) => (id ? L.changeMeal(s, t, id, meal) : L.addMeal(s, t, meal))); if (!m) return; if (id) { Sound.thump(); say('Changed. Your guess stands.'); done(); } else cheer(m); }
  function eatAgain(id) { const old = L.find(state, id); if (!old) return; const go = (how = {}) => { const m = step1((s, t) => (how.weighed ? L.addMeal(s, t, { ...structuredClone({ parts: old.parts }), ...how }) : L.again(s, t, id, t, how.guess))); if (m) cheer(m, true); }; if (L.knows(state, old.parts)) go(); else Table.guess(old, go); }
  function remove(id) { change((s, t) => L.scrub(s, t, id)); Sound.thump(); say('Removed.'); }
  Table.start({ state: () => state, now, change, eat, remove, buzz, say }); Chart.start({ state: () => state, now, buzz }); Kitchen.start({ state: () => state });

  /** What was said or typed. Foods land on the plate, walks are logged at once. */
  function file(said) {
    const x = Speech.parse(said, L.foods(state), now());
    if (!x.foods.length && !x.walks.length && !x.unknown.length) { Sound.no(); say('Nothing heard. Say again.'); done(); return; }
    if (x.walks.length) { change((s, t) => x.walks.map((min) => L.addWalk(s, t, min, x.foods.length ? t : x.ate || t)).at(-1), true); Sound.thump(); say(x.walks.length === 1 ? `Walked ${x.walks[0]} minutes.` : `${x.walks.length} walks logged.`); }
    if (x.foods.length || x.unknown.length) { Chart.close(); Kitchen.close(); if (Table.isOpen()) Table.add(x); else Table.open(null, x); }
    done();
  }
  $('say').onsubmit = (e) => { e.preventDefault(); const text = $('said').value.trim(); $('said').value = ''; $('said').blur(); if (text) file(text); else Table.open(null); };
  $('empty').onclick = () => { const text = $('said').value.trim(); $('said').value = ''; if (text) file(text); else Table.open(null); };

  // ---- Talking ----
  $('talk').hidden = !hears;
  function openMic(how) { talk = { ...how, stopped: false }; buzz(25); document.body.classList.add('talking'); clearTimeout(lineTimer); lineTimer = 1; print('Listening'); $('talk').textContent = 'Listening'; }
  function stopTalk() { if (!talk || talk.stopped) return; talk.stopped = true; $('talk').textContent = 'One moment'; phone.hush(); }
  function closeMic() { talk = null; lineTimer = 0; document.body.classList.remove('talking'); $('talk').textContent = 'Hold to talk'; print(standing()); }
  $('talk').addEventListener('pointerdown', (e) => { if (e.button || talk) return; openMic({}); Sound.key(); phone.listen(); });
  $('talk').addEventListener('contextmenu', (e) => e.preventDefault());
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => { if (talk && !talk.bubble) stopTalk(); });

  // ---- What Android and Windows call ----
  window.EyeballEats = {
    /** The bubble is held: the microphone is open already. */
    talking() { if ($('settings').open) $('settings').close(); Chart.close(); Kitchen.close(); openMic({ bubble: true }); },
    heard(text, final) { if (!talk) return; if (!final) { print(text); return; } closeMic(); Sound.over(); file(text); },
    failed(why) { closeMic(); Sound.no(); say(why, 9000); },
    drawPhone,
    settings: () => openSettings(),
    back() { if (game.close()) return true; const d = ['pair', 'settings'].map($).find((x) => x.open); if (d) { d.close(); return true; } return Table.back() || Chart.close() || Kitchen.close(); },
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !['pair', 'settings'].some((id) => $(id).open) && (Table.back() || Chart.close() || Kitchen.close())) { e.preventDefault(); e.stopImmediatePropagation(); } });

  // ---- The first start: who, when and what ----
  const STEPS = [['person', 'Who is eating?'], ['day', 'When do you usually eat?'], ['foods', 'What do you usually eat?']];
  let at = 0, draft = null, keepStep = null;
  function drawStep() {
    const box = $('first').querySelector('.step'), [form, title] = STEPS[at]; box.replaceChildren(make('h2', '', title)); box.scrollTop = 0; keepStep = Forms[form](box, draft);
    $('firstBack').textContent = at ? 'Back' : 'Later'; $('firstNext').textContent = at === STEPS.length - 1 ? 'Start' : 'Next';
  }
  /** The top bar stays in reach while the questions are open, everything below it waits. */
  function wait(on) { document.body.classList.toggle('starting', on); for (const el of $('app').children) if (el.id !== 'topBar') el.inert = on; }
  function openFirst() { draft = structuredClone(state); at = 0; $('first').hidden = false; wait(true); drawStep(); }
  function endFirst() { $('first').hidden = true; wait(false); draft = keepStep = null; drawAll(); }
  $('firstNext').onclick = () => {
    keepStep(draft, now()); if (at < STEPS.length - 1) { at++; Sound.thump(); drawStep(); return; }
    if (!L.me(draft)) L.setMe(draft, now(), {});
    state = L.merge(state, draft); save(); Sound.hit(2, 1); endFirst(); say('Ready. What is on the plate?');
  };
  $('firstBack').onclick = () => { keepStep(draft, now()); if (at) { at--; drawStep(); return; } L.setMe(state, now(), {}); save(); endFirst(); say('Your calories are in the settings, under You.', 8000); };

  // ---- Settings ----
  const tabs = [...document.querySelectorAll('#settings [role=tab]')];
  function turnTo(tab) { for (const t of tabs) { t.setAttribute('aria-selected', t === tab); t.tabIndex = t === tab ? 0 : -1; $(t.getAttribute('aria-controls')).classList.toggle('on', t === tab); } }
  for (const t of tabs) {
    t.onclick = () => turnTo(t);
    t.onkeydown = (e) => {
      const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault(); const next = tabs[(tabs.indexOf(t) + step + tabs.length) % tabs.length]; turnTo(next); next.focus();
    };
  }
  let was = null, keepForms = [];
  // Switches only count once they are saved. `was` is what they said when the window opened.
  const read = () => ({
    bubble: $('bubble').checked, nags: $('nags').checked, startup: $('startup').checked, big: $('big').checked,
    place: JSON.stringify({ corner: $('corner').value, x: Math.round($('padX').value) || 0, y: Math.round($('padY').value) || 0 }),
  });
  const freePlace = () => { $('padX').disabled = $('padY').disabled = $('corner').value === 'Free'; };
  $('corner').onchange = freePlace;
  function drawForms() {
    const you = $('pageYou').firstElementChild, foods = $('pageFoods').firstElementChild; you.replaceChildren(); foods.replaceChildren(); you.scrollTop = foods.scrollTop = 0;
    keepForms = [Forms.person(you, state), Forms.day(you, state), Forms.foods(foods, state)];
  }
  function openSettings(page) {
    if ($('settings').open) return;
    Table.close(); Chart.close(); Kitchen.close(); $('sound').checked = Sound.isOn();
    if (phone) $('bubble').checked = phone.bubble();
    if (onPc) {
      const { corner, x, y } = phone.place();
      $('corner').value = corner; $('padX').value = x; $('padY').value = y; freePlace();
      $('relay').value = phone.relay(); $('relayRow').hidden = false; $('relayField').hidden = true;
      $('startup').checked = phone.startup(); $('big').checked = phone.big();
    } else if (phone) $('nags').checked = phone.nags();
    was = read(); drawForms(); $('labToggle').textContent = lab ? 'Leave' : 'Open';
    turnTo(tabs.find((t) => t.getAttribute('aria-controls') === page) || tabs[0]);
    openPane($('settings'));
  }
  function keepSettings() {
    const next = read(), old = was, changed = (name) => next[name] !== old[name];
    was = next;
    Sound.setOn($('sound').checked);
    try { localStorage.setItem(KEY + '.quiet', $('sound').checked ? '0' : '1'); } catch { /* storage is off */ }
    // Only an edit made here counts, so one that came from the other device meanwhile stays
    const before = structuredClone(state); for (const keep of keepForms) keep(state, now()); if (!L.same(before, state)) { save(); drawAll(); } keepForms = [];
    if (changed('bubble')) phone.setBubble(next.bubble);
    if (changed('nags')) phone.setNags(next.nags);
    if (changed('startup')) phone.setStartup(next.startup);
    if (changed('place')) phone.setPlace(JSON.parse(next.place));
    if (changed('big')) phone.setBig(next.big);
    if (onPc) {
      // "https://relay.name.workers.dev/" becomes "relay.name.workers.dev". Empty means the one LaunchWick uses.
      const host = $('relay').value.trim().toLowerCase().replace(/^(https?|wss?):\/\//, '').split('/')[0];
      if (host !== phone.relay() && /^([a-z0-9.-]+(:\d+)?)?$/.test(host)) phone.setRelay(host);
    }
  }
  $('gear').onclick = () => openSettings();
  $('settings').querySelector('form').onsubmit = keepSettings;
  for (const d of document.querySelectorAll('dialog')) for (const b of d.querySelectorAll('.shut, .cancel')) b.onclick = () => d.close();
  // The Windows app shows a pane as a real window. The element moves there and back, so everything tied to it keeps working.
  function openPane(d) {
    const open = ['settings', 'pair'].map($).find((x) => x.open);
    if (open) open.close();
    const win = onPc ? window.open('', '_blank') : null;
    if (!win) { d.showModal(); return; }
    away = win;
    win.document.head.innerHTML = `<base href="${location.origin}/"><link rel="stylesheet" href="style.css">`;
    win.document.body.className = 'window';
    win.document.body.append(d);
    d.show(); d.focus();
    // As tall as what is in it
    const fit = () => {
      if (!d.open || !win.document.querySelector('link').sheet) return;
      const body = d.querySelector('.body'), at = body.scrollTop;
      d.style.height = 'auto'; const tall = d.offsetHeight; d.style.height = ''; body.scrollTop = at;
      phone.fitPane({ settings: 680, pair: 328 }[d.id], tall);
    };
    win.document.querySelector('link').onload = fit;
    win.addEventListener('resize', fit);
    const grown = new win.MutationObserver(fit);
    grown.observe(d, { childList: true, subtree: true });
    win.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); d.close(); } });
    const back = () => { grown.disconnect(); document.body.append(d); if (away === win) away = null; win.close(); };
    d.addEventListener('close', back, { once: true });
    win.addEventListener('pagehide', () => { if (d.open) d.close(); });
  }
  // As in HabitHell, a click outside keeps the changes
  $('settings').addEventListener('pointerdown', (e) => {
    const d = $('settings'), r = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) { e.preventDefault(); keepSettings(); d.close(); }
  });

  // ---- Test lab ----
  function setLab(on) {
    if (on === lab) return;
    if (on) { save(); lab = true; } else { lab = false; offset = 0; state = load(); } sum = null;
    $('undo').hidden = true; $('lab').hidden = !lab; drawAll();
  }
  $('labToggle').onclick = () => { keepSettings(); $('settings').close(); setLab(!lab); };
  $('labLeave').onclick = () => setLab(false);
  $('labHour').onclick = () => { offset += 36e5; drawAll(); };
  $('labDay').onclick = () => { const d = new Date(now()); offset += new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9).getTime() - now(); drawAll(); };

  // ---- The phone and the PC ----
  let sure = 0;
  function drawPhone() {
    $('bubbleRow').children[0].textContent = onPc ? 'Tab on the screen' : 'Bubble';
    if (onPc) document.body.classList.toggle('barred', !phone.bare());
    else if ($('settings').open && was) { $('bubble').checked = was.bubble = phone.bubble(); $('nags').checked = was.nags = phone.nags(); }
    clearTimeout(sure); sure = 0;
    const link = phone.link() && JSON.parse(phone.link()), on = onPc ? linkOn : JSON.parse(phone.status()).on;
    $('link').textContent = link ? 'Unpair' : 'Pair with PC';
    // On the PC the same rows as LaunchWick's phone page: a new phone, the paired one, the relay
    $('pairRow').hidden = $('relayCard').hidden = !onPc;
    $('linkRow').hidden = onPc && !link;
    $('linkTab').querySelector('span').textContent = onPc ? 'Phone app' : 'PC';
    $('pageLink').setAttribute('aria-label', onPc ? 'Phone app' : 'PC');
    $('linkInfo').textContent = !link ? 'Keeps the same meals on both.' : (link.name || (onPc ? 'Phone' : 'This PC')) + (on ? ', connected' : '');
  }
  function joinPhone() {
    if (sync) sync.stop();
    sync = null; linkOn = false;
    const link = phone.link();
    if (link) {
      sync = Sync.start({
        link: JSON.parse(link), role: 'pc', name: phone.name(), get: () => (lab ? load() : state), put: absorb,
        status(on) { linkOn = on; drawPhone(); },
        dropped() { phone.setLink(''); joinPhone(); },
        named(name) { const old = phone.link() && JSON.parse(phone.link()); if (old && old.name !== name) phone.setLink(JSON.stringify({ ...old, name })); },
      });
    }
    drawPhone();
  }
  function showCode() {
    const host = phone.relay();
    openPane($('pair'));
    $('code').hidden = !host;
    if (!host) { $('pairHelp').textContent = 'There is no relay yet. Pair your phone with LaunchWick once, or enter an address under Relay.'; return; }
    $('pairHelp').textContent = 'On your phone, open the settings of EyeballEats, tap Pair with PC and point it here.';
    const offer = Sync.offer(host, (link) => {
      // A new phone takes the place of the old one
      if (sync) { const old = sync; sync = null; old.forget(); }
      phone.setLink(JSON.stringify(link)); $('pair').close(); joinPhone(); say('Phone connected.');
    });
    Qr.draw($('code'), offer.code);
    $('pair').addEventListener('close', offer.stop, { once: true });
  }
  if (phone) {
    for (const id of ['bubbleRow', 'linkTab', ...(onPc ? ['startupRow', 'place'] : ['nagsRow'])]) $(id).hidden = false;
    $('link').onclick = () => {
      if (!phone.link()) { keepSettings(); $('settings').close(); phone.scan(); return; }
      // Android asks in a window of its own. On the PC the second press within four seconds does it.
      if (!onPc) { phone.forget(); return; }
      if (!sure) { $('link').textContent = 'Press again'; $('linkInfo').textContent = 'Both keep what they have.'; sure = setTimeout(drawPhone, 4000); return; }
      if (sync) { const old = sync; sync = null; old.forget(); }
      phone.setLink(''); joinPhone();
    };
    if (onPc) {
      $('pairNew').onclick = () => { keepSettings(); showCode(); };
      $('relayChange').onclick = () => { $('relayRow').hidden = true; $('relayField').hidden = false; $('relay').focus(); };
      addEventListener('keydown', (e) => { if (e.key === 'Escape' && !window.EyeballEats.back()) phone.hide(); });
    }
  }

  // ---- The scientist ----
  const game = Play.open({
    hero: Hero, name: 'EyeballEats', place: $('heroSpot'), get: () => state, save, now, lab: () => lab, changed: () => drawJar(),
    sound: { key: () => Sound.key(), buy: () => Sound.hit(4, 2), win: () => Sound.hit(5, 5), no: () => Sound.no() },
  });

  // ---- Start ----
  state = load(); Game.begin(state.game, L.dayKey(now()));
  let quiet = false;
  try { quiet = localStorage.getItem(KEY + '.quiet') === '1'; } catch { /* storage is off */ }
  Sound.setOn(!quiet);
  drawAll(); save(); if (!L.me(state)) openFirst();
  if (onPc) joinPhone(); else if (phone) drawPhone();
  // The app, the bubble's sheet and the sync page share one storage
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) absorb(load()); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (onPc && talk) stopTalk(); return; }
    if (sync) sync.hurry();
    if (!lab) { absorb(load()); drawAll(); }
  });
  // Behind the folded tab it runs on, so a new day starts there too
  setInterval(() => { if (onPc || !document.hidden) drawAll(); }, 30000);
  if (phone) phone.ready();
})();
