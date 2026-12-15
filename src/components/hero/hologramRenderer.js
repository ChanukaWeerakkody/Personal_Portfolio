// Asset pixels map 2:1 to "units"; the face artwork is a 250×370 unit plate. Origin = its centre, y down.
const UNIT_W = 250;
const UNIT_H = 370;
const BASE_Y = 186;
const MAX_YAW = 0.5; // radians
const MAX_PITCH = 0.3;
const AMBIENT = 420;

/* ── Shaders ─────────────────────────────────────────────────────────────── */

const COMMON = `
precision highp float;
uniform vec2 uRes;       // canvas, device px
uniform vec3 uBox;       // hologram centre x, y and px per unit
uniform vec2 uTilt;      // yaw, pitch
uniform float uTime, uDpr, uFlicker, uLock, uStars;
uniform vec3 uAccent, uHot;
uniform float uInk;      // 0 = light on dark, 1 = ink on light
uniform vec2 uGlitch;    // band centre (units), horizontal slip (units)
`;

const VERT_COMMON = `${COMMON}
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
// Soft spots over both irises.
float iris(vec2 p) { vec2 d = vec2(abs(p.x) - 44., p.y + 27.) / vec2(9., 7.); return exp(-dot(d, d)); }
float levitate() { return sin(uTime * 1.1) * 4.; }
float slip(float y) { return uGlitch.y * step(abs(y - uGlitch.x), 14.); }
`;

const FRAG_COMMON = `${COMMON}
// Dark theme adds light to the page, light theme prints ink on it.
void emit(vec3 c, float a) {
  a = clamp(a * uFlicker, 0., 1.);
  gl_FragColor = vec4(c * a, mix(max(c.r, max(c.g, c.b)) * a, a, uInk));
}
float scanline() { return .8 + .2 * sin(gl_FragCoord.y / uDpr * 2.0944 + uTime * 5.); }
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
    : pow(aInfo.x, 1.25) * mix(.62, 1., uInk) * (.8 + .2 * twinkle) + band * .3 * aInfo.x;
  float a = mix(starA, homeA, smoothstep(0., .8, e)) * uStars;

  float heat = mix(aSeed.x * .9, aInfo.x + band * .4, e);
  // Eyes are lit: white-hot as light, pure accent as ink.
  float eye = ambient > .5 ? 0. : iris(aHome.xy) * e;
  vec3 color = mix(uAccent, uHot, smoothstep(.55, 1., heat) * .85);
  vColor = vec4(mix(color, mix(uHot, uAccent, uInk), eye), a + eye * .25 * uLock);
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

// The continuous surface under the points: glow, fringing, rim light, sheen.
const FACE_VERT = `${VERT_COMMON}
attribute vec3 aPos;
attribute vec3 aNormal;
varying vec2 vUv;
varying vec3 vNormal;
varying float vY;
void main() {
  vec3 p = aPos;
  p.y += levitate();
  vUv = vec2(aPos.x / ${UNIT_W}. + .5, aPos.y / ${UNIT_H}. + .5);
  vNormal = turn(aNormal, uTilt);
  vY = aPos.y;
  vec3 q = project(turn(p, uTilt));
  q.x += slip(p.y) * uBox.z;
  gl_Position = clip(q);
}`;

const FACE_FRAG = `${FRAG_COMMON}
uniform sampler2D uMap;
uniform vec2 uLight;
varying vec2 vUv;
varying vec3 vNormal;
varying float vY;
void main() {
  vec3 n = normalize(vNormal);
  float rim = pow(1. - clamp(n.z, 0., 1.), 1.6);
  // Chromatic fringe widens towards the silhouette and with tilt.
  float d = .0035 + rim * .009 + abs(uTilt.x) * .008 + abs(uGlitch.y) * .0008;
  float i = texture2D(uMap, vUv).a;
  float l = texture2D(uMap, vUv - vec2(d, 0.)).a;
  float r = texture2D(uMap, vUv + vec2(d, 0.)).a;
  // Wide, cheap blur so the linework blooms.
  float bloom = 0.;
  for (int k = 0; k < 8; k++) {
    float a = float(k) * .7854;
    bloom += texture2D(uMap, vUv + vec2(cos(a) * 1.48, sin(a)) * .016).a;
  }
  bloom /= 8.;

  vec3 h = normalize(normalize(vec3(uLight, .85)) + vec3(0., 0., 1.));
  float sheen = pow(max(dot(n, h), 0.), 42.);
  float body = smoothstep(.03, .25, bloom);
  float sweep = exp(-pow((vY - mix(230., -230., mod(uTime * .22, 1.4))) / 16., 2.));

  vec3 c = ramp(i) * pow(i, 1.3) * .7 + uAccent * bloom * .42;
  c += uAccent.gbr * max(l - i, 0.) * .55 + uAccent.brg * max(r - i, 0.) * .55;
  c += uAccent * rim * body * .5;
  c += mix(uAccent, uHot, .5) * sheen * body * (.1 + bloom) * .9;
  c += uAccent * sweep * (.1 * body + i * .5);
  float level = max(c.r, max(c.g, c.b));
  float inkA = clamp(i * .6 + bloom * .3 + rim * body * .3 + sheen * bloom * .5 + sweep * .1 * body, 0., 1.);
  float a = mix(1., inkA, uInk) * scanline() * uLock;
  emit(mix(c, mix(uAccent, uHot, clamp(i * .9, 0., 1.)), uInk), level > .002 ? a : 0.);
}`;

// Projector: a floor disc with rings, ticks and grid, and the light cone it throws.
const BASE_VERT = `${VERT_COMMON}
attribute vec2 aQuad;
uniform float uBeam;
varying vec2 vP;
void main() {
  vP = aQuad;
  vec3 p;
  if (uBeam > .5) {
    float up = .5 - aQuad.y * .5;
    p = vec3(aQuad.x * mix(95., 185., up), mix(${BASE_Y}., -190., up), 0.);
    p = turn(p, uTilt * .35);
  } else {
    // The disc leans with the head, at half strength, for parallax between the layers.
    p = turn(vec3(aQuad.x * 215., 0., aQuad.y * 215.), vec2(0., .24 + uTilt.y * .5)) + vec3(uTilt.x * -14., ${BASE_Y}., 0.);
  }
  gl_Position = clip(project(p));
}`;

const BASE_FRAG = `${FRAG_COMMON}
uniform float uBeam;
varying vec2 vP;
float line(float v, float at, float w) { return smoothstep(w, 0., abs(v - at)); }
void main() {
  float a;
  if (uBeam > .5) {
    float up = .5 - vP.y * .5;
    float edge = smoothstep(1., .55, abs(vP.x));
    float rays = .6 + .4 * sin(vP.x * 23. + sin(uTime * .6) * 3.) * sin(vP.x * 9. - uTime * .7);
    a = edge * rays * pow(1. - up, 1.7) * .3 * scanline();
  } else {
    float r = length(vP) / (.25 + .75 * uStars);
    float th = atan(vP.y, vP.x);
    float spin = uTime * .35;
    float ticks = step(.62, fract((th + spin) * 11.459)) * smoothstep(.03, .02, abs(r - .7));
    float arcs = smoothstep(.2, .6, sin(th * 3. - spin * 2.2)) * line(r, .84, .014);
    float comet = pow(fract((th - uTime * .9) / 6.2832), 6.) * line(r, .56, .02);
    float pulseR = fract(uTime * .32);
    float pulse = line(r, pulseR, .05) * (1. - pulseR);
    vec2 g = abs(fract(vP * 9.) - .5);
    float grid = smoothstep(.45, .5, max(g.x, g.y)) * smoothstep(.95, .2, r) * .28;
    float core = exp(-r * r * 9.) * .5;
    a = line(r, .56, .012) * .8 + line(r, .93, .009) * .55 + line(r, .38, .01) * .4
      + ticks * .6 + arcs + comet * 1.2 + pulse * .45 + grid + core;
    // The near half passes behind the text, so it stays faint.
    a *= smoothstep(1., .96, r) * mix(.9, .22, smoothstep(-.1, .75, vP.y));
  }
  emit(mix(uAccent, uHot, clamp(a - .75, 0., 1.) * .7), a * uStars);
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
  return { uAccent: rgb(s, '--accent'), uHot: rgb(s, '--holo-hot'), ink: Number(s.getPropertyValue('--holo-ink')) || 0 };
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
 * @param still render single frames only (prefers-reduced-motion)
 */
export function createHologramRenderer(canvas, { box, image, still = false, onLost } = {}) {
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
  const texture = gl.createTexture();
  let pointBuffer = null; let count = 0;

  let target = readTheme();
  const colors = { uAccent: [...target.uAccent], uHot: [...target.uHot] };
  let goal = { stars: still ? 1 : 0, gather: still ? 1 : 0 };
  let { stars, gather } = goal;
  let lock = gather;
  let scatter = 0;
  let time = still ? 1.5 : 0;
  const tilt = [0, 0]; const velocity = [0, 0]; const aim = [0, 0];
  let tracking = false;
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
    gl.uniform1f(u.uInk, target.ink);
    gl.uniform2fv(u.uGlitch, glitch);
    return u;
  };

  const draw = () => {
    if (dead) return;
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, target.ink ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);

    bind(base, quad, 2, [['aQuad', 2, 0]]);
    let u = activate(base);
    for (const beam of [1, 0]) { gl.uniform1f(u.uBeam, beam); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    if (!count) return;

    if (lock > 0.01) {
      bind(face, surfaceVerts, 6, [['aPos', 3, 0], ['aNormal', 3, 3]]);
      u = activate(face);
      gl.uniform2f(u.uLight, aim[0] * 1.1, aim[1] * 1.1 - 0.25);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, surfaceIndex);
      gl.drawElements(gl.TRIANGLES, surface.index.length, gl.UNSIGNED_SHORT, 0);
    }

    bind(points, pointBuffer, 9, [['aHome', 3, 0], ['aSeed', 4, 3], ['aInfo', 2, 7]]);
    u = activate(points);
    gl.uniform1f(u.uGather, Math.min(gather, 1 - scatter));
    gl.uniform1f(u.uStep, step);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  const simulate = (dt) => {
    time += dt;
    if (count) {
      stars = Math.min(goal.stars, stars + dt / 0.6);
      gather = Math.min(goal.gather, gather + dt / 1.35);
    }
    const locked = gather > 0.85 && scatter < 0.04 ? 1 : 0;
    lock += (locked - lock) * (1 - Math.exp(-dt * (locked ? 3.5 : 12)));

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
  };
  const run = () => {
    cancelAnimationFrame(raf);
    if (still) { draw(); return; }
    if (visible && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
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
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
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
    if (still) { colors.uAccent = target.uAccent; colors.uHot = target.uHot; draw(); }
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });

  // Aim is measured from the hologram itself, so looking straight at it means facing forward.
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const b = box.getBoundingClientRect();
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    aim[0] = clamp((e.clientX - b.left - b.width / 2) / (window.innerWidth * 0.5));
    aim[1] = clamp((e.clientY - b.top - b.height / 2) / (window.innerHeight * 0.5));
    tracking = true;
  };
  const onLeave = () => { tracking = false; aim[0] = 0; aim[1] = 0; };
  if (!still) {
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
  }
  const onLostContext = (e) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); onLost?.(); };
  canvas.addEventListener('webglcontextlost', onLostContext);

  return {
    set: (next) => { if (!still) goal = { stars: next.stars ? 1 : 0, gather: next.gather ? 1 : 0 }; },
    scatter: (v) => { scatter = still ? 0 : v; },
    destroy: () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect(); io.disconnect(); mo.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      canvas.removeEventListener('webglcontextlost', onLostContext);
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteTexture(texture);
      [points, face, base].forEach((p) => gl.deleteProgram(p.program));
    },
  };
}
