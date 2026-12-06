/* Target shapes for the "Signal from Noise" particle field.
   Each shape is N points (xyz) in roughly [-1.3, 1.3]. Points inside a shape are shuffled,
   so drawing only the first M points is still an even sample of every shape. */

export const SHAPE = { noise: 0, network: 1, bars: 2, pods: 3, monogram: 4 } as const;
export const SHAPE_COUNT = 5;

/** Falsification ladder, in the order the working paper tells it. */
export const SHARPE = [5.72, 0.94, 0.37];

type Rand = () => number;

function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: Rand) {
  let u = 0, v = 0;
  while (u === 0) u = r();
  while (v === 0) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function shuffle(arr: Float32Array, n: number, r: Rand) {
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    for (let k = 0; k < 3; k++) {
      const t = arr[i * 3 + k];
      arr[i * 3 + k] = arr[j * 3 + k];
      arr[j * 3 + k] = t;
    }
  }
}

/* ---------- 0. Noise: a loose ellipsoid cloud, denser at the core ---------- */
function noise(n: number, r: Rand) {
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1;
    const th = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const rad = Math.pow(r(), 0.55) * 1.25;
    out[i * 3] = s * Math.cos(th) * rad * 1.28;
    out[i * 3 + 1] = u * rad * 0.95;
    out[i * 3 + 2] = s * Math.sin(th) * rad;
  }
  return out;
}

/* ---------- 1. Agent network: agent core, model, verifier and a ring of tools ---------- */
function network(n: number, r: Rand) {
  const nodes: { p: [number, number, number]; rad: number }[] = [
    { p: [0, 0, 0], rad: 0.17 }, // agent
    { p: [0, 0.92, 0.05], rad: 0.1 }, // model
    { p: [0, -0.92, -0.05], rad: 0.1 }, // verifier / tests
  ];
  const tools = 7;
  for (let i = 0; i < tools; i++) {
    const a = (i / tools) * Math.PI * 2 + 0.3;
    nodes.push({ p: [Math.cos(a) * 1.08, Math.sin(a * 2) * 0.16, Math.sin(a) * 1.08], rad: 0.065 });
  }
  const edges: [number, number][] = [[0, 1], [0, 2], [1, 2]];
  for (let i = 3; i < nodes.length; i++) {
    edges.push([0, i]);
    edges.push([i, i + 1 < nodes.length ? i + 1 : 3]);
  }

  const out = new Float32Array(n * 3);
  const nodeShare = 0.42;
  const nNodes = Math.floor(n * nodeShare);
  const weights = nodes.map((nd) => nd.rad * nd.rad);
  const wSum = weights.reduce((a, b) => a + b, 0);
  let i = 0;
  nodes.forEach((nd, k) => {
    const cnt = k === nodes.length - 1 ? nNodes - i : Math.round((weights[k] / wSum) * nNodes);
    for (let c = 0; c < cnt && i < nNodes; c++, i++) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const rad = nd.rad * (0.82 + 0.18 * r()); // a shell reads crisper than a blob
      out[i * 3] = nd.p[0] + s * Math.cos(th) * rad;
      out[i * 3 + 1] = nd.p[1] + u * rad;
      out[i * 3 + 2] = nd.p[2] + s * Math.sin(th) * rad;
    }
  });
  const lens = edges.map(([a, b]) => Math.hypot(...nodes[a].p.map((v, j) => v - nodes[b].p[j]) as [number, number, number]));
  const lSum = lens.reduce((a, b) => a + b, 0);
  for (; i < n; i++) {
    let pick = r() * lSum, e = 0;
    while (pick > lens[e] && e < edges.length - 1) pick -= lens[e++];
    const [a, b] = edges[e];
    const t = r();
    const j = 0.006;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = nodes[a].p[k] + (nodes[b].p[k] - nodes[a].p[k]) * t + gauss(r) * j;
  }
  return out;
}

/* ---------- 2. Falsification ladder: Sharpe 5.72 → 0.94 → 0.37 as three bars ---------- */
function bars(n: number, r: Rand) {
  const out = new Float32Array(n * 3);
  const base = -0.92;
  const maxH = 1.86;
  const w = 0.36;
  const xs = [-0.62, 0, 0.62];
  const hs = SHARPE.map((s) => Math.max((s / SHARPE[0]) * maxH, 0.06));
  const nAxis = Math.floor(n * 0.05);
  const shares = [0.6, 0.2, 0.15]; // keep the small bars legible
  let i = 0;
  // baseline axis
  for (; i < nAxis; i++) {
    out[i * 3] = -1.05 + r() * 2.1;
    out[i * 3 + 1] = base - 0.04 + gauss(r) * 0.004;
    out[i * 3 + 2] = gauss(r) * 0.004;
  }
  for (let b = 0; b < 3; b++) {
    const cnt = b === 2 ? n - i : Math.floor((n - nAxis) * shares[b]);
    const h = hs[b];
    const x0 = xs[b] - w / 2, z0 = -w / 2;
    const end = i + cnt;
    for (; i < end; i++) {
      const pick = r();
      let x: number, y: number, z: number;
      if (pick < 0.32) {
        // the 12 edges of the box: crisp wireframe
        const e = Math.floor(r() * 12), t = r();
        const ex = [0, 1, 1, 0], ez = [0, 0, 1, 1];
        if (e < 4) { x = x0 + ex[e] * w; z = z0 + ez[e] * w; y = base + t * h; }
        else if (e < 8) { const k = e - 4; y = base + h; x = x0 + (k % 2 === 0 ? t : ex[k]) * w; z = z0 + (k % 2 === 0 ? ez[k] : t) * w; }
        else { const k = e - 8; y = base; x = x0 + (k % 2 === 0 ? t : ex[k]) * w; z = z0 + (k % 2 === 0 ? ez[k] : t) * w; }
      } else if (pick < 0.86) {
        // side faces
        const f = Math.floor(r() * 4), t = r();
        y = base + r() * h;
        if (f === 0) { x = x0 + t * w; z = z0; } else if (f === 1) { x = x0 + w; z = z0 + t * w; }
        else if (f === 2) { x = x0 + t * w; z = z0 + w; } else { x = x0; z = z0 + t * w; }
      } else {
        // top face
        x = x0 + r() * w; z = z0 + r() * w; y = base + h;
      }
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    }
  }
  return out;
}

/* ---------- 3. Ten pods on a Modbus ring ---------- */
function pods(n: number, r: Rand) {
  const out = new Float32Array(n * 3);
  const R = 0.95, pr = 0.13, ph = 0.3;
  const nBus = Math.floor(n * 0.12);
  const nHub = Math.floor(n * 0.06);
  let i = 0;
  for (; i < nBus; i++) {
    const a = r() * Math.PI * 2;
    out[i * 3] = Math.cos(a) * R + gauss(r) * 0.004;
    out[i * 3 + 1] = -ph / 2 - 0.05 + gauss(r) * 0.004;
    out[i * 3 + 2] = Math.sin(a) * R + gauss(r) * 0.004;
  }
  // controller hub in the centre with a spoke to pod 0
  for (let k = 0; k < nHub; k++, i++) {
    if (k < nHub * 0.6) {
      const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), rad = 0.11;
      out[i * 3] = s * Math.cos(th) * rad; out[i * 3 + 1] = u * rad - 0.05; out[i * 3 + 2] = s * Math.sin(th) * rad;
    } else {
      const t = r();
      out[i * 3] = t * R; out[i * 3 + 1] = -ph / 2 - 0.05 + gauss(r) * 0.003; out[i * 3 + 2] = gauss(r) * 0.003;
    }
  }
  for (; i < n; i++) {
    const p = Math.floor(r() * 10);
    const a = (p / 10) * Math.PI * 2;
    const cx = Math.cos(a) * R, cz = Math.sin(a) * R;
    const pick = r();
    let x: number, y: number, z: number;
    const th = r() * Math.PI * 2;
    if (pick < 0.6) { x = Math.cos(th) * pr; z = Math.sin(th) * pr; y = -ph / 2 + r() * ph; }
    else if (pick < 0.85) { const rr = Math.sqrt(r()) * pr; x = Math.cos(th) * rr; z = Math.sin(th) * rr; y = ph / 2; }
    else { x = Math.cos(th) * pr; z = Math.sin(th) * pr; y = -ph / 2; }
    out[i * 3] = cx + x; out[i * 3 + 1] = y; out[i * 3 + 2] = cz + z;
  }
  return out;
}

/* ---------- 4. Monogram "ag", sampled from the display font ---------- */
async function monogram(n: number, r: Rand): Promise<Float32Array> {
  const W = 640, H = 360;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return noise(n, r);
  const font = `italic 400 300px "Instrument Serif", Georgia, serif`;
  try { await document.fonts.load(font, "ag"); } catch {}
  g.fillStyle = "#fff";
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("ag", W / 2, H / 2 - 20);
  const data = g.getImageData(0, 0, W, H).data;
  const pts: number[] = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
  if (pts.length < 200) return noise(n, r);
  const out = new Float32Array(n * 3);
  const count = pts.length / 2;
  const scale = 2.5 / W;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(r() * count);
    out[i * 3] = (pts[k * 2] - W / 2 + (r() - 0.5) * 2) * scale;
    out[i * 3 + 1] = -(pts[k * 2 + 1] - H / 2 + 10 + (r() - 0.5) * 2) * scale;
    out[i * 3 + 2] = (r() - 0.5) * 0.1;
  }
  return out;
}

/** Give the main thread back between chunks of work so input never waits on the particle setup. */
export const pause = () =>
  new Promise<void>((done) => {
    const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (s?.yield) s.yield().then(done);
    else setTimeout(done, 0);
  });

export async function buildShapes(n: number): Promise<Float32Array[]> {
  const r = mulberry32(20260806);
  const list: Float32Array[] = [];
  /* Same order of random draws as building them in one go, so the shapes are unchanged. */
  for (const make of [noise, network, bars, pods]) { list.push(make(n, r)); await pause(); }
  list.push(await monogram(n, r));
  for (const s of list) { await pause(); shuffle(s, n, r); }
  return list;
}

/** Per-point random values: x = stagger, y = size, z = colour jitter, w = twinkle phase. */
export function buildSeeds(n: number) {
  const r = mulberry32(7);
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    s[i * 4] = r();
    s[i * 4 + 1] = 0.55 + Math.pow(r(), 3) * 1.25;
    s[i * 4 + 2] = r();
    s[i * 4 + 3] = r();
  }
  return s;
}
