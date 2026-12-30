// Roads off the ground: flyover decks (slab, girders, pier caps, crash barriers, retaining walls of the ramps) and
// underpasses (trench walls, roof, portals, lights). Used by the chunk worker, one call per road.
import ClipperLib from 'clipper-lib'; import { ShapeUtils, Vector2 } from 'three'; import { bridgeOf, type Graph } from './common'; import { tunnelOf } from './sink'; import type { KerbSink } from './kerbs';
const C = ClipperLib as any, K = 1000;
type V2 = [number, number];
/** all roads near the chunk with their height above ground, to know where decks merge and what passes below */
export class Roads {
  s: number[][] = []; hash: number[][]; W: number; ends = new Map<number, number[]>();
  constructor(public G: Graph, public edges: number[], ox: number, oz: number, CH: number) {
    this.W = Math.ceil((CH + 400) / 20); this.hash = Array.from({ length: this.W ** 2 }, () => []);
    for (const e of edges) { const hw = G.w[e] / 20; this.first.set(e, this.s.length); for (const n of [G.ab[e * 2], G.ab[e * 2 + 1]]) (this.ends.get(n) ?? this.ends.set(n, []).get(n)!).push(e); for (let k = G.start[e]; k + 1 < G.start[e + 1]; k++) { const P = G.pts, ax = P[k * 3] - ox, az = P[k * 3 + 1] - oz, bx = P[k * 3 + 3] - ox, bz = P[k * 3 + 4] - oz, id = this.s.length; this.s.push([ax, az, bx, bz, P[k * 3 + 2], P[k * 3 + 5], hw, e]); const q = (v: number) => Math.max(0, Math.min(this.W - 1, Math.floor((v + 200) / 20))), r = hw + 3; for (let j = q(Math.min(az, bz) - r); j <= q(Math.max(az, bz) + r); j++) for (let i = q(Math.min(ax, bx) - r); i <= q(Math.max(ax, bx) + r); i++) this.hash[j * this.W + i].push(id); } }
  }
  each(x: number, z: number, f: (d: number, o: number, e: number, hw: number) => boolean | void) { const i = Math.floor((x + 200) / 20), j = Math.floor((z + 200) / 20); if (i < 0 || j < 0 || i >= this.W || j >= this.W) return false; for (const id of this.hash[j * this.W + i]) { const s = this.s[id], dx = s[2] - s[0], dz = s[3] - s[1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l)); if (f(Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) - s[6], s[4] + (s[5] - s[4]) * t, s[7], s[6])) return true; } return false; }
  /** does this road on the ground pass above the middle of a deep trench? */
  over(e: number) { const A = this.lowSegs ??= this.s.filter(s => s[4] < -2.5 && s[5] < -2.5); if (!A.length) return false; const i0 = this.first.get(e); if (i0 === undefined) return false; for (let i = i0; i < this.s.length && this.s[i][7] === e; i++) { const [ax, az, bx, bz] = this.s[i], rx = bx - ax, rz = bz - az; for (const q of A) { const sx = q[2] - q[0], sz = q[3] - q[1], c = rx * sz - rz * sx; if (Math.abs(c) < 1e-6) continue; const t = ((q[0] - ax) * sz - (q[1] - az) * sx) / c, u = ((q[0] - ax) * rz - (q[1] - az) * rx) / c; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true; } } return false; }
  lowSegs?: number[][]; first = new Map<number, number>();
  /** is this point on another road of about the same height? */
  joined(x: number, z: number, o: number, e: number, m = .3) { return this.each(x, z, (d, q, f) => f !== e && d < -m && Math.abs(q - o) < 1.4); }
  ground(x: number, z: number, m: number, e = -1) { return this.each(x, z, (d, q, f) => f !== e && d < m && q > -.2 && q < 1 && this.G.cls[f] <= 6); }
}
export interface Line { X: number[]; Z: number[]; O: number[]; Y: number[]; V: number[]; NX: number[]; NZ: number[] }
const CON = [178, 174, 166, 255], PALE = [196, 192, 184, 255], DARK = [128, 125, 119, 255], PAINT = [186, 182, 172, 255];
export function decks(R: Roads, e: number, L: Line, h: (x: number, z: number) => number, rb: KerbSink, solid: (x0: number, z0: number, x1: number, z1: number) => void) {
  const { X, Z, O, Y, V, NX, NZ } = L, G = R.G, n = X.length, hw = G.w[e] / 20, br = bridgeOf(G, e) === 2, tun = tunnelOf(G, e), len = V[n - 1];
  const at = (i: number, o: number): V2 => [X[i] + NX[i] * o, Z[i] + NZ[i] * o], gy = (i: number, o: number) => h(...at(i, o));
  // sweep a profile along the road: points are [offset, height]; flat faces
  const sweep = (prof: (i: number) => V2[], on: (i: number) => boolean, kind: number, col: number[], step = 1) => { let prev = -1; for (let i = 0; i < n; i = i === n - 1 ? n : Math.min(n - 1, i + step)) { if (!on(i)) { prev = -1; continue; } const p = prof(i), A = [kind, Math.min(255, hw * 10), 0, 0]; let b = -1, u = 0; for (let k = 0; k + 1 < p.length; k++) { const [o0, y0] = p[k], [o1, y1] = p[k + 1], l = Math.hypot(o1 - o0, y1 - y0) || 1, no = -(y1 - y0) / l, ny = (o1 - o0) / l, [x0, z0] = at(i, o0), [x1, z1] = at(i, o1), a = rb.v(x0, y0, z0, NX[i] * no, ny, NZ[i] * no, u, V[i], A, col); u += l; rb.v(x1, y1, z1, NX[i] * no, ny, NZ[i] * no, u, V[i], A, col); if (b < 0) b = a; } if (prev >= 0) for (let k = 0; k + 1 < p.length; k++) { const a = b + k * 2, q = prev + k * 2; rb.i.push(q, a + 1, q + 1, q, a, a + 1); } prev = b; } };
  const quad = (p: number[][], nx: number, ny: number, nz: number, kind: number, col: number[], u = 1, v = 1) => { const A = [kind, 40, 0, 0], a = rb.v(p[0][0], p[0][1], p[0][2], nx, ny, nz, 0, 0, A, col); rb.v(p[1][0], p[1][1], p[1][2], nx, ny, nz, u, 0, A, col); rb.v(p[2][0], p[2][1], p[2][2], nx, ny, nz, u, v, A, col); rb.v(p[3][0], p[3][1], p[3][2], nx, ny, nz, 0, v, A, col); rb.i.push(a, a + 1, a + 2, a, a + 2, a + 3); };
  // a box standing across the road at station i, from offset a to b, t long
  const block = (i: number, a: number, b: number, y0: number, y1: number, t: number, kind: number, col: number[], ya = y0, shift = 0) => { const l = Math.hypot(NX[i], NZ[i]) || 1, nx = NX[i] / l, nz = NZ[i] / l, tx = -nz, tz = nx, P = (o: number, s: number, y: number) => [X[i] + nx * o + tx * (s + shift), y, Z[i] + nz * o + tz * (s + shift)], m = (a + b) / 2, c = (b - a) * .28; // ya: bottom at the outer ends (pier caps taper)
    const f = (s: number) => { quad([P(a, s, ya), P(m - c, s, y0), P(m - c, s, y1), P(a, s, y1)], tx * Math.sign(s), 0, tz * Math.sign(s), kind, col, c, y1 - y0); quad([P(m - c, s, y0), P(m + c, s, y0), P(m + c, s, y1), P(m - c, s, y1)], tx * Math.sign(s), 0, tz * Math.sign(s), kind, col, 2 * c, y1 - y0); quad([P(m + c, s, y0), P(b, s, ya), P(b, s, y1), P(m + c, s, y1)], tx * Math.sign(s), 0, tz * Math.sign(s), kind, col, c, y1 - y0); }; f(-t / 2); f(t / 2);
    quad([P(a, -t / 2, ya), P(a, t / 2, ya), P(a, t / 2, y1), P(a, -t / 2, y1)], -nx, 0, -nz, kind, col, t, y1 - ya); quad([P(b, -t / 2, ya), P(b, t / 2, ya), P(b, t / 2, y1), P(b, -t / 2, y1)], nx, 0, nz, kind, col, t, y1 - ya); quad([P(a, -t / 2, y1), P(b, -t / 2, y1), P(b, t / 2, y1), P(a, t / 2, y1)], 0, 1, 0, kind, col, b - a, t);
    quad([P(a, -t / 2, ya), P(m - c, -t / 2, y0), P(m - c, t / 2, y0), P(a, t / 2, ya)], 0, -1, 0, kind, col); quad([P(m - c, -t / 2, y0), P(m + c, -t / 2, y0), P(m + c, t / 2, y0), P(m - c, t / 2, y0)], 0, -1, 0, kind, col); quad([P(m + c, -t / 2, y0), P(b, -t / 2, ya), P(b, t / 2, ya), P(m + c, t / 2, y0)], 0, -1, 0, kind, col); };
  const near = (end: number) => (R.ends.get(G.ab[e * 2 + end]) ?? []).filter(f => f !== e);
  let hi = 0, lo = 0; for (const o of O) { hi = Math.max(hi, o); lo = Math.min(lo, o); }
  // ================= flyovers and their ramps =================
  if (hi > .3) for (const s of [-1, 1]) {
    const free = O.map((o, i) => !R.joined(...at(i, s * (hw + .05)), o, e)), F = (i: number) => free[i];
    // crash barrier: New Jersey profile, the ends slope down
    const bh = (i: number) => Math.min(.95, .25 + Math.max(0, O[i] - .9) * 2.2);
    sweep(i => { const b = bh(i); return [[s * (hw - .42), Y[i]], [s * (hw - .37), Y[i] + .08], [s * (hw - .2), Y[i] + .36 * b], [s * (hw - .13), Y[i] + b], [s * (hw + .08), Y[i] + b], [s * (hw + .08), Y[i] - .3]]; }, i => F(i) && O[i] > .9, 7, PALE);
    if (br && G.cls[e] !== 7) sweep(i => [[s * (hw - .07), Y[i] + 1.16], [s * (hw - .07), Y[i] + 1.25], [s * (hw + .02), Y[i] + 1.25], [s * (hw + .02), Y[i] + 1.16]], F, 13, [150, 154, 156, 255]);
    if (br) { sweep(i => [[s * (hw + .08), Y[i] - .3], [s * (hw + .08), Y[i] - .55], [s * (hw - .7), Y[i] - .42]], F, 0, CON); let nx = 1.5; for (let i = 1; i < n; i++) while (nx < V[i]) { const t = (nx - V[i - 1]) / (V[i] - V[i - 1] || 1), q = t < .5 ? i - 1 : i; nx += 3; if (!F(q)) continue; const [x, z] = [X[i - 1] + (X[i] - X[i - 1]) * t + NX[i] * s * (hw - .03), Z[i - 1] + (Z[i] - Z[i - 1]) * t + NZ[i] * s * (hw - .03)], y = Y[i - 1] + (Y[i] - Y[i - 1]) * t, c = [140, 144, 146, 255]; for (const [ax, az] of [[.035, 0], [0, .035]]) quad([[x - ax, y + .93, z - az], [x + ax, y + .93, z + az], [x + ax, y + 1.2, z + az], [x - ax, y + 1.2, z - az]], az * 28, 0, ax * 28, 13, c); } }
    else { // reinforced earth wall with a coping beam
      sweep(i => [[s * hw, gy(i, s * hw) - .4], [s * hw, Math.max(gy(i, s * hw) - .4, Y[i] - .3)]], i => F(i) && O[i] > .12, 11, CON);
      sweep(i => [[s * hw, Y[i] - .34], [s * (hw + .1), Y[i] - .34], [s * (hw + .1), Y[i]], [s * (hw - .15), Y[i] + .01]], i => F(i) && O[i] > .3, 0, PALE);
      for (let i = 1; i < n; i++) if (O[i] > 1.1 && O[i - 1] > 1.1 && F(i) && F(i - 1)) solid(...at(i - 1, s * hw), ...at(i, s * hw)); }
  }
  if (hi > 1.5 && !br) for (const end of [0, 1]) { const i = end ? n - 1 : 0; if (O[i] < 1.5 || !near(end).some(f => bridgeOf(G, f) === 2)) continue; // abutment below the end of the bridge
    const a = at(i, -hw), b = at(i, hw), g = Math.min(h(...a), h(...b)) - .5, t = end ? 1 : -1; quad([[a[0], g, a[1]], [b[0], g, b[1]], [b[0], Y[i] - .1, b[1]], [a[0], Y[i] - .1, a[1]]], -NZ[i] * t, 0, NX[i] * t, 11, CON, hw * 2, Y[i] - g); block(i, -hw, hw, Y[i] - 1.75, Y[i] - 1.45, 1.1, 0, PALE, Y[i] - 1.75, t * .4); solid(...a, ...b); }
  if (br) {
    const slab = -.42, nG = Math.max(2, Math.round(hw * 2 / 2.3)), foot = G.cls[e] === 7 || G.cls[e] === 8, gd = foot ? .5 : 1.05;
    sweep(i => [[-(hw - .7), Y[i] + slab], [hw - .7, Y[i] + slab]], () => true, 0, DARK);
    for (let k = 0; k < nG; k++) { const o = -(hw - 1) + (2 * hw - 2) * k / (nG - 1); sweep(i => [[o - .2, Y[i] + slab], [o - .16, Y[i] + slab - gd + .25], [o - .32, Y[i] + slab - gd + .12], [o - .32, Y[i] + slab - gd], [o + .32, Y[i] + slab - gd], [o + .32, Y[i] + slab - gd + .12], [o + .16, Y[i] + slab - gd + .25], [o + .2, Y[i] + slab]], () => true, 0, CON, 2); }
    // piers: a tapered cap on one or two octagonal columns, painted black and yellow at the foot
    let nxt = Math.min(13, len / 2), first = true; for (let i = 1; i < n - 1 || first && i < n; i++) if (V[i] >= nxt && O[i] > 3) { const cy1 = Y[i] + slab - gd, two = hw > 6.2, r = foot ? .35 : two ? .62 : Math.min(.8, .35 + hw * .1), free = (o: number) => !R.each(...at(i, o), (d, q, f) => f !== e && q < O[i] - 2.5 && d < r + .45 && (G.cls[f] <= 5 || G.cls[f] === 10)); let cols = two ? [-hw * .5, hw * .5] : [0];
      if (!cols.every(free)) { cols = []; for (let q = 0; q <= hw + 5 && !cols.length; q += .5) for (const s of [1, -1]) if (!cols.length && free(q * s)) cols = [q * s]; } // a road is in the way: one column beside it, longer cap
      if (!cols.length) { nxt = V[i] + 3; continue; } const c0 = Math.min(-(hw - .45), cols[0] - r - .3), c1 = Math.max(hw - .45, cols[cols.length - 1] + r + .3); nxt = V[i] + 25; first = false; const ch = foot ? .5 : 1.15;
      block(i, c0, c1, cy1 - ch, cy1, foot ? .7 : 1.5, 0, CON, two || cols[0] ? cy1 - ch + .2 : cy1 - .5);
      block(i, -hw + .3, hw - .3, Y[i] + .004, Y[i] + .012, .12, 0, [40, 40, 42, 255]);
      for (const o of cols) { const [cx, cz] = at(i, o), y = h(cx, cz), S = 8, ring = (r0: number, r1: number, a: number, b: number, kind: number, col: number[]) => { for (let k = 0; k < S; k++) { const q0 = (k + .5) / S * Math.PI * 2, q1 = (k + 1.5) / S * Math.PI * 2, m = (q0 + q1) / 2, p = (r: number, t: number, yy: number) => [cx + Math.cos(t) * r, yy, cz + Math.sin(t) * r]; quad([p(r0, q0, a), p(r0, q1, a), p(r1, q1, b), p(r1, q0, b)], Math.cos(m), r0 > r1 + .01 ? .6 : 0, Math.sin(m), kind, col, .8, b - a); } };
        ring(r, r, y - .8, cy1 - ch + .05, 0, CON); ring(r + .03, r + .03, y, y + 1.5, 12, PAINT); ring(r + .55, r + .5, y - .5, y + .28, 0, PALE); ring(r + .5, r, y + .28, y + .34, 0, PALE);
        solid(cx - r, cz, cx + r, cz); solid(cx, cz - r, cx, cz + r); } }
  }
  // ================= underpasses =================
  if (lo < -.12) { const w = hw + .35, roof = O.map((o, i) => tun && o < -3 || o < -3 && R.ground(X[i], Z[i], .5, e)), ce = (i: number) => h(X[i], Z[i]) - .75;
    for (const s of [-1, 1]) { const free = O.map((o, i) => !R.joined(...at(i, s * (hw + .3)), o, e, 0)), open = (i: number) => free[i] && !roof[i];
      sweep(i => [[s * hw, Y[i]], [s * hw, Y[i] + .22], [s * w, Y[i] + .22]], i => free[i] && O[i] < -.3, 6, CON);
      sweep(i => [[s * w, Y[i]], [s * w, Math.max(Y[i], roof[i] ? ce(i) : gy(i, s * w) + .02)]], i => free[i] && O[i] < -.12, 11, PALE);
      sweep(i => { const g = gy(i, s * w), t = g + Math.min(.95, .16 + Math.max(0, -O[i] - .5) * 1.4); return [[s * w, g], [s * w, t], [s * (w + .3), t], [s * (w + .3), g - .3]]; }, i => open(i) && O[i] < -.5, 7, PALE);
      for (let i = 1; i < n; i++) if (O[i] < -.9 && O[i - 1] < -.9 && open(i) && open(i - 1)) solid(...at(i - 1, s * (w + .15)), ...at(i, s * (w + .15))); }
    // roof with rows of lights
    sweep(i => [[-w, ce(i)], [w, ce(i)]], i => roof[i], 0, DARK);
    for (let i = 1; i < n; i++) if (roof[i] && roof[i - 1]) for (const o of hw > 5 ? [-hw * .55, hw * .55] : [0]) for (let v = 1; v < V[i] - V[i - 1]; v += 5) { const t = v / (V[i] - V[i - 1]), t2 = Math.min(1, (v + 1.6) / (V[i] - V[i - 1])), P = (q: number, d: number) => { const l = X[i - 1] + (X[i] - X[i - 1]) * q, m = Z[i - 1] + (Z[i] - Z[i - 1]) * q; return [l + NX[i] * (o + d), ce(i - 1) + (ce(i) - ce(i - 1)) * q - .06, m + NZ[i] * (o + d)]; }; quad([P(t, -.14), P(t, .14), P(t2, .14), P(t2, -.14)], 0, -1, 0, 14, [255, 246, 226, 255]); }
    // portals where the roof starts
    for (let i = 0; i < n; i++) { const a = i === 0, b = i === n - 1; let t = 0; if (roof[i] && (a && !near(0).some(f => tunnelOf(G, f)) || !a && !roof[i - 1])) t = -1; else if (roof[i] && (b && !near(1).some(f => tunnelOf(G, f)) || !b && !roof[i + 1])) t = 1; if (!t || !tun && (a || b)) continue; const g = Math.max(gy(i, -w), gy(i, w)); block(i, -w - .3, w + .3, ce(i) - .05, ce(i) + .5, .5, 12, PAINT, ce(i) - .05, -t * .1); block(i, -w - .3, w + .3, ce(i) + .5, g + .95, .4, 11, PALE, ce(i) + .5, -t * .1); solid(...at(i, -w - .3), ...at(i, w + .3)); }
  }
}
/** outline of the open trenches near a chunk, to cut them out of the ground */
export function trenches(R: Roads, ox: number, oz: number): any[] | null {
  const G = R.G, disc = new Map<string, any[]>(), sub: any[] = [], cover: any[] = []; const p = (k: number) => ({ X: Math.round((G.pts[k * 3] - ox) * K), Y: Math.round((G.pts[k * 3 + 1] - oz) * K) }), off = (l: any[], r: number, end: any, to: any[]) => { const co = new C.ClipperOffset(2, .05 * K), s = new C.Paths(); co.AddPaths(l, C.JoinType.jtRound, end); co.Execute(s, r * K); to.push(...s); };
  for (const e of R.edges) { let low = false; for (let k = G.start[e]; k < G.start[e + 1]; k++) if (G.pts[k * 3 + 2] < -.05) low = true; if (!low) continue; if (tunnelOf(G, e)) continue; const r = G.w[e] / 20 + .5; let run: any[] = []; const fl = () => { if (run.length > 1) off([run], r, C.EndType.etOpenButt, sub); run = []; }; for (let k = G.start[e]; k < G.start[e + 1]; k++) G.pts[k * 3 + 2] < -.05 ? run.push(p(k)) : fl(); fl();
    for (const end of [0, 1]) { const N = G.ab[e * 2 + end], o = (R.ends.get(N) ?? []).filter(f => f !== e); const k = end ? G.start[e + 1] - 1 : G.start[e]; if (G.pts[k * 3 + 2] < -.05 && !o.some(f => tunnelOf(G, f))) { const c = p(k); off([[c, { X: c.X + 2, Y: c.Y }]], r, C.EndType.etOpenRound, sub); } } }
  void disc; if (!sub.length) return null;
  for (const e of R.edges) { if (G.cls[e] > 6) continue; let g = true; for (let k = G.start[e]; k < G.start[e + 1]; k++) { const o = G.pts[k * 3 + 2]; if (o < -.05 || o > .9) g = false; } if (!g || !R.over(e)) continue; const l: any[] = []; for (let k = G.start[e]; k < G.start[e + 1]; k++) l.push(p(k)); off([l], G.w[e] / 20 + .5, C.EndType.etOpenButt, cover); }
  const u = new C.Clipper(), a = new C.Paths(), res = new C.Paths(); u.AddPaths(sub, C.PolyType.ptSubject, true); u.Execute(C.ClipType.ctUnion, a, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); const d = new C.Clipper(); d.AddPaths(a, C.PolyType.ptSubject, true); if (cover.length) d.AddPaths(cover, C.PolyType.ptClip, true); d.Execute(C.ClipType.ctDifference, res, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero); return res;
}
/** triangle minus the trenches, as triangles */
export function cutTri(t: V2[], hole: any[]): V2[][] {
  const c = new C.Clipper(), tree = new C.PolyTree(); c.AddPath(t.map(q => ({ X: Math.round(q[0] * K), Y: Math.round(q[1] * K) })), C.PolyType.ptSubject, true); c.AddPaths(hole, C.PolyType.ptClip, true); c.Execute(C.ClipType.ctDifference, tree, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero);
  const out: V2[][] = []; for (const ex of C.JS.PolyTreeToExPolygons(tree)) { const v = (p: any[]) => p.map(q => new Vector2(q.X / K, q.Y / K)), o = v(ex.outer), H = (ex.holes ?? []).map(v), all = [o, ...H].flat(); for (const f of ShapeUtils.triangulateShape(o, H)) out.push(f.map(i => [all[i].x, all[i].y] as V2)); } return out;
}
