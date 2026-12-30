// Map compiler: OSM + Microsoft footprints + elevation + Sentinel-2 -> public/world
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(HERE, 'raw');
const OUT = path.join(HERE, '..', 'public', 'world');
fs.mkdirSync(path.join(OUT, 'c'), { recursive: true });
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
const load = f => JSON.parse(fs.readFileSync(path.join(RAW, f + '.json'), 'utf8')).elements;

// ---------- projection ----------
const LAT0 = 33.65, LON0 = 73.05;
const MX = 111320 * Math.cos(LAT0 * Math.PI / 180), MZ = 110922;
const X = lon => (lon - LON0) * MX, Z = lat => -(lat - LAT0) * MZ;
const LON = x => x / MX + LON0, LAT = z => -z / MZ + LAT0;
const CH = 480;
const CX0 = Math.floor(X(72.9) / CH), CX1 = Math.floor(X(73.19) / CH), CZ0 = Math.floor(Z(33.79) / CH), CZ1 = Math.floor(Z(33.48) / CH);
const WX0 = CX0 * CH, WZ0 = CZ0 * CH, WX1 = (CX1 + 1) * CH, WZ1 = (CZ1 + 1) * CH;
const inside = (x, z) => x > WX0 && x < WX1 && z > WZ0 && z < WZ1;
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
log('chunks', CX1 - CX0 + 1, CZ1 - CZ0 + 1);

// ---------- raster mosaics ----------
async function mosaic(dir, z, ext) {
  const files = fs.readdirSync(path.join(RAW, dir)).map(f => f.match(/(\d+)_(\d+)/).slice(1).map(Number));
  const x0 = Math.min(...files.map(f => f[0])), x1 = Math.max(...files.map(f => f[0]));
  const y0 = Math.min(...files.map(f => f[1])), y1 = Math.max(...files.map(f => f[1]));
  const W = (x1 - x0 + 1) * 256, H = (y1 - y0 + 1) * 256, buf = new Uint8Array(W * H * 3);
  await Promise.all(files.map(async ([x, y]) => {
    const { data, info } = await sharp(path.join(RAW, dir, `${x}_${y}.${ext}`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const k = info.width / 256;
    for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
      const s = ((j * k) * info.width + i * k) * info.channels, d = (((y - y0) * 256 + j) * W + (x - x0) * 256 + i) * 3;
      buf[d] = data[s]; buf[d + 1] = data[s + 1]; buf[d + 2] = data[s + 2];
    }
  }));
  const n = 2 ** z * 256;
  return {
    buf, W, H,
    px: x => (LON(x) + 180) / 360 * n - x0 * 256,
    py: zz => (1 - Math.asinh(Math.tan(LAT(zz) * Math.PI / 180)) / Math.PI) / 2 * n - y0 * 256,
  };
}
const dem = await mosaic('dem', 12, 'png');
const s2 = await mosaic('s2', 14, 'jpg');
log('mosaics', dem.W, dem.H, s2.W, s2.H);

// ---------- heightmap (40 m grid) ----------
const HS = 40, HX0 = WX0 - 5760, HZ0 = WZ0 - 7680, HW = Math.round((WX1 - WX0 + 11520) / HS) + 1, HH = Math.round((WZ1 - WZ0 + 13440) / HS) + 1;
let hm = new Float32Array(HW * HH);
{
  const at = (i, j) => { i = Math.max(0, Math.min(dem.W - 1, i)); j = Math.max(0, Math.min(dem.H - 1, j)); const k = (j * dem.W + i) * 3; return dem.buf[k] * 256 + dem.buf[k + 1] + dem.buf[k + 2] / 256 - 32768; };
  for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
    const u = dem.px(HX0 + i * HS) - .5, v = dem.py(HZ0 + j * HS) - .5, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b;
    hm[j * HW + i] = (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g;
  }
  const blur = (src, s) => {
    const r = Math.ceil(s * 2.5), k = []; let sum = 0;
    for (let i = -r; i <= r; i++) { const w = Math.exp(-i * i / (2 * s * s)); k.push(w); sum += w; }
    let a = src, b;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      b = new Float32Array(HW * HH);
      for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) {
        let v = 0;
        for (let q = -r; q <= r; q++) { const ii = Math.max(0, Math.min(HW - 1, i + dx * q)), jj = Math.max(0, Math.min(HH - 1, j + dy * q)); v += a[jj * HW + ii] * k[q + r]; }
        b[j * HW + i] = v / sum;
      }
      a = b;
    }
    return a;
  };
  const soft = blur(hm, 4), mid = blur(hm, 1);
  let mn = 1e9, mx = -1e9;
  for (let j = 1; j < HH - 1; j++) for (let i = 1; i < HW - 1; i++) {
    const k = j * HW + i, sl = Math.hypot(soft[k + 1] - soft[k - 1], soft[k + HW] - soft[k - HW]) / (2 * HS);
    const t = Math.max(0, Math.min(1, (sl - .06) / .1)); hm[k] = soft[k] * (1 - t) + mid[k] * t;
    mn = Math.min(mn, hm[k]); mx = Math.max(mx, hm[k]);
  }
  for (let j = 0; j < HH; j++) { hm[j * HW] = hm[j * HW + 1]; hm[j * HW + HW - 1] = hm[j * HW + HW - 2]; }
  for (let i = 0; i < HW; i++) { hm[i] = hm[HW + i]; hm[(HH - 1) * HW + i] = hm[(HH - 2) * HW + i]; }
  log('height', HW, HH, mn.toFixed(0), mx.toFixed(0));
}
const BASE = 500;

// ---------- satellite colour ----------
const s2at = (x, z) => { const i = Math.max(0, Math.min(s2.W - 1, Math.round(s2.px(x)))), j = Math.max(0, Math.min(s2.H - 1, Math.round(s2.py(z)))), k = (j * s2.W + i) * 3; return [s2.buf[k], s2.buf[k + 1], s2.buf[k + 2]]; };
{
  const TW = 3072, TH = Math.round(TW * (HH - 1) / (HW - 1)), b = Buffer.alloc(TW * TH * 3);
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const c = s2at(HX0 + (i + .5) / TW * (HW - 1) * HS, HZ0 + (j + .5) / TH * (HH - 1) * HS); b.set(c, (j * TW + i) * 3); }
  await sharp(b, { raw: { width: TW, height: TH, channels: 3 } }).jpeg({ quality: 82 }).toFile(path.join(OUT, 's2.jpg'));
  log('satellite', TW, TH);
}

// ---------- landcover raster, 4 m ----------
const LS = 4, LW = (WX1 - WX0) / LS, LH = (WZ1 - WZ0) / LS;
const lc = new Uint8Array(LW * LH), lu = new Uint8Array(LW * LH);
// 0 earth 1 grass 2 forest 3 water 4 pitch 5 cemetery 6 paved 7 farmland 8 sand 9 nullah 10 park lawn
function fill(rings, arr, v) {
  let y0 = 1e9, y1 = -1e9;
  for (const r of rings) for (let i = 1; i < r.length; i += 2) { y0 = Math.min(y0, r[i]); y1 = Math.max(y1, r[i]); }
  const j0 = Math.max(0, Math.floor((y0 - WZ0) / LS)), j1 = Math.min(LH - 1, Math.floor((y1 - WZ0) / LS));
  for (let j = j0; j <= j1; j++) {
    const y = WZ0 + (j + .5) * LS, xs = [];
    for (const r of rings) for (let i = 0, n = r.length; i < n; i += 2) {
      const ax = r[i], ay = r[i + 1], bx = r[(i + 2) % n], by = r[(i + 3) % n];
      if ((ay > y) !== (by > y)) xs.push(ax + (y - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil((xs[k] - WX0) / LS - .5)), b = Math.min(LW - 1, Math.floor((xs[k + 1] - WX0) / LS - .5));
      for (let i = a; i <= b; i++) arr[j * LW + i] = v;
    }
  }
}
const ring = g => { const r = []; for (const p of g) if (p) r.push(X(p.lon), Z(p.lat)); if (r.length > 4 && r[0] === r[r.length - 2] && r[1] === r[r.length - 1]) r.length -= 2; return r; };
function relRings(rel, role) {
  const segs = rel.members.filter(m => m.geometry && (role === 'outer' ? m.role !== 'inner' : m.role === 'inner')).map(m => m.geometry.filter(Boolean).map(p => [p.lon, p.lat])), out = [];
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (segs.length) {
    let c = segs.pop(), grown = true;
    while (grown && !eq(c[0], c[c.length - 1])) {
      grown = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], e = c[c.length - 1];
        if (eq(s[0], e)) c = c.concat(s.slice(1)); else if (eq(s[s.length - 1], e)) c = c.concat(s.slice().reverse().slice(1)); else continue;
        segs.splice(i, 1); grown = true; break;
      }
    }
    if (c.length > 3) out.push(c.flatMap(p => [X(p[0]), Z(p[1])]));
  }
  return out;
}
for (let j = 0; j < LH; j++) for (let i = 0; i < LW; i++) {
  const [r, g, b] = s2at(WX0 + i * LS, WZ0 + j * LS);
  lc[j * LW + i] = g > r * 1.06 ? 1 : 0;
}
const areas = load('areas');
{
  const A = { forest: 2, wood: 2, scrub: 2, orchard: 2, water: 3, reservoir: 3, basin: 3, swimming_pool: 3, pitch: 4, cemetery: 5, grave_yard: 5, parking: 6, apron: 6, farmland: 7, farmyard: 7, sand: 8, wetland: 8, grass: 1, grassland: 1, meadow: 1, village_green: 1, park: 10, garden: 10, golf_course: 10, recreation_ground: 10, playground: 10, fuel: 6 };
  const U = { commercial: 1, retail: 2, industrial: 3, military: 4, residential: 5 };
  const pr = [7, 1, 2, 10, 5, 8, 6, 4, 3], todo = [];
  for (const e of areas) {
    const t = e.tags, k = A[t.natural] ?? A[t.leisure] ?? A[t.landuse] ?? A[t.amenity] ?? A[t.aeroway], u = U[t.landuse];
    if (k == null && !u) continue;
    if (e.type === 'way' && e.geometry.length < 4) continue;
    const rings = e.type === 'way' ? [ring(e.geometry)] : [...relRings(e, 'outer'), ...relRings(e, 'inner')];
    if (!rings.length) continue;
    if (u) fill(rings, lu, u);
    if (k != null) todo.push([pr.indexOf(k), rings, k]);
  }
  todo.sort((a, b) => a[0] - b[0]).forEach(t => fill(t[1], lc, t[2]));
  for (const e of areas) if (e.type === 'way' && /stream|river|drain/.test(e.tags.waterway || '') && !e.tags.tunnel) {
    const w = e.tags.waterway === 'river' ? 9 : e.tags.waterway === 'stream' ? 4 : 2, g = ring(e.geometry);
    for (let i = 0; i + 3 < g.length; i += 2) {
      const dx = g[i + 2] - g[i], dz = g[i + 3] - g[i + 1], L = Math.hypot(dx, dz), n = Math.ceil(L / 2);
      for (let k = 0; k <= n; k++) for (let o = -w; o <= w; o += 2) {
        const x = g[i] + dx * k / n - dz / L * o, z = g[i + 1] + dz * k / n + dx / L * o, a = Math.floor((x - WX0) / LS), b = Math.floor((z - WZ0) / LS);
        if (a >= 0 && b >= 0 && a < LW && b < LH && lc[b * LW + a] !== 3) lc[b * LW + a] = 9;
      }
    }
  }
  log('landcover');
}
const at4 = (arr, x, z) => { const i = Math.floor((x - WX0) / LS), j = Math.floor((z - WZ0) / LS); return i < 0 || j < 0 || i >= LW || j >= LH ? 0 : arr[j * LW + i]; };

// ---------- roads -> graph ----------
const CLS = { motorway: 0, trunk: 0, primary: 1, secondary: 2, tertiary: 3, residential: 4, unclassified: 4, road: 4, service: 5, living_street: 6, footway: 7, path: 7, pedestrian: 7, cycleway: 6, corridor: 7, steps: 8, track: 9, busway: 10, bus_guideway: 10 };
const names = [''], nameIx = new Map([['', 0]]);
const nameId = s => { if (!s) return 0; let i = nameIx.get(s); if (i == null) { i = names.length; names.push(s); nameIx.set(s, i); } return i; };
const roads = load('roads'), use = new Map(), ways = [];
let fake = -1;
for (const e of roads) {
  const t = e.tags; let k = t.highway, link = 0;
  if (k.endsWith('_link')) { k = k.slice(0, -5); link = 1; }
  let c = CLS[k]; if (c == null || t.area === 'yes' && c === 7 && e.geometry.length > 8) continue;
  if (t.service === 'alley') c = 6;
  let one = t.oneway === 'yes' || t.oneway === '1' || t.junction === 'roundabout' || k === 'motorway' || link && t.oneway !== 'no' ? 1 : 0;
  let ids = e.nodes.slice(), g = e.geometry.map(p => [X(p.lon), Z(p.lat)]);
  if (t.oneway === '-1') { one = 1; ids.reverse(); g.reverse(); }
  if (c >= 6 && c !== 10) one = 0;
  const lanes = parseInt(t.lanes) || 0;
  let w = c === 0 ? (link ? 6 : one ? 11 : 15) : c === 1 ? (link ? 5.5 : one ? 9.5 : 13) : c === 2 ? (link ? 5 : one ? 7.6 : 10.5) : c === 3 ? (one ? 7 : 8.6) : c === 4 ? 6.2 : c === 5 ? (t.service === 'driveway' ? 3.4 : 5) : c === 6 ? 3 : c === 7 ? (k === 'pedestrian' ? 4 : 1.9) : c === 8 ? 2.2 : c === 9 ? 3.2 : one ? 3.8 : 7.4;
  if (lanes && c <= 4) w = Math.max(w * .75, Math.min(22, lanes * 3.4 + .8));
  // densify
  const P = [], I = [];
  for (let i = 0; i < g.length; i++) {
    if (i) { const a = g[i - 1], b = g[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / (c <= 5 || c === 10 ? 30 : 60)); for (let q = 1; q < n; q++) { P.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]); I.push(fake--); } }
    P.push(g[i]); I.push(ids[i]);
  }
  const bridge = t.bridge && t.bridge !== 'no' ? Math.max(1, parseInt(t.layer) || 1) : 0;
  const w0 = { c, w, one, link, bridge, tunnel: t.tunnel && t.tunnel !== 'no' ? 1 : 0, layer: parseInt(t.layer) || 0, name: nameId(t['name:en'] || t.name || t.ref), P, I };
  ways.push(w0);
  I.forEach((id, i) => use.set(id, (use.get(id) || 0) + (i === 0 || i === I.length - 1 ? 2 : 1)));
}
log('ways', ways.length);

// ---------- segment grid ----------
class Grid {
  constructor(s) { this.s = s; this.m = new Map(); }
  key(i, j) { return (i + 5000) * 20000 + j + 5000; }
  add(x0, z0, x1, z1, v) { const s = this.s; for (let i = Math.floor(Math.min(x0, x1) / s); i <= Math.floor(Math.max(x0, x1) / s); i++) for (let j = Math.floor(Math.min(z0, z1) / s); j <= Math.floor(Math.max(z0, z1) / s); j++) { const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(v); } }
  *near(x, z, r) { const s = this.s; for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) { const a = this.m.get(this.key(i, j)); if (a) yield* a; } }
}
const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; let t = l ? ((px - ax) * dx + (pz - az) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
const cross = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], q = r[0] * s[1] - r[1] * s[0]; if (Math.abs(q) < 1e-9) return false; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / q, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / q; return t > 0 && t < 1 && u > 0 && u < 1; };
const rails = load('rail').filter(e => e.type === 'way' && e.tags.railway === 'rail' && e.geometry).map(e => e.geometry.map(p => [X(p.lon), Z(p.lat)]));

// ---------- bridge heights ----------
const off = new Map();
{
  const g = new Grid(60);
  ways.forEach((w, wi) => { for (let i = 0; i + 1 < w.P.length; i++) g.add(...w.P[i], ...w.P[i + 1], [wi, i]); });
  rails.forEach((r, ri) => { for (let i = 0; i + 1 < r.length; i++) g.add(...r[i], ...r[i + 1], [-1 - ri, i]); });
  const src = [], anchors = []; let el = 0;
  // bridges mapped as several ways: share the "crosses something" flag through touching bridge ends
  const hit = new Uint8Array(ways.length);
  ways.forEach((w, wi) => {
    if (!w.bridge) return;
    for (let i = 0; i + 1 < w.P.length; i++) {
      const a = w.P[i], b = w.P[i + 1];
      for (const [o, k] of g.near((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 + 1)) {
        if (o === wi) continue;
        if (o < 0) { const r = rails[-1 - o]; if (cross(a, b, r[k], r[k + 1])) hit[wi] = 1; continue; }
        const v = ways[o]; if (v.bridge >= w.bridge) continue;
        if (cross(a, b, v.P[k], v.P[k + 1])) { hit[wi] = 1; if (!v.bridge) anchors.push(v.I[k], v.I[k + 1]); }
      }
    }
  });
  const ends = new Map();
  ways.forEach((w, wi) => { if (w.bridge) for (const id of w.I) { let a = ends.get(id); if (!a) ends.set(id, a = []); a.push(wi); } });
  const st = [...hit.keys()].filter(i => hit[i]);
  while (st.length) { const w = ways[st.pop()]; for (const id of w.I) for (const o of ends.get(id)) if (!hit[o]) { hit[o] = 1; st.push(o); } }
  const adj = new Map(), link = (a, b, d, s) => { let l = adj.get(a); if (!l) adj.set(a, l = []); l.push([b, d, s]); };
  ways.forEach(w => { const s = w.c === 8 ? .55 : w.c === 7 ? .2 : w.c <= 1 ? .055 : .075; for (let i = 0; i + 1 < w.P.length; i++) { const d = Math.hypot(w.P[i][0] - w.P[i + 1][0], w.P[i][1] - w.P[i + 1][1]); link(w.I[i], w.I[i + 1], d, s); link(w.I[i + 1], w.I[i], d, s); } });
  const deck = new Map();
  ways.forEach((w, wi) => { if (hit[wi]) { el++; w.elev = 1; for (const id of w.I) { const h = 6.2 * w.bridge; if (!(deck.get(id) >= h)) deck.set(id, h); } } });
  // height above ground falls off along connected roads
  const run = (init, stepF, better) => {
    const val = new Map(init); let q = [...val.keys()];
    while (q.length) { const nx = new Set(); for (const id of q) { const v = val.get(id); for (const [b, d, s] of adj.get(id) || []) { const n = stepF(v, d, s); if (n == null) continue; const o = val.get(b); if (o == null || better(n, o)) { val.set(b, n); nx.add(b); } } } q = [...nx]; }
    return val;
  };
  const up = run(deck, (v, d, s) => v - d * s > .05 ? v - d * s : null, (n, o) => n > o + 1e-3);
  const cap = run(new Map(anchors.filter(a => !deck.has(a)).map(a => [a, 0])), (v, d, s) => v + d * Math.max(.1, s) < 13 ? v + d * Math.max(.1, s) : null, (n, o) => n < o - 1e-3);
  for (const [id, v] of up) { const h = deck.has(id) ? v : Math.min(v, cap.get(id) ?? 99); if (h > .05) off.set(id, h); }
  log('elevated bridges', el, 'raised points', off.size);
}

// ---------- edges ----------
const nodeIx = new Map(), nodes = [], edges = [];
const nodeOf = (id, p) => { let i = nodeIx.get(id); if (i == null) { i = nodes.length; nodeIx.set(id, i); nodes.push([p[0], p[1], 0]); } return i; };
for (const w of ways) {
  let s = 0, L = 0;
  for (let i = 1; i < w.P.length; i++) {
    L += Math.hypot(w.P[i][0] - w.P[i - 1][0], w.P[i][1] - w.P[i - 1][1]);
    if (i === w.P.length - 1 || use.get(w.I[i]) > 1 || L > 260) {
      const P = w.P.slice(s, i + 1);
      if (P.some(p => inside(p[0], p[1])) && L > .5) edges.push({ a: nodeOf(w.I[s], P[0]), b: nodeOf(w.I[i], P[P.length - 1]), c: w.c, w: w.w, one: w.one, link: w.link, br: w.elev ? 2 : w.bridge ? 1 : 0, tun: w.tunnel, name: w.name, P, O: w.I.slice(s, i + 1).map(id => off.get(id) || 0), L });
      s = i; L = 0;
    }
  }
}
log('nodes', nodes.length, 'edges', edges.length);
const eg = new Grid(40);
edges.forEach((e, ei) => { for (let i = 0; i + 1 < e.P.length; i++) eg.add(...e.P[i], ...e.P[i + 1], [ei, i]); });

// verges along Islamabad roads are grass
for (const e of edges) { if (e.c > 4 || e.P[0][1] > Z(33.665)) continue; const r = e.c <= 3 ? 22 : 7; for (let i = 0; i + 1 < e.P.length; i++) { const [a, b] = [e.P[i], e.P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let s = 0; s < L; s += 4) for (let o = -r; o <= r; o += 4) { const x = a[0] + (b[0] - a[0]) * s / L + (b[1] - a[1]) / L * o, z = a[1] + (b[1] - a[1]) * s / L - (b[0] - a[0]) / L * o, p = Math.floor((x - WX0) / LS), q = Math.floor((z - WZ0) / LS); if (p >= 0 && q >= 0 && p < LW && q < LH && lc[q * LW + p] === 0) lc[q * LW + p] = 1; } } }
// ---------- buildings ----------
const RAJA = [X(73.0563), Z(33.6123)];
const LM = JSON.parse(fs.readFileSync(path.join(HERE, 'landmarks.json'), 'utf8')).map(l => ({ ...l, x: X(l.lon), z: Z(l.lat) }));
const poly = p => { let a = 0, x = 0, z = 0; const n = p.length; for (let i = 0; i < n; i += 2) { const c = p[i] * p[(i + 3) % n] - p[(i + 2) % n] * p[i + 1]; a += c; x += p[i]; z += p[i + 1]; } return { a: a / 2, x: x / (n / 2), z: z / (n / 2) }; };
const pip = (p, x, z) => { let c = false; const n = p.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
function simplify(p, tol) {
  for (let again = true; again && p.length > 8;) {
    again = false; let best = tol, bi = -1; const n = p.length;
    for (let i = 0; i < n; i += 2) { const d = segD(p[i], p[i + 1], p[(i - 2 + n) % n], p[(i - 1 + n) % n], p[(i + 2) % n], p[(i + 3) % n]); if (d < best) { best = d; bi = i; } }
    if (bi >= 0) { p.splice(bi, 2); again = true; }
  }
  return p;
}
let blds = [];
const addB = (p, tags) => { p = simplify(p.slice(), tags ? .5 : .7); if (p.length > 80) p = simplify(p, 2.5); const g = poly(p); if (p.length < 6 || Math.abs(g.a) < 16) return; if (g.a < 0) { const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); p = q; } if (!inside(g.x, g.z)) return; blds.push({ p, x: g.x, z: g.z, a: Math.abs(g.a), t: tags }); };
for (const e of load('buildings')) {
  if (/^(no|roof|construction|carport)$/.test(e.tags.building)) continue;
  if (e.type === 'way') addB(ring(e.geometry), e.tags); else for (const r of relRings(e, 'outer')) addB(r, e.tags);
}
const nOsm = blds.length;
{
  const og = new Grid(40); blds.forEach(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.p.length; i += 2) { x0 = Math.min(x0, b.p[i]); x1 = Math.max(x1, b.p[i]); z0 = Math.min(z0, b.p[i + 1]); z1 = Math.max(z1, b.p[i + 1]); } og.add(x0, z0, x1, z1, b); });
  for (const f of fs.readdirSync(RAW).filter(f => f.startsWith('msf-'))) for (const g of JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'))) {
    const p = []; for (let i = 0; i < g.length; i += 2) p.push(X(g[i] / 1e7), Z(g[i + 1] / 1e7));
    const c = poly(p); let dup = false;
    for (const b of og.near(c.x, c.z, 20)) if (pip(b.p, c.x, c.z) || pip(p, b.x, b.z)) { dup = true; break; }
    if (!dup) for (let i = 0; i < p.length && !dup; i += 2) for (const b of og.near(p[i], p[i + 1], 1)) if (pip(b.p, p[i], p[i + 1])) { dup = true; break; }
    if (!dup) addB(p, null);
  }
}
log('buildings osm', nOsm, 'all', blds.length);
blds = blds.filter(b => !LM.some(l => l.r && Math.hypot(b.x - l.x, b.z - l.z) < l.r));

// real street width between the buildings on either side
const bg = new Grid(24);
const putB = b => { for (let i = 0, n = b.p.length; i < n; i += 2) bg.add(b.p[i], b.p[i + 1], b.p[(i + 2) % n], b.p[(i + 3) % n], [b, i]); };
blds.forEach(putB);
const wallD = (x, z, r) => { let d = r; for (const [b, i] of bg.near(x, z, r)) { const p = b.p, n = p.length; d = Math.min(d, segD(x, z, p[i], p[i + 1], p[(i + 2) % n], p[(i + 3) % n])); } return d; };
let narrowed = 0, bikeOnly = 0, walkOnly = 0;
for (const e of edges) {
  e.acc = e.c <= 5 || e.c === 9 ? 2 : e.c === 6 ? 1 : e.c === 10 ? 3 : 0;
  if (e.c < 4 || e.c > 6 || e.br) continue;
  const ds = [];
  for (let i = 0; i + 1 < e.P.length; i++) { const [a, b] = [e.P[i], e.P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 5)); for (let k = 0; k < n; k++) ds.push(wallD(a[0] + (b[0] - a[0]) * (k + .5) / n, a[1] + (b[1] - a[1]) * (k + .5) / n, 6)); }
  ds.sort((a, b) => a - b);
  const q = ds[Math.floor(ds.length * .25)] * 2 - .3;
  if (q < e.w) { e.w = Math.max(1.6, q); narrowed++; }
  if (e.acc === 2 && e.w < 3.1) { const old = Math.hypot(e.P[0][0] - RAJA[0], e.P[0][1] - RAJA[1]) < 4500; if (old || e.w < 2.2) { e.acc = 1; e.c = 6; } else e.w = 3.3; }
  if (e.acc === 1 && e.w < 1.9) { e.acc = 0; e.c = 7; }
  if (e.acc === 1) bikeOnly++; if (e.acc === 0) walkOnly++;
}
log('narrowed', narrowed, 'bike-only', bikeOnly, 'walk-only galis', walkOnly);

// push buildings off the carriageway, drop those that sit on it
let pushed = 0, dropped = 0, cut = 0;
// a block that a lane runs through is cut in two along the lane
const half = (p, ax, az, nx, nz, need) => { const o = [], n = p.length, d = i => (p[i] - ax) * nx + (p[i + 1] - az) * nz - need; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, a = d(i), b = d(j); if (a >= 0) o.push(p[i], p[i + 1]); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); o.push(p[i] + (p[j] - p[i]) * t, p[i + 1] + (p[j + 1] - p[i + 1]) * t); } } return o; };
const nearestRoad = (x, z, r, f) => { let best = null, bd = r; for (const [ei, i] of eg.near(x, z, r)) { const e = edges[ei]; if (f && !f(e)) continue; const a = e.P[i], b = e.P[i + 1], d = segD(x, z, a[0], a[1], b[0], b[1]) - e.w / 2; if (d < bd) { bd = d; best = [e, i, d]; } } return best; };
const kept = [], queue = blds.slice();
const settle = b => {
  const R = Math.sqrt(b.a) * 1.2 + 16;
  for (let it = 0; it < 4; it++) {
    let worst = 0, px = 0, pz = 0, W = null;
    for (const [ei, i] of eg.near(b.x, b.z, R)) {
      const e = edges[ei]; if (e.c === 9 || e.br) continue;
      const A = e.P[i], B = e.P[i + 1], need = e.w / 2 + (e.c <= 3 ? 1.6 : e.c === 7 || e.c === 8 ? .05 : .15), n = b.p.length;
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L, side = (b.x - A[0]) * nx + (b.z - A[1]) * nz >= 0 ? 1 : -1;
      const tx = (B[0] - A[0]) / L, tz = (B[1] - A[1]) / L;
      // depth of the footprint into the road strip
      for (let k = 0; k < n; k += 2) for (let s = 0; s < 1; s += .25) {
        const x = b.p[k] + (b.p[(k + 2) % n] - b.p[k]) * s, z = b.p[k + 1] + (b.p[(k + 3) % n] - b.p[k + 1]) * s, u = (x - A[0]) * tx + (z - A[1]) * tz;
        if (u < -.3 || u > L + .3) continue;
        const d = need - ((x - A[0]) * nx + (z - A[1]) * nz) * side;
        if (d > worst) { worst = d; px = nx * side; pz = nz * side; W = [e, A, nx, nz, need]; }
      }
    }
    if (worst < .05) return true;
    if (worst > (b.t ? 5 : 3.5) || it === 3) { const [e, A, nx, nz, need] = W; if (b.a > 2500 && worst < 9 && e.c < 6) return true;
      if (e.c >= 4 && b.a > 45 && (b.cuts || 0) < 7) { cut++; for (const s of [1, -1]) { const p = simplify(half(b.p, A[0], A[1], nx * s, nz * s, need + .03), .3), g = p.length >= 6 ? poly(p) : null; if (g && Math.abs(g.a) > 14) queue.push({ p, x: g.x, z: g.z, a: Math.abs(g.a), t: b.t, cuts: (b.cuts || 0) + 1 }); } return false; }
      dropped++; return false; }
    pushed++; for (let k = 0; k < b.p.length; k += 2) { b.p[k] += px * worst; b.p[k + 1] += pz * worst; } b.x += px * worst; b.z += pz * worst;
  }
  return true;
};
for (let i = 0; i < queue.length; i++) if (settle(queue[i])) kept.push(queue[i]);
blds = kept;
log('kept', blds.length, 'pushed', pushed, 'cut', cut, 'dropped', dropped);

// classify
const jin = [[X(73.0480), Z(33.7065)], [X(73.0920), Z(33.7290)]];
const stats = {};
for (const b of blds) {
  const t = b.t || {}, k = t.building, u = at4(lu, b.x, b.z), dR = Math.hypot(b.x - RAJA[0], b.z - RAJA[1]);
  const nr = nearestRoad(b.x, b.z, 45, e => e.c <= 6), big = nr && nr[0].c <= 3;
  const blue = segD(b.x, b.z, ...jin[0], ...jin[1]) < 210;
  let T = 0, f = 2; const r = rnd();
  if (/mosque/.test(k) || t.religion === 'muslim' && t.amenity === 'place_of_worship') { T = 5; f = 2; }
  else if (/school|university|college|hospital|government|public|train_station|civic/.test(k + (t.amenity || ''))) { T = 6; f = b.a > 600 ? 3 : 2; }
  else if (u === 3 || /industrial|warehouse|hangar/.test(k)) { T = 7; f = b.a > 300 ? 2 : 1; }
  else if (blue && b.a > 250) { T = 2; f = 5 + Math.floor(r * 8); }
  else if (/apartments/.test(k)) { T = 1; f = b.a > 350 ? 6 : 4; }
  else if (/office/.test(k)) { T = 2; f = 5; }
  else if (u === 1 || u === 2 || /commercial|retail/.test(k)) { T = 3; f = b.a > 700 ? 3 + Math.floor(r * 3) : 2 + Math.floor(r * 3); }
  else if (b.a < 32) { T = 8; f = 1; }
  else if (big && (b.z > Z(33.665) || dR < 5000) && nr[2] < 16 && r < .93) { T = 3; f = 2 + Math.floor(rnd() * 3); }
  else if (dR < 1900) { T = nr && nr[2] < 9 && r < (nr[0].c <= 4 ? .8 : .42) ? 3 : 4; f = 2 + Math.floor(rnd() * 3); }
  else if (b.a > 1400) { T = 6; f = 2 + Math.floor(r * 2); }
  else if (b.a > 520 && r < .3) { T = 1; f = 4; }
  else { T = 0; f = b.a < 60 ? 1 + (r < .5 ? 1 : 0) : 2 + (r < .22 ? 1 : 0); }
  const lv = parseFloat(t['building:levels']); if (lv > 0) { f = Math.min(40, Math.round(lv)); if (f >= 8 && T === 0) T = 2; }
  let h = parseFloat(t.height); if (h > 2 && !lv) f = Math.max(1, Math.round(h / 3.3));
  b.T = T; b.f = f; stats[T] = (stats[T] || 0) + 1;
  // front edge
  b.fr = 0; b.df = 99; b.mk = 0;
  const P = b.p, n = P.length; let bs = 1e9;
  for (let i = 0; i < n; i += 2) {
    const ax = P[i], az = P[i + 1], bx = P[(i + 2) % n], bz = P[(i + 3) % n], L = Math.hypot(bx - ax, bz - az); if (L < 2.5) continue;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = (bz - az) / L, nz = -(bx - ax) / L;
    const q = nearestRoad(mx + nx * 2, mz + nz * 2, 30, e => e.c <= 7 && e.c !== 5); if (!q) continue;
    const e = q[0], A = e.P[q[1]], B = e.P[q[1] + 1], el = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, par = Math.abs(((bx - ax) * (B[0] - A[0]) + (bz - az) * (B[1] - A[1])) / (L * el));
    if (i < 40 && q[2] < 9 && par > .6) b.mk |= 1 << (i / 2);
    const sc = q[2] + (1 - par) * 12 - Math.min(L, 12) * .2 + e.c * .3; if (sc < bs) { bs = sc; b.fr = i / 2; b.df = Math.max(0, Math.min(25, q[2] + 2)); }
  }
}
log('types', JSON.stringify(stats));

// ---------- chunks ----------
const chunks = new Map();
const chunk = (x, z) => { const k = Math.floor(x / CH) + '_' + Math.floor(z / CH); let c = chunks.get(k); if (!c) chunks.set(k, c = { b: [], t: [], s: [], m: [] }); return c; };
const D = (v, o) => Math.round((v - o) * 10);
for (const b of blds) { const c = chunk(b.x, b.z), ox = Math.floor(b.x / CH) * CH, oz = Math.floor(b.z / CH) * CH; c.b.push(b.T, b.f, b.fr, Math.round(b.df * 10), b.mk, b.p.length / 2); for (let i = 0; i < b.p.length; i += 2) c.b.push(D(b.p[i], ox), D(b.p[i + 1], oz)); }
// trees where the satellite sees vegetation
const bgrid = new Grid(24); blds.forEach(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.p.length; i += 2) { x0 = Math.min(x0, b.p[i]); x1 = Math.max(x1, b.p[i]); z0 = Math.min(z0, b.p[i + 1]); z1 = Math.max(z1, b.p[i + 1]); } bgrid.add(x0, z0, x1, z1, b); });
const freeAt = (x, z, r) => { const q = nearestRoad(x, z, r); if (q) return false; for (const b of bgrid.near(x, z, 1)) if (pip(b.p, x, z)) return false; return true; };
let nt = 0;
for (let z = WZ0 + 4; z < WZ1; z += 9) for (let x = WX0 + 4; x < WX1; x += 9) {
  const px = x + (rnd() - .5) * 8, pz = z + (rnd() - .5) * 8, c = at4(lc, px, pz); if (c === 3 || c === 4 || c === 6 || c === 9 || c === 8) continue;
  const [r, g, b] = s2at(px, pz), green = (g - r) / (r + g + b + 1), dark = 1 - (r + g + b) / 330;
  let d = Math.max(0, green * 9) * Math.max(0, dark + .15) * 1.1; if (c === 2) d = Math.max(d, .42); if (c === 10) d = Math.max(d, .16); if (c === 7) d *= .2; if (c !== 7 && pz < Z(33.665)) d = d * 1.5 + .02;
  if (rnd() > Math.min(.62, d)) continue;
  if (!freeAt(px, pz, 2.2)) continue;
  const ch = chunk(px, pz); if (ch.t.length > 5400) continue;
  const hi = pz < Z(33.725) ? 1 : 0; ch.t.push(D(px, Math.floor(px / CH) * CH), D(pz, Math.floor(pz / CH) * CH), hi && rnd() < .55 ? 1 : rnd() < .1 ? 2 : 0); nt++;
}
// Islamabad's green belts: rows of trees along the sector roads
for (const e of edges) { if (e.c > 4 || e.br || e.P[0][1] > Z(33.665)) continue; let acc = 0, nx = 6; for (let i = 0; i + 1 < e.P.length; i++) { const [a, b] = [e.P[i], e.P[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; while (nx < acc + L) { const t = (nx - acc) / L; nx += e.c <= 3 ? 11 : 15; for (const s of [-1, 1]) for (const extra of e.c <= 3 ? [0, 8] : [0]) { if (rnd() < .42 || e.O[i] > .3) continue; const o = s * (e.w / 2 + 3.6 + extra + rnd() * 2), x = a[0] + (b[0] - a[0]) * t + (b[1] - a[1]) / L * o, z = a[1] + (b[1] - a[1]) * t - (b[0] - a[0]) / L * o; if (!inside(x, z) || at4(lc, x, z) === 3 || !freeAt(x, z, 2.4)) continue; const ch = chunk(x, z); ch.t.push(D(x, Math.floor(x / CH) * CH), D(z, Math.floor(z / CH) * CH), rnd() < .22 ? 2 : rnd() < .12 ? 1 : 0); nt++; } } acc += L; } }
log('trees', nt);
// signboards on real shop fronts + street furniture
const pois = load('pois'); let ns = 0; const places = [], poiOut = [];
const all = [...pois, ...areas.filter(a => a.type === 'way' && /fuel/.test(a.tags.amenity || '')).map(a => ({ ...a, lat: (a.bounds.minlat + a.bounds.maxlat) / 2, lon: (a.bounds.minlon + a.bounds.maxlon) / 2 }))];
const fuels = [];
for (const p of all) {
  const t = p.tags, x = X(p.lon), z = Z(p.lat); if (!inside(x, z)) continue; const c = chunk(x, z), nm = t['name:en'] || t.name;
  if (t.highway === 'traffic_signals') { let q = nodeIx.get(p.id); if (q != null) nodes[q][2] = 1; continue; }
  if (t.place) { if (nm && /suburb|neighbourhood|village|locality|quarter|town|hamlet/.test(t.place)) places.push([nm, Math.round(x), Math.round(z), t.place === 'suburb' || t.place === 'town' ? 1 : 0]); continue; }
  if (t.highway === 'bus_stop') { c.m.push(1, Math.round(x * 10), Math.round(z * 10), 0); continue; }
  if (t.natural) continue;
  if (t.amenity === 'fuel') {
    if (fuels.some(f => Math.hypot(f[0] - x, f[1] - z) < 60)) continue;
    const q = nearestRoad(x, z, 60, e => e.c <= 4); if (!q) continue; const A = q[0].P[q[1]], B = q[0].P[q[1] + 1], an = Math.atan2(B[1] - A[1], B[0] - A[0]);
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; let nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L; const sd = (x - A[0]) * nx + (z - A[1]) * nz >= 0 ? 1 : -1, sh = Math.max(0, 11 - q[2]); nx *= sd; nz *= sd;
    const fx = x + nx * sh, fz = z + nz * sh, r2 = nearestRoad(fx, fz, 8, e => e.c <= 4); if (r2 && r2[2] < 7) continue;
    fuels.push([fx, fz, Math.atan2(-nz, -nx), nm || 'Petrol']); continue;
  }
  if (!nm || nm.length > 42) continue;
  let best = null, bd = 28;
  for (const [b, i] of bg.near(x, z, 26)) {
    const P = b.p, n = P.length, ax = P[i], az = P[i + 1], bx = P[(i + 2) % n], bz = P[(i + 3) % n], L = Math.hypot(bx - ax, bz - az); if (L < 3 || b.T == null) continue;
    const d = segD(x, z, ax, az, bx, bz) + (b.fr === i / 2 ? -5 : 5); if (d < bd) { bd = d; best = [b, i, L]; }
  }
  const cat = t.amenity === 'bank' || t.amenity === 'atm' ? 1 : /restaurant|fast_food|cafe/.test(t.amenity) ? 2 : /pharmacy|hospital|clinic|doctors/.test(t.amenity) ? 3 : /school|college|university/.test(t.amenity) || t.office === 'educational_institution' ? 4 : t.amenity === 'place_of_worship' ? 5 : t.shop ? 6 : t.tourism ? 7 : 0;
  if (cat) poiOut.push([nm, Math.round(x), Math.round(z), cat]);
  if (!best) continue;
  const [b, i, L] = best, P = b.p, n = P.length, ax = P[i], az = P[i + 1], bx = P[(i + 2) % n], bz = P[(i + 3) % n]; let u = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L * L);
  const w = Math.min(L * .9, 7); u = Math.max(w / 2 / L, Math.min(1 - w / 2 / L, u)); b.used ??= []; if (b.used.some(q => q[0] === i && Math.abs(q[1] - u) * L < w)) continue; b.used.push([i, u]);
  const nx = (bz - az) / L, nz = -(bx - ax) / L; c.s.push([Math.round((ax + (bx - ax) * u + nx * .25) * 10), Math.round((az + (bz - az) * u + nz * .25) * 10), Math.round(Math.atan2(nx, nz) * 1000), Math.round(w * 10), b.T === 3 ? 0 : 1, cat, nm]); ns++;
}
for (const f of fuels) { let clash = false; for (const b of bgrid.near(f[0], f[1], 6)) if (Math.hypot(b.x - f[0], b.z - f[1]) < 9) clash = true; if (!clash) chunk(f[0], f[1]).m.push(2, Math.round(f[0] * 10), Math.round(f[1] * 10), Math.round(f[2] * 1000)); }
for (const r of rails) for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i], r[i + 1]]; if (inside(...a)) (chunk((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).r ??= []).push(...a.map(v => Math.round(v * 10)), ...b.map(v => Math.round(v * 10))); }
log('signs', ns, 'fuel', fuels.length, 'places', places.length);

// main road network (car reachable)
const nadj = nodes.map(() => []); edges.forEach((e, i) => { if (e.acc === 2) { nadj[e.a].push(i); nadj[e.b].push(i); } });
const comp = new Int32Array(nodes.length).fill(-1); let bestC = -1, bestN = 0;
for (let s = 0; s < nodes.length; s++) if (comp[s] < 0 && nadj[s].length) { const st = [s]; comp[s] = s; let n = 0; while (st.length) { const v = st.pop(); n++; for (const ei of nadj[v]) for (const o of [edges[ei].a, edges[ei].b]) if (comp[o] < 0) { comp[o] = s; st.push(o); } } if (n > bestN) { bestN = n; bestC = s; } }
log('main network nodes', bestN);

// ---------- write ----------
const np = edges.reduce((s, e) => s + e.P.length, 0), ne = edges.length, nn = nodes.length;
const parts = [], put = a => parts.push(Buffer.from(a.buffer));
put(Uint32Array.from([nn, ne, np]));
put(Float32Array.from(nodes.flatMap(n => [n[0], n[1]])));
put(Int32Array.from(edges.flatMap(e => [e.a, e.b])));
let ps = 0; put(Uint32Array.from([...edges.map(e => { const s = ps; ps += e.P.length; return s; }), np]));
{ const a = new Float32Array(np * 3); let i = 0; for (const e of edges) e.P.forEach((p, k) => { a[i++] = p[0]; a[i++] = p[1]; a[i++] = e.O[k]; }); put(a); }
put(Uint16Array.from([...edges.map(e => e.name), ...(ne % 2 ? [0] : [])]));
put(Uint8Array.from(edges.map(e => e.c)));
put(Uint8Array.from(edges.map(e => Math.min(255, Math.round(e.w * 10)))));
put(Uint8Array.from(edges.map(e => e.one | e.link << 1 | e.br << 2 | (comp[e.a] === bestC && e.acc === 2 ? 16 : 0) | e.tun << 5)));
put(Uint8Array.from(edges.map(e => e.acc)));
put(Uint8Array.from(nodes.map(n => n[2])));
fs.writeFileSync(path.join(OUT, 'graph.bin'), Buffer.concat(parts));
fs.writeFileSync(path.join(OUT, 'height.bin'), Buffer.from(Int16Array.from(hm, v => Math.round((v - BASE) * 20)).buffer));
const list = [];
for (let cz = CZ0; cz <= CZ1; cz++) for (let cx = CX0; cx <= CX1; cx++) {
  const k = cx + '_' + cz, c = chunks.get(k) || { b: [], t: [], s: [], m: [] }, i0 = (cx - CX0) * CH / LS, j0 = (cz - CZ0) * CH / LS, N = CH / LS, rle = []; let pv = -1, ct = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = lc[(j0 + j) * LW + i0 + i]; if (v === pv) ct++; else { if (ct) rle.push(pv, ct); pv = v; ct = 1; } }
  rle.push(pv, ct); c.l = rle; fs.writeFileSync(path.join(OUT, 'c', k + '.json'), JSON.stringify(c)); list.push(k);
}
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({ lat0: LAT0, lon0: LON0, mx: MX, mz: MZ, ch: CH, cx0: CX0, cx1: CX1, cz0: CZ0, cz1: CZ1, h: { x0: HX0, z0: HZ0, s: HS, w: HW, h: HH }, names, places, pois: poiOut, landmarks: LM.map(({ lat, lon, ...l }) => ({ ...l, x: Math.round(l.x * 10) / 10, z: Math.round(l.z * 10) / 10 })), fuels: fuels.map(f => [f[3], Math.round(f[0]), Math.round(f[1])]) }));
log('done', list.length, 'chunks', (parts.reduce((s, p) => s + p.length, 0) / 1e6).toFixed(1) + 'MB graph');
