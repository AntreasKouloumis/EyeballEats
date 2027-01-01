// You, the mad scientist, with wild hair and your own invention as the left eye. No page here, so Node can test it.
(function (root) {
  const L = root.Logic;
  // `m` names a material of Doll and its colours. A thing without a price is won with a streak or an achievement.
  const items = [
    { id: 'teal', slot: 'iris', name: 'Lab Teal', m: ['light', '#3fe0d4', 1.3], ring: '#0b5a58' },
    { id: 'amber', slot: 'iris', name: 'Toxic Amber', price: 150, m: ['light', '#ffb020', 1.3], ring: '#7a3a00' },
    { id: 'hawk', slot: 'iris', name: 'Hawk Eye', badge: 'sight', tier: 'rare', m: ['light', '#ffe95a', 1.4], ring: '#1c1206', slit: true },
    { id: 'galaxy', slot: 'iris', name: 'Galaxy', price: 500, tier: 'rare', m: ['dots', '#5a1fb8', '#ffffff'], ring: '#ff5ad2', stars: true },
    { id: 'hypno', slot: 'iris', name: 'Hypnosis', price: 1500, tier: 'epic', m: ['light', '#ff3a6a', 1.3], ring: '#ffffff', hypno: true },
    { id: 'golden', slot: 'iris', name: 'Golden Iris', streak: 100, tier: 'epic', m: ['light', '#ffc93a', 1.8], ring: '#fff3b0', rays: true },
    { id: 'white', slot: 'coat', name: 'White Coat', m: ['cloth', '#eef3f2'], trim: ['cloth', '#c9d6d6'], under: ['cloth', '#2f7f78'] },
    { id: 'toxic', slot: 'coat', name: 'Toxic Spill', price: 150, m: ['dots', '#e9f0dc', '#6fbf1a'], trim: ['cloth', '#6fbf1a'], under: ['cloth', '#3a2a55'] },
    { id: 'chrome', slot: 'coat', name: 'Bionic Coat', badge: 'bionic', tier: 'epic', m: ['metal', '#cfdbe6'], trim: ['light', '#3fe0d4', 1.4], under: ['metal', '#4a5865'] },
    { id: 'leather', slot: 'coat', name: 'Black Leather', price: 500, tier: 'rare', m: ['shiny', '#23202b'], trim: ['shiny', '#c22a3a'], under: ['cloth', '#c22a3a'] },
    { id: 'plasma', slot: 'coat', name: 'Plasma Coat', price: 1500, tier: 'epic', m: ['stripes', '#2a0f52', '#c04bff', .4], trim: ['light', '#e08aff', 1.6], under: ['matt', '#140826'] },
    { id: 'watcher', slot: 'coat', name: 'Coat of Many Eyes', streak: 365, tier: 'epic', m: ['cloth', '#31204a'], trim: ['gold'], under: ['gold'], eyes: true },
    { id: 'static', slot: 'hair', name: 'High Voltage', m: ['cloth', '#c6ecee'], kind: 'wild' },
    { id: 'flame', slot: 'hair', name: 'Failed Experiment', price: 150, m: ['cloth', '#ff6a1f'], kind: 'wild' },
    { id: 'cloud', slot: 'hair', name: 'Mushroom Cloud', badge: 'back', tier: 'rare', m: ['cloth', '#f0b27a'], kind: 'cloud' },
    { id: 'brain', slot: 'hair', name: 'Open Mind', price: 500, tier: 'rare', m: ['skin', '#ff9cb0'], kind: 'brain' },
    { id: 'coils', slot: 'hair', name: 'Tesla Coils', price: 1500, tier: 'epic', m: ['wood', '#c8752e', '#8a4513'], kind: 'coils' },
    { id: 'tube', slot: 'gadget', name: 'Bubbling Flask', kind: 'tube' },
    { id: 'goggles', slot: 'gadget', name: 'Brass Goggles', streak: 10, tier: 'rare', kind: 'goggles' },
    { id: 'spoon', slot: 'gadget', name: 'Scientific Spoon', price: 150, kind: 'spoon' },
    { id: 'shake', slot: 'gadget', name: 'Protein Flask', badge: 'protein', tier: 'rare', kind: 'shake' },
    { id: 'ray', slot: 'gadget', name: 'Calorie Ray', price: 500, tier: 'rare', kind: 'ray' },
    { id: 'pet', slot: 'gadget', name: 'Flying Eyeball', price: 1500, tier: 'epic', kind: 'pet' },
    { id: 'third', slot: 'gadget', name: 'Third Eye', streak: 1000, tier: 'epic', kind: 'third' },
  ];
  const cache = new WeakMap(), feats = (s, c) => { if (!cache.has(c)) cache.set(c, L.feats(s)); return cache.get(c); };
  const badges = [
    { id: 'sight', name: '20/20', how: 'Guess the calories within 2%.', pay: 50, test: (s, c) => feats(s, c).sight },
    { id: 'protein', name: 'Protein Vision', how: 'Guess protein within 10% for a week.', pay: 150, test: (s, c) => feats(s, c).protein },
    { id: 'bionic', name: 'Bionic', how: 'Calibrate 10 foods.', pay: 300, test: (s, c) => feats(s, c).bionic },
    { id: 'back', name: 'Off the Charts', how: 'Track nothing for a week, then guess right.', pay: 200, test: (s, c) => feats(s, c).back },
  ];
  // The shell of the eye at each stage: copper scrap at first, a product at the end
  const SHELL = [['wood', '#b5652e', '#7a3a14'], ['metal', '#c9973f'], ['metal', '#8fa3b5'], ['shiny', '#f4f8fa'], ['metal', '#e8f4ff']];
  const mat = (D, m) => D.M[m[0]](...m.slice(1));

  /** An iris with its pupil, looking along +z. */
  function iris(D, at, r, it, noise) {
    const { M, all, move, rotZ, rotX } = D;
    D.group(move(...at), () => {
      if (noise) { D.ball([0, 0, 0], [r, r, r * .3], M.stone('#f2f2f2', '#111111')); for (let i = 0; i < 3; i++) D.box([0, ((i * .7 + (D.calm ? 0 : D.t * 3)) % 1.6 - .8) * r, r * .3], [r * 1.4, r * .12, .01], M.light('#ffffff', 1.2)); return; }
      D.ball([0, 0, 0], [r, r, r * .3], M.matt(it.ring)); D.ball([0, 0, r * .1], [r * .84, r * .84, r * .28], mat(D, it.m));
      if (it.rays) for (let i = 0; i < 8; i++) D.rod([[Math.cos(i * Math.PI / 4) * r * .5, Math.sin(i * Math.PI / 4) * r * .5, r * .36], [Math.cos(i * Math.PI / 4) * r * .95, Math.sin(i * Math.PI / 4) * r * .95, r * .3]], r * .07, M.gold());
      if (it.hypno) D.group(rotZ(D.calm ? 0 : D.t * -160), () => D.rod(Array.from({ length: 18 }, (_, i) => [Math.cos(i * .75) * r * (.2 + i * .038), Math.sin(i * .75) * r * (.2 + i * .038), r * .38]), r * .06, M.light('#ffffff', 1.3), false));
      if (it.stars) for (let i = 0; i < 5; i++) D.ball([Math.cos(i * 1.9) * r * .6, Math.sin(i * 1.9) * r * .6, r * .34], r * .07, M.light('#ffffff', 1.8));
      D.ball([0, 0, r * .3], it.slit ? [r * .14, r * .6, r * .14] : [r * .36, r * .36, r * .14], M.shiny('#07090a')); D.ball([-r * .28, r * .3, r * .38], r * .13, M.light('#ffffff', 1.5));
    });
  }

  function figure(D, look, { win = 0, sad = 0, state, still }) {
    const { M, all, move, rotX, rotY, rotZ, grow } = D, e = !still && state?.items ? L.eye(state) : { stage: 2, bad: 0 }, noise = e.bad >= 3, stage = e.stage;
    const coat = mat(D, look.coat.m), trim = mat(D, look.coat.trim), under = mat(D, look.coat.under), skin = M.skin('#e8bd98', '#d98a72'), glove = M.shiny('#1f9a8e', '#0f5f5a'), dark = M.matt('#1b1712'), breath = Math.sin(D.t * 2) * .012, hop = win * Math.abs(Math.sin(D.t * 8)) * .13, kind = look.gadget.kind, plain = look.coat.m[0] === 'cloth';
    // A tile of the laboratory
    D.turn([0, -1.34, 0], [[0, .12], [.74, .12], [.80, .06], [.80, -.05], [.70, -.11], [0, -.11]], M.stone('#9fb3b0', '#7f9694')); D.ring([0, -1.42, 0], .78, .03, M.light('#3fe0d4', 1.3));
    D.group(all(move(0, hop, 0), rotX(sad * 6)), () => {
      D.pair((s) => { D.clay('leg', (c) => c.blend(.07, c.limb(.13, -.62, 0, .13, .19, -.98, .02, .105)), M.cloth('#4a3a5e'), grow(s, 1, 1)); D.boot([s * .21, -1.22, .02], s, M.matt('#23262e', '#3fe0d4'), rotY(s * 20), .98); });
      // The coat stands open like a bell, with the shirt in front
      D.clay('tail', (c) => c.cut(.05, c.blend(.10, c.limb(0, -.2, -.02, .30, 0, -.78, -.08, .50), c.both(c.limb(.34, -.8, -.04, .18, .50, -.98, -.06, .10))), c.limb(0, -.2, .05, .17, 0, -.9, .01, .375), c.block(0, -.8, .55, .20, .62, .55, .1), c.block(0, -1.42, 0, 2, .38, 2, .01)), coat, grow(1), .038);
      D.clay('shirt', (c) => c.blend(.1, c.egg(0, -.02, .02, .31, .30, .25), c.egg(0, -.36, .03, .26, .30, .22)), under);
      const jacket = (c) => c.cut(.04, c.blend(.11, c.egg(0, -.02, -.03, .41, .30, .30), c.egg(0, -.38, -.01, .33, .32, .27), c.both(c.egg(.37, .08, -.02, .17, .16, .18))), c.egg(0, -.1, .42, .13, .74, .30)); D.clay('jacket', jacket, coat);
      D.pair((s) => D.clay('collar', (c) => c.patch(jacket(c), .030, c.block(.17, .07, .5, .07, .20, .5, .03, [0, 0, -20])), trim, grow(s, 1, 1), .03)); D.pair((s) => D.box([s * .25, -.45, .255], [.17, .17, .035], trim, all(rotY(s * 26), rotZ(s * 3)), .03, .012)); D.rod([[.20, -.38, .285], [.20, -.28, .30]], .016, M.shiny('#e2484a')); D.rod([[.25, -.38, .27], [.26, -.27, .285]], .016, M.shiny('#3f86ff'));
      if (plain && !look.coat.eyes) D.clay('stains', (c) => c.patch(c.blend(.05, jacket(c)), .006, c.egg(-.27, -.10, .3, .085, .07, .2), c.limb(-.30, -.12, .3, .03, -.30, -.25, .3, .022), c.limb(-.24, -.12, .3, .03, -.24, -.20, .3, .02), c.egg(.30, -.20, .3, .05, .045, .2)), M.paint('#8fd62a', null, .7), grow(1), .03);
      if (look.coat.eyes) for (const [x, y, z, r] of [[-.31, -.10, .225, .07], [.31, -.18, .225, .06], [-.30, -.34, .20, .06], [.44, -.84, .24, .08], [-.44, -.78, .24, .09], [-.34, -.62, .26, .05]]) { D.ball([x, y, z], r, M.shiny('#ffffff')); D.ball([x, y, z + r * .75], r * .55, mat(D, look.iris.m)); D.ball([x, y, z + r * 1.15], r * .25, dark); }
      // One arm points to the truth, the other holds the gadget
      const wave = Math.sin(D.t * (win > .1 ? 14 : 2.4)) * (win > .1 ? .05 : .012), hold = [.66, -.02 + breath, .36];
      D.group(all(move(-.38, .08, 0), rotZ(wave * 57 - sad * -62), rotX(sad * 20)), () => { D.clay('armL', (c) => c.blend(.06, c.limb(0, 0, 0, .135, -.32, -.12, .08, .11), c.limb(-.32, -.12, .08, .11, -.36, .20, .16, .125)), coat); D.clay('point', (c) => c.blend(.03, c.egg(0, 0, 0, .115, .12, .105), c.vein(.02, [.05, .08, .03, .05], [.055, .21, .03, .046], [.055, .32, .03, .040]), ...[0, 1, 2].map((i) => c.vein(.03, [-.01 - i * .05, .08 - i * .02, .03, .046], [-.01 - i * .05, .09 - i * .025, .11, .046], [-.01 - i * .045, -.01 - i * .01, .115, .04])), c.vein(.03, [.09, -.04, .03, .045], [.10, .03, .10, .042], [.02, .05, .15, .038]), c.limb(0, -.06, -.01, .10, 0, -.15, -.02, .115)), glove, all(move(-.375, .38, .21), rotZ(8), grow(1.18)), .024); });
      D.group(move(0, win * .18 - sad * .12, 0), () => { D.clay('armR', (c) => c.blend(.06, c.limb(.38, .08, 0, .135, .66, -.28, .08, .11), c.limb(.66, -.28, .08, .11, .66, -.12, .28, .125)), coat); D.fist([hold[0], hold[1], hold[2]], 1, glove, rotX(-22), 1.08); gadget(D, look, kind, [hold[0], hold[1] + .02, hold[2] + .06], win); });
      D.group(all(move(0, .58 + breath, .04), rotX(sad * 14 - win * 7), rotY(Math.sin(D.t * .8) * 6), rotZ(Math.sin(D.t * .55) * 3), grow(1.04)), () => {
        D.face('professor', skin, { jaw: .27, chin: .14, long: .06, nose: .085, brow: .05, ears: 1.15, cheeks: .09 });
        hair(D, look.hair, win);
        // His own eye, wide open, and the better one
        D.eye([-.155, .03, .325], -1, { r: .098, iris: '#2a5f5a', mad: -.1, skin, look: Math.sin(D.t * .9) * .5 }); D.rod([[-.25, -.095, .345], [-.16, -.12, .375], [-.08, -.09, .375]], .012, M.matt('#b57a66'));
        const shell = mat(D, SHELL[stage]), at = [.17, .05, .31];
        D.group(all(move(...at), rotX(90), grow(1.16)), () => { D.turn([0, 0, 0], [[.12, -.06], [.2, -.06], [.21, .06], [.17, .13], [.14, .1]], shell, grow(1), true); if (stage >= 2) D.ring([0, .1, 0], .185, .016, M.light(noise ? '#ff5a4a' : '#7ffff2', 1.5)); if (stage < 2) for (let i = 0; i < 6; i++) D.ball([Math.cos(i * 1.05) * .19, .08, Math.sin(i * 1.05) * .19], .024, M.metal('#7a6a50')); });
        D.ball([at[0], at[1], at[2] + .02], [.17, .17, .09], M.shiny('#10201f')); iris(D, [at[0], at[1], at[2] + .10], .145, look.iris, noise);
        D.clay('strap', (c) => c.patch(c.egg(0, .05, -.03, .41, .40, .39), .022, c.block(0, .12, 0, 1, .032, 1, .01, [6, 0, -28])), M.cloth('#5a3a26'), grow(1), .03);
        if (stage === 0) { D.rod([[.37, .1, .22], [.53, .18, .0], [.38, .34, -.18]], .022, M.matt('#c23a2a')); D.rod([[.38, .0, .22], [.56, .02, .0], [.40, .2, -.2]], .022, M.matt('#2a62c2')); } else if (stage < 4) D.rod([[.38, .06, .2], [.47, .08, .02], [.42, .12, -.12]], .035, shell);
        if (stage >= 4) D.group(all(move(at[0], at[1], at[2] + .26), rotX(90), rotY(D.calm ? 0 : D.t * 50)), () => { D.ring([0, 0, 0], .27, .008, M.light('#7ffff2', 1.6)); for (let i = 0; i < 3; i++) D.ball([Math.cos(i * 2.1) * .27, 0, Math.sin(i * 2.1) * .27], .02, M.light('#ffffff', 1.8)); });
        // One wild brow, and a grin with too many teeth
        D.group(all(move(-.16, .175 + win * .05 - sad * .03, .345), rotZ(-10 - sad * 20)), () => D.clay('wild', (c) => c.blend(.03, c.vein(.03, [.10, -.01, .03, .040], [.0, .03, .03, .056], [-.11, .01, .0, .044], [-.19, .06, -.03, .012]), c.limb(-.05, .04, .01, .040, -.12, .115, .0, .012)), look.hair.kind === 'brain' ? M.cloth('#8a93a0') : mat(D, look.hair.m[0] === 'wood' ? ['cloth', '#8a93a0'] : look.hair.m), grow(1), .024));
        D.mouth([.0, -.235, .345], { wide: .155, smile: sad > .4 ? -.7 : .75, open: sad > .4 ? 0 : .62 + win * .3 });
      });
    });
  }
  function hair(D, it, win) {
    const { M, all, move, rotZ, rotX, rotY } = D, m = mat(D, it.m);
    if (it.kind === 'wild') D.group(all(move(0, 0, 0), D.grow(1 + win * .06, 1 + win * .10, 1)), () => D.clay('wild hair', (c) => c.blend(.055, c.cut(.04, c.egg(0, .12, -.10, .435, .38, .38), c.egg(0, -.08, .28, .37, .36, .36)), ...[[-.27, .24, .10, .13, -.46, .38, .05, .105, -.78, .36, -.04, .012], [-.19, .34, .12, .13, -.30, .60, .04, .105, -.56, .84, -.10, .012], [-.03, .38, .12, .13, -.06, .66, .05, .110, .02, .90, -.14, .012], [.14, .36, .11, .13, .22, .66, .03, .110, .46, .98, -.12, .012], [.27, .26, .09, .13, .44, .44, .03, .100, .70, .56, -.08, .012], [-.33, .06, -.04, .13, -.48, .08, -.08, .095, -.66, .06, -.16, .012], [.33, .06, -.04, .13, .50, .12, -.08, .100, .82, .16, -.16, .012], [-.28, -.10, -.16, .12, -.42, -.16, -.22, .10, -.56, -.32, -.26, .012], [.28, -.10, -.16, .12, .42, -.16, -.22, .10, .56, -.30, -.26, .012], [0, .28, -.28, .16, .0, .44, -.50, .13, .04, .66, -.66, .012], [-.16, .04, -.36, .15, -.26, .06, -.54, .12, -.36, .16, -.74, .012], [.16, .04, -.36, .15, .26, .06, -.54, .12, .36, .16, -.74, .012]].map((q) => c.vein(.05, q.slice(0, 4), q.slice(4, 8), q.slice(8, 12)))), M[it.m[0]](it.m[1], it.id === 'flame' ? '#ffb02a' : '#a9c9d4'), D.grow(1), .046));
    if (it.kind === 'cloud') { D.turn([0, .36, -.05], [[0, 0], [.13, 0], [.1, .22], [.16, .3]], m); for (let i = 0; i < 9; i++) D.ball([Math.cos(i * .7) * .28, .7 + (i % 2) * .05, -.05 + Math.sin(i * .7) * .24], .15, m); D.ball([0, .82, -.05], [.27, .15, .24], m); D.ball([0, .62, -.05], [.2, .08, .18], M.light('#ff7a2a', 1.3)); }
    if (it.kind === 'brain') { D.ring([0, .2, -.02], .37, .03, M.metal('#b8c4cc')); for (let i = 0; i < 11; i++) D.ball([Math.cos(i * 1.7) * .17, .34 + (i % 3) * .06, -.02 + Math.sin(i * 1.7) * .16], .1, m); D.turn([0, .2, -.02], [[.36, 0], [.35, .18], [.25, .32], [0, .39]], M.glass('#bff6ff', .05), D.grow(1), true); }
    if (it.kind === 'coils') D.pair((s) => { D.group(all(move(s * .22, .34, -.04), rotZ(s * -20)), () => { D.rod([[0, 0, 0], [0, .36, 0]], .05, M.metal('#9aa6b0')); for (let i = 0; i < 5; i++) D.ring([0, .06 + i * .06, 0], .085, .022, m); D.ball([0, .42, 0], .09, M.metal('#dfe8f2')); }); if (s > 0) { const j = (k) => (D.calm ? 0 : Math.sin(D.t * 31 + k * 9) * .05); D.rod([[-.35, .74, -.04], [-.16, .8 + j(1), 0], [-.02, .7 + j(2), 0], [.14, .82 + j(3), 0], [.35, .74, -.04]], .016, M.light('#9ff6ff', 2), false); } });
  }
  function gadget(D, look, kind, h, win) {
    const { M, all, move, rotX, rotY, rotZ, grow } = D, bob = D.calm ? 0 : Math.sin(D.t * 2.2) * .05;
    if (kind === 'tube' || ['goggles', 'third'].includes(kind)) D.group(all(move(h[0], h[1] + .12, h[2] + .08), rotZ(-12)), () => { D.turn([0, 0, 0], [[0, -.04], [.19, -.04], [.215, .0], [.15, .15], [0, .15]], M.light('#8fe01c', 1.1), grow(1), true); D.ball([0, .15, 0], [.15, .02, .15], M.light('#c9ff5a', 1.3)); D.turn([0, 0, 0], [[.0, -.06], [.21, -.06], [.235, .0], [.07, .30], [.07, .42], [.095, .44]], M.glass('#d6fff2', .25), grow(1), true); for (let i = 0; i < 3; i++) D.ball([.03 * (i - 1), .50 + ((D.calm ? i / 3 : (D.t * .5 + i / 3) % 1)) * .3, 0], .03 - i * .005, M.light('#c9f77a', 1)); });
    if (kind === 'goggles') D.group(all(move(0, .97, .30), rotX(-22)), () => { D.pair((s) => D.group(all(move(s * .15, 0, .06), rotX(90)), () => { D.turn([0, 0, 0], [[.1, -.06], [.14, -.05], [.14, .06], [.1, .07]], M.metal('#d09a3a'), grow(1), true); D.ball([0, .02, 0], [.11, .03, .11], M.glass('#7affc0', .55)); })); D.rod([[-.03, 0, .08], [.03, 0, .08]], .025, M.metal('#d09a3a')); D.pair((s) => D.rod([[s * .28, 0, .03], [s * .42, -.02, -.22]], .035, M.wood('#6a3f1c', '#40230e'))); });
    if (kind === 'spoon') D.group(all(move(h[0], h[1], h[2] + .06), rotZ(-14)), () => { D.rod([[0, -.2, 0], [0, .42, 0]], .03, M.metal('#dfe8ee')); D.ball([0, .54, 0], [.12, .16, .05], M.metal('#dfe8ee')); D.ball([0, .56, .05], [.075, .08, .05], M.shiny('#ff8a5a')); });
    if (kind === 'shake') D.group(all(move(h[0], h[1] + .12, h[2] + .06), rotZ(-8)), () => { D.turn([0, 0, 0], [[0, -.2], [.12, -.2], [.15, .18], [0, .18]], M.shiny('#f0d9c0')); D.turn([0, .18, 0], [[.16, 0], [.16, .06], [.08, .1], [.06, .16], [0, .16]], M.shiny('#1b1b22')); D.pair((s) => D.rod([[s * .14, 0, 0], [s * .27, .02, 0], [s * .24, .2, 0]], .055, M.shiny('#f0d9c0'))); });
    if (kind === 'ray') D.group(all(move(h[0], h[1] + .06, h[2] + .04), rotY(-18), rotZ(14)), () => { D.rod([[0, -.04, 0], [0, .06, 0]], .05, M.matt('#22262e')); D.group(all(move(.02, .14, 0), rotZ(-90)), () => { D.turn([0, 0, 0], [[0, -.2], [.1, -.18], [.12, 0], [.06, .1], [.04, .3], [0, .3]], M.shiny('#e2484a')); for (let i = 0; i < 3; i++) D.ring([0, .12 + i * .07, 0], .08 - i * .012, .014, M.gold()); D.ball([0, .34, 0], .05 + win * .04, M.light('#7ffff2', 2)); }); });
    if (kind === 'pet') { D.group(all(move(.72, .56 + bob, .40), rotY(-20 + Math.sin(D.t * .9) * 14)), () => { D.ball([0, 0, 0], .17, M.shiny('#fbf7f2')); D.rod([[-.02, -.02, -.16], [.03, -.12, -.26], [-.03, -.22, -.28]], .03, M.skin('#e0625a')); iris(D, [0, 0, .14], .095, look.iris); D.pair((s) => D.group(all(move(s * .15, .06, -.03), rotZ(s * (20 + (D.calm ? 0 : Math.sin(D.t * 18) * 28)))), () => D.ball([s * .13, 0, 0], [.14, .03, .08], M.skin('#ff8f86')))); }); }
    if (kind === 'third') D.group(all(move(0, .97, .3), rotX(-20)), () => { D.ball([0, 0, .02], [.14, .1, .07], M.shiny('#ffffff')); iris(D, [0, 0, .08], .07, look.iris); D.ring([0, 0, .02], .02, .005, M.gold()); D.rod(Array.from({ length: 17 }, (_, i) => [Math.cos(i * Math.PI / 8) * .16, Math.sin(i * Math.PI / 8) * .115, .05]), .02, M.gold(), false); D.ball([0, .19, 0], .03, M.light('#ffd94a', 2)); });
  }

  const nice = (n) => Math.round(n).toLocaleString('en-US');
  /** The currency for the top bar: a golden coin with a flame, the sign for calories. */
  function currency(D) {
    const { M, rotX, rotY } = D, flat = rotX(90), cut = [[0, -.28, .03, .42], [-.2, -.26, .22, -.26]];
    D.turn([0, 0, 0], [[0, -.05], [.4, -.05], [.72, -.05], [.82, -.05, .85], [.84, -.14, .3], [.97, -.15], [1, -.12], [1, .12], [.97, .15], [.84, .14, .3], [.82, .05, .85], [.72, .05], [.4, .05], [0, .05]], M.mint(-.16, { dome: .42, sky: .1, cut, wide: .5 }), flat, true);
    D.turn([0, 0, 0], [[1.002, -.11], [1.002, .11]], M.mint(-.05, { notch: 60 }), flat, true);
    // The outline of a flame, and a smaller one inside it
    const EDGE = [[.06, .70], [.17, .44], [.38, .18], [.47, -.12], [.40, -.40], [.20, -.58], [0, -.62], [-.20, -.58], [-.41, -.40], [-.47, -.12], [-.42, .12], [-.33, .34], [-.19, .15], [-.05, .36]], n = EDGE.length;
    const edge = (u) => { const k = u * n, i = Math.floor(k), t = k - i, [a, b, c, d] = [-1, 0, 1, 2].map((j) => EDGE[(i + j + n) % n]); return [0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)); };
    const puff = (k, y, tall) => (u, v) => { const [a, b] = edge(u % 1); return [a * v * k, y + (b + .2) * v * k, tall * Math.sqrt(Math.max(0, 1 - v ** 3))]; };
    for (const a of [0, 180]) D.group(rotY(a), () => { D.ring([0, 0, .15], .915, .088, M.mint(.06), flat); D.sheet('flame', puff(1, -.2, .2), M.mint(.12, { sky: .1 }), D.move(0, 0, .05), 84, 14); D.sheet('flame2', puff(.46, -.32, .12), M.mint(-.34, { sky: .1 }), D.move(0, 0, .18), 60, 8); });
  }
  root.Hero = {
    money: currency,
    name: 'The Mad Scientist', color: '#3fc9c0', ink: '#04211f', night: '#0c150e', low: '#1d5a3a', coin: 'nutrients', goal: 'guess every usual meal.', view: { at: [0, .06], zoom: .86 }, small: { zoom: 1.85, at: [0, .66] },
    slots: [{ id: 'iris', name: 'Irises', view: { at: [.18, .64], zoom: 3.2 } }, { id: 'coat', name: 'Lab coats', view: { at: [0, -.12], zoom: 1.05 } }, { id: 'hair', name: 'Hair', view: { at: [0, .86], zoom: 1.5 } }, { id: 'gadget', name: 'Gadgets', view: { at: [.30, .42], zoom: 1.35 } }],
    items, badges, earned: (s) => L.eye(s).sum, daily: (s) => L.daily(s), figure, freeze: { name: 'Blink', a: 'a', price: 150, how: 'The eye closes for a day.' },
    heat: { name: 'Retina Scan', colors: ['#123f3c', '#1b7a73', '#2fb3aa', '#6ff5ea'], miss: '#1c0d0d' },
    facts(s) {
      const e = L.eye(s), usual = L.regulars(s), near = [...e.streaks].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0], name = (id) => L.foods(s).find((f) => f.id === id)?.name;
      return [['Your eye', L.STAGES[e.stage][0]], ['Accuracy, last 30 plates', e.accuracy == null ? 'No guess yet' : `${nice(e.accuracy)}%`], ...(L.STAGES[e.stage + 1] ? [['Next stage', `${L.STAGES[e.stage + 1][0]} at ${L.STAGES[e.stage + 1][1]}%`]] : [['On the market', 'One check a week']]), ['Usual foods calibrated', `${usual.filter((id) => e.known.has(id)).length} of ${usual.length}`], ...(near && name(near[0]) ? [[`Closest: ${name(near[0])}`, `${near[1]} of ${L.LEARNED}`]] : [])];
    },
    day(s, day, q) { const list = L.meals(s, day), got = list.map((m) => L.eye(s).of.get(m.id)).filter((x) => x?.off != null), pay = list.reduce((n, m) => n + (L.eye(s).of.get(m.id)?.pay || 0), 0); return got.length ? `${nice(100 * (1 - got.reduce((n, x) => n + x.off, 0) / got.length))}% sharp, ${nice(pay)} nutrients` : list.length ? `${list.length} ${list.length === 1 ? 'meal' : 'meals'}, no guess` : q.kind === 'met' ? 'nothing eaten, all accounted for' : q.kind === 'open' ? 'no plate yet' : 'a blind spot'; },
  };
})(globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Hero;
