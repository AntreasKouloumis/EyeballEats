// Every sound is generated here. No samples, so nothing to license.
(function (root) {
  let ctx, out, noise, on = true;
  function ready() {
    if (!on) return false;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      out = ctx.createGain(); out.gain.value = .6; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function env(at, peak, decay) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, at); g.gain.exponentialRampToValueAtTime(.0001, at + decay);
    g.connect(out); return g;
  }
  function hiss(wait, peak, decay, freq, q = 1) {
    const at = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f).connect(env(at, peak, decay)); s.start(at, Math.random() * .5, decay);
  }
  function tone(wait, freq, peak, decay, to = freq, type = 'sine', grow) {
    const at = ctx.currentTime + wait, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + decay);
    if (grow) { const g = ctx.createGain(); g.gain.setValueAtTime(.001, at); g.gain.exponentialRampToValueAtTime(peak, at + decay * .95); g.gain.linearRampToValueAtTime(0, at + decay); o.connect(g).connect(out); } else o.connect(env(at, peak, decay));
    o.start(at); o.stop(at + decay);
  }
  // Air rushing past. With [grow] it gets louder until it stops.
  function sweep(wait, peak, long, from, to, grow) {
    const at = ctx.currentTime + wait, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + long);
    g.gain.setValueAtTime(.001, at); g.gain.exponentialRampToValueAtTime(peak, at + long * (grow ? .95 : .4)); g.gain.exponentialRampToValueAtTime(.001, at + long);
    s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + long);
  }
  const shimmer = (wait, n) => { for (let i = 0; i < n; i++) { const f = 1568 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][i % 9] / 12); tone(wait + i * .045, f, .06, .5, f); } };
  const note = (n, base = 262) => base * 2 ** (Math.floor(n / 5) + [0, 2, 4, 7, 9][n % 5] / 12);
  const bell = (wait, f, peak) => { tone(wait, f, peak, .9, f, 'triangle'); tone(wait, f * 2.76, peak * .3, .35); };
  const play = (sound) => (...x) => { if (ready()) sound(...x); };
  root.Sound = {
    setOn(v) { on = v; if (!v && ctx) ctx.suspend(); },
    isOn: () => on,
    // Before the microphone opens this stays very short, so it is not heard as speech
    key: play(() => { hiss(0, .5, .05, 2400, 2); tone(0, 1250, .1, .04, 1250, 'square'); }),
    over: play(() => { hiss(0, .5, .13, 1800); tone(.05, 900, .08, .07, 900, 'square'); }),
    // The bar lands: deep, then a chord that climbs with the multiplier. A critical runs up a whole scale.
    hit: play((step, crit) => {
      tone(0, 165, 1, .5, 36); tone(0, 320, .28, .12, 90, 'triangle'); hiss(0, .7, .16, 1200, .6); hiss(0, .3, .05, 5200, .8);
      [0, 2, 4].forEach((k, i) => bell(.06 + i * .07, note(step + k), .15));
      if (crit > 1) { const n = { 2: 6, 5: 11, 20: 20 }[crit]; tone(.3, 120, .9, .8, 28); hiss(.3, .8, .2, 900, .5); for (let i = 0; i < n; i++) bell(.3 + i * .05, note(step + i, 523), .10); shimmer(.35, Math.min(9, n)); }
    }),
    star: play((i) => { tone(0, note(i % 12, 1046), .05, .09, note(i % 12, 1046), 'triangle'); }),
    /** A food falls into the goo. */
    plop: play(() => { tone(0, 420, .22, .13, 120); tone(.10, 190, .12, .09, 520); }),
    /** The flask reacts: bubbles, then a boom from rare on, and a chord for a mythic one. */
    brew: play((tier) => { for (let i = 0; i < 5 + tier * 5; i++) tone(Math.random() * (.3 + tier * .35), 140 + Math.random() * 280, .06, .08, 500 + Math.random() * 400); if (tier > 1) tone(0, 150, .5, .7, 34); if (tier > 2) [392, 494, 587, 784].forEach((f, i) => tone(.25 + i * .09, f, .10, .9, f, 'triangle')); }),
    /** An eyeball drops onto the others. */
    clink: play((i) => { const f = 2100 * 2 ** ((i * 5 % 12) / 12); tone(0, f, .10, .16); tone(0, f * 1.52, .05, .09); hiss(0, .10, .02, 6000, 2); }),
    /** A tap on the next test tube. */
    click: play((i) => { hiss(0, .28, .025, 3200, 3); tone(0, 700 + i * 22, .05, .04); }),
    whoosh: play(() => { sweep(0, .5, .42, 300, 2600); }),
    thump: play(() => { tone(0, 120, .6, .16, 42); hiss(0, .35, .05, 700); }),
    no: play(() => { tone(0, 220, .2, .16, 150, 'square'); }),
  };
})(globalThis);
