// Asset pixels map 2:1 to "units"; the face artwork is a 250×370 unit plate. Origin = its centre, y down.
const UNIT_W = 250;
const UNIT_H = 370;
const BASE_Y = 180; // centre of the emitter rings, where the motes rise from
const MAX_YAW = 0.5; // radians
const MAX_PITCH = 0.3;
const AMBIENT = 420;

// Blink timing in seconds: lids drop faster than they lift, at irregular intervals, sometimes twice.
const BLINK = { close: 0.06, hold: 0.015, open: 0.085, every: [3.5, 5.5], twice: 0.18, gap: 0.12 };
const BLINK_TIME = BLINK.close + BLINK.hold + BLINK.open;

/* ── Shaders ─────────────────────────────────────────────────────────────── */

const COMMON = `
precision highp float;
uniform vec2 uRes;       // canvas, device px
uniform vec3 uBox;       // hologram centre x, y and px per unit
uniform vec2 uTilt;      // yaw, pitch
uniform float uTime, uDpr, uFlicker, uLock, uStars;
uniform vec3 uAccent, uHot, uBg;
uniform float uAwake;    // 0 = resting, 1 = hovered: everything glows brighter
uniform float uInk;      // 0 = light on dark, 1 = ink on light
uniform vec2 uGlitch;    // band centre (units), horizontal slip (units)
`;

// Eye-local coordinates (x grows outwards on both sides), and the patch where drawn eyes replace the artwork.
const EYES = `
vec2 eyeLocal(vec2 p) { return vec2(abs(p.x - .9) - 42.7, p.y + 28.); }
float eyePatch(vec2 e) { return 1. - smoothstep(.78, 1.08, length(e / vec2(26., 14.))); }
// Below the chin the neck dissolves into the light of the emitter.
float neckFade(float y) { return smoothstep(166., 112., y); }
`;

const VERT_COMMON = `${COMMON}${EYES}
vec3 turn(vec3 p, vec2 a) {
  vec2 s = sin(a), c = cos(a);
  p = vec3(p.x * c.x + p.z * s.x, p.y, p.z * c.x - p.x * s.x);
  return vec3(p.x, p.y * c.y + p.z * s.y, p.z * c.y - p.y * s.y);
}
// Perspective projection to device px. Returns xy plus the depth scale.
vec3 project(vec3 p) {
  float k = 820. / (820. - p.z);
  return vec3(uBox.xy + p.xy * k * uBox.z, k);
}
// Takes project()'s result; keeping a real w makes varyings perspective-correct.
vec4 clip(vec3 q) { return vec4(q.x / uRes.x * 2. - 1., 1. - q.y / uRes.y * 2., 0., 1.) / q.z; }
float levitate() { return sin(uTime * 1.1) * 4.; }
float slip(float y) { return uGlitch.y * step(abs(y - uGlitch.x), 14.); }
`;

const FRAG_COMMON = `${COMMON}${EYES}
// Dark theme adds light to the page, light theme prints ink on it.
void emit(vec3 c, float a) {
  a = clamp(a * uFlicker, 0., 1.);
  gl_FragColor = vec4(c * a, mix(max(c.r, max(c.g, c.b)) * a, a, uInk));
}
// Solid, occluding version: light (or ink) c, a sitting on a body of coverage m.
void emitOn(vec3 body, float m, vec3 c, float a) {
  a = clamp(a * uFlicker, 0., 1.);
  vec3 lit = c * a;
  gl_FragColor = mix(
    vec4(body * m + lit, max(m, max(lit.r, max(lit.g, lit.b)))),
    vec4(mix(body * m, c, a), a + m * (1. - a)), uInk);
}
float scanline() { return .8 + .2 * sin(gl_FragCoord.y / uDpr * 2.0944 + uTime * 5.); }
// Spin a colour around the grey axis: iridescence that always derives from the accent.
vec3 hue(vec3 c, float a) {
  vec3 k = vec3(.57735);
  return clamp(c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)), 0., 1.);
}
vec3 ramp(float i) { return mix(uAccent, uHot, smoothstep(.62, 1., i) * .85); }
`;

// Thousands of points: stars → face, plus ambient motes that rise around it.
const POINT_VERT = `${VERT_COMMON}
attribute vec3 aHome;
attribute vec4 aSeed;
attribute vec2 aInfo;    // intensity, is-ambient
uniform float uGather, uStep;
varying vec4 vColor;
varying float vSoft;

void main() {
  vec3 home = aHome;
  float order = clamp(distance(home.xy, vec2(0., -30.)) / 260., 0., 1.);
  float t = clamp((uGather - order * .3 - aSeed.x * .25) / .45, 0., 1.);
  float e = t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
  float ambient = aInfo.y;

  // Motes climb out of the projector and loop; face points hang with a slight shiver.
  float rise = mod(aSeed.w + uTime * (.03 + aSeed.x * .05), 1.);
  if (ambient > .5) {
    home.y = mix(${BASE_Y}., -230., rise);
    home.x += sin(uTime * .5 + aSeed.x * 40.) * 10.;
  } else {
    home.y += levitate();
    home.z += sin(uTime * 2. + aSeed.x * 50.) * .8;
  }
  vec3 q = project(turn(home, uTilt));
  q.x += slip(home.y) * uBox.z * (1. - ambient);

  vec2 drift = vec2(sin(uTime * .35 + aSeed.x * 40.), cos(uTime * .3 + aSeed.w * 40.)) * 9. * uDpr;
  vec2 star = aSeed.yz * uRes + drift;
  vec2 swirl = vec2(q.y - star.y, star.x - q.x) * .16 * sin(3.14159 * e);
  vec2 p = mix(star, q.xy, e) + swirl;

  float twinkle = .55 + .45 * sin(uTime * (1. + aSeed.x * 2.) + aSeed.w * 60.);
  float starA = step(aSeed.w, .09) * mix(.3, .9, aSeed.x) * twinkle;
  float band = exp(-pow((home.y - mix(230., -230., mod(uTime * .22, 1.4))) / 12., 2.));
  float homeA = ambient > .5
    ? (.25 + .65 * aSeed.x) * smoothstep(0., .12, rise) * smoothstep(1., .6, rise)
    : (pow(aInfo.x, 1.25) * mix(mix(.2, .52, uAwake), .8, uInk) * (.8 + .2 * twinkle) + band * .25 * aInfo.x)
      * neckFade(aHome.y) * (1. - eyePatch(eyeLocal(aHome.xy)) * uLock);
  float a = mix(starA, homeA, smoothstep(0., .8, e)) * uStars;

  float heat = mix(aSeed.x * .9, aInfo.x + band * .4, e);
  vColor = vec4(mix(uAccent, uHot, smoothstep(.55, 1., heat) * .85), a);
  vSoft = ambient;
  gl_Position = clip(vec3(p, 1.));
  float size = mix(uStep * uBox.z * mix(.7, 1.15, aInfo.x), (1.5 + aSeed.x * 3.5) * uDpr, ambient) * q.z;
  gl_PointSize = max(1., mix((1. + aSeed.x * 1.2) * uDpr, size, e));
}`;

const POINT_FRAG = `${FRAG_COMMON}
varying vec4 vColor;
varying float vSoft;
void main() {
  float d = length(gl_PointCoord - .5);
  float shape = mix(smoothstep(.75, .4, d), smoothstep(.5, .0, d), vSoft);
  emit(vColor.rgb, vColor.a * shape * uFlicker);
}`;

// The solid head under the points: a dark, glossy form that hides the typography behind it.
const FACE_VERT = `${VERT_COMMON}
attribute vec3 aPos;
attribute vec3 aNormal;
varying vec2 vUv;
varying vec3 vNormal;
varying vec2 vP;
void main() {
  vec3 p = aPos;
  p.y += levitate();
  vUv = vec2(aPos.x / ${UNIT_W}. + .5, aPos.y / ${UNIT_H}. + .5);
  vNormal = turn(aNormal, uTilt);
  vP = aPos.xy;
  vec3 q = project(turn(p, uTilt));
  q.x += slip(p.y) * uBox.z;
  gl_Position = clip(q);
}`;

const FACE_FRAG = `${FRAG_COMMON}
uniform sampler2D uMap;
uniform sampler2D uMask;  // r: silhouette, g: the same heavily blurred, i.e. distance from the edge
uniform vec2 uLight, uGaze;
uniform float uOpen;      // eyelids: 0 closed, 1 open
varying vec2 vUv;
varying vec3 vNormal;
varying vec2 vP;
float band(float v, float w) { return exp(-abs(v) / w); }

// x: brightness, y: heat (accent to white-hot)
vec2 eye(vec2 e, float side) {
  float u = clamp(e.x / 21., -1., 1.);
  float arch = 1. - u * u;
  float within = smoothstep(21.5, 18.5, abs(e.x));
  float lower = 1.5 + 4.5 * arch;
  float top = 1.5 - 7.6 * arch;                 // upper lid when fully open
  float lid = mix(lower, top, uOpen);
  float gap = smoothstep(0., 1.4, e.y - lid) * smoothstep(0., 1.2, lower - e.y) * within;

  vec2 g = vec2(e.x * side, e.y) - vec2(uGaze.x * 6., uGaze.y * 2. - .9);
  float d = length(g);
  float th = atan(g.y, g.x);
  float fibres = .55 + .45 * sin(th * 22. + sin(th * 7.) * 2.);
  float iris = smoothstep(8.4, 7.4, d) * (.35 + .55 * fibres * smoothstep(2.5, 6.5, d)) + band(d - 7.6, .7) * .8;
  iris *= smoothstep(2.4, 3.4, d);              // pupil
  float core = exp(-d * d / 2.6) * 1.3;         // the light inside it
  float ball = .1 + iris + core + exp(-d * d / 60.) * .35;

  float skin = smoothstep(top - 5., top + 2., e.y) * smoothstep(lid + .5, lid - 2., e.y) * within;
  float shade = skin * (.1 + .16 * exp(-pow((e.y - mix(top, lower, .45)) / 3.2, 2.)));
  float lash = band(e.y - lid, .75) * within * mix(.75, 1., uOpen);
  float crease = band(e.y - top + 3.5, .8) * smoothstep(20., 8., abs(e.x)) * .22;
  float light = gap * ball * 1.15 + shade + lash + crease + band(e.y - lower, .7) * within * .3 * uOpen;
  return vec2(light, clamp(gap * (core + iris * .45) + lash * .55, 0., 1.));
}

void main() {
  vec3 n = normalize(vNormal);
  vec2 mask = texture2D(uMask, vUv).rg;
  float fade = neckFade(vP.y);
  vec2 e = eyeLocal(vP);
  float patch_ = eyePatch(e);
  float keep = 1. - patch_;

  float rim = pow(1. - clamp(n.z, 0., 1.), 1.6);
  // Chromatic fringe widens towards the silhouette and with tilt.
  float d = .003 + rim * .007 + abs(uTilt.x) * .007 + abs(uGlitch.y) * .0008;
  float i = texture2D(uMap, vUv).a;
  float l = texture2D(uMap, vUv - vec2(d, 0.)).a;
  float r = texture2D(uMap, vUv + vec2(d, 0.)).a;
  float bloom = 0.;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * .7854;
    bloom += texture2D(uMap, vUv + vec2(cos(a) * 1.48, sin(a)) * .016).a;
  }
  bloom /= 8.;
  i *= keep; l *= keep; r *= keep; bloom *= keep;

  // Studio light: a hard white edge over the crown, and two softboxes reflected in the gloss.
  float above = smoothstep(90., -190., vP.y);
  float edge = mask.r * smoothstep(.86, .5, mask.g);
  float side = smoothstep(6., 70., abs(vP.x));
  float key = edge * (.14 + 1.9 * above * above) * mix(.55, 1., side);
  vec3 toLight = normalize(vec3(sign(vP.x) * .62, -.62, .5));
  float gloss = pow(max(dot(n, toLight), 0.), 7.) * mask.r * side * above;
  vec3 h = normalize(normalize(vec3(uLight, .85)) + vec3(0., 0., 1.));
  float sheen = pow(max(dot(n, h), 0.), 38.) * mask.r;
  float sweep = exp(-pow((vP.y - mix(230., -230., mod(uTime * .22, 1.4))) / 16., 2.));

  float gain = mix(.3, .8, uAwake);
  vec3 c = (ramp(i) * pow(i, 1.3) * .7 + uAccent * bloom * .42) * gain;
  c += (uAccent.gbr * max(l - i, 0.) + uAccent.brg * max(r - i, 0.)) * .45 * gain;
  c += uAccent * sweep * (.05 + i * .4) * mask.r;
  c += mix(uAccent, uHot, .5) * sheen * (.08 + bloom * .6) * gain;
  c += mix(uAccent, uHot, .78) * (key + gloss * .75);
  // Iridescence slides around the silhouette as the head turns.
  c += hue(uAccent, 1.2 * sin(vUv.y * 9. + uTilt.x * 5. + uTime * .9)) * edge * .4 * (.4 + uAwake);

  // Lamps at the temples.
  vec2 t = vec2(abs(vP.x) - 96., vP.y + 6.);
  float lamp = length(max(abs(t) - vec2(.8, 9.), 0.));
  float lampA = (smoothstep(2.6, 1.2, lamp) + exp(-lamp / 7.) * .5) * (.75 + .25 * sin(uTime * 1.7) + uAwake * .35);
  c += mix(uAccent, uHot, smoothstep(3., 0., lamp) * .6) * lampA;

  vec2 look = eye(e, sign(vP.x - .9)) * vec2(smoothstep(0., .5, patch_) * (.9 + .25 * uAwake), 1.);
  float halo = exp(-dot(e / vec2(24., 14.), e / vec2(24., 14.))) * uOpen;
  c += mix(uAccent, uHot, look.y) * look.x + uAccent * halo * (.3 + .2 * uAwake);
  c *= fade;

  vec3 body = mix(uBg, uAccent, mix(.035 + .05 * above, .1, uInk));
  float ink = i * .55 + bloom * .25 + key * .35 + gloss * .18 + sweep * .05 * mask.r + lampA * .8 + look.x * .95 + halo * .2
    + patch_ * .24 * (1. - uOpen * .6);
  float lit = scanline() * uLock;
  emitOn(body, mask.r * fade * uLock, mix(c, mix(uAccent, uHot, clamp(i * .8 + look.y, 0., 1.)), uInk), mix(lit, clamp(ink * fade, 0., 1.) * lit, uInk));
}`;

// Everything around the head, one quad per part, drawn in this order:
// 0 backlight · 1 shadow under the rings · 2 floor ring · 3 middle ring · 4 top ring · 5 beam into the neck
const PARTS = [0, 1, 2, 3, 4, 5];
const BASE_VERT = `${VERT_COMMON}
attribute vec2 aQuad;
uniform float uPart;
varying vec2 vP;
void main() {
  vP = aQuad;
  vec3 p;
  if (uPart < .5) {
    p = vec3(aQuad * 330. + vec2(uTilt.x * -24., -20.), 0.);
  } else if (uPart < 4.5) {
    // Rings lie flat and lean with the head at half strength. Each sits higher than the one below
    // and slides by its height, so the stack reads as solid.
    float r = uPart < 1.5 ? 214. : uPart < 2.5 ? 196. : uPart < 3.5 ? 138. : 90.;
    float lift = uPart < 1.5 ? 34. : uPart < 2.5 ? 16. : uPart < 3.5 ? 2. : -11.;
    p = turn(vec3(aQuad.x * r, 0., aQuad.y * r), vec2(0., .2 + uTilt.y * .45));
    p += vec3(uTilt.x * lift * -.8, ${BASE_Y}. + lift, 0.);
  } else {
    float up = .5 - aQuad.y * .5;
    p = turn(vec3(aQuad.x * mix(58., 92., up), mix(${BASE_Y - 6}., 70., up), 0.), uTilt * vec2(.6, .4));
  }
  gl_Position = clip(project(p));
}`;

const BASE_FRAG = `${FRAG_COMMON}
uniform float uPart, uBurst;
varying vec2 vP;
const float TAU = 6.28318;
float line(float v, float at, float w) { return smoothstep(w, 0., abs(v - at)); }
float ticks(float th, float n, float duty) { return step(duty, fract(th / TAU * n)); }
void main() {
  float r = length(vP);
  float th = atan(vP.y, vP.x);
  float a = 0.;
  float shift = 0.;        // hue rotation, in radians

  if (uPart < .5) {
    // Backlight that lifts the silhouette off the page, and the shockwave from a click.
    float wave = exp(-abs(r - (1. - uBurst)) * 40.) * uBurst;
    a = exp(-r * r * 5.) * (.13 + .1 * uAwake) + wave * .6;
    emit(mix(uAccent, uHot, wave * .5), a * smoothstep(1., .8, r) * uStars);
    return;
  }
  if (uPart < 1.5) {
    float shade = smoothstep(1., .25, r) * uStars;
    emitOn(uBg * .3, shade * .6 * (1. - uInk), mix(vec3(0.), uAccent * .55, uInk), shade * .26 * uInk);
    return;
  }

  if (uPart < 2.5) {
    // Floor: instrument dial, travelling nodes, a coordinate grid and slow pulses moving outwards.
    r /= .25 + .75 * uStars;
    float spin = uTime * .2;
    float dial = ticks(th + spin, 96., .64) * line(r, .885, .03) + ticks(th + spin, 12., .93) * line(r, .86, .045);
    float node = smoothstep(.99, 1., cos(th * 3. - uTime * .8)) * line(r, .965, .032);
    float pr = fract(uTime * .22);
    vec2 g = abs(fract(vP * 9.) - .5);
    float grid = smoothstep(.45, .5, max(g.x, g.y)) * smoothstep(.85, .3, r) * .22;
    a = line(r, .965, .013) * .85 + dial * .6 + ticks(th - spin * 1.6, 24., .35) * line(r, .775, .011) * .6
      + node * 1.2 + grid + line(r, pr, .06) * (1. - pr) * .4 + line(r, 1. - uBurst, .08) * uBurst * 1.6;
    shift = sin(th + uTime * .3) * .5;
  } else if (uPart < 4.5) {
    // Raised rings spin against each other, each chased by a comet of light.
    float dir = uPart < 3.5 ? -1. : 1.;
    float spin = uTime * .45 * dir;
    float comet = pow(fract(dir * (th - uTime * dir) / TAU), 6.);
    a = line(r, .95, .02) * .85 + comet * line(r, .95, .045) * 1.1
      + ticks(th + spin, uPart < 3.5 ? 64. : 36., .5) * line(r, .82, .055) * .5
      + smoothstep(.3, .6, sin(th * 3. + spin * 2.)) * line(r, .68, .02) * .8
      + exp(-r * r * 4.) * (uPart < 3.5 ? .14 : .5);
    shift = sin(th * 2. - uTime * .5) * .35;
  } else {
    // Light climbing out of the top ring; the neck fades into it.
    float up = .5 - vP.y * .5;
    float rays = .7 + .3 * sin(vP.x * 14. + sin(uTime * .5) * 2.) * sin(vP.x * 6. - uTime * .6);
    a = smoothstep(1., .35, abs(vP.x)) * rays * smoothstep(0., .12, up) * pow(1. - up, 1.4) * .34 * scanline();
  }
  if (uPart < 4.5) {
    float shimmer = .9 + .1 * sin(uTime * 1.7 - r * 5.);
    a *= smoothstep(1., .985, r) * shimmer * mix(.75, 1., smoothstep(-1., .4, vP.y)); // far side recedes
    shift *= smoothstep(0., .6, r); // every hue meets at the centre, so blend back to the accent
  }
  a *= .82 + .3 * uAwake;
  emit(mix(hue(uAccent, shift), uHot, clamp(a - .75, 0., 1.) * .7), a * uStars);
}`;

/* ── Geometry ────────────────────────────────────────────────────────────── */

const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));

/** Sculpted height of the face at a unit coordinate, so the flat artwork turns like a real head. */
function depthAt(x, y) {
  const head = Math.sqrt(Math.max(0, 1 - (x / 100) ** 2 - ((y + 30) / 152) ** 2)) * 84;
  const neck = y > 60 ? Math.sqrt(Math.max(0, 1 - (x / 74) ** 2)) * 46 - 22 : 0;
  const features = 24 * bump(x, y, 0, 18, 13, 24) // nose
    + 7 * bump(x, y, 0, 60, 26, 10) // lips
    + 8 * bump(x, y, 0, 98, 26, 16) // chin
    + 5 * bump(x, y, 0, -42, 60, 9) // brow
    - 10 * bump(x, y, -44, -27, 20, 11) - 10 * bump(x, y, 44, -27, 20, 11); // eye sockets
  return Math.max(head, neck) + features - 30;
}

function buildSurface(cols = 50, rows = 74) {
  const verts = []; const index = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols - 0.5) * UNIT_W; const y = (j / rows - 0.5) * UNIT_H;
      const nx = depthAt(x - 2, y) - depthAt(x + 2, y); const ny = depthAt(x, y - 2) - depthAt(x, y + 2);
      const len = Math.hypot(nx, ny, 4);
      verts.push(x, y, depthAt(x, y), nx / len, ny / len, 4 / len);
      if (i < cols && j < rows) {
        const a = j * (cols + 1) + i; const b = a + cols + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  return { verts: new Float32Array(verts), index: new Uint16Array(index) };
}

/** Silhouette of the artwork as a texture: r = solid fill, g = wide blur of it. */
function buildMask(image) {
  const w = UNIT_W; const h = UNIT_H;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const ends = Array.from({ length: h }, (_, y) => {
    let lo = w; let hi = -1;
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 70) { lo = Math.min(lo, x); hi = x; }
    return hi < 0 ? null : [lo, hi];
  });
  // Median over neighbouring rows drops stray specks outside the outline, then a mean smooths it.
  const around = (rows, y, pick) => {
    const near = rows.slice(Math.max(0, y - 4), y + 5).filter(Boolean);
    return rows[y] && [0, 1].map((k) => pick(near.map((e) => e[k])));
  };
  const median = (v) => v.sort((a, b) => a - b)[v.length >> 1];
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const clean = ends.map((_, y) => around(ends, y, median));
  const fill = new Float32Array(w * h);
  // The outline is faint at the very top, so round the crown off from a row where it is reliable.
  const top = clean.findIndex(Boolean); const CROWN = 16;
  const full = clean[top + CROWN];
  clean.forEach((_, y) => {
    let row = around(clean, y, mean);
    if (row && full && y < top + CROWN) {
      const cx = (full[0] + full[1]) / 2;
      const half = ((full[1] - full[0]) / 2) * Math.sqrt((y - top + 0.5) / CROWN);
      row = [cx - half, cx + half];
    }
    // Fractional coverage at both ends keeps the edge free of stair steps.
    if (row) for (let x = 0; x < w; x++) fill[y * w + x] = Math.max(0, Math.min(1, x - row[0] + 1, row[1] - x + 1));
  });
  const blur = (src, rad, passes) => {
    let a = src;
    for (let p = 0; p < passes * 2; p++) {
      const [dx, lines, len] = p % 2 ? [w, w, h] : [1, h, w];
      const out = new Float32Array(w * h);
      for (let n = 0; n < lines; n++) {
        const at = (k) => (p % 2 ? n : n * w) + k * dx;
        let sum = 0;
        for (let k = -rad; k < len; k++) {
          if (k + rad < len) sum += a[at(k + rad)];
          if (k - rad - 1 >= 0) sum -= a[at(k - rad - 1)];
          if (k >= 0) out[at(k)] = sum / (rad * 2 + 1);
        }
      }
      a = out;
    }
    return a;
  };
  const soft = blur(fill, 1, 1); const wide = blur(fill, 4, 2);
  const out = new Uint8Array(w * h * 4);
  for (let k = 0; k < w * h; k++) { out[k * 4] = soft[k] * 255; out[k * 4 + 1] = wide[k] * 255; out[k * 4 + 3] = 255; }
  return out;
}

/** One point per `step` units wherever the artwork glows, plus the ambient motes. */
function buildPoints(image, step) {
  const w = Math.round(UNIT_W / step); const h = Math.round(UNIT_H / step);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const out = []; const R = Math.random;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = data[(y * w + x) * 4 + 3] / 255;
      if (v < 0.13) continue;
      const ux = (x + 0.5) * step - UNIT_W / 2; const uy = (y + 0.5) * step - UNIT_H / 2;
      out.push(ux, uy, depthAt(ux, uy), R(), R(), R(), R(), v, 0);
    }
  }
  for (let i = 0; i < AMBIENT; i++) {
    const a = R() * Math.PI * 2; const r = 60 + Math.sqrt(R()) * 170;
    out.push(Math.cos(a) * r, 0, Math.sin(a) * r, R(), R(), R(), R(), 0.5, 1);
  }
  return new Float32Array(out);
}

/* ── Theme ───────────────────────────────────────────────────────────────── */

const rgb = (style, name) => {
  const v = style.getPropertyValue(name).trim().split(/[\s,]+/).map((n) => Number(n) / 255);
  return v.length === 3 && v.every(Number.isFinite) ? v : [1, 1, 1];
};

/** Live palette, straight from the CSS variables that theme.jsx and index.css control. */
const readTheme = () => {
  const s = getComputedStyle(document.documentElement);
  return { uAccent: rgb(s, '--accent'), uHot: rgb(s, '--holo-hot'), uBg: rgb(s, '--bg'), ink: Number(s.getPropertyValue('--holo-ink')) || 0 };
};

/* ── Renderer ────────────────────────────────────────────────────────────── */

function link(gl, vert, frag) {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('Hologram shader:', gl.getShaderInfoLog(s));
    gl.attachShader(program, s); gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

/**
 * Holographic head on one WebGL canvas. Geometry and effects run on the GPU; the main thread only
 * integrates a tilt spring and sets uniforms. Returns null when WebGL is unavailable.
 *
 * @param box   element marking where the hologram plate sits inside the canvas
 * @param onTilt called each frame with the eased tilt (-1..1), so DOM layers can share this loop
 * @param onWake called with true/false when the hologram brightens or settles
 * @param still render single frames only (prefers-reduced-motion)
 */
export function createHologramRenderer(canvas, { box, image, still = false, onLost, onTilt, onWake } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) return null;

  const points = link(gl, POINT_VERT, POINT_FRAG);
  const face = link(gl, FACE_VERT, FACE_FRAG);
  const base = link(gl, BASE_VERT, BASE_FRAG);
  if (!points || !face || !base) return null;

  const buffers = [];
  const upload = (data, target = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer(); buffers.push(b);
    gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  };
  const bind = (prog, buffer, stride, attrs) => {
    gl.useProgram(prog.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    attrs.forEach(([name, size, offset]) => {
      const loc = gl.getAttribLocation(prog.program, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
    });
  };

  const step = window.innerWidth < 768 ? 1.35 : 1;
  const surface = buildSurface();
  const quad = upload(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  const surfaceVerts = upload(surface.verts);
  const surfaceIndex = upload(surface.index, gl.ELEMENT_ARRAY_BUFFER);
  const textures = [gl.createTexture(), gl.createTexture()]; // artwork, silhouette
  let pointBuffer = null; let count = 0;

  let target = readTheme();
  const colors = { uAccent: [...target.uAccent], uHot: [...target.uHot], uBg: [...target.uBg] };
  let goal = { stars: still ? 1 : 0, gather: still ? 1 : 0 };
  let { stars, gather } = goal;
  let lock = gather;
  let scatter = 0;
  let burst = 0; // 1 → 0 after a click: a shockwave, and the face shivers apart
  let time = still ? 1.5 : 0;
  const tilt = [0, 0]; const velocity = [0, 0]; const aim = [0, 0];
  let tracking = false;
  // Brighter while hovered, or until `wakeUntil` after a tap or scroll on touch screens.
  let hover = false; let wakeUntil = 0; let awake = 0; let awakeGoal = false;
  // Eyes are always open apart from blinks.
  let lids = 1; let blinkAt = 0; let second = false; const gaze = [0, 0];
  let flicker = 1; const glitch = [0, 0]; let nextGlitch = 7;
  let raf = 0; let last = 0; let visible = true; let dead = false;
  let layout = { res: [1, 1], box: [0, 0, 1], dpr: 1 };

  const activate = (prog) => {
    const u = prog.uniforms;
    gl.useProgram(prog.program);
    gl.uniform2fv(u.uRes, layout.res);
    gl.uniform3fv(u.uBox, layout.box);
    gl.uniform2fv(u.uTilt, tilt);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uDpr, layout.dpr);
    gl.uniform1f(u.uFlicker, flicker);
    gl.uniform1f(u.uLock, lock);
    gl.uniform1f(u.uStars, stars);
    gl.uniform3fv(u.uAccent, colors.uAccent);
    gl.uniform3fv(u.uHot, colors.uHot);
    gl.uniform3fv(u.uBg, colors.uBg);
    gl.uniform1f(u.uAwake, awake);
    gl.uniform1f(u.uInk, target.ink);
    gl.uniform2fv(u.uGlitch, glitch);
    return u;
  };

  const draw = () => {
    if (dead) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    const solid = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const light = () => gl.blendFunc(gl.ONE, target.ink ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    const scene = (part) => {
      bind(base, quad, 2, [['aQuad', 2, 0]]);
      const u = activate(base);
      gl.uniform1f(u.uBurst, burst);
      gl.uniform1f(u.uPart, part);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    PARTS.forEach((part) => { if (part === 1) solid(); else light(); scene(part); });
    if (!count) return;

    let u;
    if (lock > 0.01) {
      solid();
      bind(face, surfaceVerts, 6, [['aPos', 3, 0], ['aNormal', 3, 3]]);
      u = activate(face);
      gl.uniform1i(u.uMap, 0);
      gl.uniform1i(u.uMask, 1);
      gl.uniform2f(u.uLight, aim[0] * 1.1, aim[1] * 1.1 - 0.25);
      gl.uniform2fv(u.uGaze, gaze);
      gl.uniform1f(u.uOpen, lids);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, surfaceIndex);
      gl.drawElements(gl.TRIANGLES, surface.index.length, gl.UNSIGNED_SHORT, 0);
      light();
    }

    bind(points, pointBuffer, 9, [['aHome', 3, 0], ['aSeed', 4, 3], ['aInfo', 2, 7]]);
    u = activate(points);
    gl.uniform1f(u.uGather, Math.min(gather, 1 - Math.max(scatter, burst * burst * 0.5)));
    gl.uniform1f(u.uStep, step);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  const setAwake = (v) => {
    if (v === awakeGoal) return;
    awakeGoal = v;
    onWake?.(v);
  };

  /** How far the lids are shut right now (0..1). Also schedules the next blink when one ends. */
  const blink = () => {
    const age = time - blinkAt;
    if (age < 0) return 0;
    if (age >= BLINK_TIME) {
      second = !second && Math.random() < BLINK.twice;
      const [min, max] = BLINK.every;
      blinkAt = time + (second ? BLINK.gap : min + Math.random() * (max - min));
      return 0;
    }
    const v = Math.min(1, age / BLINK.close, (BLINK_TIME - age) / BLINK.open);
    return v * v * (3 - 2 * v);
  };

  const simulate = (dt) => {
    time += dt;
    if (count) {
      stars = Math.min(goal.stars, stars + dt / 0.6);
      gather = Math.min(goal.gather, gather + dt / 1.35);
    }
    burst = Math.max(0, burst - dt / 1.1);
    const locked = gather > 0.85 && scatter < 0.04 && burst < 0.35 ? 1 : 0;
    lock += (locked - lock) * (1 - Math.exp(-dt * (locked ? 3.5 : 12)));

    setAwake((hover || time < wakeUntil) && lock > 0.6);
    awake += ((awakeGoal ? 1 : 0) - awake) * (1 - Math.exp(-dt * (awakeGoal ? 6 : 3.2)));
    if (lock < 0.9) blinkAt = Math.max(blinkAt, time + 2.5); // always appears with its eyes open
    lids = 1 - blink();
    for (let i = 0; i < 2; i++) gaze[i] += ((tracking ? aim[i] * 1.6 : 0) - gaze[i]) * (1 - Math.exp(-dt * 10));

    // Damped spring towards the cursor; with no cursor the head sways gently on its own.
    const rest = tracking ? aim : [Math.sin(time * 0.5) * 0.28, Math.sin(time * 0.37) * 0.14];
    const want = [rest[0] * MAX_YAW, rest[1] * MAX_PITCH];
    for (let i = 0; i < 2; i++) {
      velocity[i] += ((want[i] - tilt[i]) * 55 - velocity[i] * 11) * dt;
      tilt[i] += velocity[i] * dt;
    }

    // Shallow brightness breathing, and every few seconds a brief sideways slip of one band.
    flicker = 0.95 + 0.05 * Math.sin(time * 2.3) * Math.sin(time * 5.1);
    if (time > nextGlitch) {
      const age = time - nextGlitch;
      if (glitch[1] === 0) glitch[0] = Math.random() * 260 - 150;
      glitch[1] = Math.sin(age * 40) * 7 || 0.01;
      flicker -= 0.12;
      if (age > 0.16) { glitch[1] = 0; nextGlitch = time + 4 + Math.random() * 5; }
    }
    const k = 1 - Math.exp(-dt * 7);
    for (const n in colors) for (let i = 0; i < 3; i++) colors[n][i] += (target[n][i] - colors[n][i]) * k;
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    simulate(dt);
    draw();
    onTilt?.(tilt[0] / MAX_YAW, tilt[1] / MAX_PITCH);
  };
  const run = () => {
    cancelAnimationFrame(raf);
    if (still) { draw(); return; }
    if (visible && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = canvas.clientWidth; const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const c = canvas.getBoundingClientRect(); const b = box.getBoundingClientRect();
    layout = {
      dpr,
      res: [canvas.width, canvas.height],
      box: [(b.left + b.width / 2 - c.left) * dpr, (b.top + b.height / 2 - c.top) * dpr, (b.height / UNIT_H) * dpr],
    };
    draw();
  };

  gl.enable(gl.BLEND);
  image.decode().then(() => {
    if (dead) return;
    const data = buildPoints(image, step);
    pointBuffer = upload(data); count = data.length / 9;
    textures.forEach((t, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (unit) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, UNIT_W, UNIT_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, buildMask(image));
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    });
    if (still) draw();
  }).catch(() => { if (!dead) onLost?.(); });

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  // Stop rendering once the hero scrolls away, so the GPU is idle for the rest of the page.
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  io.observe(canvas);
  // Theme switches only touch attributes on <html>, so this catches every route to a colour change.
  const mo = new MutationObserver(() => {
    target = readTheme();
    if (still) { colors.uAccent = target.uAccent; colors.uHot = target.uHot; colors.uBg = target.uBg; draw(); }
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });

  const over = (e) => {
    const b = box.getBoundingClientRect();
    return e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom;
  };
  // Aim is measured from the hologram itself, so looking straight at it means facing forward.
  const onMove = (e) => {
    if (!visible || e.pointerType === 'touch') return;
    hover = over(e);
    if (still) {
      // Reduced motion: the two states swap without any movement.
      if (hover !== awakeGoal) { setAwake(hover); awake = hover ? 1 : 0; draw(); }
      return;
    }
    const b = box.getBoundingClientRect();
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    aim[0] = clamp((e.clientX - b.left - b.width / 2) / (window.innerWidth * 0.5));
    aim[1] = clamp((e.clientY - b.top - b.height / 2) / (window.innerHeight * 0.5));
    tracking = true;
  };
  // Pressing the hologram sends a pulse through it. Touch has no hover, so there a tap brightens it.
  const onDown = (e) => {
    if (still || !visible || lock < 0.9 || e.target.closest?.('a, button, input') || !over(e)) return;
    if (e.pointerType === 'touch') wakeUntil = time + 4; else burst = 1;
  };
  const onLeave = () => {
    tracking = false; hover = false; aim[0] = 0; aim[1] = 0;
    if (still && awakeGoal) { setAwake(false); awake = 0; draw(); }
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerdown', onDown, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  const touch = window.matchMedia('(hover: none)').matches;
  const onLostContext = (e) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); onLost?.(); };
  canvas.addEventListener('webglcontextlost', onLostContext);

  return {
    set: (next) => { if (!still) goal = { stars: next.stars ? 1 : 0, gather: next.gather ? 1 : 0 }; },
    scatter: (v) => {
      scatter = still ? 0 : v;
      if (touch && window.scrollY > 0) wakeUntil = time + 1.4; // it notices you scrolling
    },
    destroy: () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      canvas.removeEventListener('webglcontextlost', onLostContext);
      buffers.forEach((b) => gl.deleteBuffer(b));
      textures.forEach((t) => gl.deleteTexture(t));
      [points, face, base].forEach((p) => gl.deleteProgram(p.program));
    },
  };
}
