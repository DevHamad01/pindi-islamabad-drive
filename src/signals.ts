import * as THREE from 'three';
import { angDiff, type Graph } from './common';
import { partMat } from './materials';
import { VB } from './models';
import type { Router } from './route';
import type { World } from './world';

/* Traffic lights. Signal nodes from the map plus big level crossings are grouped into junctions; every road that
   enters a junction belongs to one of two phases, so crossing directions are never green together. */
export interface Approach { e: number; fw: boolean; j: number; ph: number; x: number; z: number; dx: number; dz: number; w: number; off: number; stop: number; hw: number }
const G0 = 20, AM = 3, RED = 2, HALF = G0 + AM + RED; export const GREEN = 0, AMBER = 1, STOP = 2;
type Z4 = [number, number, number, number]; const Z: Z4 = [0, 0, 0, 0];

export class Signals {
  ap: Approach[] = []; key = new Map<number, Approach>(); jn: { x: number; z: number; t0: number; two: boolean }[] = []; grid = new Map<number, Approach[]>(); time = 0;
  constructor(public w: World, public rt: Router) { this.group(w.graph); for (const a of this.ap) { const k = Math.floor(a.x / 100) * 4096 + Math.floor(a.z / 100), q = this.grid.get(k); q ? q.push(a) : this.grid.set(k, [a]); w.solids.push({ x: a.x + a.dz * (a.hw + .5) - a.dx * 9, z: a.z - a.dx * (a.hw + .5) - a.dz * 9, c: a.dz, s: a.dx, cx: 0, cz: 0, w: 5, d: 24 }); w.lm.push([a.x + a.dz * (a.hw + .75) - .12, a.z - a.dx * (a.hw + .75), a.x + a.dz * (a.hw + .75) + .12, a.z - a.dx * (a.hw + .75)]); } }
  private group(g: Graph) {
    const N = g.nn, off = new Float32Array(N), arms: number[][] = Array.from({ length: N }, () => []), dirs = (e: number, a: boolean) => { const i = a ? g.start[e] : g.start[e + 1] - 1; let j = i; const st = a ? 1 : -1; do j += st; while (j > g.start[e] && j < g.start[e + 1] - 1 && Math.hypot(g.pts[j * 3] - g.pts[i * 3], g.pts[j * 3 + 1] - g.pts[i * 3 + 1]) < 8); return Math.atan2(g.pts[j * 3] - g.pts[i * 3], g.pts[j * 3 + 1] - g.pts[i * 3 + 1]); };
    for (let e = 0; e < g.ne; e++) { if (g.cls[e] > 4 || g.acc[e] !== 2) continue; for (const a of [true, false]) { const n = g.ab[e * 2 + (a ? 0 : 1)], i = a ? g.start[e] : g.start[e + 1] - 1; off[n] = Math.max(off[n], Math.abs(g.pts[i * 3 + 2])); arms[n].push(e * 2 + (a ? 1 : 0)); } }
    const seed: number[] = []; for (let n = 0; n < N; n++) { if (off[n] > .3 || arms[n].length < 2) continue; if (g.signal[n]) { seed.push(n); continue; } const big = arms[n].filter(q => g.cls[q >> 1] >= 1 && g.cls[q >> 1] <= 2 && !(g.flags[q >> 1] & 2)); if (big.length < 4) continue; const d = big.map(q => dirs(q >> 1, !!(q & 1))); if (d.every(a => d.some(b => Math.abs(Math.abs(angDiff(a, b)) - Math.PI) < .6)) && d.some(a => Math.abs(Math.sin(angDiff(a, d[0]))) > .75)) seed.push(n); }
    // group nodes that sit within one junction
    const own = new Int32Array(N).fill(-1), P = g.node, cl: number[][] = []; for (const s of seed) { if (own[s] >= 0) continue; const c = [s]; own[s] = cl.length; for (let i = 0; i < c.length; i++) for (const m of seed) if (own[m] < 0 && Math.hypot(P[m * 2] - P[c[i] * 2], P[m * 2 + 1] - P[c[i] * 2 + 1]) < 42 && Math.hypot(P[m * 2] - P[s * 2], P[m * 2 + 1] - P[s * 2 + 1]) < 75) { own[m] = cl.length; c.push(m); } cl.push(c); }
    cl.forEach((c, j) => { for (const s of [...c]) for (const q of arms[s]) { const e = q >> 1, m = g.ab[e * 2 + (q & 1)]; if (own[m] < 0 && off[m] <= .3 && arms[m].length > 2 && this.rt.len[e] < 30 && g.cls[e] <= 3) { own[m] = j; c.push(m); } } });
    cl.forEach((c, j) => {
      let X = 0, Zz = 0; for (const n of c) { X += P[n * 2] / c.length; Zz += P[n * 2 + 1] / c.length; } const inc: Approach[] = [];
      for (const n of c) for (const q of arms[n]) { const e = q >> 1, fw = !(q & 1), o = g.ab[e * 2 + (fw ? 0 : 1)]; if (own[o] === j || !fw && g.flags[e] & 1 || g.cls[e] > 4) continue; const L = this.rt.len[e]; if (L < 7) continue; let cr = 0; for (const r of arms[n]) if (r >> 1 !== e && Math.abs(Math.sin(dirs(r >> 1, !!(r & 1)) - dirs(e, !fw))) > .5) cr = Math.max(cr, g.w[r >> 1] / 20); const back = Math.min(cr ? cr + 4.5 : 1.5, L * .6), p = this.at(e, fw, L - back), hw = g.w[e] / 20; inc.push({ e, fw, j: this.jn.length, ph: 0, ...p, w: g.flags[e] & 1 ? hw * 2 : hw, stop: L - back, hw }); }
      if (inc.length < 2) return; const main = inc.reduce((a, b) => g.cls[b.e] < g.cls[a.e] ? b : a), a0 = Math.atan2(main.dx, main.dz); for (const a of inc) a.ph = Math.abs(Math.cos(Math.atan2(a.dx, a.dz) - a0)) > .7 ? 0 : 1; const two = inc.some(a => a.ph); if (!two && !c.some(n => g.signal[n])) return;
      for (const a of inc) { this.ap.push(a); this.key.set(a.e * 2 + (a.fw ? 1 : 0), a); } this.jn.push({ x: X, z: Zz, t0: (j * 17.3) % (HALF * 2), two });
    });
  }
  private at(e: number, fw: boolean, s: number) { const g = this.w.graph, p = g.pts, a = g.start[e], b = g.start[e + 1]; let q = fw ? s : this.rt.len[e] - s; for (let k = a; k + 1 < b; k++) { const x = p[k * 3], z = p[k * 3 + 1], dx = p[k * 3 + 3] - x, dz = p[k * 3 + 4] - z, l = Math.hypot(dx, dz) || 1e-3; if (q <= l || k + 2 === b) { const t = Math.max(0, Math.min(1, q / l)), S = fw ? 1 : -1; return { x: x + dx * t, z: z + dz * t, dx: dx / l * S, dz: dz / l * S, off: p[k * 3 + 2] }; } q -= l; } return { x: p[a * 3], z: p[a * 3 + 1], dx: 0, dz: 1, off: 0 }; }
  // [state, seconds left in it]
  state(a: Approach): [number, number] { const J = this.jn[a.j], T = J.two ? HALF * 2 : HALF + 8, t = (this.time + J.t0 + (a.ph ? HALF : 0)) % T; return t < G0 ? [GREEN, G0 - t] : t < G0 + AM ? [AMBER, G0 + AM - t] : [STOP, T - t]; }
  of(e: number, fw: boolean) { return this.key.get(e * 2 + (fw ? 1 : 0)); }
  near(x: number, z: number, r: number, f: (a: Approach) => void) { const n = Math.ceil(r / 100), i0 = Math.floor(x / 100), j0 = Math.floor(z / 100); for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) for (const a of this.grid.get(i * 4096 + j) ?? []) if (Math.hypot(a.x - x, a.z - z) < r) f(a); }
  // did this move just cross a stop line against a red light?
  jumped(x0: number, z0: number, x1: number, z1: number) { let r = false; this.near(x1, z1, 60, a => { const f0 = (x0 - a.x) * a.dx + (z0 - a.z) * a.dz, f1 = (x1 - a.x) * a.dx + (z1 - a.z) * a.dz; if (f0 >= 0 || f1 < 0) return; const l = (x1 - a.x) * a.dz - (z1 - a.z) * a.dx, two = !(this.w.graph.flags[a.e] & 1); if (l < (two ? -.3 : -a.hw - .5) || l > a.hw + 1) return; const s = this.state(a); if (s[0] === STOP && s[1] < 1e3 && this.since(a) > .6) r = true; }); return r; }
  private since(a: Approach) { const J = this.jn[a.j], T = J.two ? HALF * 2 : HALF + 8, t = (this.time + J.t0 + (a.ph ? HALF : 0)) % T; return t - G0 - AM; }

  // ---- drawing: masts with an arm over the road, stop lines and zebra crossings, for the junctions around the player ----
  mast!: THREE.InstancedMesh; lamp!: THREE.InstancedMesh; paint!: THREE.InstancedMesh; seen: Approach[] = []; T = 0; readonly cap = 90; M = new THREE.Matrix4(); Q = new THREE.Quaternion(); E = new THREE.Euler(0, 0, 0, 'YXZ'); V = new THREE.Vector3(); S = new THREE.Vector3(1, 1, 1); C = new THREE.Color();
  static ARM = 4.6; static HEADS: [number, number, number][] = [[0, 3.35, .2], [-4.25, 5.55, .16]]; // lamp heads: across, height, towards the driver
  build(scene: THREE.Scene) {
    const b = new VB(), gy = [.30, .32, .33], bk = [.018, .02, .022], ylw = [.62, .42, .03], m: Z4 = [0, .5, .5, 0], d: Z4 = [0, .7, 0, 0];
    b.cyl(.105, 5.9, [0, 2.95, 0], gy, m, [0, 0, 0], 10, .075); b.cyl(.17, .5, [0, .25, 0], [.42, .41, .38], d, [0, 0, 0], 10); for (let i = 0; i < 4; i++) b.cyl(.108, .22, [0, .75 + i * .44, 0], i % 2 ? ylw : bk, d, [0, 0, 0], 10); b.tube([0, 5.75, 0], [-4.5, 6.12, 0], .06, gy, m, 7); b.tube([0, 5.0, 0], [-1.3, 5.85, 0], .035, gy, m, 5);
    for (const [x, y, z] of Signals.HEADS) { b.box(.5, 1.5, .2, [x, y, z - .02], bk, d); b.box(.78, 1.78, .02, [x, y, z - .12], bk, d); b.box(.84, 1.84, .012, [x, y, z - .128], ylw, d); for (let i = 0; i < 3; i++) { const Y = y + .47 - i * .47; for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI, c = Math.cos(a) * .195, s = Math.sin(a) * .195; b.box(.07, .014, .2, [x + c, Y + s, z + .16], bk, d, [0, 0, a + Math.PI / 2]); } } }
    const mk = (g: THREE.BufferGeometry, mt: THREE.Material, n: number, name: string) => { const o = new THREE.InstancedMesh(g, mt, n); o.frustumCulled = false; o.count = 0; o.name = name; scene.add(o); return o; };
    this.mast = mk(b.build(), partMat(), this.cap, 'signal-mast'); this.mast.receiveShadow = true; this.mast.castShadow = true; this.lamp = mk(new THREE.CircleGeometry(.175, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), this.cap * 6, 'signal-lamp'); this.lamp.setColorAt(0, this.C.set(1, 1, 1));
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.paint = mk(pg, new THREE.MeshStandardMaterial({ color: 0xc9c6bb, roughness: .8, transparent: true, opacity: .86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -14 }), 1400, 'signal-paint'); this.paint.renderOrder = 2; this.paint.receiveShadow = true;
  }
  halos: [number, number, number, number][] = []; // lit lamps for the glow pass: x, y, z, state
  update(dt: number, x: number, z: number) {
    this.time += dt; if ((this.T -= dt) < 0) {
      this.T = .6; const l: [number, Approach][] = []; this.near(x, z, 260, a => l.push([Math.hypot(a.x - x, a.z - z), a])); l.sort((a, b) => a[0] - b[0]); this.seen = l.slice(0, this.cap).map(q => q[1]); let n = 0; const w = this.w, H = (X: number, Zz: number) => w.surface(X, Zz, w.h.at(X, Zz) + .4).h;
      const put = (a: Approach, f: number, o: number, L: number, W: number) => { if (n >= 1400) return; const X = a.x + a.dx * f + a.dz * o, Zz = a.z + a.dz * f - a.dx * o, y = H(X, Zz), p = Math.atan2(H(X - a.dx * .8, Zz - a.dz * .8) - H(X + a.dx * .8, Zz + a.dz * .8), 1.6), r = Math.atan2(H(X + a.dz * .4, Zz - a.dx * .4) - H(X - a.dz * .4, Zz + a.dx * .4), .8); this.paint.setMatrixAt(n++, this.M.compose(this.V.set(X, y + .012, Zz), this.Q.setFromEuler(this.E.set(p, Math.atan2(a.dx, a.dz), r)), this.S.set(W, 1, L))); };
      this.seen.forEach((a, i) => { const s = a.hw + .75, X = a.x + a.dz * s, Zz = a.z - a.dx * s; this.mast.setMatrixAt(i, this.M.compose(this.V.set(X, H(X, Zz) - .1, Zz), this.Q.setFromEuler(this.E.set(0, Math.atan2(-a.dx, -a.dz), 0)), this.S.set(a.w > 4 ? 1 : .55, 1, 1))); const one = !!(this.w.graph.flags[a.e] & 1), lo = one ? -a.hw + .3 : .15, hi = a.hw - .3; for (let q = lo; q < hi - .1; q += 2) put(a, 0, Math.min(q + 1, (q + hi) / 2), .4, Math.min(2, hi - q)); for (let q = -a.hw + .5; q < a.hw - .2; q += 1.05) put(a, 2.3, q, 2.6, .52); });
      this.mast.count = this.seen.length; this.paint.count = n; this.S.set(1, 1, 1); this.mast.instanceMatrix.needsUpdate = this.paint.instanceMatrix.needsUpdate = true; this.mast.computeBoundingSphere();
    }
    let k = 0; this.halos.length = 0; const w = this.w, COL = [[.02, 2.6, .75], [3, 1.25, .04], [3.2, .06, .03]], OFF = [[.004, .03, .012], [.035, .018, .002], [.04, .004, .003]];
    for (const a of this.seen) { const st = this.state(a)[0], s = a.hw + .75, X = a.x + a.dz * s, Zz = a.z - a.dx * s, y = w.h.at(X, Zz) + .1, sc = a.w > 4 ? 1 : .55; for (const [hx, hy, hz] of Signals.HEADS) for (let i = 0; i < 3; i++) { const c = 2 - i, o = hx * sc, px = X - a.dz * o - a.dx * (hz + .085), pz = Zz + a.dx * o - a.dz * (hz + .085), py = y + hy + .47 - i * .47; this.lamp.setMatrixAt(k, this.M.compose(this.V.set(px, py, pz), this.Q.setFromEuler(this.E.set(0, Math.atan2(-a.dx, -a.dz), 0)), this.S)); const on = c === st, C = on ? COL[c] : OFF[c]; this.lamp.setColorAt(k++, this.C.setRGB(C[0], C[1], C[2])); if (on) this.halos.push([px - a.dx * .1, py, pz - a.dz * .1, c]); } }
    this.lamp.count = k; this.lamp.instanceMatrix.needsUpdate = true; if (this.lamp.instanceColor) this.lamp.instanceColor.needsUpdate = true;
  }
}
