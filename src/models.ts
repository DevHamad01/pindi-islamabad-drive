import * as THREE from 'three';
import type { TrailSpec } from './trailer';
// Procedural vehicle + people models. Vehicles face +z; right hand drive (driver on -x)
type V3 = [number, number, number];
type Mat = [paint: number, rough: number, metal: number, light: number]; // light: 1 head, 2 tail, 3 always
const P: Mat = [1, .3, .25, 0], GL: Mat = [0, .06, .1, 0], BK: Mat = [0, .75, 0, 0], CR: Mat = [0, .22, .9, 0], RB: Mat = [0, .92, 0, 0], ML: Mat = [0, .5, .5, 0], MT: Mat = [0, .85, 0, 0];
const cGL = [.035, .05, .06], cBK = [.025, .025, .028], cCR = [.75, .76, .78], cRB = [.02, .02, .022];
const hex = (h: number) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

export class VB {
  p: number[] = []; n: number[] = []; c: number[] = []; m: number[] = []; h: number[] = []; hub = [0, 0, 0, 0];
  tri(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, col: number[], mt: Mat) { this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc); for (let i = 0; i < 3; i++) { this.c.push(...col); this.m.push(...mt); this.h.push(...this.hub); } }
  quad(a: V3, b: V3, c: V3, d: V3, col: number[], mt: Mat) { const u = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), v = new THREE.Vector3(...c).sub(new THREE.Vector3(...a)), n = u.cross(v).normalize().toArray() as V3; this.tri(a, b, c, n, n, n, col, mt); this.tri(a, c, d, n, n, n, col, mt); }
  geo(g: THREE.BufferGeometry, col: number[], mt: Mat, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], sc: V3 = [1, 1, 1]) {
    const q = g.index ? g.toNonIndexed() : g; q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...sc)));
    const a = q.attributes.position.array, b = q.attributes.normal.array; for (let i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(b[i]); } for (let i = 0; i < a.length / 3; i++) { this.c.push(...col); this.m.push(...mt); this.h.push(...this.hub); } return this;
  }
  box(w: number, h: number, d: number, pos: V3, col: number[], mt: Mat, rot: V3 = [0, 0, 0]) { return this.geo(new THREE.BoxGeometry(w, h, d), col, mt, pos, rot); }
  cyl(r: number, l: number, pos: V3, col: number[], mt: Mat, rot: V3 = [0, 0, 0], k = 12, r2 = r) { return this.geo(new THREE.CylinderGeometry(r2, r, l, k), col, mt, pos, rot); }
  tube(a: V3, b: V3, r: number, col: number[], mt: Mat, k = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q); return this.geo(new THREE.CylinderGeometry(r, r, l, k), col, mt, A.add(B).multiplyScalar(.5).toArray() as V3, [e.x, e.y, e.z]); }
  mir(f: (s: number) => void) { f(1); f(-1); return this; }
  build() { const g = new THREE.BufferGeometry(), f = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aM', this.m, 4); f('aHub', this.h, 4); g.computeBoundingSphere(); return g; }
}
export interface VType { id: string; name: string; kind: 'car' | 'bike' | 'rick' | 'big'; L: number; W: number; H: number; wb: number; top: number; acc: number; brake: number; seat: V3; cols: number[]; mass: number; note: string; play?: boolean; trail?: TrailSpec }
const T = (id: string, name: string, kind: VType['kind'], d: [number, number, number, number], top: number, acc: number, seat: V3, cols: number[], mass: number, note: string, play = true, trail?: TrailSpec): VType => ({ id, name, kind, L: d[0], W: d[1], H: d[2], wb: d[3], top: top / 3.6, acc, brake: kind === 'bike' ? 7 : 8.5, seat, cols, mass, note, play, trail });
const W = 0xeceae4, SV = 0xa9adb0, GY = 0x4a4e52, BKc = 0x111214, RD = 0x9c1518, BL = 0x1c3a68, GN = 0x23412f, BE = 0xb9aa8a;
export const TYPES: VType[] = [
  T('mehran', 'Suzuki Mehran', 'car', [3.3, 1.42, 1.37, 2.13], 135, 3.6, [-.34, .46, -.05], [W, W, SV, RD, BL, GY, BE], 650, '800cc, 5 gear, har gali ka badshah'),
  T('swift', 'Suzuki Swift', 'car', [3.855, 1.735, 1.53, 2.465], 165, 4.4, [-.38, .56, .02], [W, RD, GY, SV, BL, BKc], 900, '1200cc, 2022 model hatchback'),
  T('corolla', 'Toyota Corolla 86', 'car', [4.135, 1.635, 1.32, 2.43], 160, 3.9, [-.36, .44, .0], [W, W, SV, RD, 0x5c4a38, BL], 940, '1986 model, Pindi ki purani shaan'),
  T('civic', 'Honda Civic', 'car', [4.63, 1.8, 1.416, 2.7], 215, 5.8, [-.4, .46, .02], [W, BKc, GY, BL, RD, SV], 1300, '2016 model, 1.5 turbo'),
  T('city', 'Honda City', 'car', [4.553, 1.748, 1.467, 2.6], 180, 4.6, [-.38, .5, .03], [W, SV, GY, BKc, 0x7c6a52], 1110, 'naya model, 1.5 sedan'),
  T('prado', 'Toyota Land Cruiser V8', 'car', [4.95, 1.98, 1.87, 2.76], 195, 5.2, [-.46, .94, .1], [W, BKc, BKc, SV, GY], 2600, 'V8, Islamabad ki sarkari sawari'),
  T('hilux', 'Toyota Hilux Revo', 'car', [5.33, 1.9, 1.83, 3.05], 175, 4.4, [-.44, .86, .45], [W, W, GY, BKc, SV, 0x7a2e1c], 2000, 'double cabin pickup'),
  T('bolan', 'Suzuki Bolan (Carry Daba)', 'car', [3.255, 1.4, 1.8, 1.83], 115, 3.1, [-.34, .82, .72], [W, W, 0xd8d6cc, SV], 780, 'carry daba, school van'),
  T('supra', 'Toyota GR Supra', 'car', [4.379, 1.865, 1.292, 2.47], 250, 8.2, [-.36, .22, -.36], [RD, 0xd9a514, W, BKc, GY, BL], 1540, '3.0 turbo, raat ko Margalla Road par'),
  T('minicab', 'Mitsubishi Minicab', 'car', [3.395, 1.475, 1.81, 2.2], 115, 3, [-.34, .64, .72], [W, W, SV, 0xd8d6cc], 720, 'chhota Japani pickup, saman dhone wala'),
  T('cd70', 'Honda CD 70', 'bike', [1.9, .76, 1.05, 1.2], 85, 3.4, [0, .81, -.22], [0xb0141a, 0xb0141a, BKc, 0x1b3f8a], 82, 'Pakistan ki number 1 bike'),
  T('cg125', 'Honda CG 125', 'bike', [1.96, .76, 1.08, 1.2], 115, 4.8, [0, .82, -.22], [0xa50f14, BKc, BKc], 105, '125 ki awaz, alag pehchan'),
  T('rickshaw', 'CNG Rickshaw', 'rick', [2.65, 1.3, 1.72, 1.95], 60, 2.4, [0, .7, .12], [0x1c6b3c, 0x1c6b3c, 0x1f56a5, 0xd4a514], 380, 'teen pahiye, har jagah ghus jaye'),
  T('suzuki', 'Suzuki Ravi', 'big', [3.65, 1.42, 1.87, 1.83], 80, 2.4, [-.34, .82, .72], [W, 0xd8d6cc, 0x2c5f94], 1000, 'local sawari wali Suzuki', false),
  T('hiace', 'Toyota Hiace 1982', 'big', [4.42, 1.68, 1.88, 2.39], 130, 3, [-.38, .85, 1.1], [W, W, W, SV], 2000, 'wagon, route 1 se 21 tak', false),
  T('truck', 'Phool Patti Truck', 'big', [8.2, 2.5, 3.9, 4.6], 85, 1.5, [-.6, 1.75, 3.0], [0xb8231f, 0x1f5fc0, 0x1d7a45], 9000, 'truck art wala Bedford'),
  T('metro', 'Metro Bus', 'big', [12, 2.55, 3.2, 6], 70, 1.3, [-.7, 1.35, 5.2], [0xb3191f], 14000, 'Rawalpindi Islamabad Metrobus', false),
  T('metrobus', 'Metro Bus (18 m)', 'big', [9.9, 2.55, 3.3, 5.2], 80, 1.5, [-.7, 1.35, 4.2], [0xc21a18], 13000, 'do hisson wali lal bus', true, { id: 'metrorear', hitch: -4.6, len: 5, L: 8.45, front: .35, max: .8, up: 0 }),
  T('metrorear', 'Metro Bus (pichla hissa)', 'big', [8.45, 2.55, 3.3, 5], 80, 1, [0, 0, 0], [0xc21a18], 8000, '', false),
  T('coach', 'Bari Bus (coach)', 'big', [12, 2.55, 3.7, 6.3], 120, 2, [-.7, 1.7, 5.0], [0xeceae4, 0xeceae4, 0xc9a86a], 15000, '45 seat, motorway wali bus'),
  T('minibus', 'Mini Bus', 'big', [6.95, 2.06, 2.65, 3.95], 110, 2.4, [-.6, 1.1, 2.6], [0xeceae4, 0xeceae4, 0xd9d4c4], 5000, '26 seat, daftar aur school wali'),
  T('dumper', 'Dumper', 'big', [8.1, 2.5, 3.2, 4.95], 90, 1.7, [-.62, 1.75, 3.0], [0xd8a012, 0xd8a012, 0x1f5fa8, 0xb8231f], 19000, 'bajri se bhara, 10 pahiye'),
  T('tanker', 'Oil Tanker', 'big', [9.15, 2.5, 3.2, 5.65], 90, 1.6, [-.62, 1.75, 3.5], [0xeceae4, 0xb8231f, 0x1d6b3e], 21000, 'aag se door rakho'),
  T('trailer', 'Container Trailer', 'big', [5.95, 2.5, 3.75, 3.5], 95, 1.6, [-.62, 1.85, 2.2], [0xb8231f, 0x1f4f8f, 0xeceae4, 0x1d6b3e], 9000, '40 foot container, mor dekh kar kaato', true, { id: 'container', hitch: -1.5, len: 8.6, L: 12.25, front: 1.15, max: 1.35, up: 0 }),
  T('container', 'Container', 'big', [12.25, 2.5, 4, 8], 95, 1, [0, 0, 0], [0x8c2f1c], 22000, '', false),
  T('tractor', 'Tractor Trolley', 'big', [3.5, 1.95, 2.4, 1.98], 42, 2.2, [0, 1.02, -.72], [0xb3221c, 0x1f56a5, 0xb3221c], 2600, 'eenton se bhari trolley ke saath', true, { id: 'trolley', hitch: -1.7, len: 2.75, L: 3.7, front: -.75, max: 1.2, up: 0 }),
  T('trolley', 'Trolley', 'big', [3.7, 2.1, 1.7, 2], 42, 1, [0, 0, 0], [0xb3221c], 3500, '', false),
];
export const TI: Record<string, number> = Object.fromEntries(TYPES.map((t, i) => [t.id, i]));
