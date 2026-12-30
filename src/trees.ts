import { casts } from './sky';
import * as THREE from 'three';
// Trees and ground plants: branch skeletons with real leaf cards near the camera, light clumps in the middle distance,
// and pre-rendered pictures (24 directions each) that always face the camera beyond that.
export type Uni = Record<string, { value: any }>;
type V3 = [number, number, number];
interface Spec { name: string; row: number; bark: number; mul: number; tr: number; fork: number; top: number; cy: number; rx: number; ry: number; n: number; cr: number; cards: number; size: number; droop: number; wob: number; style: 0 | 1 | 2; seed: number }
export const SPECIES: Spec[] = [
  { name: 'shisham', row: 0, bark: 0, mul: 1.25, tr: .024, fork: .24, top: .62, cy: .64, rx: .33, ry: .35, n: 24, cr: .115, cards: 34, size: .135, droop: .25, wob: .035, style: 0, seed: 11 },
  { name: 'neem', row: 1, bark: 0, mul: 1.2, tr: .03, fork: .22, top: .6, cy: .62, rx: .4, ry: .36, n: 26, cr: .125, cards: 34, size: .15, droop: .3, wob: .03, style: 0, seed: 23 },
  { name: 'sukhchain', row: 2, bark: 0, mul: 1.05, tr: .028, fork: .2, top: .55, cy: .59, rx: .42, ry: .39, n: 26, cr: .13, cards: 34, size: .15, droop: .3, wob: .02, style: 0, seed: 37 },
  { name: 'eucalyptus', row: 3, bark: 1, mul: 1.6, tr: .016, fork: .36, top: .88, cy: .7, rx: .21, ry: .31, n: 27, cr: .066, cards: 30, size: .1, droop: .15, wob: .03, style: 1, seed: 41 },
  { name: 'chir', row: 4, bark: 2, mul: 1.4, tr: .019, fork: .34, top: .97, cy: .68, rx: .23, ry: .32, n: 30, cr: .062, cards: 32, size: .085, droop: .0, wob: .012, style: 2, seed: 59 },
  { name: 'jacaranda', row: 5, bark: 0, mul: 1.15, tr: .024, fork: .26, top: .55, cy: .66, rx: .43, ry: .31, n: 26, cr: .115, cards: 32, size: .15, droop: .22, wob: .045, style: 0, seed: 67 },
  { name: 'mulberry', row: 6, bark: 0, mul: .95, tr: .03, fork: .17, top: .5, cy: .57, rx: .44, ry: .4, n: 26, cr: .135, cards: 34, size: .165, droop: .28, wob: .03, style: 0, seed: 73 },
];
const rng = (s: number) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a: V3) => Math.hypot(a[0], a[1], a[2]), nrm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sst = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

class Mesh3 { // pos, normal, uv, k = (0 leaf | 1 + bark layer, ambient light, flutter, bend)
  p: number[] = []; n: number[] = []; u: number[] = []; k: number[] = []; i: number[] = []; c = 0;
  v(p: V3, n: V3, u: number, v: number, k: number, ao: number, fl: number) { this.p.push(...p); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.u.push(u, v); this.k.push(k, Math.max(0, Math.min(255, ao * 255)), fl * 255, 0); return this.c++; }
  tube(P: V3[], R: number[], sides: (r: number) => number, bark: number, tile: number, ao = .8) {
    const K = sides(Math.max(...R)), rep = Math.max(1, Math.round(Math.max(...R) * 6.283 / tile)); let ref: V3 = Math.abs(nrm(sub(P[1], P[0]))[1]) > .9 ? [1, 0, 0] : [0, 1, 0], L = 0, prev = -1;
    for (let j = 0; j < P.length; j++) { const d = nrm(sub(P[Math.min(P.length - 1, j + 1)], P[Math.max(0, j - 1)])), a = nrm(cross(d, ref)), b = cross(a, d); ref = cross(d, a); ref = [-ref[0], -ref[1], -ref[2]]; if (j) L += len(sub(P[j], P[j - 1])); const base = this.c; for (let q = 0; q <= K; q++) { const an = q / K * 6.28318, c = Math.cos(an), s = Math.sin(an), nn: V3 = [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s]; this.v(add(P[j], nn, R[j]), nn, q / K * rep, -L / tile, 1 + bark, ao, 0); } if (prev >= 0) for (let q = 0; q < K; q++) this.i.push(prev + q, prev + q + 1, base + q + 1, prev + q, base + q + 1, base + q); prev = base; }
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aK', new THREE.BufferAttribute(Uint8Array.from(this.k), 4)); g.setIndex(this.c > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g; }
}
interface Skel { S: Spec; clumps: V3[]; cs: number[]; chains: { p: V3[]; r: number[] }[] }
export function skeleton(S: Spec): Skel {
  const R = rng(S.seed * 7919), rr = (a: number, b: number) => a + (b - a) * R(), clumps: V3[] = [];
  if (S.style === 2) for (let i = 0; i < S.n; i++) { const t = (i + .5) / S.n, y = .4 + .555 * t, a = i * 2.39996 + rr(-.3, .3), r = S.rx * Math.sin(Math.min(1, (1 - t) * 1.25 + .1) * 1.7) * rr(.62, 1.08) * (i > S.n - 3 ? .2 : 1); clumps.push([Math.sin(a) * r, y + r * .12, Math.cos(a) * r]); if (r > .15) clumps.push([Math.sin(a + .35) * r * .55, y + .03, Math.cos(a + .35) * r * .55]); }
  else { let sep = S.cr * 1.25; for (let g = 0; clumps.length < S.n && g < 6000; g++) { if (g % 300 === 299) sep *= .94; const a = R() * 6.283, u = rr(-.72, 1), q = rr(.42, .92), s = Math.sqrt(Math.max(0, 1 - u * u)), lob = 1 + .2 * Math.sin(a * 2 + S.seed + u) + .17 * Math.sin(a * 3 + u * 5 + S.seed * 2), c: V3 = [Math.sin(a) * s * q * S.rx * lob, S.cy + u * q * S.ry * (u < 0 ? .85 : 1) * (1 + .22 * Math.sin(a * 2 + S.seed * 3)), Math.cos(a) * s * q * S.rx * lob]; if (clumps.every(o => Math.hypot(o[0] - c[0], (o[1] - c[1]) * 1.2, o[2] - c[2]) > sep)) clumps.push(c); } }
  // trunk, then every clump grows a limb from the nearest wood below it
  const N: { p: V3; par: number; load: number; d: V3 }[] = [], ch: number[][] = [[]], w1 = R() * 6, w2 = R() * 6, T = 9; for (let i = 0; i <= T; i++) { const y = -.03 + (S.top + .03) * i / T, k = S.wob * Math.min(1, y * 3); N.push({ p: [Math.sin(y * 5 + w1) * k - Math.sin(w1) * k * .3, y, Math.sin(y * 4 + w2) * k], par: i - 1, load: 0, d: [0, 1, 0] }); ch[0].push(i); }
  const o0: V3 = [0, S.fork, 0]; for (const c of [...clumps].sort((a, b) => len(sub(a, o0)) - len(sub(b, o0)))) {
    let b = 0, bd = 1e9; N.forEach((n, i) => { if (n.p[1] < S.fork * .92) return; if (S.style === 2 && i > T) return; const d = len(sub(c, n.p)) + Math.max(0, n.p[1] - c[1] + (S.style === 2 ? .01 : .05)) * 2.6 + (i <= T ? .02 : 0); if (d < bd) { bd = d; b = i; } });
    const s = N[b], D = len(sub(c, s.p)), out = nrm([c[0] - s.p[0], 0, c[2] - s.p[2]]), m = add(add(s.p, s.d, D * .22), S.style === 2 ? out : nrm(sub(c, s.p)), D * .36), chain = [b], K = D > .14 ? 4 : 3; let par = b; for (let k = 1; k <= K; k++) { const t = k / K, u = 1 - t, p: V3 = [0, 1, 2].map(i => u * u * s.p[i] + 2 * u * t * m[i] + t * t * c[i] + (k < K ? rr(-1, 1) * D * .035 : 0)) as V3; N.push({ p, par, load: 0, d: nrm(sub(p, N[par].p)) }); par = N.length - 1; chain.push(par); } ch.push(chain); for (let q = par; q >= 0; q = N[q].par) N[q].load++;
  }
  const tot = N[0].load || 1, rad = (i: number) => Math.max(.0022, S.tr * Math.pow(N[i].load / tot, .52));
  return { S, clumps, cs: clumps.map((_, i) => S.style === 2 ? rr(.85, 1.15) : i % 3 === 0 ? rr(1.05, 1.3) : rr(.62, .95)), chains: ch.map((c, q) => ({ p: c.map(i => N[i].p), r: c.map((i, k) => q ? (k ? rad(i) : Math.min(rad(c[1]) * 1.12, rad(i))) : rad(i) * (1 + .75 * Math.exp(-Math.max(0, N[i].p[1]) * 38))) })) };
}
export function treeGeometry(k: Skel, lod: 0 | 1) {
  const { S } = k, R = rng(S.seed * 104729 + lod), rr = (a: number, b: number) => a + (b - a) * R(), g = new Mesh3(), tile = S.bark === 1 ? .07 : .1; k.chains.forEach((c, i) => { if (lod && i && c.r[0] < .0042 && i % 2) return; const pick = lod && i ? [0, c.p.length - 1] : lod ? [0, 1, 3, 6, 9] : c.p.map((_, j) => j); g.tube(pick.map(j => c.p[j]), pick.map(j => c.r[j]), r => lod ? (i ? 3 : 5) : r > .015 ? 10 : r > .006 ? 6 : 4, S.bark, tile, i ? .55 : .85); });
  const shade = (v: V3, c: V3): [V3, number] => { const e: V3 = [v[0] / S.rx, (v[1] - S.cy) / S.ry, v[2] / S.rx], q = len(e), a = nrm(sub(v, c)), o = nrm(e), n = nrm([a[0] * .75 + o[0] * .6, a[1] * .75 + o[1] * .6 + .22, a[2] * .75 + o[2] * .6]); return [n, (.3 + .7 * sst(.25, 1.0, q)) * (.55 + .45 * sst(-.9, .5, a[1])) * (.62 + .38 * sst(.1, 1, len(sub(v, c)) / S.cr))]; };
  const card = (p: V3, d: V3, side: V3, s: number, col: number, seg: number, dr: number, c: V3, fl: number) => { let pr = -1; for (let j = 0; j <= seg; j++) { const t = j / seg, m = add(add(p, d, s * t), [0, -1, 0], s * dr * t * t), id = g.c; for (const q of [-.5, .5]) { const v = add(m, side, q * s), [n, ao] = shade(v, c); g.v(v, n, (col + .5 + q * .975) / 4, (S.row + .988 - t * .976) / 8, 0, ao, fl); } if (pr >= 0) g.i.push(pr, pr + 1, id + 1, pr, id + 1, id); pr = id; } };
  const rv = (): V3 => { const u = rr(-1, 1), a = R() * 6.283, s = Math.sqrt(1 - u * u); return [Math.sin(a) * s, u, Math.cos(a) * s]; };
  k.clumps.forEach((c, ci) => { const cs = k.cs[ci], o = nrm([c[0], (c[1] - S.cy) * .8 + .05, c[2]]);
    if (lod) { const D = S.cr * cs * (S.style ? 3.1 : 2.75); const b0 = R() * 3.14; for (let q = 0; q < 4; q++) { const n: V3 = q === 3 ? nrm([rr(-.35, .35), 1, rr(-.35, .35)]) : [Math.sin(b0 + q * 1.047), rr(-.2, .3), Math.cos(b0 + q * 1.047)], side = nrm(cross(n, Math.abs(n[1]) > .8 ? [Math.sin(b0), 0, Math.cos(b0)] : [0, 1, 0])), d = nrm(cross(side, n)), s = D * rr(.85, 1.1), cc = add(c, rv(), S.cr * .25); card(add(cc, d, -s / 2), d, side, s, 2 + (R() < .5 ? 0 : 1), 1, 0, c, R()); } return; }
    for (let q = 0; q < S.cards * cs * cs; q++) { let u = rv(); if (u[0] * o[0] + u[1] * o[1] + u[2] * o[2] < -.35) u = [-u[0], -u[1] * .6, -u[2]]; const flat = S.style === 2 ? .8 : .92, rd = S.cr * cs * rr(.3, 1.08), p: V3 = [c[0] + u[0] * rd, c[1] + u[1] * rd * flat, c[2] + u[2] * rd]; let d: V3 = S.style === 1 ? nrm([u[0] * .6 + rr(-.3, .3), -.75 + rr(-.35, .5), u[2] * .6 + rr(-.3, .3)]) : S.style === 2 ? nrm([u[0] + o[0] * .5, Math.abs(u[1]) * .5 + .55, u[2] + o[2] * .5]) : nrm([u[0] + rr(-.45, .45), u[1] * .8 + .12 + rr(-.35, .35), u[2] + rr(-.45, .45)]); const s = S.size * rr(.78, 1.2), side = nrm(cross(d, rv())), b = add(p, d, -s * .45); card(b, d, side, s, R() < .5 ? 0 : 1, 2, S.droop * rr(.4, 1.3), c, R()); if (q < 5) g.tube([c, add(b, d, s * .2)], [.0024, .0012], () => 3, S.bark, tile, .45); }
  });
  return g.build();
}
function tuftGeometry() { const g = new Mesh3(); for (let q = 0; q < 3; q++) { const a = q * 1.047 + .2, c = Math.cos(a) * .55, s = Math.sin(a) * .55, l = g.c; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) g.v([x * c + s * y * .18, y * .92, x * s - c * y * .18], nrm([x * c * .35, 1, x * s * .35]), (x * .975 + 1) / 2, .99 - y * .98, 0, y ? 1 : .5, q / 3); g.i.push(l, l + 1, l + 2, l, l + 2, l + 3); } return g.build(); }
function shrubGeometry() { const g = new Mesh3(), R = rng(991); for (let q = 0; q < 46; q++) { const a = R() * 6.283, u = R() ** .8, r = Math.sqrt(1 - u * u), d = nrm([Math.sin(a) * r, u + .25, Math.cos(a) * r]), p: V3 = [d[0] * .28 * R(), .05 + .4 * u, d[2] * .28 * R()], sd = nrm(cross(d, [R() - .5, R() - .5, R() - .5])), l = g.c, s = .42 + R() * .2; for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const v = add(add(p, d, s * y), sd, x * s); g.v(v, nrm([v[0], v[1] * .9 + .1, v[2]]), x * .975 + .5, .988 - y * .976, 0, .35 + .65 * sst(.1, .75, len(v)), R()); } g.i.push(l, l + 1, l + 2, l, l + 2, l + 3); } return g.build(); }

const COMMON = `uniform vec3 uCam; uniform float uTime; uniform vec3 uL; varying float vF; varying float vR;
  mat2 r2(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }`; // yaw as in three: x' = x c + z s
const VERT = `attribute vec4 aK, iP, iS; varying vec4 vK; varying vec3 vN; varying vec3 vWp; varying vec2 vT;
  vec3 place(vec3 p, out float show){ float d=distance(iP.xyz,uCam); vec2 e=uL.xy*.88; float nearF=1.-smoothstep(e.x,uL.x,d), midF=1.-smoothstep(e.y,uL.y,d); show=1.;
  #ifdef PLANT
    float s=iP.w*(1.-smoothstep(uL.z*.7,uL.z,d)*step(iS.w,99.)); vF=1.; show=step(.001,s); p*=s; p.xz=r2(iS.x)*p.xz; float g=p.y;
    p.x+=sin(uTime*1.7+iP.x*.6+aK.z*.02)*.06*g; p.z+=sin(uTime*1.3+iP.z*.7)*.04*g;
  #else
    #ifdef NEAR
      vF=nearF; show=step(.001,nearF);
    #elif defined(CAST)
      vF=1.; show=step(.001,midF); if(aK.x<.5) p.xz*=.93;
    #else
      vF=nearF>0.?-nearF:midF; show=step(.001,midF)*step(nearF,.999);
    #endif
    p.xz*=iS.z; p.xz=r2(iS.x)*p.xz; float hh=p.y; p*=iP.w; float g=sin(uTime*.55+iP.x*.02+iP.z*.013)*.6+.6, w=hh*hh*iP.w;
    p.x+=(sin(uTime*1.1+iP.x*.3)*.011+.008)*g*w; p.z+=sin(uTime*.9+iP.z*.3)*.009*g*w;
    if(aK.x<.5) p+=vec3(sin(uTime*2.3+aK.z*.13+iP.x),sin(uTime*2.9+aK.z*.21)*.7,cos(uTime*2.1+aK.z*.17))*.022*g*(.4+hh);
  #endif
    return p+iP.xyz; }`;
const DITH = `float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;
const LEAFA = `float leafA(sampler2D t, vec2 uv, vec2 sz){ vec2 a=dFdx(uv)*sz,b=dFdy(uv)*sz; float l=max(0.,.5*log2(max(dot(a,a),dot(b,b)))); return texture2D(t,uv).g*(1.+l*COV); }`;
// Light passing through a leaf from behind: tilt the normal so the ordinary light loop (with its shadows) does the work
const THRU = `
  #if NUM_DIR_LIGHTS > 0
    if(leafK>0.){ vec3 L=directionalLights[0].direction; float nl=dot(normal,L); if(nl<.25*TH){ float want=TH*mix(.25,.42,clamp((.25-nl)/1.25,0.,1.))*mix(.75,1.1,clamp(-dot(normalize(vViewPosition),L)*.5+.5,0.,1.)); vec3 tn=normal-L*nl; float tl=length(tn); tn=tl>1e-3?tn/tl:vec3(0.); normal=normalize(tn*sqrt(max(0.,1.-want*want))+L*want); diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,1.2,.62),clamp((.25-nl)*1.2,0.,1.)*leafK); }
      totalEmissiveRadiance+=diffuseColor.rgb*directionalLights[0].color*vec3(.04,.042,.026)*leafK; }
  #endif
`;
export class Trees {
  ready: Promise<void>; private u: Uni; private near: Inst[] = []; private mid: Inst[] = []; private tuft!: Inst; private shrub!: Inst; private far!: THREE.MeshStandardMaterial; private quad = new THREE.PlaneGeometry(1, 1);
  private ch = new Map<string, { ox: number; oz: number; n: number; P: Float32Array; S: Float32Array; m: THREE.Mesh | null }>(); private pl = new Map<string, { ox: number; oz: number; d: Float32Array }>(); private last = new THREE.Vector3(1e9, 0, 0); private dirty = true; private q = -1; private cut = new THREE.Vector3(30, 150, 40); private want = new THREE.Vector3(30, 150, 40); private ok = false; group = new THREE.Group();
  stats = { near: 0, mid: 0, far: 0, tris: 0 };
  constructor(scene: THREE.Object3D, base: string, U: Uni) {
    this.u = { uTime: U.uTime, uCam: U.uCam, uL: { value: this.cut }, tLeaf: { value: null }, tLeafN: { value: null }, tBark: { value: null }, tBarkN: { value: null }, tImp: { value: null }, tImpN: { value: null } }; this.group.name = 'trees'; scene.add(this.group);
    const mk = (g: THREE.BufferGeometry, def: string, cap: number, cast: boolean) => { const o = new Inst(g, this.material(def), cap); o.m.receiveShadow = true; if (cast) { casts(o.m, 0, 1); o.m.customDepthMaterial = this.depth(); } this.group.add(o.m); return o; };
    for (const S of SPECIES) { const k = skeleton(S); this.near.push(mk(treeGeometry(k, 0), 'NEAR', 64, false)); this.mid.push(mk(treeGeometry(k, 1), 'MID', 700, true)); this.near[this.near.length - 1].m.name = 'tree-' + S.name; }
    this.tuft = mk(tuftGeometry(), 'PLANT', 4000, false); this.shrub = mk(shrubGeometry(), 'PLANT', 300, false); this.far = this.impostor(); this.ready = this.load(base);
  }
  private async load(base: string) {
    const bmp = async (f: string) => { const r = await fetch(base + 'trees/' + f); if (!r.ok) throw new Error('Tree file missing: ' + f); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }); }, tex = (b: ImageBitmap, c: boolean, an: number) => { const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = an; if (c) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    const arr = (b: ImageBitmap, c: boolean) => { const s = b.width, n = b.height / s, x = new OffscreenCanvas(s, b.height).getContext('2d')!; x.drawImage(b, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, s, b.height).data.buffer), s, s, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (c) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    const [a, b, c, d, e, f] = await Promise.all(['leaf.webp', 'leafn.webp', 'bark.webp', 'barkn.webp', 'imp.webp', 'impn.webp'].map(bmp)); const u = this.u; u.tLeaf.value = tex(a, true, 4); u.tLeafN.value = tex(b, false, 4); u.tBark.value = arr(c, true); u.tBarkN.value = arr(d, false); u.tImp.value = tex(e, true, 1); u.tImpN.value = tex(f, false, 1); this.ok = this.dirty = true;
  }
  private patch<T extends THREE.Material>(m: T, def: string, f: (s: any) => void): T { m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); f(s); s.vertexShader = `#define ${def}\n` + s.vertexShader; s.fragmentShader = `#define ${def}\n#define COV .2\n#define TH ${def === 'FAR' ? '.45' : '1.'}\n` + s.fragmentShader; }; m.customProgramCacheKey = () => 'tree-' + def; return m; }
  private material(def: string) {
    return this.patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, metalness: 0, envMapIntensity: .6 }), def, s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}\n${VERT}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; objectNormal.xz=r2(iS.x)*objectNormal.xz; vN=objectNormal; vR=iS.y; vK=aK;')
        .replace('#include <begin_vertex>', `float show; vec3 transformed=place(position,show); if(show<.5) transformed=iP.xyz-vec3(0.,50.,0.); vWp=transformed;\n#ifdef PLANT\n float cl=mod(iS.w,100.); vT=vec2((mod(cl,4.)+uv.x)/4.,(floor(cl/4.)+uv.y)/8.);\n#else\n vT=uv;\n#endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform vec3 uCam; uniform sampler2D tLeaf,tLeafN; uniform sampler2DArray tBark,tBarkN; varying vec4 vK; varying vec3 vN,vWp; varying vec2 vT; varying float vF,vR; float leafK; ${DITH} ${LEAFA}`)
        .replace('#include <map_fragment>', `float di=ign(gl_FragCoord.xy); if(vF>=0.? di>=vF : di<-vF) discard; leafK=vK.x<.5?1.:0.; vec3 tl=vec3(0.); vec3 WN=normalize(vN);
          if(leafK>.5){ float a=leafA(tLeafN,vT,vec2(2048.,4096.)); vec3 fn=normalize(cross(dFdx(vWp),dFdy(vWp))); float eg=abs(dot(fn,normalize(uCam-vWp))); a*=smoothstep(.06,.3,eg); if(a<.45) discard; diffuseColor.rgb=texture2D(tLeaf,vT).rgb; vec2 t=(texture2D(tLeafN,vT).rb-.5)*2.; vec3 X=normalize(cross(vec3(0.,1.,.01),WN)),Y=cross(WN,X); WN=normalize(WN+(X*t.x+Y*t.y)*.75);
            diffuseColor.rgb*=mix(vec3(.86,.95,.9),vec3(1.18,1.06,.95),vR); }
          else { vec3 q=vec3(vT,vK.x-1.); diffuseColor.rgb=texture(tBark,q).rgb; if(vK.x>1.5&&vK.x<2.5){ float l=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb=vec3(.62,.57,.48)*(.55+3.2*l); } vec3 t=texture(tBarkN,q).rgb*2.-1.; vec3 p1=dFdx(vWp),p2=dFdy(vWp); vec2 u1=dFdx(vT),u2=dFdy(vT); vec3 T=normalize(p1*u2.y-p2*u1.y),B=normalize(cross(WN,T)); float o=sign(u1.x*u2.y-u2.x*u1.y); if(T==T) WN=normalize(WN*max(t.z,.3)+(T*t.x*o-B*t.y)*1.1); }
          diffuseColor.rgb*=mix(.45,1.,vK.y/255.);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=leafK>.5?.62:.92;').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(WN,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>', THRU).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n float sk=mix(1.,.3*smoothstep(.1,.6,dot(normal,normalize(vViewPosition))),leafK); material.specularColor*=sk; material.specularColorBlended*=sk; material.specularF90*=sk*.5;');
    });
  }
  private depth() { return this.patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), 'CAST', s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}\n${VERT}`).replace('#include <begin_vertex>', 'float show; vec3 transformed=place(position,show); if(show<.5) transformed=iP.xyz-vec3(0.,50.,0.); vT=uv; vK=aK;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLeafN; varying vec2 vT; varying vec4 vK;').replace('#include <map_fragment>', 'if(vK.x<.5&&texture2D(tLeafN,vT).g<.4) discard;'); }); }
  private impostor() {
    return this.patch(new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, envMapIntensity: .6 }), 'FAR', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${COMMON}\nattribute vec4 iP,iS; varying vec2 vT; varying vec3 vX,vY,vZ;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace('#include <begin_vertex>', `vec3 wc=(modelMatrix*vec4(iP.xyz,1.)).xyz; float d=distance(wc,uCam); vF=1.-smoothstep(uL.y*.88,uL.y,d); vR=iS.y; wc.y+=iP.w*.5; vZ=normalize(uCam-wc); vX=normalize(cross(vec3(0.,1.,0.),vZ)); vY=cross(vZ,vX);
          float el=vZ.y<.3?0.:vZ.y<.78?1.:2., az=mod(floor((atan(vZ.x,vZ.z)-iS.x)/6.2831853*8.+.5),8.), id=iS.w*24.+el*8.+az; vT=(vec2(mod(id,16.),floor(id/16.))+vec2(position.x+.5,.5-position.y))/vec2(16.,11.);
          vec3 transformed=vF>.999?iP.xyz-vec3(0.,80.,0.):iP.xyz+vec3(0.,iP.w*.5,0.)+(vX*position.x*iS.z+vY*position.y)*iP.w*1.24;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tImp,tImpN; varying vec2 vT; varying vec3 vX,vY,vZ; varying float vF,vR; float leafK; ${DITH} ${LEAFA}`)
        .replace('#include <map_fragment>', `if(ign(gl_FragCoord.xy)<vF) discard; if(leafA(tImpN,vT,vec2(2048.,1408.))<.42) discard; leafK=.8; vec4 t=texture2D(tImpN,vT); vec2 n=(t.rb-.5)*2.; vec3 WN=normalize(vX*n.x+vY*n.y+vZ*sqrt(max(.05,1.-dot(n,n)))); diffuseColor.rgb=texture2D(tImp,vT).rgb*.82*mix(vec3(.86,.95,.9),vec3(1.18,1.06,.95),vR);`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(WN,0.)).xyz); vec3 nonPerturbedNormal=normal;').replace('#include <normal_fragment_maps>', THRU).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n float sk=mix(1.,.3*smoothstep(.1,.6,dot(normal,normalize(vViewPosition))),leafK); material.specularColor*=sk; material.specularColorBlended*=sk; material.specularF90*=sk*.5;');
    });
  }
  /** trees: x,y,z,height,type (0 broadleaf, 1 pine, 2 eucalyptus) relative to the chunk origin */
  setChunk(key: string, ox: number, oz: number, t: Float32Array) {
    this.dropTrees(key); const n = t.length / 5, P = new Float32Array(n * 4), S = new Float32Array(n * 4); let top = 0, lo = 1e9; for (let i = 0; i < n; i++) { const x = t[i * 5], z = t[i * 5 + 2], h = (a: number) => { const v = Math.sin((x + ox) * 12.9898 + (z + oz) * 78.233 + a * 37.7) * 43758.5453; return v - Math.floor(v); }, ty = t[i * 5 + 4], r = h(1), s = ty === 1 ? 4 : ty === 2 ? 3 : r < .26 ? 0 : r < .5 ? 1 : r < .7 ? 2 : r < .82 ? 5 : 6, H = t[i * 5 + 3] * SPECIES[s].mul; P.set([x, t[i * 5 + 1], z, H], i * 4); S.set([h(2) * 6.283, h(3), .88 + h(4) * .28, s], i * 4); top = Math.max(top, t[i * 5 + 1] + H); lo = Math.min(lo, t[i * 5 + 1]); }
    let m: THREE.Mesh | null = null; if (n) { const g = new THREE.InstancedBufferGeometry(); g.index = this.quad.index; g.setAttribute('position', this.quad.attributes.position); g.setAttribute('normal', this.quad.attributes.normal); g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n; const c = new THREE.Vector3(); let r = 0; for (let i = 0; i < n; i++) c.x += P[i * 4] / n, c.z += P[i * 4 + 2] / n; c.y = (lo + top) / 2; for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(P[i * 4] - c.x, P[i * 4 + 2] - c.z)); g.boundingSphere = new THREE.Sphere(c, Math.hypot(r + 6, (top - lo) / 2 + 2)); m = new THREE.Mesh(g, this.far); m.position.set(ox, 0, oz); m.updateMatrix(); m.matrixAutoUpdate = false; m.visible = this.ok; this.group.add(m); m.updateMatrixWorld(); }
    this.ch.set(key, { ox, oz, n, P, S, m }); this.dirty = true;
  }
  private dropTrees(key: string) { const c = this.ch.get(key); if (!c) return; if (c.m) { this.group.remove(c.m); const g = c.m.geometry as THREE.InstancedBufferGeometry; g.index = null; g.deleteAttribute('position'); g.deleteAttribute('normal'); g.dispose(); } this.ch.delete(key); this.dirty = true; }
  dropChunk(key: string) { this.dropTrees(key); if (this.pl.delete(key)) this.dirty = true; }
  /** plants: x,y,z,size(m),kind relative to the chunk origin. 0 green grass, 1 dry grass, 2 weeds, 3 leafy shrub, 4 bougainvillea */
  setPlants(key: string, ox: number, oz: number, d: Float32Array) { this.pl.set(key, { ox, oz, d }); this.dirty = true; }
  update(cam: THREE.Vector3, quality: number) {
    if (!this.ok) return; const Q = [[5, 22, 90, 85, 22], [12, 32, 190, 150, 34], [20, 48, 330, 200, 42], [40, 65, 560, 240, 55]][Math.max(0, Math.min(3, quality))], [nN, nD, nM, mD, pD] = Q;
    this.cut.lerp(this.want, .06); if (!this.dirty && this.q === quality && this.last.distanceToSquared(cam) < 64) return; const first = this.last.x > 1e8 || this.last.distanceTo(cam) > 120; this.last.copy(cam); this.dirty = false; this.q = quality;
    const L: [number, number, number, number, number, number, number, number, number][] = []; for (const c of this.ch.values()) { if (c.m) { c.m.visible = true; const bs = c.m.geometry.boundingSphere!, d = Math.hypot(bs.center.x + c.ox - cam.x, bs.center.z + c.oz - cam.z) - bs.radius; (c.m.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.ceil(c.n * (d > 700 && quality < 2 ? .6 : 1)); if (d > mD + 20) continue; } for (let i = 0; i < c.n; i++) { const x = c.P[i * 4] + c.ox, y = c.P[i * 4 + 1], z = c.P[i * 4 + 2] + c.oz, d = Math.hypot(x - cam.x, y - cam.y, z - cam.z); if (d < mD + 10) L.push([d, x, y, z, c.P[i * 4 + 3], c.S[i * 4], c.S[i * 4 + 1], c.S[i * 4 + 2], c.S[i * 4 + 3]]); } }
    L.sort((a, b) => a[0] - b[0]); this.want.set(Math.min(nD, L[nN]?.[0] ?? nD), Math.min(mD, L[nM]?.[0] ?? mD), pD); if (this.want.x > this.want.y * .8) this.want.x = this.want.y * .8; if (first) this.cut.copy(this.want);
    const a = Math.max(this.want.x, this.cut.x) + 9, b = Math.max(this.want.y, this.cut.y) + 9; for (const o of [...this.near, ...this.mid, this.tuft, this.shrub]) o.n = 0; for (const t of L) { if (t[0] < a) this.near[t[8]].add(t); if (t[0] < b) this.mid[t[8]].add(t); else break; }
    for (const c of this.pl.values()) { const d = c.d; if (c.ox > cam.x + 60 || c.oz > cam.z + 60 || c.ox + 480 < cam.x - 60 || c.oz + 480 < cam.z - 60) continue; for (let i = 0; i < d.length; i += 5) { const x = d[i] + c.ox, z = d[i + 2] + c.oz, k = d[i + 4], q = Math.hypot(x - cam.x, d[i + 1] - cam.y, z - cam.z), r = Math.abs(Math.sin(x * 91.7 + z * 47.3) * 9973) % 1; if (k < 3) { if (q < pD + 9) this.tuft.add([q, x, d[i + 1], z, d[i + 3], r * 6.283, r, 1, 28 + k]); } else if (q < 150) this.shrub.add([q, x, d[i + 1], z, d[i + 3], r * 6.283, r, 1, 100 + (k === 3 ? 8 : 31)]); } }
    let tr = 0; for (const o of [...this.near, ...this.mid, this.tuft, this.shrub]) { o.flush(); tr += o.n * o.tris; } this.stats = { near: this.near.reduce((s, o) => s + o.n, 0), mid: this.mid.reduce((s, o) => s + o.n, 0), far: [...this.ch.values()].reduce((s, c) => s + c.n, 0), tris: tr };
  }
}
class Inst { // one species at one level of detail: positions are world space, so the mesh itself never moves
  m: THREE.Mesh; n = 0; P: THREE.InstancedBufferAttribute; S: THREE.InstancedBufferAttribute; g = new THREE.InstancedBufferGeometry(); tris: number;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, public cap: number) { this.g.index = src.index; for (const k in src.attributes) this.g.setAttribute(k, src.attributes[k]); this.tris = src.index!.count / 3; this.P = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.S = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.P.usage = this.S.usage = THREE.DynamicDrawUsage; this.g.setAttribute('iP', this.P); this.g.setAttribute('iS', this.S); this.g.instanceCount = 0; this.m = new THREE.Mesh(this.g, mat); this.m.frustumCulled = false; this.m.matrixAutoUpdate = false; this.m.visible = false; }
  add(t: number[]) { if (this.n >= this.cap) return; this.P.setXYZW(this.n, t[1], t[2], t[3], t[4]); this.S.setXYZW(this.n, t[5], t[6], t[7], t[8]); this.n++; }
  flush() { this.g.instanceCount = this.n; this.m.visible = this.n > 0; if (!this.n) return; for (const a of [this.P, this.S]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}
