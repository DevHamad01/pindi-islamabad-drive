import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// Mesh builder, art atlas and materials shared by every vehicle. Vehicles face +z, left = +x.
export type V3 = [number, number, number];
export type Mat = [paint: number, rough: number, metal: number, light: number];
// light / kind: 1 head, 2 tail+brake, 3 always, 4 indicator, 6 reverse, 10 body atlas, 11 number plate
export const PAINT: Mat = [1, .22, .12, 0], GLOSS: Mat = [0, .08, .1, 0], BLACK: Mat = [0, .62, 0, 0], CHROME: Mat = [0, .14, 1, 0], RUBBER: Mat = [0, .9, 0, 0], ALU: Mat = [0, .38, .85, 0], MATT: Mat = [0, .85, 0, 0], ATLAS: Mat = [0, .4, 0, 10];
export const cBK = [.018, .018, .02], cCR = [.78, .79, .8], cAL = [.55, .56, .57], cRB = [.016, .016, .017];
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, lerp = (a: number, b: number, t: number) => a + (b - a) * t, ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export type Fn = (x: number) => number;
// smooth curve through points that never overshoots
export function curve(p: [number, number][]): Fn {
  p = [...p].sort((a, b) => a[0] - b[0]); const n = p.length; if (n === 1) return () => p[0][1]; const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t; return p[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + p[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
export type Uv = (x: number, y: number, z: number, a: number, b: number, c: number) => [number, number];
export type Face = 'l' | 'r' | 'f' | 'k' | 't' | 'b';
export interface BoxOpt { map: (a: number, b: number, c: number) => V3; r: V3; n: V3; col?: number[]; mat?: Mat; uv?: Partial<Record<Face, Uv | null>>; za?: number[]; xa?: number[]; ya?: number[]; skip?: (f: Face, a: number, b: number, c: number) => boolean; corner?: number; faceMat?: Partial<Record<Face, [number[], Mat]>>; keep?: (f: Face, t: V3[]) => void }

export class MB {
  p: number[] = []; n: number[] = []; u: number[] = []; c: number[] = []; m: number[] = []; h: number[] = []; hub = [0, 0, 0, 0];
  get tris() { return this.p.length / 9; }
  vert(p: V3, n: V3, uv: [number, number], col: number[], mt: Mat) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[0], uv[1]); this.c.push(col[0], col[1], col[2]); this.m.push(...mt); this.h.push(...this.hub); }
  geo(g: THREE.BufferGeometry, col: number[], mt: Mat, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], sc: V3 = [1, 1, 1]) {
    const q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc)));
    const a = q.attributes.position.array, b = q.attributes.normal.array; for (let i = 0; i < a.length; i += 3) { this.p.push(a[i], a[i + 1], a[i + 2]); this.n.push(b[i], b[i + 1], b[i + 2]); this.u.push(0, 0); this.c.push(col[0], col[1], col[2]); this.m.push(...mt); this.h.push(...this.hub); } return this;
  }
  box(w: number, h: number, d: number, pos: V3, col: number[], mt: Mat, rot: V3 = [0, 0, 0]) { return this.geo(new THREE.BoxGeometry(w, h, d), col, mt, pos, rot); }
  rbox(w: number, h: number, d: number, pos: V3, col: number[], mt: Mat, r = .02, rot: V3 = [0, 0, 0], seg = 2) { return this.geo(seg ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), col, mt, pos, rot); }
  cyl(r: number, l: number, pos: V3, col: number[], mt: Mat, rot: V3 = [0, 0, 0], k = 14, r2 = r) { return this.geo(new THREE.CylinderGeometry(r2, r, l, k), col, mt, pos, rot); }
  ball(r: V3, pos: V3, col: number[], mt: Mat, k = 12, rot: V3 = [0, 0, 0]) { return this.geo(new THREE.SphereGeometry(1, k, Math.max(4, k * .7 | 0)), col, mt, pos, rot, r); }
  bar(a: V3, b: V3, r: number, col: number[], mt: Mat, k = 6, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.geo(new THREE.CylinderGeometry(r2, r, l, k), col, mt, A.add(B).multiplyScalar(.5).toArray() as V3, [e.x, e.y, e.z]); }
  pipe(pts: V3[], r: number, col: number[], mt: Mat, seg = 16, k = 8) { return this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal'), seg, r, k), col, mt); }
  lathe(pts: [number, number][], k: number, col: number[], mt: Mat, pos: V3, rot: V3 = [0, 0, 0]) { return this.geo(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), k), col, mt, pos, rot); }
  mir(f: (s: number) => void) { f(1); f(-1); return this; }
  // flat panel with its own piece of the atlas; right/up are the axes as seen by the viewer
  panel(o: V3, right: V3, up: V3, rect: [number, number, number, number], mt: Mat = ATLAS, col = [1, 1, 1], nx = 1, bulge = 0) {
    const n = new THREE.Vector3(...right).cross(new THREE.Vector3(...up)).normalize().toArray() as V3, P = (s: number, t: number): V3 => { const b = bulge * (1 - 4 * s * s); return [0, 1, 2].map(i => o[i] + right[i] * s + up[i] * t + n[i] * b) as V3; };
    for (let i = 0; i < nx; i++) { const s0 = -.5 + i / nx, s1 = s0 + 1 / nx, q: [number, number][] = [[s0, -.5], [s1, -.5], [s1, .5], [s0, -.5], [s1, .5], [s0, .5]]; for (const [s, t] of q) this.vert(P(s, t), n, [lerp(rect[0], rect[2], s + .5), lerp(rect[3], rect[1], t + .5)], col, mt); } return this;
  }
  // rounded box with a free deformation: every sheet metal part is one of these
  shell(o: BoxOpt) {
    const [ra, rb, rc] = o.r, K = o.corner ?? 3, ax = (n: number, r: number, extra: number[] = []) => { const v: number[] = []; for (let i = K; i >= 1; i--) v.push(-1 + r * (1 - Math.tan(i / K * Math.PI / 4))); for (let i = 0; i <= n; i++) v.push(-(1 - r) + 2 * (1 - r) * i / n); for (let i = 1; i <= K; i++) v.push(1 - r * (1 - Math.tan(i / K * Math.PI / 4))); for (const e of extra) if (!v.some(q => Math.abs(q - e) < .012)) v.push(e); return v.sort((a, b) => a - b); };
    const A = ax(o.n[0], ra, o.xa), Bb = ax(o.n[1], rb, o.ya), Cc = ax(o.n[2], rc, o.za), rnd = (a: number, b: number, c: number): V3 => { const ia = clamp(a, ra - 1, 1 - ra), ib = clamp(b, rb - 1, 1 - rb), ic = clamp(c, rc - 1, 1 - rc), da = (a - ia) / ra, db = (b - ib) / rb, dc = (c - ic) / rc, l = Math.hypot(da, db, dc) || 1; return [ia + ra * da / l, ib + rb * db / l, ic + rc * dc / l]; };
    const T: { p: V3[]; q: V3[]; f: Face }[] = [], N = new Map<string, V3>(), key = (p: V3) => `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)},${Math.round(p[2] * 2e4)}`;
    const grid = (f: Face, U: number[], V: number[], at: (u: number, v: number) => V3, flip: boolean) => {
      const q = U.map(u => V.map(v => { const [a, b, c] = at(u, v), s = rnd(a, b, c); return { s, p: o.map(s[0], (s[1] + 1) / 2, s[2]) }; }));
      for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < V.length; j++) { const m = at((U[i] + U[i + 1]) / 2, (V[j] + V[j + 1]) / 2); if (o.skip?.(f, m[0], (m[1] + 1) / 2, m[2])) continue; const a = q[i][j], b = q[i + 1][j], c = q[i + 1][j + 1], d = q[i][j + 1]; for (const t of flip ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]]) {
          const [A0, B0, C0] = t.map(x => x.p), n: V3 = [(B0[1] - A0[1]) * (C0[2] - A0[2]) - (B0[2] - A0[2]) * (C0[1] - A0[1]), (B0[2] - A0[2]) * (C0[0] - A0[0]) - (B0[0] - A0[0]) * (C0[2] - A0[2]), (B0[0] - A0[0]) * (C0[1] - A0[1]) - (B0[1] - A0[1]) * (C0[0] - A0[0])]; for (const x of t) { const k = key(x.p), w = N.get(k); if (w) { w[0] += n[0]; w[1] += n[1]; w[2] += n[2]; } else N.set(k, [...n]); } T.push({ p: t.map(x => x.p), q: t.map(x => x.s), f }); } }
    };
    grid('r', Bb, Cc, (u, v) => [-1, u, v], true); grid('l', Bb, Cc, (u, v) => [1, u, v], false); grid('t', A, Cc, (u, v) => [u, 1, v], true); grid('b', A, Cc, (u, v) => [u, -1, v], false); grid('f', A, Bb, (u, v) => [u, v, 1], false); grid('k', A, Bb, (u, v) => [u, v, -1], true);
    for (const t of T) { const uv = o.uv?.[t.f], fm = o.faceMat?.[t.f], col = fm ? fm[0] : o.col ?? [1, 1, 1], mt = fm ? fm[1] : uv ? ATLAS : o.mat ?? PAINT; o.keep?.(t.f, t.p); for (let i = 0; i < 3; i++) { const n = N.get(key(t.p[i]))!, l = Math.hypot(...n) || 1; this.vert(t.p[i], [n[0] / l, n[1] / l, n[2] / l], uv ? uv(...t.p[i], t.q[i][0], (t.q[i][1] + 1) / 2, t.q[i][2]) : [0, 0], col, mt); } }
    return this;
  }
  build() { const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('aM', this.m, 4); f('aHub', this.h, 4); g.computeBoundingSphere(); return g; }
}

// ---------- drawn artwork ----------
export interface Ink { c?: string; m?: number; r?: number; l?: number; g?: number; h?: number } // colour, 1 paint .5 plastic 0 chrome, roughness, lamp, glass, height .5 = flush
export const INK = { paint: { c: '#fff', m: 1, r: .22, h: .5 }, black: { c: '#141416', m: .5, r: .6 }, gloss: { c: '#0a0b0d', m: .5, r: .12 }, chrome: { c: '#c9cbce', m: 0, r: .14 }, glass: { c: '#0b0f11', m: .5, r: .05, g: 1, l: 0 }, rubber: { c: '#0c0c0d', m: .5, r: .75, h: .42, g: 0, l: 0 } } satisfies Record<string, Ink>;
export type P2 = [number, number];
const SZ = 2048;
let CV: CanvasRenderingContext2D[] | null = null, CVs = 0;
export class Region {
  constructor(public A: Art, public x0: number, public y0: number, public k: number, public u0: number, public v1: number, public w: number, public h: number) {}
  uv(u: number, v: number): [number, number] { return [(this.x0 + (u - this.u0) * this.k) / SZ, (this.y0 + (this.v1 - v) * this.k) / SZ]; }
  on(f: (g: CanvasRenderingContext2D, ch: number) => void) { this.A.g.forEach((g, i) => { g.save(); g.beginPath(); g.rect(this.x0, this.y0, this.w, this.h); g.clip(); g.translate(this.x0 - this.u0 * this.k, this.y0 + this.v1 * this.k); g.scale(this.k, -this.k); f(g, i); g.restore(); }); }
  ink(g: CanvasRenderingContext2D, ch: number, k: Ink): string | null { const q = (v: number) => Math.round(clamp(v, 0, 1) * 255); if (ch === 0) return k.c ?? null; if (ch === 1) return k.m == null && k.r == null ? null : `rgb(${q(k.r ?? .5)},${q(k.m ?? .5)},0)`; if (ch === 2) return k.h == null ? null : `rgb(${q(k.h)},0,0)`; return k.g == null && k.l == null ? null : `rgb(${q(k.g ?? 0)},${q(k.l ?? 0)},0)`; }
  static path(p: P2[], r = 0, open = false) { const q = new Path2D(), n = p.length; if (!r) { q.moveTo(...p[0]); for (let i = 1; i < n; i++) q.lineTo(...p[i]); if (!open) q.closePath(); return q; } if (open) { q.moveTo(...p[0]); for (let i = 1; i + 1 < n; i++) q.arcTo(...p[i], ...p[i + 1], Math.min(r, Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * .49, Math.hypot(p[i][0] - p[i + 1][0], p[i][1] - p[i + 1][1]) * .49)); q.lineTo(...p[n - 1]); return q; } q.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n]; q.arcTo(...b, ...c, Math.min(r, Math.hypot(b[0] - a[0], b[1] - a[1]) * .49, Math.hypot(b[0] - c[0], b[1] - c[1]) * .49)); } q.closePath(); return q; }
  fill(p: P2[] | Path2D, k: Ink, r = 0) { const q = p instanceof Path2D ? p : Region.path(p, r); this.on((g, ch) => { const s = this.ink(g, ch, k); if (s) { g.fillStyle = s; g.fill(q); } }); return this; }
  line(p: P2[] | Path2D, w: number, k: Ink, r = 0, closed = false) { const q = p instanceof Path2D ? p : Region.path(p, r, !closed); this.on((g, ch) => { const s = this.ink(g, ch, k); if (s) { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'butt'; g.stroke(q); } }); return this; }
  // shut line between two panels: a dark slot with rolled edges
  gap(p: P2[], r = 0, closed = false, w = .0065) { const q = Region.path(p, r, !closed); this.on((g, ch) => { g.lineJoin = 'round'; if (ch === 1) { g.lineWidth = w * 1.1; g.strokeStyle = 'rgb(210,128,0)'; g.stroke(q); } if (ch === 2) for (const [ww, v] of [[w * 3, 118], [w * 2, 96], [w, 40]]) { g.lineWidth = ww; g.strokeStyle = `rgb(${v},0,0)`; g.stroke(q); } if (ch === 0) { g.lineWidth = w * 2.8; g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke(q); g.lineWidth = w * 1.6; g.strokeStyle = 'rgba(5,5,6,.97)'; g.stroke(q); } }); return this; }
  // pressed crease in the metal: up > 0 stands proud
  crease(p: P2[], w: number, up: number, r = .2) { const q = Region.path(p, r, true); this.on((g, ch) => { if (ch !== 2) return; g.lineCap = 'round'; for (let i = 24; i >= 1; i--) { g.lineWidth = w * i / 24; const v = Math.round(127.5 + up * 127 * (.5 - .5 * Math.cos(Math.PI * (1 - (i - 1) / 24)))); g.strokeStyle = `rgb(${v},0,0)`; g.stroke(q); } }); return this; }
  rect(x: number, y: number, w: number, h: number, k: Ink, r = 0) { return this.fill([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], k, r); }
  disc(x: number, y: number, r: number, k: Ink, ry = r) { const q = new Path2D(); q.ellipse(x, y, r, ry, 0, 0, 7); return this.fill(q, k); }
  tint(p: P2[], c: string, r = 0) { const q = Region.path(p, r); this.on((g, ch) => { if (!ch) { g.fillStyle = c; g.fill(q); } }); return this; }
  text(s: string, x: number, y: number, px: number, k: Ink, font = '800', w = 9, flip = false) { this.on((g, ch) => { const c = this.ink(g, ch, k); if (!c) return; g.translate(x, y); g.scale(flip ? -.01 : .01, -.01); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${font} ${px * 100}px Overpass,"Segoe UI",Tahoma,Arial`; g.fillText(s, 0, 0, w * 100); }); return this; }
  both(f: (s: number) => void) { f(1); f(-1); return this; }
  // window: rubber seal then clear glass
  glass(p: P2[], r = .03, seal = .022, chrome = false) { if (chrome) this.line(p, seal + .03, INK.chrome, r, true); this.line(p, seal, INK.rubber, r, true); return this.fill(p, { ...INK.glass, h: .42 }, r); }
  // recessed opening with bars
  grille(p: P2[], o: { n?: number; chrome?: boolean; mesh?: boolean; r?: number; w?: number; bar?: Ink } = {}) { const r = o.r ?? .02, xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), q = Region.path(p, r); this.line(p, .02, { h: .4 }, r, true).fill(p, { c: '#050506', m: .5, r: .7, h: .18 }, r); const bars = (f: (g: CanvasRenderingContext2D) => void, k: Ink) => this.on((g, ch) => { const s = this.ink(g, ch, k); if (!s) return; g.clip(q); g.strokeStyle = s; f(g); }), k = o.bar ?? (o.chrome ? { ...INK.chrome, h: .5 } : { c: '#1b1c1e', m: .5, r: .45, h: .42 });
    if (o.mesh) bars(g => { g.lineWidth = .006; for (let x = x0 - (y1 - y0); x < x1 + (y1 - y0); x += .03) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (y1 - y0), y1); g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); g.stroke(); } }, { c: '#1d1e20', m: .5, r: .5, h: .38 });
    const n = o.n ?? 0; if (n) bars(g => { g.lineWidth = o.w ?? (y1 - y0) / n * .4; for (let i = 0; i < n; i++) { const y = lerp(y0, y1, (i + .5) / n); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); } }, k); return this; }
  // headlamp: clear lens over a chrome bowl. balls = [x, y, radius, 'proj' | 'bowl']
  head(p: P2[], balls: [number, number, number, ('proj' | 'bowl')?][], o: { r?: number; amber?: P2[]; dark?: boolean; drl?: P2[]; edge?: Ink } = {}) { const r = o.r ?? .025; this.line(p, .016, { c: '#050506', m: .5, r: .5, h: .36 }, r, true).fill(p, o.dark ? { c: '#17191c', m: .5, r: .05, h: .5, l: 0 } : { c: '#8f979c', m: .2, r: .07, h: .5, l: 0 }, r); const q = Region.path(p, r);
    this.on((g, ch) => { if (ch) return; g.clip(q); const ys = p.map(v => v[1]), y0 = Math.min(...ys), y1 = Math.max(...ys); g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(-9, y0, 18, (y1 - y0) * .22); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-9, y1 - (y1 - y0) * .3, 18, (y1 - y0) * .3); });
    if (o.amber) this.fill(o.amber, { c: '#d9730f', m: .5, r: .08, l: 1 }, .012); for (const [x, y, R, t] of balls) { this.disc(x, y, R * 1.12, { c: '#24272a', m: .4, r: .15 }).disc(x, y, R, t === 'proj' ? { c: '#50575c', m: .1, r: .12, l: .4 } : { c: '#d9dee1', m: .08, r: .1, l: .8 }); if (t === 'proj') this.disc(x, y, R * .8, { c: '#1a1e22', m: .3, r: .06, l: .5 }).disc(x, y, R * .62, { c: '#a9b8c4', m: .3, r: .03, l: 1 }).disc(x - R * .2, y + R * .22, R * .2, { c: '#f4fbff', m: .5, r: .03, l: 1 }); else this.disc(x, y, R * .5, { c: '#aab1b5', m: .1, r: .12, l: 1 }).disc(x, y, R * .24, { c: '#fff', m: .3, r: .1, l: 1 }); } if (o.drl) this.line(o.drl, .012, { c: '#eef4f7', m: .5, r: .1, l: .7 }, .02); return this.line(p, .005, { c: '#55595c', m: .5, r: .1 }, r, true); }
  // tail lamp with ribbed lens; extra panes on top
  tail(p: P2[], o: { r?: number; amber?: P2[]; white?: P2[]; ribs?: number; led?: P2[][]; c?: string } = {}) { const r = o.r ?? .02, q = Region.path(p, r); this.line(p, .014, { c: '#060607', m: .5, r: .5, h: .38 }, r, true).fill(p, { c: o.c ?? '#7d0a0d', m: .5, r: .09, h: .5, l: .75 }, r); if (o.amber) this.fill(o.amber, { c: '#c9660d', m: .5, r: .09, l: 1 }, .008); if (o.white) this.fill(o.white, { c: '#c9ccce', m: .5, r: .09, l: 1 }, .008);
    this.on((g, ch) => { if (ch) return; g.clip(q); const xs = p.map(v => v[0]), ys = p.map(v => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); g.lineWidth = .003; g.strokeStyle = 'rgba(0,0,0,.28)'; for (let y = y0; y < y1; y += .014) { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); } for (let x = x0; x < x1; x += .014) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(x0, y1 - (y1 - y0) * .22, x1 - x0, (y1 - y0) * .1); g.lineWidth = .016; g.strokeStyle = 'rgba(0,0,0,.4)'; g.stroke(q); });
    for (const l of o.led ?? []) this.line(l, .018, { c: '#e0161b', m: .5, r: .1, l: 1 }, .02); return this; }
}
export class Art {
  g: CanvasRenderingContext2D[]; res: number;
  constructor(res = 1) { this.res = res; const s = SZ * res; if (!CV) CV = [0, 1, 2, 3].map(() => document.createElement('canvas').getContext('2d', { willReadFrequently: true })!); if (CVs !== s) { for (const g of CV) g.canvas.width = g.canvas.height = s; CVs = s; } this.g = CV; const base = ['#fff', 'rgb(56,255,0)', 'rgb(128,0,0)', '#000']; this.g.forEach((g, i) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = base[i]; g.fillRect(0, 0, s, s); g.setTransform(res, 0, 0, res, 0, 0); }); }
  // whole sheet split into side / front / rear / top / windscreen / rear screen
  car(L: number, W: number, H: number) { const kS = Math.min(2040 / (L + .1), 780 / (H + .06)), hS = Math.ceil((H + .06) * kS), kF = Math.min(1016 / (W + .1), 760 / (H + .06)), hF = Math.ceil((H + .06) * kF), y2 = hS + 4 + hF + 4, kT = Math.min(1390 / (L + .1), (SZ - y2 - 2) / (W + .1), 500 / (W + .1)), R = (x: number, y: number, k: number, u0: number, v1: number, w: number, h: number) => new Region(this, x, y, k, u0, v1, w, h), y3 = Math.floor((SZ - y2) / 2);
    return { side: R(0, 0, kS, -L / 2 - .05, H + .03, 2048, hS), front: R(0, hS + 4, kF, -W / 2 - .05, H + .03, 1022, hF), rear: R(1024, hS + 4, kF, -W / 2 - .05, H + .03, 1024, hF), top: R(0, y2, kT, -L / 2 - .05, W / 2 + .05, 1396, SZ - y2), ws: R(1400, y2, 300, -1.05, 1.03 * .8, 640, y3 - 2), rs: R(1400, y2 + y3, 300, -1.05, 1.03 * .8, 640, y3) }; }
  textures() { const s = SZ * this.res, [a, b, c, d] = this.g.map(g => g.getImageData(0, 0, s, s).data), A = new Uint8Array(s * s * 4), B = new Uint8Array(s * s * 4); for (let i = 0; i < A.length; i += 4) { A[i] = a[i]; A[i + 1] = a[i + 1]; A[i + 2] = a[i + 2]; A[i + 3] = b[i + 1]; B[i] = b[i]; B[i + 1] = c[i]; B[i + 2] = d[i + 1]; B[i + 3] = d[i]; }
    const mk = (q: Uint8Array, srgb: boolean) => { const t = new THREE.DataTexture(q, s, s); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; return [mk(A, true), mk(B, false)] as const; }
}

// ---------- number plates: 32 in one sheet ----------
let plateT: THREE.Texture | null = null;
export const PLATES = 32;
export function plates() {
  if (plateT) return plateT; const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d')!; let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, L = 'ABCDEFGHJKLMNPRSTVWYZ', ch = () => L[(R() * L.length) | 0];
  for (let i = 0; i < PLATES; i++) { const x = (i % 4) * 256, y = (i >> 2) * 128, isl = i % 3 === 2, num = i === 0 ? '4821' : i === 2 ? '372' : '' + (100 + R() * 9800 | 0), let3 = i === 0 ? 'RIL' : i === 2 ? 'LE' : isl ? ch() + ch() : ['R', 'L', 'R', 'A'][(R() * 4) | 0] + ch() + ch(); g.fillStyle = isl ? '#f1efe4' : '#f4f4f1'; g.fillRect(x, y, 256, 128); g.strokeStyle = '#15171a'; g.lineWidth = 5; g.strokeRect(x + 6, y + 6, 244, 116); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111318';
    if (isl) { g.fillStyle = '#153a86'; g.fillRect(x + 9, y + 9, 238, 26); g.fillStyle = '#fff'; g.font = '800 20px Overpass,Arial'; g.fillText('ISLAMABAD', x + 128, y + 23); g.fillStyle = '#111318'; g.font = '900 58px Overpass,"Arial Narrow",Arial'; g.fillText(`${let3} ${num}`, x + 128, y + 82, 226); }
    else { g.fillStyle = '#0c6a35'; g.fillRect(x + 9, y + 9, 30, 110); g.save(); g.translate(x + 24, y + 64); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = '800 17px Overpass,Arial'; g.fillText('PUNJAB', 0, 1); g.restore(); g.fillStyle = '#111318'; g.font = '900 66px Overpass,"Arial Narrow",Arial'; g.fillText(`${let3} ${num}`, x + 144, y + 70, 200); } }
  plateT = new THREE.CanvasTexture(c); plateT.flipY = false; plateT.colorSpace = THREE.SRGBColorSpace; plateT.anisotropy = 8; return plateT;
}

// ---------- materials ----------
export interface MatSet { opaque: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial; far: THREE.MeshStandardMaterial; dispose(): void }
const VS = `attribute vec4 aM,aHub,iDyn,iDyn2; attribute vec3 iCol; varying vec4 vM,vD,vE; varying vec3 vO,vPt; varying vec2 vT; uniform vec4 uArch;
mat3 vrx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);} mat3 vry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}`;
const FS = `varying vec4 vM,vD,vE; varying vec3 vO,vPt; varying vec2 vT; uniform sampler2D uT1,uT2,uPl; uniform float uNight; uniform vec4 uArch; uniform vec2 uDim; float vPaint=0.,vRo=.5,vMe=0.,vLamp=0.; vec3 vEm=vec3(0.);
float vh(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5453);} float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const COL = `vec3 vc=vColor.rgb; float kd=floor(vM.w+.5); vRo=vM.y; vMe=vM.z; vPaint=vM.x; vc=mix(vc,vc*vPt,vPaint);
if(uArch.w>0.&&vM.w<.1&&abs(vO.x)>uDim.x-.2&&min(distance(vO.zy,vec2(uArch.x,uArch.z)),distance(vO.zy,vec2(uArch.y,uArch.z)))<uArch.w*.9) discard;
if(kd>9.5&&kd<10.5){ vec4 t1=texture2D(uT1,vT),t2=texture2D(uT2,vT);
 #ifndef V_GLASS
  if(uArch.w>0.&&abs(vO.x)>uDim.x-.42){ vec2 a=vO.zy; if(min(distance(a,vec2(uArch.x,uArch.z)),distance(a,vec2(uArch.y,uArch.z)))<uArch.w) discard; }
 #endif
 #ifdef V_GLASS
  if(t2.a<.5) discard;
 #elif !defined(V_FAR)
  if(t2.a>.5) discard;
 #endif
 vPaint=smoothstep(.55,.95,t1.a); vMe=1.-smoothstep(.04,.44,t1.a); vc=mix(t1.rgb,t1.rgb*vPt,vPaint); vRo=t2.r; if(vPaint>.5) vMe=.12;
 #ifdef V_FAR
  if(t2.a>.5){ vc=vec3(.012,.016,.018); vRo=.06; vMe=.2; vPaint=0.; }
 #endif
 if(t2.b>.02){ bool red=t1.g<t1.r*.12&&t1.r>.05, amb=!red&&t1.b<t1.r*.3&&t1.r>.3; float ind=vE.x*vO.x>.001?1.:0.; if(red) vEm=vec3(1.,.025,.018)*t2.b*(.35+t1.r)*(vD.z*2.+max(uNight,vD.w)*.75); else if(amb) vEm=vec3(1.,.36,.03)*ind*t2.b*2.2; else if(t1.b<t1.r*.6) vEm=vec3(0.); else if(vO.z>0.) vEm=vec3(1.,.93,.8)*t2.b*t2.b*vD.w*5.; else vEm=vec3(1.,.96,.9)*t2.b*vE.y*2.6; } }
else if(kd>10.5){ float i=mod(floor(vE.z+.5),${PLATES}.); vc=texture2D(uPl,vec2((mod(i,4.)+vT.x)*.25,(floor(i*.25)+vT.y)*.125)).rgb; vRo=.42; vEm=vc*step(vO.z,0.)*max(uNight,vD.w)*.16; }
else if(kd>.5){ float ind=vE.x*vO.x>.001?1.:0.; if(kd<1.5) vEm=vec3(1.,.93,.8)*vD.w*5.; else if(kd<2.5) vEm=vec3(1.,.025,.018)*(vD.z*2.+max(uNight,vD.w)*.7); else if(kd<3.5) vEm=vc*2.; else if(kd<4.5) vEm=vec3(1.,.36,.03)*ind*2.2; else if(kd<6.5) vEm=vec3(1.,.96,.9)*vE.y*2.6; }
#ifndef V_GLASS
{ float d=vn(vO*vec3(5.,9.,5.))*.6+vn(vO*31.)*.4, lo=1.-smoothstep(.12,.62,vO.y+d*.22-.08), al=smoothstep(.35,.95,d)*.07, w=clamp((lo*.85+al)*vE.w,0.,.92); if(vPaint>.5||kd>9.5||vO.y<.7){ vc=mix(vc,vec3(.30,.245,.18)*(.75+.5*d),w); vRo=mix(vRo,.92,w); vMe*=1.-w; vPaint*=1.-w; vEm*=1.-w*.5; } }
#endif
diffuseColor.rgb=vc;`;
const NOR = `#include <normal_fragment_maps>
if(vM.w>9.5&&vM.w<10.5){ vec2 dx=dFdx(vT),dy=dFdy(vT); float h0=texture2D(uT2,vT).g,sx=(texture2D(uT2,vT+dx).g-h0)*.022,sy=(texture2D(uT2,vT+dy).g-h0)*.022; vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition); vec3 r1=cross(Y,normal),r2=cross(normal,X); float dt=dot(X,r1)*faceDirection; vec3 gr=sign(dt)*(sx*r1+sy*r2); normal=normalize(abs(dt)*normal-gr); }
if(!gl_FrontFacing){ diffuseColor.rgb=vec3(.02,.02,.022); vRo=.9; vMe=0.; vPaint=0.; vEm*=0.; }`;
const patch = (m: THREE.Material, un: Record<string, { value: any }>, key: string) => { m.onBeforeCompile = s => {
    Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VS).replace('#include <color_vertex>', 'vColor=vec4(color,1.); vPt=iCol; vM=aM; if(aHub.w>.5) vM.w+=.3; vD=iDyn; vE=iDyn2; vT=uv; vO=position;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; mat3 hr=mat3(1.); if(aHub.w>.5){ if(aHub.w<2.5) hr=vrx(iDyn.x); if(aHub.w>1.5) hr=vry(iDyn.y)*hr; objectNormal=hr*objectNormal; }').replace('#include <begin_vertex>', 'vec3 transformed=position; if(aHub.w>.5) transformed=hr*(position-aHub.xyz)+aHub.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FS).replace('#include <color_fragment>', COL).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRo;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMe;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vEm;')
      .replace('#include <normal_fragment_maps>', NOR);
    // colour is needed before roughness and after the normal, so read those two last
    s.fragmentShader = s.fragmentShader.replace('float roughnessFactor=vRo;', '').replace('float metalnessFactor=vMe;', '').replace('#include <lights_physical_fragment>', 'float roughnessFactor=vRo, metalnessFactor=vMe;\n#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=vPaint;\n#endif');
    if (key === 'glass') s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fz=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); vec3 sp=reflectedLight.directSpecular+reflectedLight.indirectSpecular; float ga=clamp(.30+.6*fz+dot(sp,vec3(.25)),0.,1.); gl_FragColor=vec4((reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*.3+sp/max(ga,.05),ga);`);
  }; m.customProgramCacheKey = () => 'veh6-' + key; };
export function materialSet(tex: readonly [THREE.Texture, THREE.Texture], night: { value: number }, arch: [number, number, number, number], halfW: number, clear = false): MatSet {
  const un = { uT1: { value: tex[0] }, uT2: { value: tex[1] }, uPl: { value: plates() }, uNight: night, uArch: { value: new THREE.Vector4(...arch) }, uDim: { value: new THREE.Vector2(halfW, 0) } }, b = { vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1 } as const;
  const opaque = clear ? new THREE.MeshPhysicalMaterial({ ...b, clearcoat: 1, clearcoatRoughness: .04 }) : new THREE.MeshStandardMaterial(b), glass = new THREE.MeshStandardMaterial({ ...b, side: THREE.FrontSide, transparent: true, depthWrite: false }), far = new THREE.MeshStandardMaterial(b); glass.defines = { ...glass.defines, V_GLASS: '' }; far.defines = { ...far.defines, V_FAR: '' };
  patch(opaque, un, clear ? 'clear' : 'std'); patch(glass, un, 'glass'); patch(far, un, 'far'); return { opaque, glass, far, dispose() { for (const m of [opaque, glass, far]) m.dispose(); tex[0].dispose(); tex[1].dispose(); } };
}
