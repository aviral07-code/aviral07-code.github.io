/* "Signal from Noise" — a scroll-driven WebGL2 particle field.
   Noise that the cursor stirs → an agent network → the falsification ladder → ten pods on a Modbus ring → the "ag" monogram.
   Plain WebGL2, one draw call, no libraries. */

import { buildShapes, buildSeeds, pause, SHAPE, SHAPE_COUNT } from "./shapes";

type Layout = { x: number; y: number; scale: number; alpha: number; noise: number; spin: number; tilt: number; face: number; mouse: number };
type Preset = { shape: number; wide: Layout; narrow: Layout };

const L = (o: Partial<Layout>): Layout => ({ x: 0, y: 0, scale: 1, alpha: 1, noise: 0.05, spin: 0.1, tilt: 0.16, face: 0, mouse: 0.6, ...o });

/* Where the object sits and how it behaves in each stage, for wide and narrow screens. */
const PRESETS: Record<string, Preset> = {
  hero: { shape: SHAPE.noise, wide: L({ x: 0.44, scale: 0.98, alpha: 1.55, noise: 0.62, spin: 0.12, mouse: 1 }), narrow: L({ y: 0.36, scale: 0.68, alpha: 1.1, noise: 0.62, spin: 0.12, mouse: 1 }) },
  network: { shape: SHAPE.network, wide: L({ x: 0.43, scale: 0.84, noise: 0.05, spin: 0.16, tilt: 0.28 }), narrow: L({ y: 0.42, scale: 0.56, alpha: 0.85, spin: 0.16, tilt: 0.28 }) },
  bars: { shape: SHAPE.bars, wide: L({ x: 0.44, scale: 0.9, noise: 0.02, spin: 0, tilt: 0.1, face: 1 }), narrow: L({ y: 0.42, scale: 0.56, alpha: 0.85, noise: 0.02, face: 1, tilt: 0.1 }) },
  pods: { shape: SHAPE.pods, wide: L({ x: 0.44, scale: 0.84, noise: 0.03, spin: 0.14, tilt: 0.58 }), narrow: L({ y: 0.42, scale: 0.56, alpha: 0.85, spin: 0.14, tilt: 0.58 }) },
  dim: { shape: SHAPE.noise, wide: L({ x: 0.0, scale: 1.7, alpha: 0.3, noise: 0.9, spin: 0.05, mouse: 0.4 }), narrow: L({ scale: 1.2, alpha: 0.22, noise: 0.9, spin: 0.05 }) },
  monogram: { shape: SHAPE.monogram, wide: L({ x: 0.42, scale: 0.92, alpha: 1.3, noise: 0.015, spin: 0, tilt: 0.04, face: 1, mouse: 0.8 }), narrow: L({ y: 0.36, scale: 0.6, alpha: 0.8, noise: 0.015, face: 1, tilt: 0.04 }) },
};

const VERT = /* glsl */ `#version 300 es
precision highp float;
in vec3 aP0; in vec3 aP1; in vec3 aP2; in vec3 aP3; in vec3 aP4;
in vec4 aSeed;
uniform float uFrom, uTo, uT, uTime, uNoise, uIntro, uAlpha, uScale, uSize, uDpr, uMouseK, uRotY, uRotX, uAspect;
uniform float uWBars, uWPods;
uniform vec2 uOffset, uMouse;
uniform vec3 uColA, uColB, uColHot, uColGhost;
uniform float uLight;
out vec3 vColor;
out float vAlpha;

vec3 pick(float s) {
  if (s < 0.5) return aP0;
  if (s < 1.5) return aP1;
  if (s < 2.5) return aP2;
  if (s < 3.5) return aP3;
  return aP4;
}

// Ashima 3D simplex noise
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}

mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s, 0.,1.,0., s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0., 0.,c,s, 0.,-s,c);}

void main() {
  // staggered morph: each point leaves and arrives at its own moment
  float lt = clamp(uT * 1.4 - aSeed.x * 0.4, 0., 1.);
  lt = lt * lt * (3. - 2. * lt);
  vec3 a = pick(uFrom), b = pick(uTo);
  vec3 p = mix(a, b, lt);

  // noise drift: strong in the "noise" stage, a whisper once the signal locks in, a burst mid-morph
  float burst = sin(lt * 3.14159) * 0.32 * step(0.5, abs(uTo - uFrom));
  float amp = uNoise * 0.42 + burst + 0.012;
  float tt = uTime * 0.11;
  vec3 q = p * 1.15 + aSeed.w * 3.;
  p += vec3(snoise(q + vec3(tt, 0., 0.)), snoise(q + vec3(31.4, tt, 0.)), snoise(q + vec3(0., 71.7, tt))) * amp;

  // intro: assemble from a wide scatter
  p = mix(p * 2.6 + vec3(snoise(p * 2.), snoise(p * 2. + 9.), snoise(p * 2. + 17.)) * 0.8, p, uIntro);

  vec3 w = rotX(uRotX) * rotY(uRotY) * (p * uScale);

  // perspective projection, camera at z = 4.2, fov 35°
  float f = 1. / tan(radians(17.5));
  float z = 4.2 - w.z;
  vec4 clip = vec4(w.x * f / uAspect, w.y * f, 0., z);
  clip.z = (z - 0.1) / 20. * clip.w;

  // cursor pushes points aside in screen space
  vec2 ndc = clip.xy / clip.w + uOffset;
  vec2 d = (ndc - uMouse) * vec2(uAspect, 1.);
  float dl = length(d);
  float push = exp(-dl * dl * 26.) * 0.11 * uMouseK;
  ndc += (d / max(dl, 1e-4)) * push / vec2(uAspect, 1.);
  gl_Position = vec4(ndc * clip.w, clip.z, clip.w);

  float depth = 1. - smoothstep(3.2, 5.8, z);
  gl_PointSize = uSize * aSeed.y * uDpr * (4.2 / z) * (1. + push * 6.);

  // colour: wine → periwinkle across the object, pods warm in a travelling wave, the false bar is a ghost
  float g = clamp(0.5 + (p.x * 0.55 + p.y * 0.35) * 0.55 + (aSeed.z - 0.5) * 0.35, 0., 1.);
  vec3 col = mix(uColA, uColB, g);
  float ang = atan(aP3.z, aP3.x);
  float heat = 0.5 + 0.5 * sin(uTime * 1.3 - ang);
  col = mix(col, uColHot, heat * heat * uWPods * 0.85);
  float ghost = step(aP2.x, -0.3) * uWBars;
  col = mix(col, uColGhost, ghost * 0.75);

  float tw = 0.78 + 0.22 * sin(uTime * 1.7 + aSeed.w * 40.);
  vColor = col;
  vAlpha = uAlpha * uIntro * depth * tw * mix(0.62, 0.9, uLight) * (1. - ghost * 0.45) * (0.75 + push * 3.);
}`;

const FRAG = /* glsl */ `#version 300 es
precision mediump float;
in vec3 vColor;
in float vAlpha;
out vec4 o;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.;
  float a = exp(-d * 3.2) * (1. - step(1., d));
  o = vec4(vColor * a * vAlpha, a * vAlpha);
}`;

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const PALETTE = {
  dark: { a: hex("#e8627f"), b: hex("#8fa0ff"), hot: hex("#ffb27a"), ghost: hex("#5b5470"), light: 0 },
  light: { a: hex("#b8294d"), b: hex("#3048c9"), hot: hex("#e0631d"), ghost: hex("#b9b2c4"), light: 1 },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };

export async function startSignal(canvas: HTMLCanvasElement) {
  /* Without a real GPU the browser renders WebGL on the CPU and copies every frame back for compositing:
     a full-screen particle field then costs more than it gives, so those visitors keep the static glow.
     Add ?webgl to the URL to force it on anyway (useful for testing). */
  const force = new URLSearchParams(location.search).has("webgl");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !force });
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  if (!force && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const narrowMQ = matchMedia("(max-width: 900px)");
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency ?? 4;
  let N = narrowMQ.matches || cores < 4 ? 9000 : 20000;
  if (mem <= 2) N = 6000;

  const [shapes, seeds] = [await buildShapes(N), buildSeeds(N)];
  await pause();

  /* Compile off the main thread where the browser allows it: asking for status straight away would block until the driver finishes. */
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel) {
    while (!gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16));
  }
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getShaderInfoLog(vs) || gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog) || "link");
  }
  gl.useProgram(prog);
  await pause();

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const attr = (name: string, data: Float32Array, size: number) => {
    const loc = gl.getAttribLocation(prog, name);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  for (let i = 0; i < SHAPE_COUNT; i++) attr(`aP${i}`, shapes[i], 3);
  attr("aSeed", seeds, 4);

  const U: Record<string, WebGLUniformLocation | null> = {};
  ["uFrom", "uTo", "uT", "uTime", "uNoise", "uIntro", "uAlpha", "uScale", "uSize", "uDpr", "uMouseK", "uRotY", "uRotX", "uAspect", "uWBars", "uWPods", "uOffset", "uMouse", "uColA", "uColB", "uColHot", "uColGhost", "uLight"].forEach(
    (n) => (U[n] = gl.getUniformLocation(prog, n)),
  );

  /* ---------- palette & blending follow the theme ---------- */
  const setTheme = () => {
    const p = document.documentElement.dataset.theme === "light" ? PALETTE.light : PALETTE.dark;
    gl.uniform3fv(U.uColA, p.a);
    gl.uniform3fv(U.uColB, p.b);
    gl.uniform3fv(U.uColHot, p.hot);
    gl.uniform3fv(U.uColGhost, p.ghost);
    gl.uniform1f(U.uLight, p.light);
    gl.enable(gl.BLEND);
    if (p.light) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE);
  };

  /* ---------- size ---------- */
  let dpr = 1, W = 1, H = 1;
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, narrowMQ.matches ? 2 : 1.75);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uAspect, W / H);
    gl.uniform1f(U.uSize, narrowMQ.matches ? 2.1 : 2.4);
    measure();
  };

  /* ---------- scroll stages ---------- */
  type Marker = { el: HTMLElement; preset: Preset; top: number };
  let markers: Marker[] = [];
  const measure = () => {
    markers = Array.from(document.querySelectorAll<HTMLElement>("[data-signal]"))
      .map((el) => ({ el, preset: PRESETS[el.dataset.signal!] ?? PRESETS.hero, top: el.getBoundingClientRect().top + scrollY }))
      .sort((a, b) => a.top - b.top);
  };
  const stageTarget = () => {
    if (markers.length < 2) return 0;
    const v = scrollY + innerHeight * 0.55;
    const z = innerHeight * 0.28;
    let s = 0;
    for (let k = 1; k < markers.length; k++) s += smooth(markers[k].top - z, markers[k].top + z, v);
    return s;
  };

  /* ---------- pointer ---------- */
  const mouse = { x: 9, y: 9, tx: 9, ty: 9 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = (e.clientX / W) * 2 - 1;
    mouse.ty = -((e.clientY / H) * 2 - 1);
  };
  const onLeave = () => { mouse.tx = 9; mouse.ty = 9; };

  /* ---------- loop ---------- */
  let sCur = stageTarget();
  let rotY = 0.6, tiltX = 0.15, tiltY = 0;
  let last = performance.now(), time = 0, intro = 0;
  let running = false, raf = 0;
  let frames = 0, slow = 0, drawN = N;

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const still = reduce.matches;

    if (!still) { time += dt; intro = Math.min(intro + dt / 1.8, 1); } else intro = 1;

    const target = stageTarget();
    sCur = still ? target : sCur + (target - sCur) * Math.min(dt * 4.2, 1);
    if (Math.abs(target - sCur) < 1e-4) sCur = target;

    const n = markers.length;
    const from = Math.min(Math.floor(sCur), Math.max(n - 1, 0));
    const to = Math.min(from + 1, Math.max(n - 1, 0));
    const t = sCur - from;
    const narrow = narrowMQ.matches;
    const A = (markers[from]?.preset ?? PRESETS.hero), B = (markers[to]?.preset ?? A);
    const la = narrow ? A.narrow : A.wide, lb = narrow ? B.narrow : B.wide;
    const e = t * t * (3 - 2 * t);
    const lay = {} as Layout;
    (Object.keys(la) as (keyof Layout)[]).forEach((k) => (lay[k] = lerp(la[k], lb[k], e)));

    // rotation: spin freely, but turn to face the viewer for readable shapes
    mouse.x += (mouse.tx - mouse.x) * Math.min(dt * 5, 1);
    mouse.y += (mouse.ty - mouse.y) * Math.min(dt * 5, 1);
    const mx = Math.abs(mouse.x) > 2 ? 0 : mouse.x, my = Math.abs(mouse.y) > 2 ? 0 : mouse.y;
    if (!still) rotY += dt * lay.spin;
    let wrapped = ((rotY + Math.PI) % (Math.PI * 2)) - Math.PI;
    wrapped = lerp(wrapped, 0, lay.face);
    tiltY += ((still ? 0 : mx * 0.35) - tiltY) * Math.min(dt * 3, 1);
    tiltX += ((lay.tilt + (still ? 0 : -my * 0.18)) - tiltX) * Math.min(dt * 3, 1);

    const shapeA = A.shape, shapeB = B.shape;
    const wBars = (shapeA === SHAPE.bars ? 1 - e : 0) + (shapeB === SHAPE.bars ? e : 0);
    const wPods = (shapeA === SHAPE.pods ? 1 - e : 0) + (shapeB === SHAPE.pods ? e : 0);

    gl.uniform1f(U.uFrom, shapeA);
    gl.uniform1f(U.uTo, shapeB);
    gl.uniform1f(U.uT, from === to ? 0 : t);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uNoise, lay.noise);
    gl.uniform1f(U.uIntro, intro);
    gl.uniform1f(U.uAlpha, lay.alpha);
    gl.uniform1f(U.uScale, lay.scale);
    gl.uniform1f(U.uMouseK, still ? 0 : lay.mouse);
    gl.uniform1f(U.uRotY, wrapped + tiltY);
    gl.uniform1f(U.uRotX, tiltX);
    gl.uniform1f(U.uWBars, wBars);
    gl.uniform1f(U.uWPods, wPods);
    gl.uniform2f(U.uOffset, lay.x, lay.y);
    gl.uniform2f(U.uMouse, mouse.x, mouse.y);

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, drawN);

    // quiet performance guard: halve the points if the device struggles
    if (frames < 120 && !still) {
      frames++;
      if (dt > 0.03) slow++;
      if (frames === 120 && slow > 50) drawN = Math.floor(N / 2);
    }

    if (running && (!still || Math.abs(target - sCur) > 1e-4)) raf = requestAnimationFrame(frame);
  };

  const kick = () => { if (!raf && running) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const start = () => { if (running) return; running = true; kick(); };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };

  resize();
  setTheme();
  addEventListener("resize", () => { resize(); kick(); }, { passive: true });
  addEventListener("scroll", () => { if (reduce.matches) kick(); }, { passive: true });
  addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerleave", onLeave);
  addEventListener("themechange", () => { setTheme(); kick(); });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  new ResizeObserver(() => { measure(); kick(); }).observe(document.body);
  reduce.addEventListener("change", kick);

  start();
  canvas.classList.add("live");
  return { stop, start };
}
