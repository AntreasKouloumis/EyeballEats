// The kitchen lab: a dirty glass flask of goo on a stove, fried eggs with eyes in it, and what happens when foods react.
// It draws into a texture of the scene's own WebGL context, so the page needs only one canvas for both.
// It rests 12 seconds after the last movement.
(function (root) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), REST = 12, EYES = 7, FOODS = 8;
  const KINDS = { protein: [.93, .22, .16], carbs: [1, .76, .16], plants: [.20, .72, .20], extras: [.46, .36, .98] }, GOO = [.46, .74, .08];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rnd = (a, b) => a + Math.random() * (b - a);

  const FRAG = `
precision highp float;
uniform vec2 size; uniform vec3 at; uniform float time, boil, rise, flash, smoke, rare; uniform vec3 goo, goo2;
uniform vec4 eye[${EYES}]; uniform vec4 look[${EYES}]; uniform vec4 food[${FOODS}]; uniform vec3 tint[${FOODS}];
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float melt(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
// The flask: a ball with a neck and a lip. Its ball has radius 1, y points up.
float flask(vec2 p) { return min(melt(length(p) - 1., box(p - vec2(0., 1.12), vec2(.30, .52), .05), .22), box(p - vec2(0., 1.64), vec2(.40, .055), .05)); }

// A fried egg whose yolk is an eye. Returns colour and cover.
vec4 egg(vec2 p, vec4 e, vec4 g, float seed) {
  vec2 q = (p - e.xy) / e.z; float d = length(q); if (d > 2.1) return vec4(0.);
  float c = cos(e.w), s = sin(e.w); vec2 w = mat2(c, s, -s, c) * q; float a = atan(w.y, w.x);
  float edge = 1.52 + .16 * sin(a * 3. + seed) + .10 * sin(a * 5. - seed * 2.) + .05 * sin(a * 9. + seed * 5.), aa = 2.5 / (e.z * at.z);
  float cover = smoothstep(edge + aa, edge - aa, d); if (cover <= 0.) return vec4(0.);
  float lip = smoothstep(edge - .34, edge, d);
  vec3 col = mix(vec3(.98, .96, .90), vec3(.84, .86, .82), smoothstep(-.2, 1.5, -q.y + q.x * .4));
  col = mix(col, vec3(.62, .33, .10), smoothstep(.45, 1., lip) * .85); col = mix(col, vec3(.25, .11, .03), smoothstep(.86, 1., lip) * .7);
  col += .16 * smoothstep(.10, .0, abs(d - edge + .28)) * max(0., q.y + .3);
  col *= 1. - .42 * smoothstep(1.24, .92, d) * smoothstep(.9, -.9, q.y);
  if (d < 1.) {
    // The yolk is a ball: yellow white of the eye, veins, a red orange iris and a pupil that looks at the finger
    vec3 n = vec3(q, sqrt(1. - d * d)), dir = normalize(vec3(g.xy, .95)); float k = acos(clamp(dot(n, dir), -1., 1.));
    vec3 y = mix(vec3(1., .74, .10), vec3(.93, .42, .03), smoothstep(.2, 1., d)); float v = abs(noise(q * 5. + seed) - .5); y = mix(y, vec3(.75, .10, .04), smoothstep(.035, .0, v) * smoothstep(.5, 1., k) * .6);
    vec2 t = n.xy - dir.xy; float ray = noise(vec2(atan(t.y, t.x) * 7., k * 3. + seed)); float open = .20 + .13 * g.w;
    vec3 iris = mix(vec3(1., .42, .06), vec3(.62, .05, .02), smoothstep(open, .60, k)) * (.72 + .55 * ray);
    y = mix(y, iris, smoothstep(.62, .58, k)); y *= 1. - .55 * smoothstep(.07, .0, abs(k - .60)); y = mix(y, vec3(.03, .01, .015), smoothstep(open + .025, open - .015, k));
    float light = .55 + .55 * max(0., dot(n, normalize(vec3(-.45, .65, .62)))); y *= light; y += .25 * goo * smoothstep(.6, 1., d) * smoothstep(.2, -.9, q.y);
    // The lid is a skin of egg white
    float lid = mix(1.25, -1.2, g.z) + .22 * q.x * q.x; vec3 skin = vec3(.95, .90, .80) * light; skin *= 1. - .5 * smoothstep(.10, .0, q.y - lid); y = mix(y, skin, smoothstep(-.03, .03, q.y - lid));
    y += vec3(1.) * smoothstep(.17, .10, length((q - vec2(-.34, .42)) * vec2(1., 1.35))) * (1. - .4 * g.z); y += .5 * smoothstep(.08, .03, length(q - vec2(.36, -.40)));
    col = mix(col, y, smoothstep(1., 1. - aa * 1.5, d));
  }
  return vec4(col, cover);
}

vec3 wall(vec2 p, vec2 full) {
  // Kitchen tiles, never cleaned, lit by the goo and a warm lamp that is off to the left
  vec2 t = p * 1.55 + vec2(.5, .2), id = floor(t), f = fract(t) - .5; float grout = smoothstep(.455, .485, max(abs(f.x), abs(f.y))), r = hash(id);
  float dirt = fbm(p * 1.7 + 4.), drip = smoothstep(.62, .9, fbm(vec2(p.x * 3.2, p.y * .35 + 9.)));
  vec3 tile = mix(vec3(.150, .185, .165), vec3(.205, .235, .200), r) * (1.10 - .55 * dirt); tile += .035 * smoothstep(.40, .46, max(-f.x, f.y)) * (1. - grout);
  tile = mix(tile, vec3(.045, .040, .028), grout * .85); tile = mix(tile, vec3(.13, .085, .025), drip * .75);
  if (hash(id + 9.) > .86) { float crack = abs(f.x + .3 * f.y + .12 * noise(p * 14.) - .05); tile *= 1. - .6 * smoothstep(.02, .0, crack) * (1. - grout); }
  float lamp = exp(-length((p - vec2(-1.7, 2.6)) * vec2(.55, .42)) * 1.1); vec3 col = tile * (.22 + 2.3 * lamp * vec3(1., .74, .42)); float near = length(p * vec2(1., .92));
  col += (goo + .04) * tile * (3.4 + 1.5 * boil + 5. * flash) * exp(-near * .95);
  return col;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, gl_FragCoord.y), p = (px - at.xy) / at.z; float aa = 1.5 / at.z; vec3 col = wall(p, size);
  // The stove: a dark counter with a burner under the flask
  float top = -1.10; if (p.y < top) {
    float deep = top - p.y; vec3 c = vec3(.055, .052, .050) * (1. + .7 * fbm(p * vec2(3., 9.))); c += goo * .34 * exp(-abs(p.x) * 1.1) * exp(-deep * 1.7) * (1. + 2. * flash); c += vec3(.30, .23, .15) * smoothstep(.028, .0, deep);
    float blob = fbm(vec2(p.x * 2.4 + 3., p.y * 5.)); c = mix(c, goo * .42 + .10 * smoothstep(.78, .84, blob), smoothstep(.735, .75, blob) * .7); col = c;
  }
  float ring = box(p - vec2(0., -1.06), vec2(.62, .055), .04); col = mix(col, vec3(.09, .085, .08) + .22 * smoothstep(.03, .0, abs(p.y + 1.025)), smoothstep(aa, -aa, ring));
  for (int i = 0; i < 9; i++) { float x = (float(i) - 4.) * .125, h = .10 + .05 * noise(vec2(float(i) * 7., time * 5.)) + .05 * boil; vec2 q = p - vec2(x, -1.0); float k = smoothstep(.055, .0, abs(q.x) + max(0., q.y) * .30) * smoothstep(h, .0, q.y) * step(0., q.y); col += k * mix(vec3(.10, .35, 1.), vec3(1., .5, .1), boil * .7) * 1.2; }

  float d = flask(p), inside = smoothstep(aa, -aa, d + .055);
  if (d < .4 && d > 0.) col += goo * .20 * exp(-d * 9.) * (1. + 2. * flash);
  if (inside > 0.) {
    // Goo: two colours folded into each other, glowing from below, with a skin on top
    float level = mix(.34, 1.75, rise), wave = level + (.022 + .035 * boil) * sin(p.x * 7. + time * 2.1) + (.012 + .03 * boil) * sin(p.x * 15. - time * 3.3);
    vec3 glass = col * .55 + vec3(.012, .02, .016); float in_ = smoothstep(aa, -aa, p.y - wave);
    vec2 u = p * 1.5 + vec2(0., -time * .10); vec2 w = vec2(fbm(u + time * .07), fbm(u + 5.2 - time * .05)); float f = fbm(u + 2.4 * w); vec3 g = mix(goo * .55, goo * 1.18, smoothstep(.25, .75, f)); g = mix(g, goo2 * 1.05, smoothstep(.52, .78, w.x + .25 * (f - .5)) * .85);
    float ball = clamp(1. - dot(p, p), 0., 1.); g *= .42 + .85 * sqrt(ball); g += goo * .55 * exp(-length(p - vec2(0., -.95)) * 2.4) * (1. + boil); g += (goo * .8 + .2) * flash * .9;
    g += (goo + .25) * .55 * smoothstep(.075, .0, wave - p.y) * in_;
    // Bubbles in three depths
    for (int i = 0; i < 3; i++) {
      float z = float(i), s = 4.2 + z * 2.4; vec2 b = p * s + vec2(z * 3.7, -time * (.42 + .25 * z) * (1. + 1.6 * boil)); vec2 id = floor(b), c = fract(b) - .5; float h = hash(id + z * 17.); if (h < .30 + .32 * boil) {
        c -= .22 * vec2(sin(time * 1.7 + h * 40.), cos(h * 90.)); float r = .10 + .17 * hash(id + 3.), l = length(c); float rim = smoothstep(r, r - .03, l) * smoothstep(r * .45, r, l), glint = smoothstep(r * .34, r * .12, length(c - vec2(-r, r) * .38)); g += (goo * .7 + .16) * rim * (.75 - .18 * z) + .75 * glint; }
    }
    vec3 mixd = mix(glass, g, in_);
    for (int i = 0; i < ${FOODS}; i++) { vec4 m = food[i]; if (m.z <= 0.) continue; float a = atan(p.y - m.y, p.x - m.x), l = length(p - m.xy) / m.z, e = 1. + .13 * sin(a * 3. + m.w) + .07 * sin(a * 5. - m.w * 2.); if (l > 1.4) continue;
      vec3 c = tint[i] * (.55 + .65 * clamp(.6 - (p.x - m.x) / m.z * .35 + (p.y - m.y) / m.z * .55, 0., 1.)); c *= .82 + .36 * noise(p * 16. + m.w); c += .5 * smoothstep(.26, .10, length((p - m.xy) / m.z - vec2(-.34, .42))); mixd = mix(mixd, c, smoothstep(e + aa / m.z, e - aa / m.z, l)); }
    for (int i = 0; i < ${EYES}; i++) { if (look[i].z < -1. || eye[i].z <= 0. || eye[i].x * eye[i].x + eye[i].y * eye[i].y > 1.) continue; vec4 e = egg(p, eye[i], look[i], float(i) * 2.3 + 1.); mixd = mix(mixd, mix(e.rgb, g, .10 + .22 * fract(float(i) * .37)), e.a * inside); }
    col = mix(col, mixd, inside);
  }
  // Glass: a dark line, a bright edge, two window reflections and old fingerprints
  float edge = smoothstep(.075, .0, abs(d + .035)); col = mix(col, col * .55 + goo * .16 + .05, edge * .75); col += (vec3(.75, .85, .78) * .55 + goo * .2) * smoothstep(.020, .0, abs(d + .012)) * (.35 + .65 * smoothstep(-.6, .9, p.y - p.x * .8));
  float r = length(p), an = atan(p.y, p.x); col += vec3(1., .95, .85) * .42 * smoothstep(.045, .0, abs(r - .84)) * smoothstep(.42, .0, abs(an - 2.35)) ; col += vec3(.8, 1., .8) * .16 * smoothstep(.05, .0, abs(r - .87)) * smoothstep(.5, .0, abs(an + .55));
  col += vec3(1., .95, .85) * .26 * smoothstep(.025, .0, abs(p.x + .20)) * smoothstep(.42, .30, abs(p.y - 1.18)); col += .05 * smoothstep(.55, .75, noise(p * 9. + 30.)) * smoothstep(.0, -.05, d) * smoothstep(.45, .2, length(p - vec2(.45, .25)));
  // Foam that comes over the lip and runs down
  if (rise > .55) {
    float k = smoothstep(.55, 1., rise); vec2 q = p - vec2(0., 1.70); float foam = 9.;
    for (int i = 0; i < 7; i++) { float h = float(i), x = (h - 3.) * .145; foam = melt(foam, length(q - vec2(x * (1. + .2 * k), .03 + (.13 - x * x * .5) * k + .025 * sin(h * 2.4 + time * 4.))) - (.07 + .10 * k), .09); }
    for (int i = 0; i < 4; i++) { float h = float(i), x = h < 2. ? -.47 + h * .15 : .32 + (h - 2.) * .15, run = k * (.25 + .75 * hash(vec2(h, 4.))); vec2 c = q - vec2(x, .02); c.y += clamp(-c.y, 0., run); foam = melt(foam, length(c) - (.050 + .022 * smoothstep(run - .16, run, -q.y)), .07); }
    vec2 cell = q * 13. + vec2(0., time * .6), id = floor(cell), c = fract(cell) - .5; float pore = smoothstep(.36, .20, abs(length(c - .16 * vec2(hash(id) - .5, hash(id + 5.) - .5)) - .06)) * step(.35, hash(id + 2.));
    vec3 f = mix(goo * .75, goo * 1.1 + .22, smoothstep(.01, -.12, foam)) * (.82 + .35 * smoothstep(-.25, .22, q.y - q.x * .3)) + .045 * pore + .25 * smoothstep(-.02, -.05, foam) * smoothstep(-.10, -.05, foam); col = mix(col, f, smoothstep(aa, -aa, foam));
  }
  // Smoke out of the neck
  if (smoke > .01 && p.y > 1.5) { float h = p.y - 1.5; vec2 u = vec2(p.x * 1.5 + .5 * fbm(vec2(p.y * 1.2 - time * .5, 3.)) - .25, p.y * 1.1 - time * .7); float s = smoothstep(.42, .85, fbm(u * 1.5)) * smoothstep(.35 + h * .55, .0, abs(p.x + .2 * sin(p.y * 1.7 - time))) * smoothstep(0., .25, h) * exp(-h * .55); col = mix(col, mix(goo * .8 + .12, vec3(.62, .66, .58), .4), s * smoke * .75); }
  // Eyes that got out
  for (int i = 0; i < ${EYES}; i++) { if (eye[i].z <= 0. || eye[i].x * eye[i].x + eye[i].y * eye[i].y <= 1.) continue; vec4 e = egg(p, eye[i], look[i], float(i) * 2.3 + 1.); col = mix(col, e.rgb, e.a); }
  // A rare reaction throws rays, a mythic one turns them violet
  if (flash > .01) { float a = atan(p.y - .2, p.x), ray = pow(.5 + .5 * sin(a * 11. + time * 2.), 3.) + .6 * pow(.5 + .5 * sin(a * 7. - time * 1.4), 4.); vec3 c = mix(goo + .2, vec3(.95, .35, 1.), clamp(rare - 1., 0., 1.) * .75); col += c * ray * flash * .55 * step(.5, rare) * exp(-length(p) * .42) * smoothstep(-.1, .25, d); col += c * flash * flash * .30; }
  vec2 v = px / size - .5; col *= 1. - .75 * dot(v, v); col = col / (1. + .22 * col); gl_FragColor = vec4(pow(max(col, 0.), vec3(.88)), 1.);
}`;

  // The kitchen is soft, so this many pixels are enough on any screen
  const PIXELS = 420000;
  /**
   * Starts the lab in the WebGL context of the scene. `spot()` gives the middle of the flask's ball and its radius in CSS pixels,
   * and in `core` how much of the ball the plate covers. Returns null when the shader does not run.
   */
  function mount(gl, spot) {
    const canvas = gl.canvas; let U, prog, quad, picture, target, sharp = 1, slow = 0, odd = false, pw = 0, ph = 0;
    function build() {
      const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
      prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }')); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      picture = gl.createTexture(); target = gl.createFramebuffer(); pw = ph = 0;
      U = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(prog, k) });
    }
    try { build(); } catch (e) { console.warn('The lab stays flat:', e.message); return null; }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); U = null; }); canvas.addEventListener('webglcontextrestored', () => { build(); poke(); });

    // Everything below is in flask radii: the ball is 1 wide, y points up.
    const s = { time: 3, boil: 0, boilTo: 0, rise: 0, riseTo: 0, flash: 0, smoke: .25, rare: 0, goo: GOO, gooTo: GOO, goo2: [.75, .86, .16], goo2To: [.75, .86, .16] };
    const eyes = Array.from({ length: EYES }, (_, i) => ({ x: Math.cos(i * 2.4) * (.18 + .07 * i), y: -.35 + Math.sin(i * 2.4) * .3, r: i < 3 ? [.235, .185, .15][i] : 0, turn: i, vx: 0, vy: 0, gx: 0, gy: 0, lid: 0, blink: rnd(1, 5), wide: 0, out: 0 }));
    const foods = []; let finger = null, touched = performance.now(), W = 0, H = 0, place = { x: 0, y: 0, r: 1 };

    function size() {
      W = innerWidth; H = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(PIXELS / Math.max(1, W * H))) * sharp, w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      if (pw !== w || ph !== h) {
        pw = w; ph = h; gl.bindTexture(gl.TEXTURE_2D, picture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
      }
      gl.viewport(0, 0, w, h); const p = spot(); place = { x: p.x * dpr, y: (H - p.y) * dpr, r: p.r * dpr };
    }
    const local = (x, y) => { const p = spot(); return [(x - p.x) / p.r, (p.y - y) / p.r]; };

    /** Pushes something out from behind the plate, to the side it is on already. */
    function apart(o, want, dt) { const d = Math.hypot(o.x, o.y), a = d > .02 ? Math.atan2(o.y, o.x) : o.seed || o.turn; if (d < want) { o.vx += Math.cos(a) * (want - d) * 16 * dt; o.vy += Math.sin(a) * (want - d) * 16 * dt; } }
    function step(dt) {
      s.time += dt; const ease = (k) => 1 - Math.exp(-dt * k), core = spot().core || 0;
      s.boil += (s.boilTo - s.boil) * ease(2.2); s.rise += (s.riseTo - s.rise) * ease(s.riseTo > s.rise ? 5 : s.hushed ? 9 : 1.6); s.flash *= Math.exp(-dt * 1.5); s.smoke += ((.25 + .75 * s.boil) - s.smoke) * ease(1.2); s.goo = mix(s.goo, s.gooTo, ease(2.4)); s.goo2 = mix(s.goo2, s.goo2To, ease(2.4));
      if (s.flash < .02) { s.boilTo = Math.min(s.boilTo, .12 + .1 * foods.length); s.riseTo = 0; }
      const top = .20 + s.rise;
      for (const f of foods) {
        f.age += dt; const wet = f.y < top + .1; f.vy += (wet ? (f.age > 1.2 ? .6 : -.2) - f.vy * 3.2 : -7) * dt; f.vx += (wet ? Math.sin(s.time * .9 + f.seed) * .25 - f.x * .5 - f.vx * 2 : 0) * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (wet) f.y = Math.min(f.y, top - f.r * .2);
        if (wet && core) apart(f, core + f.r * .8, dt);
        const far = Math.hypot(f.x, f.y), most = .92 - f.r; if (wet && far > most) { f.x *= most / far; f.y *= most / far; }
        f.r += ((f.gone ? 0 : f.size) - f.r) * ease(f.gone ? 3.5 : 9);
      }
      for (let i = foods.length; i--;) if (foods[i].gone && foods[i].r < .012) foods.splice(i, 1);
      eyes.forEach((e, i) => {
        if (!e.r) return;
        if (e.out > 0) {
          // Out of the flask: up the neck, over the counter, and back in when the time is up
          e.out -= dt; e.vy -= 5.2 * dt; if (e.y < -1.1 + e.r * 1.4 && e.vy < 0) { e.y = -1.1 + e.r * 1.4; e.vy = Math.max(1.6, -e.vy * .72); e.vx *= .9; } const side = W / 2 / Math.max(1, spot().r) - e.r; if (Math.abs(e.x) > side) { e.x = Math.sign(e.x) * side; e.vx *= -.85; } e.turn += e.vx * dt * 2;
          if (e.out <= 0) { e.x = rnd(-.1, .1); e.y = 1.5; e.vx = 0; e.vy = -1; }
        } else {
          e.vx += (Math.sin(s.time * .55 + i * 2) * .30 - e.x * .35 + rnd(-1, 1) * s.boil * 2.4) * dt; e.vy += ((-.08 - e.y) * .55 + Math.cos(s.time * .7 + i * 1.7) * .26 + rnd(-1, 1) * s.boil * 2.4) * dt; if (e.y > .95) { e.vy -= 5 * dt; e.vx -= e.x * 20 * dt; }
          e.vx *= Math.exp(-dt * 1.3); e.vy *= Math.exp(-dt * 1.3); e.turn += (Math.sin(s.time * .3 + i) * .12 + e.vx * .8) * dt;
          for (const o of eyes) if (o !== e && o.r && o.out <= 0) { const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || .01, gap = (e.r + o.r) * 1.35 - d; if (gap > 0) { e.vx += dx / d * gap * 5 * dt; e.vy += dy / d * gap * 5 * dt; } }
          if (core && e.y < 1) apart(e, core + e.r * .5, dt);
          const far = Math.hypot(e.x, e.y), most = .95 - e.r * 1.3; if (e.y < .7 && far > most) { const nx = e.x / far, ny = e.y / far, v = e.vx * nx + e.vy * ny; e.x = nx * most; e.y = ny * most; if (v > 0) { e.vx -= v * 1.4 * nx; e.vy -= v * 1.4 * ny; } }
        }
        e.x += e.vx * dt; e.y += e.vy * dt;
        // The eyes follow the finger, then the newest food, then whatever they feel like
        const fresh = foods[foods.length - 1], to = finger || (fresh && !fresh.gone && fresh.age < 2.2 ? [fresh.x, fresh.y] : null); let gx = Math.sin(s.time * .4 + i * 3) * .4, gy = Math.cos(s.time * .33 + i * 5) * .3;
        if (to) { const dx = to[0] - e.x, dy = to[1] - e.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d * 1.4) * .95; gx = dx / d * k; gy = dy / d * k; }
        e.gx += (gx - e.gx) * ease(11); e.gy += (gy - e.gy) * ease(11); e.wide += ((s.flash > .15 || e.out > 0 ? 1 : 0) - e.wide) * ease(8);
        e.blink -= dt; if (e.blink < 0) e.blink = rnd(2, 6.5); const shut = e.blink < .16 ? 1 - Math.abs(e.blink - .08) / .08 : 0; e.lid = e.wide > .5 ? 0 : Math.max(shut, .16);
      });
    }
    function draw() {
      if (!U || gl.isContextLost()) return; size();
      gl.useProgram(prog); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disableVertexAttribArray(1); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.size, pw, ph); gl.uniform3f(U.at, place.x, place.y, place.r); for (const k of ['time', 'boil', 'rise', 'flash', 'smoke', 'rare']) gl.uniform1f(U[k], s[k]); gl.uniform3fv(U.goo, s.goo); gl.uniform3fv(U.goo2, s.goo2);
      gl.uniform4fv(U.eye, eyes.flatMap((e) => [e.x, e.y, e.r, e.turn])); gl.uniform4fv(U.look, eyes.flatMap((e) => [e.gx, e.gy, e.lid, e.wide]));
      const f = Array.from({ length: FOODS }, (_, i) => foods[i] || { x: 0, y: 0, r: 0, seed: 0, tint: GOO }); gl.uniform4fv(U.food, f.flatMap((x) => [x.x, x.y, x.r, x.seed])); gl.uniform3fv(U.tint, f.flatMap((x) => x.tint)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    /** One step of the scene's loop. Every second one paints. True while something still moves. */
    function frame(dt) {
      // A slow device draws fewer pixels
      if (dt > .03) { if (++slow > 40 && sharp > .5) { sharp = Math.max(.5, sharp - .2); slow = 0; } } else if (slow) slow--;
      step(calm.matches ? dt * .35 : dt); odd = !odd; if (odd || !pw) draw();
      return calm.matches ? s.flash > .02 || s.rise > .02 || foods.some((f) => f.gone || f.age < 1.5) : performance.now() - touched < REST * 1000;
    }
    function poke() { touched = performance.now(); root.Stage.wake(); }
    addEventListener('pointermove', (e) => { finger = local(e.clientX, e.clientY); poke(); }, { passive: true }); addEventListener('pointerdown', (e) => { finger = local(e.clientX, e.clientY); poke(); }, { passive: true });
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') finger = null; }, { passive: true }); addEventListener('resize', poke); document.addEventListener('visibilitychange', () => { if (!document.hidden) poke(); });

    /** The goo stays green. The biggest kind on the plate colours the swirls in it, the second one tints the rest. */
    function stir() {
      const sum = {}; for (const f of foods) if (!f.gone) sum[f.kind] = (sum[f.kind] || 0) + f.share; const top = Object.entries(sum).sort((a, b) => b[1] - a[1]);
      s.gooTo = top[1] ? mix(GOO, KINDS[top[1][0]] || GOO, .22) : GOO; s.goo2To = top[0] ? mix(GOO, KINDS[top[0][0]] || GOO, .88) : mix(GOO, [1, 1, .4], .45);
    }
    poke();
    return {
      wake: poke, eyes, frame, picture: () => (U && pw ? picture : null),
      /** Drops a food into the neck. */
      drop(food) {
        if (foods.length >= FOODS) return; const share = food.share || 1; foods.push({ name: food.name, kind: food.kind, share, x: rnd(-.08, .08), y: 2.5, vx: 0, vy: -1.5, r: .10, size: .15, age: 0, seed: rnd(0, 6), gone: false, tint: mix(KINDS[food.kind] || GOO, [1, .9, .7], .12) });
        s.boilTo = Math.max(s.boilTo, .45); stir(); poke();
      },
      /** Takes a food out again. */
      lift(name) { const f = foods.find((x) => x.name === name && !x.gone); if (f) { f.gone = true; stir(); poke(); } },
      /** Everything dissolves and reacts. Tier 0 is a burp, 1 fizzes, 2 boils over, 3 also lets the eyes out. */
      react(tier) {
        for (const f of foods) f.gone = true; s.hushed = false; s.rare = Math.max(0, tier - 1); s.boilTo = [.4, .7, 1, 1][tier]; s.boil = s.boilTo; s.riseTo = [.1, .3, 1, 1][tier]; s.flash = calm.matches ? .25 : [.25, .55, 1, 1.5][tier];
        for (const e of eyes) { e.wide = 1; e.vy += rnd(.4, 1.2); e.vx += rnd(-1, 1); }
        if (tier > 2 && !calm.matches) eyes.filter((e) => e.r).forEach((e, i) => { e.out = 3.6 + i * .35; e.x = 0; e.y = 1.75; e.vx = (i % 2 ? 1 : -1) * rnd(.5, 1.3); e.vy = rnd(2.2, 3.4); });
        poke();
      },
      /** The reaction is over at once: someone wants to go on. */
      hush() { s.hushed = true; s.riseTo = 0; s.flash = Math.min(s.flash, .15); for (const e of eyes) e.out = Math.min(e.out, .3); },
      /** One more eye for every ten reactions in the book, from three up to seven. */
      grow(found) { const n = Math.min(EYES, 3 + Math.floor(found / 10)); eyes.forEach((e, i) => { if (i >= 3) e.r = i < n ? .12 + .012 * (i % 3) : 0; }); poke(); },
      clear() { for (const f of foods) f.gone = true; stir(); poke(); },
    };
  }

  root.Lab = { mount, KINDS };
})(globalThis);
