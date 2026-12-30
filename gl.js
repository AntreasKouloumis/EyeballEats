// A small 3D renderer. One unit is one CSS pixel at depth 0, and the camera sits EYE pixels in front of the page,
// so a mesh and the text on it get the same matrix and stay glued together.
(function (root) {
  const EYE = 820;
  // ---- Matrices, column by column like in CSS. x runs right, y down, z toward you. ----
  const mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) o[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
    return o;
  };
  const move = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const grow = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const D = Math.PI / 180;
  const rotX = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const rotY = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const rotZ = (a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const all = (...m) => m.reduce(mul);

  // ---- Shapes ----
  /** A convex outline with round corners, as points that know which way is out. */
  function round(corners, radius, steps = 5) {
    const n = corners.length, out = [];
    corners.forEach((b, i) => {
      const a = corners[(i + n - 1) % n], c = corners[(i + 1) % n], r = Math.max(.01, b[2] ?? radius);
      const ua = [a[0] - b[0], a[1] - b[1]], uc = [c[0] - b[0], c[1] - b[1]], la = Math.hypot(...ua), lc = Math.hypot(...uc);
      ua[0] /= la; ua[1] /= la; uc[0] /= lc; uc[1] /= lc;
      const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * uc[0] + ua[1] * uc[1]))) / 2, t = r / Math.tan(half), far = r / Math.sin(half);
      const mid = [ua[0] + uc[0], ua[1] + uc[1]], lm = Math.hypot(...mid), o = [b[0] + mid[0] / lm * far, b[1] + mid[1] / lm * far];
      let from = Math.atan2(b[1] + ua[1] * t - o[1], b[0] + ua[0] * t - o[0]), turn = Math.atan2(b[1] + uc[1] * t - o[1], b[0] + uc[0] * t - o[0]) - from;
      while (turn > Math.PI) turn -= 2 * Math.PI; while (turn < -Math.PI) turn += 2 * Math.PI;
      for (let k = 0; k <= steps; k++) { const w = from + turn * k / steps; out.push([o[0] + Math.cos(w) * r, o[1] + Math.sin(w) * r, Math.cos(w), Math.sin(w)]); }
    });
    return out;
  }
  const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const disc = (r, n = 28) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]; });
  /** An outline with thickness and a rounded edge all around. */
  function solid(ring, depth, bevel, K = 4) {
    const v = [], idx = [], m = ring.length, rows = [];
    for (let k = 0; k <= K; k++) { const a = k / K * Math.PI / 2; rows.push([bevel * (1 - Math.sin(a)), depth / 2 - bevel + bevel * Math.cos(a), Math.sin(a), Math.cos(a)]); }
    for (let k = K; k >= 0; k--) { const [i, z, s, c] = rows[k]; rows.push([i, -z, s, -c]); }
    for (const [inset, z, s, c] of rows) for (const p of ring) v.push(p[0] - p[2] * inset, p[1] - p[3] * inset, z, p[2] * s, p[3] * s, c);
    const face = (a, b, c) => {
      const P = (i) => [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]], A = P(a), B = P(b), C = P(c), e = B.map((x, i) => x - A[i]), f = C.map((x, i) => x - A[i]);
      const g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const s = [a, b, c].reduce((t, i) => t + v[i * 6 + 3] * g[0] + v[i * 6 + 4] * g[1] + v[i * 6 + 5] * g[2], 0);
      if (s >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < m; i++) { const a = r * m + i, b = r * m + (i + 1) % m; face(a, b, a + m); face(b, b + m, a + m); }
    for (const [r, z, nz] of [[0, depth / 2, 1], [rows.length - 1, -depth / 2, -1]]) { const c = v.length / 6; v.push(0, 0, 0, 0, 0, nz); let x = 0, y = 0; for (const p of ring) { x += p[0]; y += p[1]; } v[c * 6] = x / m; v[c * 6 + 1] = y / m; v[c * 6 + 2] = z; for (let i = 0; i < m; i++) face(c, r * m + i, r * m + (i + 1) % m); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }

  const join = (...list) => {
    const v = [], i = []; let n = 0;
    for (const s of list) { for (const x of s.v) v.push(x); for (const k of s.i) i.push(k + n); n += s.v.length / 6; }
    return { v: new Float32Array(v), i: new Uint16Array(i) };
  };
  /** A skin from rows of points on a unit shape. Every point is x, y, z and the way out. */
  function skin(rows, closed) {
    const m = rows[0].length, v = rows.flat(2), idx = [], at = (i) => v.slice(i * 6, i * 6 + 6);
    const face = (a, b, c) => {
      const A = at(a), B = at(b), C = at(c), e = [0, 1, 2].map((i) => B[i] - A[i]), f = [0, 1, 2].map((i) => C[i] - A[i]);
      const g = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], s = [0, 1, 2].reduce((t, i) => t + (A[i + 3] + B[i + 3] + C[i + 3]) * g[i], 0);
      if (s >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < (closed ? m : m - 1); i++) { const a = r * m + i, b = r * m + (i + 1) % m; face(a, b, a + m); face(b, b + m, a + m); }
    return { v: new Float32Array(v), i: new Uint16Array(idx) };
  }
  const ball = (n = 32) => skin(Array.from({ length: n + 1 }, (_, r) => { const t = r / n * Math.PI; return Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, p = [Math.cos(a) * Math.sin(t), Math.sin(a) * Math.sin(t), Math.cos(t)]; return [...p, ...p]; }); }), true);
  /** The upper front quarter of a ball. Its free edge lies at y = 0. */
  const lid = (n = 24) => skin(Array.from({ length: n + 1 }, (_, r) => { const t = r / n * Math.PI / 2; return Array.from({ length: n * 2 + 1 }, (_, i) => { const a = i / (n * 2) * Math.PI, p = [Math.cos(a), -Math.sin(a) * Math.sin(t), Math.sin(a) * Math.cos(t)]; return [...p, ...p]; }); }));
  /** A ring with a round section. [r] is the middle of the metal, [w] and [d] are half its width and depth. */
  const hoop = (r, w, d, n = 72, k = 12) => skin(Array.from({ length: k + 1 }, (_, j) => { const t = j / k * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), l = Math.hypot(c / w, s / d); return [x * (r + c * w), y * (r + c * w), s * d, x * c / w / l, y * c / w / l, s / d / l]; }); }), true);

  /** A shape turned on a wheel, like a jar. The profile runs from the middle of the floor up to the lip, as [radius, y]. */
  function lathe(line, n = 48) {
    const rows = line.map(([r, y], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return Array.from({ length: n }, (_, k) => { const w = k / n * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w); return [c * r, y, s * r, c * -dy / l, dr / l, s * -dy / l]; }); });
    return skin(rows, true);
  }

  // ---- Materials ----
  const VERT = `attribute vec3 p, n; uniform mat4 M; uniform vec2 view; uniform float eye; varying vec3 vN, vW, vL, vF;
void main() { vec4 w = M * vec4(p, 1.); vW = w.xyz; vL = p; vF = n; vec3 a = M[0].xyz, b = M[1].xyz, c = M[2].xyz; vN = mat3(cross(b, c), cross(c, a), cross(a, b)) * n; float d = eye - w.z;
  gl_Position = vec4(w.x * eye / view.x, -w.y * eye / view.y, (d * 6040. - 480000.) / 5960., d); }`;
  // What the kitchen throws back: a long tilted window of cold light, a warm lamp overhead, green goo on one side and the gas flame on the other.
  const ROOM = `precision highp float;
varying vec3 vN, vW, vL, vF; uniform float eye, kind, heat, dim, time, ratio;
float soft(float x, float s) { return 1. - smoothstep(-s, s, x); }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
vec3 room(vec3 d, float r) {
  float up = -d.y, s = mix(.012, .42, r); vec2 p = d.xy / max(d.z, .12); float a = p.x * .80 + p.y * .60, front = step(0., d.z);
  vec3 c = mix(vec3(.007, .010, .005), vec3(.055, .075, .045), smoothstep(-.5, 1., up));
  c += front * vec3(.80, 1., .97) * (1. - .55 * r) * (1.15 * soft(abs(a - .15) - .060, s) + .55 * soft(abs(a - .275) - .012, s) + .25 * soft(abs(a + .42) - .09, s));
  c += front * vec3(1., .90, .66) * 2.4 * exp(-pow((p.y + 1.30) / (.26 + s), 2.)) * soft(abs(p.x - .35) - .8, .7);
  c += vec3(.46, .80, .10) * 1.7 * soft(abs(p.x - 1.7) - .34, s + .05) * front + vec3(1., .50, .14) * 1.5 * soft(abs(p.x + 1.8) - .28, s + .05) * front;
  return c + vec3(.15, .24, .04) * smoothstep(.35, 1., d.y) * .8;
}
vec3 tone(vec3 c) { return c / (1. + max(max(c.r, c.g), c.b) * .22); }`;
  // kind 0 is solid, 1 a pane of glass, 2 glows by itself, 3 the fried egg white around the plate, 4 an eyelid
  const FRAG = `${ROOM}
uniform vec4 base, mat, clip; uniform vec3 glow; uniform vec2 half_; uniform float edge;
void main() {
  vec3 N = normalize(vN), V = normalize(vec3(0., 0., eye) - vW); vec2 q = vL.xy; float front = smoothstep(.72, .96, vF.z), rough = mat.x;
  vec3 body = base.rgb, own = glow;
  if (kind == 4.) { float l = -vL.y, w = sin(sqrt(max(l, 0.)) * 34. + sin(vL.x * 5.)); N = normalize(N + vec3(0., .16 * w, 0.) * smoothstep(.04, .2, l)); body *= .72 + .45 * smoothstep(.0, .5, l); body = mix(vec3(.006, .012, .013), body, smoothstep(.015, .05, l)); }
  float nv = max(dot(N, V), 0.); vec3 R = reflect(-V, N); float F = .07 + .93 * pow(1. - nv, 4.), lamp = max(dot(N, normalize(vec3(-.35, -.75, .62))), 0.);
  vec3 light = room(R, rough) * F * mat.y;
  // A greasy film on the glass, green to teal with a breath of amber, only where the light runs over it
  float ph = dot(q, vec2(.0052, .0034)) + R.x * 1.9 + R.y * 1.4, run = R.x / max(R.z, .2) * .8 + R.y / max(R.z, .2) * .6;
  vec3 film = mix(vec3(.22, .56, .20), mix(vec3(.06, .46, .44), vec3(.85, .46, .12), smoothstep(.72, 1., sin(ph * 4.1 + 1.) * .5 + .5)), (.5 + .5 * sin(ph * 6.2832)) * .75);
  float hot = exp(-pow((run - .10) * 3.1, 2.)) + .5 * exp(-pow((run + .36) * 4.5, 2.));
  light += film * mat.z * (.16 * hot + .9 * pow(1. - nv, 2.5)) * (.35 + .65 * F * 4.);
  if (kind == 1.) {
    // Clear, with one crisp bright line along the cut edge, and sharp reflections that slide as you move
    vec2 k = abs(q) - half_ + edge; float in_ = edge - length(max(k, 0.)) - min(max(k.x, k.y), 0.), lie = q.y / half_.y, line = 1. - smoothstep(1.1, 2.1, in_), top = .5 - .5 * lie;
    light += (mix(film, vec3(.74, .98, .94), .55) * line * (.30 + .75 * top * top + .5 * hot) + film * .05 + vec3(.40, .85, .82) * .07 * (1. - smoothstep(-1., .1, lie))) * front * mat.w;
    float x = q.x + q.y * .85 + V.x * 330. + half_.x * .42; light += vec3(.60, .95, .92) * front * mat.w * (.07 * smoothstep(0., 1.2, x) * (1. - smoothstep(56.8, 58., x)) + .045 * smoothstep(66., 67.2, x) * (1. - smoothstep(80.8, 82., x)));
    own = glow * (line * .85 + .16 * (1. - smoothstep(0., 16., in_)) + heat * .8 + (1. - front) * .8);
  }
  if (kind == 2.) own = mix(glow * (.55 + .6 * nv), vec3(1.) * max(glow.r, max(glow.g, glow.b)), pow(nv, 9.) * .62 * clamp(heat, 0., 1.));
  if (kind == 3.) {
    // Toasted at the rim, with a scorch mark for every 5% and a longer one for every quarter
    float r = length(q), an = atan(q.y, q.x), rim = r - (1.15 + .042 * sin(an * 3. + 1.) + .026 * sin(an * 5. - 2.) + .012 * sin(an * 9. + 5.));
    body = mix(body, vec3(.62, .33, .10), smoothstep(-.085, -.015, rim)); body = mix(body, vec3(.22, .10, .03), smoothstep(-.03, .0, rim)); body *= 1. - .45 * smoothstep(1.06, .98, r); light *= .5;
    float s = atan(q.x, -q.y) / 6.28319, five = abs(fract(s * 20. + .5) - .5) / 20. * 6.28319 * r, four = abs(fract(s * 4. + .5) - .5) / 4. * 6.28319 * r;
    float on = max((1. - smoothstep(.003, .009, five)) * step(r, 1.035), (1. - smoothstep(.005, .011, four)) * step(r, 1.07)) * step(0., vL.z); body = mix(body, vec3(.30, .13, .03), .85 * on);
  }
  light += vec3(.30, .75, .72) * (1. - front) * smoothstep(0., .9, -N.y) * mat.y * .22 * smoothstep(0., .35, vF.z + .2);
  float a = clamp(base.a + dot(light, vec3(.34)) + dot(own, vec3(.3)), 0., 1.), y = gl_FragCoord.y / ratio;
  gl_FragColor = vec4(tone(body * (.22 + .95 * lamp) * base.a + light + own) * dim, a) * smoothstep(clip.x, clip.x + clip.z, y) * (1. - smoothstep(clip.y - clip.z, clip.y, y)) * clip.w;
}`;
  // The eye that is a plate. Its iris is cut into the foods: meat has fibres, carbs grains, plants veins, extras drops.
  const EYEBALL = `${ROOM}
uniform vec4 part[12], look, clip; uniform vec2 grip, lids; uniform float px;
const float TAU = 6.28319; float K = -1., A = 0., B = 1., many = 0.;
float cell(vec2 c, float n) { return hash(vec2(mod(c.x, n), c.y) + 3.); }
float noise(vec2 p, float n) { vec2 c = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cell(c, n), cell(c + vec2(1., 0.), n), f.x), mix(cell(c + vec2(0., 1.), n), cell(c + 1., n), f.x), f.y); }
float turn(vec2 q) { return fract(atan(q.x, -q.y) / TAU + 1.); }
float grain(vec2 q, float s, float r) {
  if (K < -.5) return .55 * noise(vec2(s * 150. + sin(r * 9.) * 2., r * 4.), 150.) + .45 * noise(vec2(s * 60., r * 7.), 60.);
  if (K < .5) return .6 * noise(vec2(s * 110. + sin(r * 11.) * 1.6, r * 5.), 110.) + .4 * noise(vec2(s * 34. + sin(r * 7.), r * 11.), 34.);
  if (K < 1.5) { vec2 g = q * 15.; g.x += .5 * floor(g.y); vec2 c = floor(g), f = fract(g) - .5; float t = hash(c + 40.) * 3.; f += (vec2(hash(c + 50.), hash(c + 60.)) - .5) * .22; f = mat2(cos(t), sin(t), -sin(t), cos(t)) * f; return 1. - smoothstep(.12, .46, length(f * vec2(.85, 1.25))); }
  if (K < 2.5) { float a = abs(fract(s * 16.) - .5); return .5 * smoothstep(0., .13, a) + .5 * smoothstep(0., .22, abs(fract(r * 8. + a * 1.7) - .5)); }
  vec2 g = q * 8.5; vec2 c = floor(g), f = fract(g) - .5 + (vec2(hash(c + 70.), hash(c + 80.)) - .5) * .4; float w = .20 + .22 * hash(c + 90.), l = length(f) / w; return .25 + .75 * sqrt(max(0., 1. - l * l));
}
float height(vec2 q) { float r = length(q), s = turn(q), m = min(look.x - r, r - look.y); if (many > 1.) m = min(m, min(s - A, B - s) * TAU * r); return .040 * smoothstep(0., .075, m) + .011 * grain(q, s, r) * smoothstep(0., .03, m); }
void main() {
  vec3 N = normalize(vN), V = normalize(vec3(0., 0., eye) - vW), S = N; vec2 q = vL.xy; float r = length(q), s = turn(q), f = step(0., vL.z), e = px * 1.2, plate = look.z;
  float iris = (1. - smoothstep(look.x - e, look.x + e, r)) * f, pupil = (1. - smoothstep(look.y - e, look.y + e, r)) * f, from = 0., lit = 0.;
  for (int i = 0; i < 12; i++) { if (part[i].x < 0.) break; many += 1.; if (K < 0. && s <= part[i].x) { K = part[i].y; lit = part[i].z; A = from; B = part[i].x; } from = part[i].x; }
  vec3 col = vec3(.86, .85, .79) * (.93 + .07 * noise(vec2(s * 20., r * 6.), 20.)); float gloss = 1.;
  if (f > 0. && r > look.x - .1) { float v = noise(vec2(s * 26. + 2.5 * noise(vec2(s * 40., r * 12.), 40.), r * 3.), 26.); col = mix(col, vec3(.74, .10, .09), pow(1. - abs(v * 2. - 1.), 9.) * smoothstep(look.x, 1., r) * .8 * (1. - .8 * plate)); }
  if (iris > 0.) {
    float g = grain(q, s, r), h = height(q), d = .006; N = normalize(N - iris * (1. - pupil) * vec3(height(q + vec2(d, 0.)) - h, height(q + vec2(0., d)) - h, 0.) / d * mix(.5, .85, plate));
    vec3 bare = mix(vec3(1., .46, .07), vec3(.66, .07, .03), smoothstep(look.y, look.y + .30, r)) * (.35 + .95 * g), c = bare;
    if (K > -.5) { vec3 a = vec3(.80, .20, .15), b = vec3(1., .52, .42); if (K > .5) { a = vec3(.74, .46, .10); b = vec3(1., .80, .38); } if (K > 1.5) { a = vec3(.42, .74, .25); b = vec3(.17, .50, .13); } if (K > 2.5) { a = vec3(.30, .30, .78); b = vec3(.58, .60, 1.); } c = mix(mix(a, b, g), bare, look.w) + b * lit * .8; }
    c *= 1. - .55 * smoothstep(look.x - .07, look.x, r); if (many > 1.) c *= .35 + .65 * smoothstep(.004, .018, min(s - A, B - s) * TAU * r);
    col = mix(col, c, iris); col = mix(col, vec3(.004, .010, .011), pupil); gloss = 1. - .35 * plate;
  }
  // The lids throw a shadow on the ball
  col *= 1. - .6 * (1. - smoothstep(lids.x, lids.x + .28, q.y)) - .35 * smoothstep(lids.y - .2, lids.y, q.y);
  float nv = max(dot(S, V), 0.), lamp = max(dot(N, normalize(vec3(-.35, -.75, .62))), 0.), F = .06 + .94 * pow(1. - nv, 4.), shine = pow(max(dot(reflect(-V, N), normalize(vec3(-.40, -.72, .57))), 0.), 26.);
  vec3 light = room(reflect(-V, S), .03) * F * 1.5 * gloss + vec3(.85, 1., .97) * shine * .30 * iris * (1. - pupil);
  light += vec3(.42, .72, .10) * pow(1. - nv, 3.) * .4;
  vec3 own = vec3(.25, 1., .92) * iris * (1. - pupil) * (grip.y * exp(-abs(fract(s - grip.x + .5) - .5) * TAU * r * 26.) + heat * .35) + vec3(.42, .72, .10) * pupil * smoothstep(look.y - .10, look.y, r) * (.30 + heat);
  float y = gl_FragCoord.y / ratio;
  gl_FragColor = vec4(tone(col * (.34 + .92 * lamp) + light + own) * dim, 1.) * smoothstep(clip.x, clip.x + clip.z, y) * (1. - smoothstep(clip.y - clip.z, clip.y, y)) * clip.w;
}`;
  // Light without a body: 0 glow, 1 rays, 2 shadow of a box, 3 wave, 4 shadow of a ball, 5 an arc that fills, 6 the scale of a gauge
  const VERT2 = 'attribute vec3 p; uniform mat4 M; uniform vec2 view; uniform float eye; varying vec2 u; void main() { u = p.xy; vec4 w = M * vec4(p, 1.); float d = eye - w.z; gl_Position = vec4(w.x * eye / view.x, -w.y * eye / view.y, (d * 6040. - 480000.) / 5960., d); }';
  const FRAG2 = `precision highp float; varying vec2 u; uniform vec4 color, clip; uniform float kind, time, ratio, full; uniform vec2 half_;
void main() { float a = 0., r = length(u), white = 0.;
  if (kind == 0.) a = pow(max(0., 1. - r), 2.4);
  if (kind == 1.) { float t = atan(u.y, u.x); a = (pow(.5 + .5 * sin(t * 11. + time * .5), 3.) + .6 * pow(.5 + .5 * sin(t * 17. - time * .7), 5.)) * (1. - smoothstep(.1, 1., r)) * smoothstep(.02, .3, r); }
  if (kind == 2.) { vec2 d = abs(u) * half_ - half_ + 38.; a = pow(1. - smoothstep(0., 38., length(max(d, 0.))), 1.4); }
  if (kind == 3.) a = (1. - smoothstep(0., .06, abs(r - .9))) + .25 * smoothstep(.3, .9, r) * step(r, .9);
  if (kind == 4.) a = 1. - smoothstep(.55, 1., r);
  if (kind == 5.) {
    float s = fract(atan(u.x, -u.y) / 6.28319 + 1.), t = full * 6.28319, d = s < full ? abs(r - .8) : min(length(u - .8 * vec2(0., -1.)), length(u - .8 * vec2(sin(t), -cos(t)))); d *= half_.x;
    white = (1. - smoothstep(1., 2.4, d)) * step(.0005, full); a = white + .45 * exp(-d / 5.) * step(.0005, full) * (1. - smoothstep(.9, 1., r)) + .10 * (1. - smoothstep(.6, 1.6, abs(r - .8) * half_.x));
  }
  if (kind == 6.) { float s = atan(u.x, -u.y) / 6.28319, t = abs(fract(s * 20. + .5) - .5) / 20. * 6.28319 * r * half_.x, l = step(.45, abs(fract(s * 5. + .5) - .5) + .43); a = (1. - smoothstep(.4, 1.3, t)) * step(mix(.90, .86, l), r) * step(r, .97) * .8; }
  float y = gl_FragCoord.y / ratio; a *= smoothstep(clip.x, clip.x + clip.z, y) * (1. - smoothstep(clip.y - clip.z, clip.y, y)) * clip.w;
  gl_FragColor = kind == 2. || kind == 4. ? vec4(color.rgb * a, a * color.a) : vec4(mix(color.rgb, vec3(1.), white * .45) * a * color.a, 0.); }`;
  const FLAT = 'attribute vec3 p; varying vec2 u; void main() { u = p.xy * .5 + .5; gl_Position = vec4(p.xy, 0., 1.); }';
  // The kitchen, painted by lab.js, lies behind everything
  const PICTURE = 'precision mediump float; uniform sampler2D picture; uniform float dim; varying vec2 u; void main() { gl_FragColor = vec4(texture2D(picture, u).rgb * dim, 1.); }';

  function program(gl, vs, fs, names) {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'n'); gl.linkProgram(p);
    return { p, ...Object.fromEntries(names.split(' ').map((n) => [n, gl.getUniformLocation(p, n)])) };
  }
  const G3 = root.G3 = { EYE, mul, move, grow, rotX, rotY, rotZ, all, round, rect, disc, solid, join, ball, lid, hoop, lathe };
  G3.open = function (canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;
    let solidP, eyeP, glowP, backP, quad, meshes, ready, W = 0, H = 0, ratio = 1, most = 2, before = 2;
    function setup() {
      solidP = program(gl, VERT, FRAG, 'M view eye base mat clip glow half_ kind heat dim ratio edge'); eyeP = program(gl, VERT, EYEBALL, 'M view eye part look grip lids px heat dim clip ratio'); glowP = program(gl, VERT2, FRAG2, 'M view eye color clip kind time ratio half_ full'); backP = program(gl, FLAT, PICTURE, 'picture dim');
      quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), gl.STATIC_DRAW);
      meshes = new Map(); gl.enableVertexAttribArray(0); gl.frontFace(gl.CW); gl.depthFunc(gl.LEQUAL); W = 0; ready = true;
    }
    setup();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; }); canvas.addEventListener('webglcontextrestored', () => { setup(); Stage.wake(); });
    function size() {
      const r = Math.min(devicePixelRatio || 1, most);
      if (W === innerWidth && H === innerHeight && ratio === r) return;
      W = innerWidth; H = innerHeight; ratio = r; canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
    }
    const FULL = [-1e6, 1e6, 1, 1];
    return {
      gl,
      /** Fewer pixels when the phone cannot keep up. */
      ease(less = true) { const now = Math.min(most, devicePixelRatio || 1); if (!less) { most = before; return true; } if (now <= 1) return false; before = most; most = Math.max(1, now * .7); return true; },
      mesh(key, make) {
        let m = meshes.get(key);
        if (!m) {
          if (meshes.size > 160) { for (const o of meshes.values()) { gl.deleteBuffer(o.v); gl.deleteBuffer(o.i); } meshes.clear(); }
          const s = make(); m = { v: gl.createBuffer(), i: gl.createBuffer(), n: s.i.length };
          gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, s.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.i, gl.STATIC_DRAW); meshes.set(key, m);
        }
        return m;
      },
      draw({ time, bodies, glass, under, lights, back }) {
        if (!ready || gl.isContextLost()) return;
        size(); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const start = (p) => { gl.useProgram(p.p); gl.uniform2f(p.view, W / 2, H / 2); gl.uniform1f(p.eye, EYE); if (p.time) gl.uniform1f(p.time, time); if (p.ratio) gl.uniform1f(p.ratio, ratio); };
        const shine = (list) => {
          if (!list.length) return;
          start(glowP); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.disableVertexAttribArray(1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE);
          for (const q of list) { gl.uniformMatrix4fv(glowP.M, false, mul(q.M, grow(q.w, q.h, 1))); gl.uniform4fv(glowP.color, q.color); gl.uniform4fv(glowP.clip, q.clip || FULL); gl.uniform1f(glowP.kind, q.kind || 0); gl.uniform1f(glowP.full, q.full || 0); gl.uniform2f(glowP.half_, q.w, q.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
          gl.depthMask(true);
        };
        if (back) { const m = backP; gl.useProgram(m.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.disableVertexAttribArray(1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, back.picture); gl.uniform1i(m.picture, 0); gl.uniform1f(m.dim, back.dim); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        shine(under);
        gl.enableVertexAttribArray(1); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        glass.sort((a, b) => a.z - b.z); let on = null;
        for (const b of [...bodies, ...glass]) {
          const p = b.eye ? eyeP : solidP; if (p !== on) start(on = p);
          gl.bindBuffer(gl.ARRAY_BUFFER, b.mesh.v); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.mesh.i);
          gl.uniformMatrix4fv(p.M, false, b.M); gl.uniform1f(p.heat, b.heat || 0); gl.uniform1f(p.dim, b.dim ?? 1);
          if (b.eye) { const e = b.eye; gl.uniform4fv(p.part, e.parts); gl.uniform4fv(p.look, e.look); gl.uniform2fv(p.grip, e.grip); gl.uniform2fv(p.lids, e.lids); gl.uniform1f(p.px, e.px); gl.uniform4fv(p.clip, b.clip || FULL); } else { gl.uniform4fv(p.base, b.base); gl.uniform4fv(p.mat, b.mat); gl.uniform4fv(p.clip, b.clip || FULL); gl.uniform3fv(p.glow, b.glow || [0, 0, 0]); gl.uniform2f(p.half_, b.half[0], b.half[1]); gl.uniform1f(p.kind, b.kind || 0); gl.uniform1f(p.edge, b.r || 0); }
          gl.drawElements(gl.TRIANGLES, b.mesh.n, gl.UNSIGNED_SHORT, 0);
        }
        gl.disable(gl.DEPTH_TEST); shine(lights);
      },
    };
  };
})(window);
