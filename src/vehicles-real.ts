import * as THREE from 'three';
import type { VehicleGeo, LodGeo } from './vehicles';
import { TYPES } from './models';
// Real car shapes converted by tools/vehicles/build.mjs from CC-BY models (credits in README and the help panel)
interface Part { p: [number, number]; n: [number, number]; m: [number, number]; h: [number, number]; i: [number, number]; w: number; u?: [number, number] }
interface Head { tex?: number; table: number[][]; hubs: number[][]; plates: number[][] | null; box: number[]; lods: Part[][]; scale: number }
const raw = new Map<string, { h: Head; b: ArrayBuffer; o: number }>();
export const REAL = ['mehran', 'bolan', 'swift', 'corolla', 'civic', 'city', 'prado', 'hilux', 'cg125', 'rickshaw', 'hiace', 'suzuki', 'supra', 'minicab'];
export const loadReal = (base: string, ids = REAL) => Promise.all(ids.map(async id => { if (raw.has(id)) return; const b = await (await fetch(`${base}vehicles/${id}.bin`)).arrayBuffer(), n = new DataView(b).getUint32(0, true); raw.set(id, { h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, o: 4 + n }); if (raw.get(id)!.h.tex) pics.set(id, await sheets(`${base}vehicles/${id}`)); }));
// models whose detail is a picture: colour + paint class, and roughness + lamps, in the layout the vehicle shader reads
const pics = new Map<string, readonly [THREE.Texture, THREE.Texture]>();
export const realTex = (id: string) => pics.get(id);
async function sheets(p: string) {
  const px = async (u: string) => { const i = await createImageBitmap(await (await fetch(u)).blob(), { colorSpaceConversion: 'none' }), g = new OffscreenCanvas(i.width, i.height).getContext('2d')!; g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
  const [c, m] = await Promise.all([px(p + '-c.webp'), px(p + '-m.webp')]), A = new Uint8Array(c.data), B = new Uint8Array(A.length); for (let i = 0; i < A.length; i += 4) { A[i + 3] = m.data[i]; B[i] = m.data[i + 1]; B[i + 1] = 128; B[i + 2] = m.data[i + 2]; }
  const mk = (q: Uint8Array<ArrayBuffer>, srgb: boolean) => { const t = new THREE.DataTexture(q, c.width, c.height); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }; return [mk(A, true), mk(B, false)] as const;
}
export const hasReal = (id: string) => raw.has(id);
// number plates: [y, z rear, y, z front], metres; taken from the model when it has its own
const PL: Record<string, number[]> = { bolan: [.5, -1.64, .42, 1.63], swift: [.72, -1.92, .5, 1.95], corolla: [.6, -2.06, .4, 2.07], civic: [.78, -2.2, .4, 2.335], city: [.8, -2.2, .42, 2.3], prado: [.95, -2.4, .6, 2.46], hilux: [.62, -2.65, .55, 2.64], cg125: [.6, -.96], rickshaw: [.52, -1.33], hiace: [.62, -2.2, .5, 2.2], suzuki: [.5, -1.75, .42, 1.63], supra: [.6, -2.13, .36, 2.17], minicab: [.5, -1.69, .4, 1.69] };
export function realVehicle(id: string): VehicleGeo & { hero: LodGeo } {
  const { h, b, o } = raw.get(id)!, bike = TYPES.find(t => t.id === id)?.kind === 'bike';
  const part = (g: Part, plates: boolean): THREE.BufferGeometry | null => { if (!g.i[1]) return null; const P = new Int16Array(b, o + g.p[0], g.p[1]), N = new Int8Array(b, o + g.n[0], g.n[1]), M = new Uint8Array(b, o + g.m[0], g.m[1]), H = new Uint8Array(b, o + g.h[0], g.h[1]), I = g.w === 4 ? new Uint32Array(b, o + g.i[0], g.i[1]) : new Uint16Array(b, o + g.i[0], g.i[1]);
    const q = plates ? (h.plates?.length ? Math.min(2, h.plates.length) : PL[id].length / 2) * 4 : 0, n = M.length, p = new Float32Array((n + q) * 3), nn = new Float32Array((n + q) * 3), c = new Float32Array((n + q) * 3), m = new Float32Array((n + q) * 4), u = new Float32Array((n + q) * 2), hb = new Float32Array((n + q) * 4), ix = new Uint32Array(I.length + q * 1.5); ix.set(I);
    for (let i = 0; i < n; i++) { const t = h.table[M[i]], w = h.hubs[H[i]]; for (let k = 0; k < 3; k++) { p[i * 3 + k] = P[i * 3 + k] / 32767 * h.scale; nn[i * 3 + k] = N[i * 3 + k] / 127; c[i * 3 + k] = t[k]; } m.set([t[3], t[4], t[5], t[6]], i * 4); if (w[3]) hb.set([w[0], w[1], w[2], w[3]], i * 4); }
    if (g.u) u.set(new Float32Array(b, o + g.u[0], g.u[1]));
    if (q) { const L = PL[id], W = bike ? .1 : .24, Hh = bike ? .07 : .062; let k = n; const T = h.plates?.length ? h.plates.map(v => [v[0], v[1], v[2]]) : [[0, L[0], L[1]], ...(L.length > 2 ? [[0, L[2], L[3]]] : [])]; for (const [x, y, z] of T.slice(0, 2)) { const s = Math.sign(z) || 1, Z = z + s * .012; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, d], j) => { p.set([x + a * W * s, y + d * Hh, Z], (k + j) * 3); nn.set([0, 0, s], (k + j) * 3); c.set([1, 1, 1], (k + j) * 3); m.set([0, .42, 0, 11], (k + j) * 4); u.set([(a + 1) / 2, (1 - d) / 2], (k + j) * 2); }); ix.set([k, k + 1, k + 2, k, k + 2, k + 3], I.length + (k - n) * 1.5); k += 4; } }
    const G = new THREE.BufferGeometry(), A = (s: string, v: Float32Array, z: number) => G.setAttribute(s, new THREE.BufferAttribute(v, z)); A('position', p, 3); A('normal', nn, 3); A('color', c, 3); A('aM', m, 4); A('aHub', hb, 4); A('uv', u, 2); G.setIndex(new THREE.BufferAttribute(n > 65000 ? ix : new Uint16Array(ix), 1)); return G; };
  const lod = (k: number): LodGeo => ({ opaque: part(h.lods[k][0], k < 3)!, glass: part(h.lods[k][1], false) }), t = h.lods.map(l => (l[0].i[1] + l[1].i[1]) / 3);
  // the far level has no see-through glass: draw it as dark glass with the body
  const far = lod(3); return { hero: lod(0), near: lod(1), mid: lod(2), far: { opaque: far.opaque, glass: null }, tris: [t[1], t[2], t[3]] };
}
