import { ShapeUtils, Vector2 } from 'three';
import { bridgeOf, FEAT, Heights, PROP, SHOPK, LAY, parseGraph, rng, type ChunkOut, type Geo, type Graph, type Meta } from './common';

import { cleared } from './sites'; import { GROUNDS } from './ground-data'; import { cutTri, decks, Roads, trenches } from './decks'; import { kerbs } from './kerbs';
let G: Graph, H: Heights, M: Meta, eStart: Uint32Array, eItem: Uint32Array, deg: Uint8Array, nodeCar: Uint8Array, eNear: number[][];

class Buf {
  p: number[] = []; n: number[] = []; u: number[] = []; a: number[] = []; c: number[] = []; i: number[] = []; x: number[] = []; k = 0; // x: indices only drawn close by
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, a: number[], c: number[]) {
    this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.u.push(u, v); this.a.push(a[0], a[1], a[2], a[3]); this.c.push(c[0], c[1], c[2], c[3]); return this.k++;
  }
  q(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  out(): Geo { return { pos: Float32Array.from(this.p), nor: Int8Array.from(this.n), uv: Float32Array.from(this.u), a: Uint8Array.from(this.a), c: Uint8Array.from(this.c), idx: Uint32Array.from(this.i.concat(this.x)), main: this.i.length }; }
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data;
  if (m.init) {
    M = m.meta; G = parseGraph(m.graph); H = new Heights(new Int16Array(m.height), M.h);
    const nx = M.cx1 - M.cx0 + 1, nz = M.cz1 - M.cz0 + 1, ck = new Int32Array(G.ne); eStart = new Uint32Array(nx * nz + 1);
    deg = new Uint8Array(G.nn); nodeCar = new Uint8Array(G.nn);
    for (let e = 0; e < G.ne; e++) {
      const k = (G.start[e] + G.start[e + 1]) >> 1, cx = Math.floor(G.pts[k * 3] / M.ch) - M.cx0, cz = Math.floor(G.pts[k * 3 + 1] / M.ch) - M.cz0;
      ck[e] = cx < 0 || cz < 0 || cx >= nx || cz >= nz ? -1 : cz * nx + cx; if (ck[e] >= 0) eStart[ck[e] + 1]++;
      for (const n of [G.ab[e * 2], G.ab[e * 2 + 1]]) { if (G.cls[e] < 7) deg[n]++; if (G.acc[e] === 2) nodeCar[n] = 1; }
    }
    for (let i = 0; i < nx * nz; i++) eStart[i + 1] += eStart[i];
    const f = eStart.slice(); eItem = new Uint32Array(eStart[nx * nz]); for (let e = 0; e < G.ne; e++) if (ck[e] >= 0) eItem[f[ck[e]]++] = e;
    // every edge that comes within 60 m of a chunk, for the outline of the roads
    eNear = Array.from({ length: nx * nz }, () => []); for (let e = 0; e < G.ne; e++) { if (G.cls[e] > 6) continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let k = G.start[e]; k < G.start[e + 1]; k++) { const x = G.pts[k * 3], z = G.pts[k * 3 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } const f = (v: number, o: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v / M.ch) - o)); for (let j = f(z0 - 60, M.cz0, nz); j <= f(z1 + 60, M.cz0, nz); j++) for (let i = f(x0 - 60, M.cx0, nx); i <= f(x1 + 60, M.cx0, nx); i++) eNear[j * nx + i].push(e); }
    (self as any).postMessage({ ready: 1 }); return;
  }
  const r = await fetch(`${m.base}world/c/${m.key}.json`); const o = build(m.key, m.cx, m.cz, await r.json());
  const tr: ArrayBuffer[] = []; const scan = (v: any) => { for (const k in v) { const q = v[k]; if (ArrayBuffer.isView(q)) tr.push(q.buffer as ArrayBuffer); else if (q && typeof q === 'object' && !Array.isArray(q)) scan(q); } }; scan(o);
  (self as any).postMessage(o, tr);
};

// ground colours by landcover class
const LC = [[116, 106, 92], [86, 104, 56], [62, 78, 42], [52, 78, 84], [116, 128, 70], [112, 112, 84], [120, 118, 114], [122, 120, 66], [158, 146, 118], [82, 78, 62], [74, 106, 48]];
const PAINT: number[][] = [[236, 230, 216], [222, 210, 186], [204, 188, 160], [240, 238, 232], [214, 200, 178], [190, 172, 146], [226, 214, 196], [198, 196, 190], [184, 150, 122], [232, 220, 184], [206, 214, 208], [170, 158, 142]];
const OLDP: number[][] = [[186, 142, 112], [204, 180, 148], [176, 156, 134], [196, 172, 126], [150, 170, 160], [208, 190, 170], [170, 120, 96]];

function build(key: string, cx: number, cz: number, d: any): ChunkOut {
  const CH = M.ch, ox = cx * CH, oz = cz * CH, R = rng(cx * 7919 + cz * 104729 + 13), N = 12, S = 40;
  const h = (x: number, z: number) => H.at(x + ox, z + oz);
  // --- terrain ---
  let tp = new Float32Array((N + 1) ** 2 * 3), tn = new Float32Array(tp.length), tu = new Float32Array((N + 1) ** 2 * 2), ti = new Uint16Array(N * N * 6);
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) {
    const x = i * S, z = j * S; tp.set([x, h(x, z), z], k * 3); const nx = h(x - S, z) - h(x + S, z), nz = h(x, z - S) - h(x, z + S), l = Math.hypot(nx, 2 * S, nz); tn.set([nx / l, 2 * S / l, nz / l], k * 3); tu.set([i / N, j / N], k * 2);
  }
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; ti.set([a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2], k); k += 6; }
  const Q = 120, lc = new Uint8Array(Q * Q); { let k = 0; for (let i = 0; i < d.l.length; i += 2) { lc.fill(d.l[i], k, k + d.l[i + 1]); k += d.l[i + 1]; } }
  for (const l of M.landmarks) { const q = GROUNDS[l.id]; if (!q || Math.abs(l.x - ox - CH / 2) > 500 || Math.abs(l.z - oz - CH / 2) > 500) continue; const an = (l.ang ?? 0) * Math.PI / 180, c = Math.cos(an), s = Math.sin(an); for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const X = i * 4 + 2 + ox - l.x, Z = j * 4 + 2 + oz - l.z, u = X * c + Z * s, v = -X * s + Z * c; if (u > q.out[0] - 8 && u < q.out[2] + 8 && v > q.out[1] - 8 && v < q.out[3] + 8 && lc[j * Q + i] !== 3) lc[j * Q + i] = 4; } } // lawns of the landmarks
  const planted: number[] = []; { const ci = (cz - M.cz0) * (M.cx1 - M.cx0 + 1) + cx - M.cx0; for (const e of eNear[ci]) { if (G.cls[e] > 2 || !(G.flags[e] & 2) && bridgeOf(G, e) !== 2) continue; const r = 30; for (let k = G.start[e]; k + 1 < G.start[e + 1]; k++) { const x0 = G.pts[k * 3] - ox, z0 = G.pts[k * 3 + 1] - oz, dx = G.pts[k * 3 + 3] - ox - x0, dz = G.pts[k * 3 + 4] - oz - z0, L = Math.hypot(dx, dz) || 1; for (let v = 0; v <= L; v += 4) for (let a = -r; a <= r; a += 4) { const i = Math.floor((x0 + dx * v / L + dz / L * a) / 4), j = Math.floor((z0 + dz * v / L - dx / L * a) / 4); if (i >= 0 && j >= 0 && i < Q && j < Q && lc[j * Q + i] === 0) { lc[j * Q + i] = 1; planted.push(i, j); } } } } } // the land inside interchanges is planted
  const tex = new Uint8Array(Q * Q * 4);
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
    const c = lc[j * Q + i], q = LC[c], n = .9 + R() * .2, k = (j * Q + i) * 4; tex[k] = q[0] * n; tex[k + 1] = q[1] * n; tex[k + 2] = q[2] * n; tex[k + 3] = c === 3 ? 255 : c === 9 ? 110 : 0;
  }

  // --- roads ---  a = [kind, halfwidth dm, flags, -], uv = (metres across, metres along), c.a = junction mask distance
  const rb = new Buf(), lamps: number[] = [], posts: number[] = [], boards: number[] = []; const segs: number[] = [], sf: number[] = [];
  const nx = M.cx1 - M.cx0 + 1, ci = (cz - M.cz0) * nx + cx - M.cx0; let shops = 0;
  const near10 = new Set(eNear[ci]); for (let q = eStart[ci]; q < eStart[ci + 1]; q++) near10.add(eItem[q]); const RD = new Roads(G, [...near10], ox, oz, CH), hole = trenches(RD, ox, oz);
  if (hole) { // open the ground above the underpasses
    let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (const p of hole) for (const q of p) { bx0 = Math.min(bx0, q.X / 1000); bx1 = Math.max(bx1, q.X / 1000); bz0 = Math.min(bz0, q.Y / 1000); bz1 = Math.max(bz1, q.Y / 1000); }
    const P = Array.from(tp), Nn = Array.from(tn), U2 = Array.from(tu), I2: number[] = [], add = (x: number, z: number) => { const k = P.length / 3, i = Math.min(N - 1, Math.max(0, (x / S) | 0)), j = Math.min(N - 1, Math.max(0, (z / S) | 0)), a = (j * (N + 1) + i) * 3; P.push(x, h(x, z), z); Nn.push(tn[a], tn[a + 1], tn[a + 2]); U2.push(x / CH, z / CH); return k; };
    for (let t = 0; t < ti.length; t += 3) { const v = [ti[t], ti[t + 1], ti[t + 2]], x = v.map(i => tp[i * 3]), z = v.map(i => tp[i * 3 + 2]); if (Math.max(...x) < bx0 || Math.min(...x) > bx1 || Math.max(...z) < bz0 || Math.min(...z) > bz1) { I2.push(...v); continue; } const r = cutTri(v.map((_, i) => [x[i], z[i]] as [number, number]), hole); for (const f of r) { const up = (f[1][0] - f[0][0]) * (f[2][1] - f[0][1]) - (f[1][1] - f[0][1]) * (f[2][0] - f[0][0]) < 0, q = f.map(p => add(p[0], p[1])); I2.push(...(up ? q : [q[0], q[2], q[1]])); } }
    tp = Float32Array.from(P); tn = Float32Array.from(Nn); tu = Float32Array.from(U2); ti = Uint16Array.from(I2);
  }
  // kerbs, footpaths, medians and islands along the outline of all the roads together
  const kb = kerbs(G, eNear[ci], ox, oz, CH, h, rb, z => z < -1200, hole), kc = new Uint32Array(257), kr: number[] = [];
  for (let q = 0; q < kb.seg.length; q += 6) { const g = (v: number) => Math.max(0, Math.min(15, Math.floor(v / 30))), s = kb.seg, w = 6; for (let j = g(Math.min(s[q + 1], s[q + 3]) - w); j <= g(Math.max(s[q + 1], s[q + 3]) + w); j++) for (let i = g(Math.min(s[q], s[q + 2]) - w); i <= g(Math.max(s[q], s[q + 2]) + w); i++) { kr.push(j * 16 + i, q); kc[j * 16 + i + 1]++; } }
  for (let q = 0; q < 256; q++) kc[q + 1] += kc[q]; const kf = kc.slice(), ki = new Uint32Array(kr.length / 2); for (let q = 0; q < kr.length; q += 2) ki[kf[kr[q]]++] = kr[q + 1];
  for (let q = eStart[ci]; q < eStart[ci + 1]; q++) {
    const e = eItem[q], c = G.cls[e], hw = G.w[e] / 20, br = bridgeOf(G, e), one = G.flags[e] & 1, s = G.start[e], n = G.start[e + 1] - s;
    const X: number[] = [], Z: number[] = [], O: number[] = []; let steep = 0, high = false; for (let i = 0; i < n; i++) { if (Math.abs(G.pts[(s + i) * 3 + 2]) > .12) high = true; const x = G.pts[(s + i) * 3] - ox, z = G.pts[(s + i) * 3 + 1] - oz, y = h(x, z); steep = Math.max(steep, Math.abs(h(x + 25, z) + h(x - 25, z) - 2 * y), Math.abs(h(x, z + 25) + h(x, z - 25) - 2 * y)); } const step = high ? 3 : steep > 1 ? 2.5 : steep > .4 ? 5 : 9, across = steep > 1 ? Math.ceil(hw) : steep > .4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = G.pts[(s + i) * 3] - ox, z = G.pts[(s + i) * 3 + 1] - oz, o = G.pts[(s + i) * 3 + 2];
      if (i) { const px = X[X.length - 1], pz = Z[Z.length - 1], po = O[O.length - 1], L = Math.hypot(x - px, z - pz), m = Math.ceil(L / step); for (let k = 1; k < m; k++) { const t = k / m; X.push(px + (x - px) * t); Z.push(pz + (z - pz) * t); O.push(po + (o - po) * t); } }
      X.push(x); Z.push(z); O.push(o);
    }
    const m = X.length, Y: number[] = [], NX: number[] = [], NZ: number[] = [], V = [0]; let raised = false;
    const lift = [.12, .115, .11, .1, .085, .08, .07, .06, .06, .05, .13][c];
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1); let tx = X[b] - X[a], tz = Z[b] - Z[a]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      let mit = 1; if (i && i < m - 1) { const ax = X[i] - X[i - 1], az = Z[i] - Z[i - 1], al = Math.hypot(ax, az) || 1; mit = 1 / Math.max(.6, (ax * tx + az * tz) / al); }
      NX.push(tz * mit); NZ.push(-tx * mit); if (i) V.push(V[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1])); if (O[i] > .3) raised = true; Y.push(h(X[i], Z[i]) + O[i] + lift);
    }
    const L = V[m - 1], ja = deg[G.ab[e * 2]] > 2, jb = deg[G.ab[e * 2 + 1]] > 2;
    const yAt = (i: number, o: number) => Math.abs(O[i]) > .05 ? Y[i] : h(X[i] + NX[i] * o, Z[i] + NZ[i] * o) + lift;
    const strip = (o0: number, o1: number, y0: number, y1: number, kind: number, col: number[], ny = 1, side = 0, cut = 0, bottom?: (i: number) => number) => {
      let prev = -1;
      for (let i = 0; i < m; i++) {
        if (cut && (ja && V[i] < cut || jb && L - V[i] < cut)) { prev = -1; continue; }
        const jm = Math.min(255, Math.min(ja ? V[i] : 99, jb ? L - V[i] : 99) * 10), C = [col[0], col[1], col[2], jm], A = [kind, Math.min(255, hw * 10), one | (c << 1), 0];
        const xa = X[i] + NX[i] * o0, za = Z[i] + NZ[i] * o0, xb = X[i] + NX[i] * o1, zb = Z[i] + NZ[i] * o1;
        const a = rb.v(xa, bottom ? bottom(i) : yAt(i, o0) + y0, za, NX[i] * side, ny, NZ[i] * side, o0, V[i], A, C); rb.v(xb, yAt(i, o1) + y1, zb, NX[i] * side, ny, NZ[i] * side, bottom ? o0 + 3 : o1, V[i], A, C);
        if (prev >= 0) rb.i.push(prev, a + 1, prev + 1, prev, a, a + 1); prev = a;
      }
    };
    const con = [168, 164, 156];
    if (c === 8) strip(-hw, hw, .02, .02, 3, [150, 145, 136]);
    else for (let k = 0; k < across; k++) { const o0 = -hw + 2 * hw * k / across, o1 = -hw + 2 * hw * (k + 1) / across; if (c === 7) strip(o0, o1, 0, 0, 2, [156, 148, 136]); else if (c === 9) strip(o0, o1, 0, 0, 4, [134, 116, 90]); else strip(o0, o1, 0, 0, c === 10 ? 5 : 1, c <= 2 ? [70, 70, 72] : c === 10 ? [96, 92, 90] : c <= 4 ? [82, 80, 78] : c === 6 ? [118, 110, 100] : [96, 93, 89]); }
    if (raised || O.some(o => o < -.12)) decks(RD, e, { X, Z, O, Y, V, NX, NZ }, h, rb, (x0, z0, x1, z1) => { segs.push(x0, z0, x1, z1); sf.push(4); });
    // street lights on main roads
    if (c <= 3 && L > 20) for (let v = 14 + (e % 9), k = 0; v < L - 6; v += c <= 1 ? 32 : 38, k++) {
      let i = 1; while (i < m - 1 && V[i] < v) i++; const t = (v - V[i - 1]) / (V[i] - V[i - 1] || 1), sd = one ? -1 : k % 2 ? 1 : -1, o = sd * (hw + (raised && O[i] > .9 ? -.1 : .6)); // lamp stands at the edge, arm over the road
      const x = X[i - 1] + (X[i] - X[i - 1]) * t + NX[i] * o, z = Z[i - 1] + (Z[i] - Z[i - 1]) * t + NZ[i] * o; if (O[i] < -.6 || O[i] < .5 && kb.dist(x, z) < .3) continue; lamps.push(x, h(x, z) + O[i - 1] + (O[i] - O[i - 1]) * t, z, Math.atan2(-NX[i] * sd, -NZ[i] * sd));
    }
    // bollards: closed to cars (galis) or to all vehicles (foot streets)
    if (c >= 6 && c <= 8 && L > 14 && !br) for (const end of [0, 1]) {
      if (!nodeCar[G.ab[e * 2 + end]]) continue;
      const v = end ? L - 5.5 : 5.5; let i = 1; while (i < m - 1 && V[i] < v) i++; const t = (v - V[i - 1]) / (V[i] - V[i - 1] || 1), x = X[i - 1] + (X[i] - X[i - 1]) * t, z = Z[i - 1] + (Z[i] - Z[i - 1]) * t, walk = G.acc[e] === 0, w = hw + (walk ? .3 : .2), cnt = Math.max(2, Math.ceil(2 * w / (walk ? 1.05 : 1.7)) + 1);
      for (let k = 0; k < cnt; k++) { const o = -w + 2 * w * k / (cnt - 1), px = x + NX[i] * o, pz = z + NZ[i] * o; posts.push(px, h(px, pz), pz, walk ? 1 : 0); }
      const bx = x + NX[i] * (w + .25), bz = z + NZ[i] * (w + .25); boards.push(bx, h(bx, bz), bz, Math.atan2(X[end ? m - 1 : 0] - x, Z[end ? m - 1 : 0] - z), walk ? 1 : 0);
      segs.push(x - NX[i] * w, z - NZ[i] * w, x + NX[i] * w, z + NZ[i] * w); sf.push(walk ? 2 : 1);
    }
  }
  if (d.r) for (let i = 0; i < d.r.length; i += 4) { // railway: ballast + rails + sleepers in the shader
    const ax = d.r[i] / 10 - ox, az = d.r[i + 1] / 10 - oz, bx = d.r[i + 2] / 10 - ox, bz = d.r[i + 3] / 10 - oz, L = Math.hypot(bx - ax, bz - az) || 1, px = (bz - az) / L, pz = -(bx - ax) / L, n = Math.ceil(L / 20); let prev = -1;
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, A = [8, 16, 0, 0], C = [116, 106, 96, 255], a = rb.v(x - px * 1.6, h(x - px * 1.6, z - pz * 1.6) + .11, z - pz * 1.6, 0, 1, 0, -1.6, L * k / n, A, C); rb.v(x + px * 1.6, h(x + px * 1.6, z + pz * 1.6) + .11, z + pz * 1.6, 0, 1, 0, 1.6, L * k / n, A, C); if (prev >= 0) rb.i.push(prev, a + 1, prev + 1, prev, a, a + 1); prev = a; }
  }

  // --- buildings ---  a = [groundBase, groundCount, upBase, upCount], c = tint + seed, uv = (bays, floors)
  const bb = new Buf(), db = new Buf(); let nb = 0;
  const box = (B: Buf, x: number, y: number, z: number, w: number, hh: number, dd: number, an: number, col: number[], lay = 255) => {
    const ca = Math.cos(an), sa = Math.sin(an), A = [lay, 1, lay, 1], C = [...col, 0], P = (u: number, v: number) => [x + u * ca - v * sa, z + u * sa + v * ca], w2 = w / 2, d2 = dd / 2, q = [P(-w2, -d2), P(w2, -d2), P(w2, d2), P(-w2, d2)];
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, k = B.v(a[0], y, a[1], nx, 0, nz, 0, 0, A, C); B.v(b[0], y, b[1], nx, 0, nz, 1, 0, A, C); B.v(b[0], y + hh, b[1], nx, 0, nz, 1, .99, A, C); B.v(a[0], y + hh, a[1], nx, 0, nz, 0, .99, A, C); B.i.push(k, k + 2, k + 1, k, k + 3, k + 2); }
    const k = B.k; for (const p of q) B.v(p[0], y + hh, p[1], 0, 1, 0, 0, 0, [255, 1, 255, 1], C); B.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
  };
  const cyl = (B: Buf, x: number, y: number, z: number, r0: number, r1: number, hh: number, col: number[], K = 7, dome = false) => {
    const A = [255, 1, 255, 1], C = [...col, 0], rows = dome ? 5 : 1; let base = -1;
    for (let j = 0; j <= rows; j++) { const t = j / rows, r = dome ? r0 * Math.cos(t * Math.PI / 2) * (1 + .18 * Math.sin(t * Math.PI)) : r0 + (r1 - r0) * t, yy = y + (dome ? Math.sin(t * Math.PI / 2) * hh : hh * t), b = B.k; for (let k = 0; k <= K; k++) { const an = k / K * Math.PI * 2, u = Math.cos(an), w = Math.sin(an); B.v(x + u * r, yy, z + w * r, dome ? u * (1 - t) : u, dome ? t : 0, dome ? w * (1 - t) : w, 0, 0, A, C); } if (base >= 0) for (let k = 0; k < K; k++) B.i.push(base + k, b + k, b + k + 1, base + k, b + k + 1, base + k + 1); base = b; }
    if (!dome) { const c0 = B.v(x, y + hh, z, 0, 1, 0, 0, 0, A, C); for (let k = 0; k < K; k++) B.i.push(c0, base + k + 1, base + k); }
  };
  // street walls: every bay names its layer, so the 3D parts can sit exactly on what is painted
  const props: number[] = [], prop = (t: number, x: number, y: number, z: number, an: number, sx = 1, sy = 1, sz = 1, tint = 0) => { props.push(t, x, y, z, an, sx, sy, sz, tint); };
  const bazaar = (d.s?.length ?? 0) > 25 || d.b.length > 0 && (() => { let n = 0; for (let i = 0; i < d.b.length; i += 6 + d.b[i + 5] * 2) if (d.b[i] === 3 || d.b[i] === 4) n++; return n > 60; })();
  const street = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, L: number, bays: number, y0: number, F: number, fh: number, g: readonly number[], u: readonly number[], C: number[], T: number) => {
    const n = Math.max(1, Math.round(bays)), tx = (x0 - x1) / L, tz = (z0 - z1) / L, bw = L / n, an = Math.atan2(nx, nz), base = [u[0] + ((R() * u[1]) | 0), u[0] + ((R() * u[1]) | 0)];
    for (let f = 0; f < F; f++) for (let b = 0; b < n; b++) {
      const ly = f ? (R() < .72 ? base[(b + f) % 2] : u[0] + ((R() * u[1]) | 0)) : g[0] + ((R() * g[1] * .999) | 0), A = [ly, 1, ly, 1], ax = x1 + tx * bw * b, az = z1 + tz * bw * b, bx = ax + tx * bw, bz = az + tz * bw, ya = y0 + f * fh, yb = ya + fh, cu = b + C[3] % 7;
      const v = bb.v(ax, ya, az, nx, 0, nz, cu, f, A, C); bb.v(bx, ya, bz, nx, 0, nz, cu + 1, f, A, C); bb.v(bx, yb, bz, nx, 0, nz, cu + 1, f + 1, A, C); bb.v(ax, yb, az, nx, 0, nz, cu, f + 1, A, C); bb.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
      const at = (px: number, py: number, o: number) => [ax + tx * bw * px / 512 + nx * o, ya + (1 - py / 512) * fh, az + tz * bw * px / 512 + nz * o] as const;
      for (const [k, X, Y, W, H] of FEAT[ly] ?? []) {
        const w = W / 512 * bw, h = H / 512 * fh, m = X + W / 2, c = at(m, Y + H / 2, 0), t = at(m, Y, 0);
        if (k === 'w' || k === 'g') { prop(PROP.FRAME, ...c, an, w, h); if (k === 'g') prop(PROP.GRILL, ...c, an, w, h); if (T !== 4 || R() < .5) prop(PROP.SHADE, t[0], t[1] + .14, t[2], an, w + .35, 1, .8 + R() * .5, C[3]); }
        else if (k === 'a') prop(PROP.AC, ...c, an); else if (k === 'b') { const q = at(m, 508, 0); prop(PROP.BALC, q[0], q[1], q[2], an, w, 1, 1, C[3]); if (R() < .4) prop(PROP.WASH, q[0], q[1], q[2], an, w, 1, R() < .5 ? 1 : .985, (R() * 255) | 0); } else if (k === 'j') prop(PROP.JHAR, ...c, an, w, h, 1, C[3]);
        else if (k === 's' || k === 'r') { const kind = SHOPK[ly - 15], q = at(m, 512, 0); prop(PROP.HOUSING, t[0], t[1], t[2], an, w); prop(PROP.THARA, q[0], q[1], q[2], an, bw * .98); prop(PROP.LIP, ...at(256, 84, 0), an, bw * .985, 124 / 512 * fh);
          if (k === 's') { const r = R(), side = R() < .5 ? -1 : 1, P = (o: number, s: number) => at(m + s * W * .32, 512, o); 
            if (r < .42) prop(PROP.AWNING, t[0], t[1] + .02, t[2], an, w + .2, 1, .8 + R() * .5, (R() * 255) | 0);
            if (kind === 'fruit') { prop(PROP.CRATES, ...at(m, 512, .75), an, w * .95, 1, 1, (R() * 255) | 0); } else if (kind === 'cloth' || kind === 'tailor') prop(PROP.HANG, ...at(m, Y + 26, .5), an, w * .92, 1, 1, (R() * 255) | 0); else if (kind === 'general') { prop(PROP.SACKS, ...P(.6, side), an, 1, 1, 1, (R() * 255) | 0); if (R() < .5) prop(PROP.HANG, ...at(m, Y + 26, .3), an, w * .5, .6, 1, (R() * 255) | 0); }
            else if (kind === 'cafe' || kind === 'tikka') { prop(PROP.TEA, ...P(1.3, side * .7), an, 1, 1, 1, (R() * 255) | 0); prop(PROP.CHAIR, ...P(1.5, -side), an + R() * 6, 1, 1, 1, (R() * 255) | 0); } else if (R() < .35) prop(PROP.COOLER, ...P(.55, side), an); else if (R() < .5) prop(PROP.CHAIR, ...P(.7, side), an + (R() - .5), 1, 1, 1, (R() * 255) | 0);
            if (R() < .22) prop(PROP.BLADE, ...at(6, 60, 0), an, 1, 1, 1, (R() * 255) | 0); } else if (R() < .3) prop(PROP.TRASH, ...at(m, 512, .8), an + R() * 6); }
      }
    }
    if (R() < .8) prop(PROP.PIPE, x1 + tx * .12 + nx * .06, y0, z1 + tz * .12 + nz * .06, an, 1, F * fh); if (R() < .45) prop(PROP.METER, x1 + tx * (L - .35), y0 + 2.2, z1 + tz * (L - .35), an);
  };
  // coarse map of road surface, to know which walls look onto a street
  const RM = new Uint8Array(240 * 240); for (let q = eStart[ci]; q < eStart[ci + 1]; q++) { const e = eItem[q]; if (G.cls[e] > 6 || bridgeOf(G, e)) continue; const w = G.w[e] / 20 + 1; for (let k = G.start[e]; k + 1 < G.start[e + 1]; k++) { const x0 = G.pts[k * 3] - ox, z0 = G.pts[k * 3 + 1] - oz, dx = G.pts[k * 3 + 3] - ox - x0, dz = G.pts[k * 3 + 4] - oz - z0, L = Math.hypot(dx, dz); for (let v = 0; v <= L; v += 1.5) for (let o = -w; o <= w; o += 1.5) { const i = ((x0 + dx * v / (L || 1) + dz / (L || 1) * o) / 2) | 0, j = ((z0 + dz * v / (L || 1) - dx / (L || 1) * o) / 2) | 0; if (i >= 0 && j >= 0 && i < 240 && j < 240) RM[j * 240 + i] = 1; } } }
  const faces = (x: number, z: number, nx: number, nz: number) => { for (let r = 2; r < 17; r += 2) { const i = ((x + nx * r) / 2) | 0, j = ((z + nz * r) / 2) | 0; if (i >= 0 && j >= 0 && i < 240 && j < 240 && RM[j * 240 + i]) return true; } return false; };
  const a = d.b as number[];
  const BM = new Uint8Array(240 * 240), mark = (p: number[]) => { const n = p.length / 2; let z0 = 1e9, z1 = -1e9; for (let k = 0; k < n; k++) { z0 = Math.min(z0, p[k * 2 + 1]); z1 = Math.max(z1, p[k * 2 + 1]); } for (let j = Math.max(0, Math.floor(z0 / 2)); j <= Math.min(239, Math.floor(z1 / 2)); j++) { const z = j * 2 + 1, xs: number[] = []; for (let k = 0; k < n; k++) { const ax = p[k * 2], az = p[k * 2 + 1], bx = p[(k + 1) % n * 2], bz = p[(k + 1) % n * 2 + 1]; if (az > z !== bz > z) xs.push(ax + (bx - ax) * (z - az) / (bz - az)); } xs.sort((u, v) => u - v); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.floor(xs[k] / 2)); i <= Math.min(239, Math.floor(xs[k + 1] / 2)); i++) BM[j * 240 + i] = 1; } };
  for (let i = 0; i < a.length;) {
    const T = a[i], F = a[i + 1], fr = a[i + 2], df = a[i + 3] / 10, mk = a[i + 4], n = a[i + 5], p: number[] = []; for (let k = 0; k < n * 2; k++) p.push(a[i + 6 + k] / 10); i += 6 + n * 2; { let x = 0, z = 0; for (let k = 0; k < n; k++) { x += p[k * 2] / n; z += p[k * 2 + 1] / n; } mark(p); if (cleared(x + ox, z + oz, T === 5)) continue; } nb++;
    let gx = 0, gz = 0, lo = 1e9, hi = -1e9; for (let k = 0; k < n; k++) { gx += p[k * 2]; gz += p[k * 2 + 1]; const y = h(p[k * 2], p[k * 2 + 1]); lo = Math.min(lo, y); hi = Math.max(hi, y); } gx /= n; gz /= n;
    const fh = [3.3, 3.2, 3.7, 3.6, 3.3, 4.6, 3.8, 4.5, 2.7][T], y0 = hi + .05, seed = (R() * 255) | 0;
    const col = T === 2 ? [[214, 218, 220], [190, 196, 200], [224, 220, 210], [170, 176, 182]][seed % 4] : T === 5 ? [[238, 238, 232], [226, 232, 222], [232, 224, 204]][seed % 3] : T === 4 || T === 3 && R() < .4 ? OLDP[seed % OLDP.length] : T === 6 ? [[214, 180, 150], [230, 224, 210], [200, 150, 120], [222, 212, 190]][seed % 4] : T === 7 ? [[170, 176, 180], [150, 160, 150], [186, 170, 150]][seed % 3] : T === 8 ? [[186, 170, 150], [160, 150, 138], [196, 150, 122]][seed % 3] : PAINT[seed % PAINT.length];
    const C = [...col, seed], top = y0 + F * fh, par = T === 7 || T === 8 ? .15 : T === 5 ? 1.2 : .95;
    if (T === 3) shops++;
    for (let k = 0; k < n; k++) {
      const x0 = p[k * 2], z0 = p[k * 2 + 1], x1 = p[(k + 1) % n * 2], z1 = p[(k + 1) % n * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < .05) continue; segs.push(x0, z0, x1, z1); sf.push(3);
      const nx = (z1 - z0) / L, nz = -(x1 - x0) / L, front = k === fr, st = front || k < 20 && !!(mk >> k & 1) || L > 3 && faces((x0 + x1) / 2, (z0 + z1) / 2, nx, nz), bay = T === 2 ? 3.6 : T === 3 ? 4 : 3.8, bays = Math.max(L < 2.2 ? L / bay : 1, Math.round(L / bay));
      const g = T === 3 ? (st || L > 9 && R() < .2 ? LAY.SHOP : LAY.PLAIN) : T === 4 ? (st ? (R() < (bazaar ? .85 : .3) ? LAY.SHOP : LAY.OLD_G) : LAY.PLAIN) : T === 0 ? (front ? LAY.HOUSE_G : R() < .55 ? LAY.PLAIN : LAY.HOUSE) : T === 1 ? (front ? LAY.HOUSE_G : LAY.FLAT) : T === 2 ? LAY.OFFICE : T === 5 ? LAY.MOSQUE : T === 6 ? LAY.INST : T === 7 ? LAY.SHED : LAY.PLAIN;
      const u = T === 3 ? (st || R() < .4 ? (seed % 3 ? LAY.FLAT : LAY.HOUSE) : LAY.PLAIN) : T === 4 ? (st || R() < .5 ? LAY.OLD : LAY.PLAIN) : T === 0 ? (st || R() < .5 ? LAY.HOUSE : LAY.PLAIN) : T === 1 ? LAY.FLAT : g;
      if (st && L >= 2.2 && T !== 2 && T !== 5 && T !== 6 && T !== 7 && T !== 8) { street(x0, z0, x1, z1, nx, nz, L, bays, y0, F, fh, g, u, C, T); } else {
      const A = L < 2 ? [39, 1, 39, 1] : [g[0], g[1], u[0], u[1]], v = bb.v(x0, y0, z0, nx, 0, nz, bays, 0, A, C); bb.v(x1, y0, z1, nx, 0, nz, 0, 0, A, C); bb.v(x1, top, z1, nx, 0, nz, 0, F, A, C); bb.v(x0, top, z0, nx, 0, nz, bays, F, A, C); bb.i.push(v, v + 2, v + 1, v, v + 3, v + 2); }
      const P = [255, 1, 255, 1], w = bb.v(x0, top, z0, nx, 0, nz, 0, 0, P, C); bb.v(x1, top, z1, nx, 0, nz, 0, 0, P, C); bb.v(x1, top + par, z1, nx, 0, nz, 0, 0, P, C); bb.v(x0, top + par, z0, nx, 0, nz, 0, 0, P, C); bb.x.push(w, w + 2, w + 1, w, w + 3, w + 2);
      if (hi - lo > .15 || true) { const pl = [col[0] * .6, col[1] * .6, col[2] * .6, 0], b0 = Math.min(h(x0, z0), h(x1, z1)) - .4, q = bb.v(x0, b0, z0, nx, 0, nz, 0, 0, P, pl); bb.v(x1, b0, z1, nx, 0, nz, 0, 0, P, pl); bb.v(x1, y0, z1, nx, 0, nz, 0, 0, P, pl); bb.v(x0, y0, z0, nx, 0, nz, 0, 0, P, pl); bb.x.push(q, q + 2, q + 1, q, q + 3, q + 2); }
      if (front && T === 0 && df > 3.2 && L > 5) { // boundary wall with gate, Islamabad style
        const o = Math.min(df - .8, 5), ax = x0 + nx * o, az = z0 + nz * o, bx = x1 + nx * o, bz = z1 + nz * o, an = Math.atan2(z1 - z0, x1 - x0), gw = Math.min(3.4, L * .45), t = R() < .5 ? .28 : .72, wc = [col[0] * .92, col[1] * .92, col[2] * .92], gy = Math.min(h(ax, az), h(bx, bz)) - .1;
        const part = (s0: number, s1: number, hh: number, th: number, cc: number[]) => { const m = (s0 + s1) / 2; box(db, ax + (bx - ax) * m, gy, az + (bz - az) * m, (s1 - s0) * L, hh, th, an, cc); };
        const g0 = Math.max(.06, t - gw / L / 2), g1 = Math.min(.94, t + gw / L / 2); part(0, g0, 2.1, .2, wc); part(g1, 1, 2.1, .2, wc); part(g0, g1, 2.0, .08, [[38, 40, 44], [72, 48, 34], [58, 62, 60], [120, 116, 108]][seed % 4]); part(g0 - .3 / L, g0, 2.5, .4, wc); part(g1, g1 + .3 / L, 2.5, .4, wc); segs.push(ax, az, bx, bz); sf.push(3);
      }
      if (st && T === 3 && L > 3) box(db, (x0 + x1) / 2 + nx * .7, y0 + 3.55, (z0 + z1) / 2 + nz * .7, L * .98, .14, 1.4, Math.atan2(z1 - z0, x1 - x0), [150, 146, 140]); // chajja over the shops
      if (front && T === 0 && F > 1 && L > 5 && df > 1.6) box(db, (x0 * .65 + x1 * .35) + nx * .55, y0 + fh - .1, (z0 * .65 + z1 * .35) + nz * .55, L * .5, 1.05, 1.1, Math.atan2(z1 - z0, x1 - x0), [col[0] * .95, col[1] * .95, col[2] * .95]);
    }
    const rc = T === 7 ? [150, 152, 150, 0] : [168 - seed % 30, 160 - seed % 30, 146 - seed % 26, 0], vs: Vector2[] = [], b0 = bb.k; for (let k = 0; k < n; k++) { vs.push(new Vector2(p[k * 2], p[k * 2 + 1])); bb.v(p[k * 2], top, p[k * 2 + 1], 0, 1, 0, 0, 0, [255, 1, 255, 1], rc); }
    for (const t of n === 4 ? [[0, 1, 2], [0, 2, 3]] : ShapeUtils.triangulateShape(vs, [])) { const [A, B, D] = t.map(q => vs[q]); (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x) > 0 ? bb.i.push(b0 + t[0], b0 + t[2], b0 + t[1]) : bb.i.push(b0 + t[0], b0 + t[1], b0 + t[2]); }
    const ex = Math.hypot(p[2] - p[0], p[3] - p[1]), ey = Math.hypot(p[4] - p[2], p[5] - p[3]), an = Math.atan2(p[3] - p[1], p[2] - p[0]);
    if ((T === 0 || T === 3 || T === 4 || T === 1) && ex > 5 && ey > 5) {
      const jx = p[0] * .55 + gx * .45, jz = p[1] * .55 + gz * .45; box(db, jx, top, jz, 2.6, 2.5, 3, an, col, 39);
      const tx = p[4] * .5 + gx * .5, tz = p[5] * .5 + gz * .5, tc = [[34, 74, 150], [30, 32, 36], [214, 214, 208], [34, 74, 150]][seed % 4]; cyl(db, tx, top + .5, tz, .62, .62, 1.25, tc, 8); cyl(db, tx, top, tz, .45, .45, .5, [130, 126, 118], 4); if (seed % 5 === 0) prop(PROP.DISH, gx, top, gz, seed); if (seed % 6 === 1) prop(PROP.SOLAR, gx * .7 + p[2] * .3, top, gz * .7 + p[3] * .3, 0, 1, 1, 1);
    }
    if (T === 5) {
      const r = Math.min(6.5, Math.max(1.8, Math.min(ex, ey) * .28)), dc = [[226, 232, 224], [62, 128, 92], [210, 176, 70], [64, 130, 150]][seed % 4]; cyl(bb, gx, top, gz, r, r, r * .45, col, 14); cyl(bb, gx, top + r * .45, gz, r * 1.04, 0, r * 1.15, dc, 14, true); cyl(bb, gx, top + r * 1.55, gz, .08, .02, r * .5, [210, 176, 70], 5);
      const mh = top - y0 + 9 + r * 1.5; for (const k of ex * ey > 350 ? [0, 1] : [0]) { const mx = p[k * 2] * .94 + gx * .06, mz = p[k * 2 + 1] * .94 + gz * .06; cyl(bb, mx, y0, mz, .95, .75, mh, col, 8); cyl(bb, mx, y0 + mh * .78, mz, 1.35, 1.35, .35, col, 8); cyl(bb, mx, y0 + mh, mz, 1.2, 1.2, .3, col, 8); cyl(bb, mx, y0 + mh + .3, mz, .85, 0, 1.5, dc, 8, true); }
    }
  }
  for (let q = eStart[ci]; q < eStart[ci + 1]; q++) { const e = eItem[q], c = G.cls[e]; if (c < 1 || c > 4 || bridgeOf(G, e)) continue; const one = G.flags[e] & 1, hw = G.w[e] / 20, s = G.start[e], n = G.start[e + 1] - s, dens = bazaar ? 1 : Math.min(.8, shops / 60);
    for (let i = 0; i + 1 < n; i++) { const x0 = G.pts[(s + i) * 3] - ox, z0 = G.pts[(s + i) * 3 + 1] - oz, dx = G.pts[(s + i) * 3 + 3] - ox - x0, dz = G.pts[(s + i) * 3 + 4] - oz - z0, L = Math.hypot(dx, dz) || 1, tx = dx / L, tz = dz / L; if (Math.abs(G.pts[(s + i) * 3 + 2]) > .3) continue;
      for (let v = R() * 12; v < L; v += (bazaar ? 5 : 11) + R() * 18) { const sd = one || R() < .5 ? 1 : -1, o = c <= 3 ? hw + 2.05 : hw - .1, x = x0 + tx * v + tz * o * sd, z = z0 + tz * v - tx * o * sd, r = R(), an = Math.atan2(-tz * sd, tx * sd), y = h(x, z) + (c <= 3 ? .2 : .08); if (c === 4 && R() > .25) continue; if (r < .48 && kb.dist(x, z) < (c <= 3 ? 1.5 : -.3)) continue;
        if (r < .3 * dens) { prop(PROP.REHRI, x, y, z, an + Math.PI / 2 * 0, 1, 1, 1, (R() * 255) | 0); segs.push(x - tx * .8, z - tz * .8, x + tx * .8, z + tz * .8); sf.push(5); } else if (r < .36) prop(PROP.BIN, x, y, z, an, 1, 1, 1, (R() * 255) | 0); else if (r < .48) prop(PROP.TRASH, x, y - .03, z, an); else if (r < .55 && c <= 3) prop(PROP.HOLE, x0 + tx * v + tz * (hw * .45) * sd, h(x0 + tx * v + tz * hw * .45 * sd, z0 + tz * v - tx * hw * .45 * sd) + .125, z0 + tz * v - tx * (hw * .45) * sd, an); } } }
  // --- open plots along the streets: boundary walls with gates, and worn paving in front of the shops ---
  const built = (x: number, z: number) => { const i = (x / 2) | 0, j = (z / 2) | 0; return x < 0 || z < 0 || i > 239 || j > 239 ? 0 : BM[j * 240 + i]; }, bare = (x: number, z: number) => { const i = (x / 4) | 0, j = (z / 4) | 0; return x >= 0 && z >= 0 && i < Q && j < Q && lc[j * Q + i] === 0; };
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { if (lc[j * Q + i] !== 0) continue; const x = i * 4 + 2, z = j * 4 + 2; let b = 0; for (const [u, v] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [10, 0], [-10, 0], [0, 10], [0, -10]]) b |= built(x + u, z + v); if (!b || kb.dist(x, z) > 9.9) continue; const k = (j * Q + i) * 4, n = .88 + R() * .2; tex[k] = 124 * n; tex[k + 1] = 119 * n; tex[k + 2] = 112 * n; }
  for (let q = eStart[ci]; q < eStart[ci + 1]; q++) { const e = eItem[q], c = G.cls[e]; if (c < 1 || c > 4 || bridgeOf(G, e)) continue; const one = G.flags[e] & 1, hw = G.w[e] / 20, off = hw + (c <= 3 ? 2.9 : 1), W = [[255, 1, 255, 1]][0];
    for (const sd of one ? [1] : [1, -1]) { let run: number[][] = [], acc = 0, nx = 1.5; const flush = () => { const r = run; run = []; if (r.length < 4) return; const st = R(); if (st > .78) return; const seed = (R() * 255) | 0, col = st < .3 ? [178, 112, 84] : PAINT[seed % PAINT.length], hh = 1.9 + R() * .7, g = 2 + ((R() * 5) | 0);
        for (let k = 0; k + 1 < r.length; k++) { const [ax, az] = r[k], [bx, bz] = r[k + 1], L = Math.hypot(bx - ax, bz - az); if (L < .5 || L > 4) continue; const y0 = Math.min(h(ax, az), h(bx, bz)) - .3, y1 = Math.max(h(ax, az), h(bx, bz)) + hh, tx = (bx - ax) / L, tz = (bz - az) / L, nX = tz, nZ = -tx, gate = k % 9 === g; segs.push(ax, az, bx, bz); sf.push(3);
          if (gate) { const m = Math.atan2(tz, tx), gc = [[38, 40, 44], [24, 74, 58], [92, 44, 34], [44, 70, 108]][seed % 4]; box(db, (ax + bx) / 2, y0 + .35, (az + bz) / 2, L - .3, hh - .1, .07, m, gc); for (const [px, pz] of [[ax, az], [bx, bz]]) box(db, px, y0, pz, .42, hh + .75, .42, m, col); box(db, (ax + bx) / 2, y0 + 1.3, (az + bz) / 2, L - .3, .08, .1, m, [gc[0] * .6, gc[1] * .6, gc[2] * .6]); continue; }
          const C = [...col, seed], cc = [col[0] * .82, col[1] * .8, col[2] * .78, seed]; for (const s of [1, -1]) { const o = .11 * s, v = db.v(ax + nX * o, y0, az + nZ * o, nX * s, 0, nZ * s, 0, 0, W, C); db.v(bx + nX * o, y0, bz + nZ * o, nX * s, 0, nZ * s, 1, 0, W, C); db.v(bx + nX * o, y1, bz + nZ * o, nX * s, 0, nZ * s, 1, 1, W, C); db.v(ax + nX * o, y1, az + nZ * o, nX * s, 0, nZ * s, 0, 1, W, C); db.i.push(v, v + 1, v + 2, v, v + 2, v + 3); }
          const v = db.v(ax + nX * .17, y1, az + nZ * .17, 0, 1, 0, 0, 0, W, cc); db.v(bx + nX * .17, y1, bz + nZ * .17, 0, 1, 0, 0, 0, W, cc); db.v(bx - nX * .17, y1, bz - nZ * .17, 0, 1, 0, 0, 0, W, cc); db.v(ax - nX * .17, y1, az - nZ * .17, 0, 1, 0, 0, 0, W, cc); db.i.push(v, v + 1, v + 2, v, v + 2, v + 3); if (k % 3 === 0) box(db, ax, y0, az, .34, y1 - y0 + .1, .34, Math.atan2(tz, tx), col); } };
      for (let k = G.start[e]; k + 1 < G.start[e + 1]; k++) { const x0 = G.pts[k * 3] - ox, z0 = G.pts[k * 3 + 1] - oz, dx = G.pts[k * 3 + 3] - ox - x0, dz = G.pts[k * 3 + 4] - oz - z0, L = Math.hypot(dx, dz) || 1, X = dz / L * sd, Z = -dx / L * sd; while (nx < acc + L) { const t = (nx - acc) / L, x = x0 + dx * t + X * off, z = z0 + dz * t + Z * off; nx += 3; let ok = Math.abs(G.pts[k * 3 + 2]) < .3 && x > 0 && z > 0 && x < CH && z < CH && kb.dist(x, z) > off - hw - .25; for (let u = 0; u <= 10 && ok; u += 2) ok = !built(x + X * u, z + Z * u) && (u > 6 || bare(x + X * u, z + Z * u)) && (u < 2 || kb.dist(x + X * u, z + Z * u) > 1); if (ok && cleared(x + ox, z + oz)) ok = false; ok ? run.push([x, z]) : flush(); } acc += L; } flush(); } }
  // --- chowks: a monument on every round island ---
  for (const [x, z, r] of kb.round) { const y = h(x, z) + .2, pick = Math.abs(Math.round((x + ox) * 7 + (z + oz) * 13)) % 4, st = [206, 200, 188], wh = [232, 230, 224], gn = [18, 92, 54], gd = [196, 158, 70], q = Math.min(1, r / 7); if (r < 3.4) { cyl(db, x, y, z, .7, .6, .9, st, 10); cyl(db, x, y + .9, z, .06, .05, 6, wh, 6); continue; }
    cyl(db, x, y, z, 4.6 * q, 4.5 * q, .5, st, 20); cyl(db, x, y + .5, z, 3.6 * q, 3.5 * q, .3, wh, 20); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832; cyl(db, x + Math.cos(a) * 4.3 * q, y + .5, z + Math.sin(a) * 4.3 * q, .09, .09, .75, gn, 5); }
    if (pick === 0) { for (const [r0, y0, hh] of [[2.6, .8, .55], [1.5, 2.1, .3], [.8, 3.2, .22]] as const) { cyl(db, x, y + y0, z, r0 * q * .55, r0 * q, hh, wh, 16); cyl(db, x, y + y0 + hh, z, r0 * q * .9, r0 * q * .9, .02, [92, 142, 156], 16); } cyl(db, x, y + .8, z, .35, .22, 3.2, st, 8); } // fountain
    else if (pick === 1) { cyl(db, x, y + .8, z, .16, .08, 17, [214, 216, 216], 8); cyl(db, x, y + 17.8, z, .16, .02, .3, gd, 8); const a = .5, fx = Math.cos(a), fz = Math.sin(a); box(db, x + fx * 2.15, y + 14.6, z + fz * 2.15, 3.1, 2.8, .05, a, gn); box(db, x + fx * .4, y + 14.6, z + fz * .4, .85, 2.8, .06, a, [240, 240, 238]); } // flag
    else if (pick === 2) { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .785; box(db, x + Math.cos(a) * 1.3 * q, y + .8, z + Math.sin(a) * 1.3 * q, .5, 6.2, .5, a, wh); } box(db, x, y + 7, z, 2.9 * q, .4, 2.9 * q, 0, st); box(db, x, y + 7.4, z, 2 * q, 2.1, 2 * q, 0, wh); for (const s of [-1, 1]) { box(db, x + s * 1.02 * q, y + 7.8, z, .06, 1.3, 1.3 * q, 0, [28, 30, 34]); box(db, x, y + 7.8, z + s * 1.02 * q, 1.3 * q, 1.3, .06, 0, [28, 30, 34]); } cyl(db, x, y + 9.5, z, 1.3 * q, 0, 1.4, gn, 12, true); cyl(db, x, y + 10.9, z, .06, .02, .8, gd, 5); } // clock tower
    else { cyl(db, x, y + .8, z, 1.1, .85, 2.2, [70, 72, 74], 8); for (let k = 0; k < 3; k++) { const a = k * 2.094; cyl(db, x + Math.cos(a) * .8, y + 3, z + Math.sin(a) * .8, .22, .1, 5.5, wh, 6); } cyl(db, x, y + 7.8, z, 1.35, 0, 1.6, gd, 14, true); cyl(db, x, y + 6.9, z, .4, 1.35, .9, gd, 14); }
    for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 6.2832; segs.push(x + Math.cos(a - .4) * 4.4 * q, z + Math.sin(a - .4) * 4.4 * q, x + Math.cos(a + .4) * 4.4 * q, z + Math.sin(a + .4) * 4.4 * q); sf.push(3); } }
  // --- electricity poles and the tangle of wires ---
  for (let q = eStart[ci]; q < eStart[ci + 1]; q++) {
    const e = eItem[q], c = G.cls[e]; if (c !== 4 && c !== 3 || G.w[e] < 40 || e % 5 === 0) continue; const s = G.start[e], n = G.start[e + 1] - s, sd = e % 2 ? 1 : -1, o = sd * (G.w[e] / 20 + .45); let acc = 0, nxt = 6, last: number[] | null = null;
    for (let i = 0; i + 1 < n; i++) { const x0 = G.pts[(s + i) * 3] - ox, z0 = G.pts[(s + i) * 3 + 1] - oz, x1 = G.pts[(s + i) * 3 + 3] - ox, z1 = G.pts[(s + i) * 3 + 4] - oz, L = Math.hypot(x1 - x0, z1 - z0) || 1, tx = (x1 - x0) / L, tz = (z1 - z0) / L; if (Math.abs(G.pts[(s + i) * 3 + 2]) > .3) { last = null; continue; }
      while (nxt < acc + L) { const t = nxt - acc, x = x0 + tx * t + tz * o, z = z0 + tz * t - tx * o, y = h(x, z); if (kb.dist(x, z) < .3) { nxt += 3; continue; } nxt += 30; cyl(db, x, y - .3, z, .15, .1, 8.2, [150, 146, 138], 5); box(db, x, y + 7.3, z, 1.5, .1, .1, Math.atan2(-tx, tz), [92, 88, 82]); if (R() < .16) box(db, x + tx * .5, y + 5, z + tz * .5, .8, 1.05, .6, Math.atan2(tz, tx), [120, 126, 124]); segs.push(x - .12, z, x + .12, z); sf.push(5);
        const now = [x, y + 7.4, z]; if (last) for (const w of [-.62, 0, .62, .2]) { const a0 = [last[0] + tz * w, last[1] - (w === .2 ? 1.2 : 0), last[2] - tx * w], a1 = [now[0] + tz * w, now[1] - (w === .2 ? 1.2 : 0), now[2] - tx * w]; let pv = -1; for (let k = 0; k <= 5; k++) { const u = k / 5, sag = 4 * u * (1 - u) * (w === .2 ? .9 : .5), X = a0[0] + (a1[0] - a0[0]) * u, Yy = a0[1] + (a1[1] - a0[1]) * u - sag, Zz = a0[2] + (a1[2] - a0[2]) * u, b = db.v(X, Yy, Zz, 0, 1, 0, 0, 0, [255, 1, 255, 1], [24, 24, 26, 0]); db.v(X, Yy + .035, Zz, 0, 1, 0, 0, 0, [255, 1, 255, 1], [24, 24, 26, 0]); if (pv >= 0) db.i.push(pv, b, b + 1, pv, b + 1, pv + 1); pv = b; } } last = now; } acc += L; } }
  // --- trees: x,y,z,scale,type ---
  const nT = d.t.length / 3, order = Array.from({ length: nT }, (_, i) => i); for (let i = nT - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0, t = order[i]; order[i] = order[j]; order[j] = t; }
  const tr = new Float32Array(nT * 5); order.forEach((q, k) => { const x = d.t[q * 3] / 10, z = d.t[q * 3 + 1] / 10, ty = d.t[q * 3 + 2], gone = hole && RD.each(x, z, (d, o) => d < 1.6 && o < -.2); tr.set([x, h(x, z) - .1 - (gone ? 60 : 0), z, (ty === 1 ? 9 : ty === 2 ? 7 : 6) * (.7 + R() * .75), ty], k * 5); });
  // --- grass, weeds and shrubs: x,y,z,size,kind ---
  const pl: number[] = [], plant = (x: number, z: number, sz: number, k: number) => { if (RM[(Math.min(239, z / 2) | 0) * 240 + (Math.min(239, x / 2) | 0)] === 0) pl.push(x, h(x, z) - .02, z, sz, k); };
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const c = lc[j * Q + i], gr = c === 4 || c === 1 || c === 2 || c === 7 || c === 10; if (!gr) { if (c !== 3 && R() < .05) plant(i * 4 + R() * 4, j * 4 + R() * 4, .15 + R() * .25, R() < .6 ? 1 : 2); continue; } const n = c === 4 || c === 1 ? 3 : 2; for (let k = 0; k < n; k++) plant(i * 4 + R() * 4, j * 4 + R() * 4, .2 + R() * .25, c === 7 ? 1 : R() < .7 ? 0 : 1); const r = R(); if (r < .05) plant(i * 4 + R() * 4, j * 4 + R() * 4, .7 + R() * .7, R() < .14 ? 4 : 3); else if (r < .14) plant(i * 4 + R() * 4, j * 4 + R() * 4, .3 + R() * .3, 2); }
  const mt: number[] = []; for (const t of kb.green) { const [ax, az, bx, bz, cx2, cz2, w, dry] = t, A = Math.abs((bx - ax) * (cz2 - az) - (bz - az) * (cx2 - ax)) / 2, at = () => { let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } return [ax + (bx - ax) * u + (cx2 - ax) * v, az + (bz - az) * u + (cz2 - az) * v]; }; const put = (n: number, f: (x: number, z: number) => void) => { for (let k = Math.floor(n) + (R() < n % 1 ? 1 : 0); k > 0; k--) { const p = at(); f(p[0], p[1]); } };
    put(A * (dry ? .12 : .3), (x, z) => pl.push(x, h(x, z) + .22, z, .16 + R() * .2, R() < .7 ? 0 : 1)); put(A * (dry ? .02 : .07), (x, z) => pl.push(x, h(x, z) + .2, z, .45 + R() * .45, R() < .3 ? 4 : 3)); if (w > 2.4) put(A * (dry ? .004 : .009), (x, z) => mt.push(x, h(x, z) + .1, z, 4.2 + R() * 2.6, R() < .25 ? 1 : 0)); }
  for (let q = 0; q < planted.length; q += 2) { if (R() > .035) continue; const x = planted[q] * 4 + R() * 4, z = planted[q + 1] * 4 + R() * 4; if (!RD.each(x, z, d => d < 2.8)) mt.push(x, h(x, z) - .1, z, 4.5 + R() * 4, R() < .25 ? 1 : R() < .3 ? 2 : 0); }
  const trA = new Float32Array(tr.length + mt.length), nA = trA.length / 5; trA.set(tr); trA.set(mt, tr.length);
  // --- collision grid 30 m ---
  const K = 16, cs = CH / K, cnt = new Uint32Array(K * K + 1), rec: number[] = [];
  const cells = (x0: number, z0: number, x1: number, z1: number, f: (c: number) => void) => { const q = (v: number) => Math.max(0, Math.min(K - 1, Math.floor(v / cs))), i0 = q(Math.min(x0, x1) - 2), i1 = q(Math.max(x0, x1) + 2), j0 = q(Math.min(z0, z1) - 2), j1 = q(Math.max(z0, z1) + 2); // what sticks out of the chunk lands in its border cells
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) f(j * K + i); };
  for (let q = 0; q < nA; q++) { const x = trA[q * 5], z = trA[q * 5 + 2]; segs.push(x - .15, z, x + .15, z); sf.push(5); }
  for (let q = 0; q < lamps.length; q += 4) { segs.push(lamps[q] - .08, lamps[q + 2], lamps[q] + .08, lamps[q + 2]); sf.push(5); }
  for (let q = 0; q < sf.length; q++) cells(segs[q * 4], segs[q * 4 + 1], segs[q * 4 + 2], segs[q * 4 + 3], c => { cnt[c + 1]++; rec.push(c, q); });
  for (let q = 0; q < K * K; q++) cnt[q + 1] += cnt[q]; const fill = cnt.slice(), item = new Uint32Array(rec.length / 2); for (let q = 0; q < rec.length; q += 2) item[fill[rec[q]]++] = rec[q + 1];
  return { round: kb.round, key, cx, cz, terrain: { pos: tp, nor: tn, uv: tu, idx: ti, tex }, road: rb.out(), bld: bb.out(), det: db.out(), trees: trA, treeN: nA, kerb: Float32Array.from(kb.seg), kerbStart: kc, kerbItem: ki, plants: Float32Array.from(pl), lamps: Float32Array.from(lamps), signs: d.s, misc: d.m, posts: Float32Array.from(posts), boards: Float32Array.from(boards), props: Float32Array.from(props), seg: Float32Array.from(segs), segFlag: Uint8Array.from(sf), cellStart: cnt, cellItem: item, lc, shops, nb };
}
