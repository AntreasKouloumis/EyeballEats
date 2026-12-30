// The lab side of the page: what a meal reacts to, the card that names it, and the lab book.
// A reaction is worked out from the meal each time and never stored. It changes no score, no calories and no day.
(function (root) {
  const L = root.Logic, P = root.Powers, { make } = root.Forms, $ = (id) => document.getElementById(id);
  const TIER = ['Pure sample', 'Fizz', 'Rare', 'Mythic'];
  let host = null, timer = 0, late = 0;
  // The only place where the app's words for a food and a meal become those of powers.js
  const foodOf = (p) => ({ name: p.name, kind: p.quad, share: p.share });
  const experiments = (state) => L.all(state, 'meal').map((m) => ({ at: m.ate, foods: m.parts.map(foodOf) }));
  const pages = (state) => P.book(experiments(state)), found = (list) => list.filter((r) => r.times).length;

  // ---- The reaction ----
  function hide() { clearTimeout(timer); clearTimeout(late); timer = late = 0; $('reaction').hidden = true; }
  /** The meal is logged already. [dropped] says that its foods still have to fall into the flask. */
  function react(meal, dropped) {
    const r = P.react(meal.parts.map(foodOf)), card = $('reaction'); hide(); if (!r) return;
    const fresh = r.listed && pages(host.state()).find((x) => x.id === r.id)?.times === 1;
    const go = () => { late = 0; Holo.react(r.tier); Sound.brew(r.tier); };
    if (dropped && !Holo.flat) { Holo.fill(meal.parts); late = setTimeout(go, 650); } else go();
    card.dataset.tier = r.tier; card.replaceChildren(make('small', '', TIER[r.tier] + (fresh ? ', new in the lab book' : '')), make('b', '', r.name), make('span', '', r.line)); card.hidden = false;
    timer = setTimeout(hide, 5200);
  }
  // Any touch or key sends it off, and still does what it was meant for
  const away = () => { if ($('reaction').hidden) return; if (late) Holo.clear(); hide(); Holo.hush(); };
  addEventListener('pointerdown', away, { capture: true, passive: true }); addEventListener('keydown', away, true);

  // ---- The lab book ----
  const needs = (r) => `Needs ${r.needs.map((id) => { const [name, , words] = P.POWERS[id]; return `${name} (${words.split(', ')[0]})`; }).join(' and ')}`;
  function draw() {
    const list = pages(host.state()), box = $('pages'), top = box.scrollTop; $('bookCount').textContent = `${found(list)} of ${list.length} found`;
    box.replaceChildren(...[3, 2, 1].map((tier) => {
      const rows = list.filter((r) => r.tier === tier).sort((a, b) => !!b.times - !!a.times || b.first - a.first), part = make('section'), ul = make('ul'); part.dataset.tier = tier;
      ul.append(...rows.map((r) => {
        const li = make('li', r.times ? '' : 'no'); li.append(make('b', '', r.times ? r.name : 'Not found yet'), make('span', '', r.times ? r.line : needs(r)));
        if (r.times) li.append(make('small', '', `${r.times === 1 ? 'Once' : `${r.times} times`}, first on ${new Date(r.first).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`)); return li;
      }));
      part.append(make('h3', '', `${TIER[tier]}, ${found(rows)} of ${rows.length}`), ul); return part;
    })); box.scrollTop = top;
  }
  function open() { $('book').hidden = false; $('app').inert = true; Sound.whoosh(); draw(); $('pages').scrollTop = 0; $('bookShut').focus(); }
  function close() { if ($('book').hidden) return false; $('book').hidden = true; $('app').inert = false; return true; }
  $('bookOpen').onclick = open; $('bookShut').onclick = close;

  root.Kitchen = {
    start(h) { host = h; }, react, close,
    powerOf: (f) => P.of(foodOf(f)),
    /** The meals changed: the button counts again, and the flask holds one more egg for every ten reactions. */
    draw() { const list = pages(host.state()), n = found(list); $('bookOpen').querySelector('b').textContent = `${n} of ${list.length}`; Holo.grow(n); if (!$('book').hidden) draw(); },
  };
})(globalThis);
