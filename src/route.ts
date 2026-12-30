import type { Graph } from './common';
// A* over the real road network, obeying one-way streets
export class Router {
  s: Uint32Array; it: Uint32Array; constructor(public g: Graph) { const c = new Uint32Array(g.nn + 1); for (let e = 0; e < g.ne; e++) { c[g.ab[e * 2] + 1]++; c[g.ab[e * 2 + 1] + 1]++; } for (let i = 0; i < g.nn; i++) c[i + 1] += c[i]; const f = c.slice(); this.it = new Uint32Array(g.ne * 2); for (let e = 0; e < g.ne; e++) { this.it[f[g.ab[e * 2]]++] = e; this.it[f[g.ab[e * 2 + 1]]++] = e; } this.s = c; this.len = new Float32Array(g.ne); for (let e = 0; e < g.ne; e++) { let l = 0; for (let k = g.start[e]; k + 1 < g.start[e + 1]; k++) l += Math.hypot(g.pts[k * 3 + 3] - g.pts[k * 3], g.pts[k * 3 + 4] - g.pts[k * 3 + 1]); this.len[e] = l; } }
  len: Float32Array;
  at(n: number) { return this.it.subarray(this.s[n], this.s[n + 1]); }
  // mode: minimum access needed (2 car, 1 bike, 0 foot)
  find(from: { e: number; t?: number }, to: { e: number }, mode: number): { pts: number[]; len: number } | null {
    const g = this.g, N = g.nn, d = new Float32Array(N).fill(1e12), pv = new Int32Array(N).fill(-1), sp = [24, 19, 15, 12, 8, 5, 5, 4, 2, 5, 1]; const goal = g.ab[to.e * 2], gx = g.node[goal * 2], gz = g.node[goal * 2 + 1], H: [number, number][] = [];
    const push = (f: number, n: number) => { let i = H.length; H.push([f, n]); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= f) break; H[i] = H[p]; i = p; } H[i] = [f, n]; }, pop = () => { const r = H[0], l = H.pop()!; if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= l[0]) break; H[i] = H[c]; i = c; } H[i] = l; } return r; };
    const h = (n: number) => Math.hypot(g.node[n * 2] - gx, g.node[n * 2 + 1] - gz) / (mode ? 24 : 1.5), st = [g.ab[from.e * 2 + 1]]; if (!(g.flags[from.e] & 1) || !mode) st.push(g.ab[from.e * 2]); for (const n of st) { d[n] = 0; push(h(n), n); } const done = new Uint8Array(N); let ok = false;
    while (H.length) { const n = pop()[1]; if (done[n]) continue; done[n] = 1; if (n === goal) { ok = true; break; } for (const e of this.at(n)) { const a = g.ab[e * 2], b = g.ab[e * 2 + 1], fw = a === n, m = fw ? b : a; if (mode && (g.acc[e] === 3 || g.acc[e] < mode || !fw && g.flags[e] & 1)) continue; const c = d[n] + this.len[e] / (mode ? sp[g.cls[e]] : 1.5) + (mode ? 1.5 : 0); if (c < d[m]) { d[m] = c; pv[m] = e; push(c + h(m), m); } } }
    if (!ok) return null; const es: [number, boolean][] = []; for (let n = goal; pv[n] >= 0 && es.length < 5000;) { const e = pv[n], fw = g.ab[e * 2 + 1] === n; es.push([e, fw]); n = fw ? g.ab[e * 2] : g.ab[e * 2 + 1]; } es.reverse(); const pts: number[] = []; let len = 0; for (const [e, fw] of es) { len += this.len[e]; const a = g.start[e], b = g.start[e + 1]; for (let k = fw ? a : b - 1; fw ? k < b : k >= a; k += fw ? 1 : -1) pts.push(g.pts[k * 3], g.pts[k * 3 + 1]); } return { pts, len };
  }
}
