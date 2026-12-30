// MakeHuman base mesh, morph targets, clothes fitting and reduced skeleton (all source data CC0)
import fs from 'fs'; import path from 'path';
import { BONES, CHAINS, BI } from './bones.mjs'; export { BONES, CHAINS, BI };
export const RAW = path.resolve(import.meta.dirname, 'raw'), MH = RAW + '/mh/makehuman/data/', SYS = RAW + '/sys/';
export function readObj(f) {
  const v = [], vt = [], faces = []; let g = '';
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) { const p = l.trim().split(/\s+/); if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]); else if (p[0] === 'vt') vt.push([+p[1], +p[2]]); else if (p[0] === 'g') g = p[1]; else if (p[0] === 'f') faces.push({ v: p.slice(1).map(q => +q.split('/')[0] - 1), t: p.slice(1).map(q => +(q.split('/')[1] || 1) - 1), g }); }
  return { v, vt, faces };
}
export const base = readObj(MH + '3dobjs/base.obj');
const tc = new Map();
function target(n) { if (tc.has(n)) return tc.get(n); const f = MH + 'targets/' + n + '.target'; if (!fs.existsSync(f)) throw new Error('no target ' + n); const o = []; for (const l of fs.readFileSync(f, 'utf8').split('\n')) { if (!l || l[0] === '#') continue; const p = l.trim().split(/\s+/); if (p.length > 3) o.push([+p[0], +p[1], +p[2], +p[3]]); } tc.set(n, o); return o; }
// p: {sex:'male'|'female', age 0 young..1 old, race:{caucasian,african,asian}, muscle -1..1, weight -1..1, height -1..1, prop, extra:{name:amount}}
export function body(p) {
  const v = base.v.map(a => a.slice()), add = (n, w) => { if (w > .001) for (const [i, x, y, z] of target(n)) { v[i][0] += x * w; v[i][1] += y * w; v[i][2] += z * w; } };
  const ages = [['young', 1 - p.age], ['old', p.age]], tri = (x, lo, hi, mid) => [[lo, Math.max(0, -x)], [mid, 1 - Math.abs(x)], [hi, Math.max(0, x)]];
  for (const [a, wa] of ages) for (const r in p.race) add(`macrodetails/${r}-${p.sex}-${a}`, wa * p.race[r]);
  const mu = tri(p.muscle ?? 0, 'minmuscle', 'maxmuscle', 'averagemuscle'), we = tri(p.weight ?? 0, 'minweight', 'maxweight', 'averageweight');
  for (const [a, wa] of ages) for (const [m, wm] of mu) for (const [w, ww] of we) { const k = wa * wm * ww; if (k < .001) continue; add(`macrodetails/universal-${p.sex}-${a}-${m}-${w}`, k); const h = p.height ?? 0; if (h) add(`macrodetails/height/${p.sex}-${a}-${m}-${w}-${h > 0 ? 'max' : 'min'}height`, k * Math.abs(h)); add(`macrodetails/proportions/${p.sex}-${a}-${m}-${w}-idealproportions`, k * (p.prop ?? .4)); }
  for (const n in p.extra ?? {}) add(n, p.extra[n]);
  return v;
}
// ---------- reduced skeleton ----------
const sk = JSON.parse(fs.readFileSync(MH + 'rigs/default.mhskel')), mw = JSON.parse(fs.readFileSync(MH + 'rigs/default_weights.mhw')).weights;
const red = n => { const s = n.endsWith('.L') ? 'L' : n.endsWith('.R') ? 'R' : '', b = n.replace(/\.[LR]$/, ''); let m;
  if (/^(root|pelvis)/.test(b)) return 'root'; if (/^spine0[45]/.test(b)) return 'spine1'; if (/^spine0[23]/.test(b)) return 'spine2'; if (/^(spine01|breast)/.test(b)) return 'spine3'; if (/^neck/.test(b)) return 'neck';
  if (/^(clavicle|shoulder)/.test(b)) return 'clav' + s; if (/^upperarm/.test(b)) return 'uarm' + s; if (b === 'lowerarm01') return 'farm' + s; if (b === 'lowerarm02') return 'farm2' + s; if (/^(wrist|metacarpal)/.test(b)) return 'hand' + s; if (/^finger1/.test(b)) return 'th' + s; if ((m = /^finger[2-5]-(\d)/.exec(b))) return (m[1] === '1' ? 'fA' : 'fB') + s;
  if (/^upperleg/.test(b)) return 'uleg' + s; if (/^lowerleg/.test(b)) return 'lleg' + s; if (b === 'foot') return 'foot' + s; if (/^toe/.test(b)) return 'toe' + s; return 'head'; };
export const weights = base.v.map(() => new Map()); for (const n in mw) { const b = BI[red(n)]; for (const [i, w] of mw[n]) weights[i].set(b, (weights[i].get(b) || 0) + w); }
for (const m of weights) { let t = 0; for (const x of m.values()) t += x; if (t > 0) for (const [k, x] of m) m.set(k, x / t); }
export const joints = v => { const J = n => { const a = sk.joints[n]; return [0, 1, 2].map(k => a.reduce((t, i) => t + v[i][k], 0) / a.length); }, H = b => J(sk.bones[b].head), T = b => J(sk.bones[b].tail), o = { hip: H('root'), spine1: H('spine05'), spine2: H('spine03'), spine3: H('spine01'), neck: H('neck01'), head: H('head'), top: T('head'), chin: T('jaw'), lipU: T('oris05'), lipD: T('oris01'), eye: H('eye.L') };
  for (const s of ['L', 'R']) Object.assign(o, { ['clav' + s]: H('clavicle.' + s), ['sh' + s]: H('upperarm01.' + s), ['el' + s]: H('lowerarm01.' + s), ['fm' + s]: H('lowerarm02.' + s), ['wr' + s]: H('wrist.' + s), ['kn' + s]: H('finger3-1.' + s), ['k1' + s]: H('finger2-1.' + s), ['k4' + s]: H('finger5-1.' + s), ['fb' + s]: H('finger3-2.' + s), ['ft' + s]: T('finger3-3.' + s), ['th' + s]: H('finger1-1.' + s), ['tt' + s]: T('finger1-3.' + s), ['hp' + s]: H('upperleg01.' + s), ['ne' + s]: H('lowerleg01.' + s), ['an' + s]: H('foot.' + s), ['to' + s]: H('toe2-1.' + s), ['te' + s]: T('toe2-3.' + s) }); return o; };
// ---------- clothes that follow the body ----------
export function fit(dir, v) {
  const f = fs.readdirSync(SYS + dir), o = readObj(SYS + dir + '/' + f.find(x => x.endsWith('.obj'))), L = fs.readFileSync(SYS + dir + '/' + f.find(x => x.endsWith('.mhclo')), 'utf8').split('\n'), sc = [1, 1, 1], vs = [], w = []; let on = false;
  for (const l of L) { const p = l.trim().split(/\s+/); if (/^[xyz]_scale$/.test(p[0])) { const k = 'xyz'.indexOf(p[0][0]); sc[k] = Math.abs(v[+p[1]][k] - v[+p[2]][k]) / +p[3]; } else if (p[0] === 'verts') on = true; else if (/^(delete_verts|obj_file)/.test(p[0])) on = false; else if (on && p.length === 1 && p[0] !== '') { vs.push(v[+p[0]].slice()); w.push(new Map(weights[+p[0]])); } else if (on && p.length >= 6) { const i = p.slice(0, 3).map(Number), b = p.slice(3, 6).map(Number), d = p.length > 8 ? p.slice(6, 9).map(Number) : [0, 0, 0]; vs.push([0, 1, 2].map(k => i.reduce((t, q, j) => t + v[q][k] * b[j], 0) + d[k] * sc[k])); const m = new Map(); i.forEach((q, j) => { if (b[j] > 0) for (const [bn, x] of weights[q]) m.set(bn, (m.get(bn) || 0) + x * b[j]); }); w.push(m); } }
  if (vs.length !== o.v.length) throw new Error(dir + ' verts ' + vs.length + ' vs ' + o.v.length); return { v: vs, vt: o.vt, faces: o.faces, w };
}
export function comps(m) { const p = m.v.map((_, i) => i), f = a => { while (p[a] !== a) a = p[a] = p[p[a]]; return a; }; for (const q of m.faces) for (const i of q.v) p[f(i)] = f(q.v[0]); const o = new Map(); for (const q of m.faces) { const k = f(q.v[0]); if (!o.has(k)) o.set(k, []); o.get(k).push(q); } return [...o.values()]; }

// relaxed hands: the scan pose spreads the fingers, bring them together and the thumb in
export function relaxHands(v) { for (const s of ['L', 'R']) { const J = n => { const a = sk.joints[n]; return [0, 1, 2].map(k => a.reduce((t, i) => t + v[i][k], 0) / a.length); }, H = b => J(sk.bones[b].head), T = b => J(sk.bones[b].tail), nz = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sb = (a, b) => a.map((x, i) => x - b[i]), dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const base0 = [2, 3, 4, 5].map(f => H(`finger${f}-1.${s}`)), dir = f => nz(sb(T(`finger${f}-3.${s}`), H(`finger${f}-1.${s}`))), mid = nz([0, 1, 2].map(k => dir(3)[k] + dir(4)[k])), n = nz(cr(mid, nz(sb(base0[0], base0[3])))), work = [[2, .8], [3, .7], [4, .7], [5, .85], [1, .42]], mv = [];
    for (const [f, k] of work) { const O = f === 1 ? H(`finger1-1.${s}`) : H(`finger${f}-1.${s}`), d = dir(f), pr = nz(sb(d, n.map(x => x * dt(d, n)))), a = Math.atan2(dt(cr(pr, mid), n), dt(pr, mid)) * k, w = new Map(); for (const q of [1, 2, 3]) for (const [i, x] of mw[`finger${f}-${q}.${s}`]) w.set(i, Math.min(1, (w.get(i) || 0) + x)); mv.push([O, a, w]); const jt = new Set(); for (const q of [1, 2, 3]) for (const e of ['head', 'tail']) if (!(q === 1 && e === 'head')) for (const i of sk.joints[sk.bones[`finger${f}-${q}.${s}`][e]]) jt.add(i); for (const i of jt) if (!w.has(i)) w.set(i, 1); }
    const out = new Map(); for (const [O, a, w] of mv) for (const [i, x] of w) { const p = sb(v[i], O), c = Math.cos(a), q = Math.sin(a), k = dt(p, n), cx = cr(n, p), r = p.map((e, j) => e * c + cx[j] * q + n[j] * k * (1 - c)), o = out.get(i) || [0, 0, 0]; for (let j = 0; j < 3; j++) o[j] += (r[j] - p[j]) * x; out.set(i, o); } for (const [i, o] of out) for (let j = 0; j < 3; j++) v[i][j] += o[j]; } return v; }
