import * as THREE from 'three';
import { Art, materialSet, MB, type MatSet } from './vehicles-core';
import { buildCar, CARS } from './vehicles-cars';
import { BIKES } from './vehicles-bikes';
import { BIGS as B0 } from './vehicles-big';
import { HEAVY } from './vehicles-heavy';
import { hasReal, realTex, realVehicle } from './vehicles-real';
export { loadReal, REAL } from './vehicles-real';
const BIGS = { ...B0, ...HEAVY };
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); t.needsUpdate = true; return t; };
export { cockpit } from './vehicles-cockpit';
export { PLATES } from './vehicles-core';
// Every vehicle id of TYPES -> geometry for three distances + its materials
export interface LodGeo { opaque: THREE.BufferGeometry; glass: THREE.BufferGeometry | null }
export interface VehicleGeo { hero?: LodGeo; near: LodGeo; mid: LodGeo; far: LodGeo; tris: [number, number, number] }
const layout = new Map<string, ReturnType<Art['car']>>(); // uv layout only, no drawing kept
function sheetOf(id: string) { let s = layout.get(id); if (!s) { const c = CARS[id]; const a = Object.create(Art.prototype) as Art; s = a.car(c.L, c.W, c.H); layout.set(id, s); } return s; }
export function buildVehicle(id: string): VehicleGeo {
  if (hasReal(id)) return realVehicle(id);
  const f = (q: number): [LodGeo, number] => { const r: { body: MB; glass: MB | null } = CARS[id] ? buildCar(CARS[id], q, sheetOf(id)) : BIKES[id] ? BIKES[id].build(q) : BIGS[id].build(q), g = q < 2 && r.glass?.tris ? r.glass : null; return [{ opaque: r.body.build(), glass: g ? g.build() : null }, r.body.tris + (g?.tris ?? 0)]; };
  const [near, a] = f(0), [mid, b] = f(1), [far, c] = f(2); return { near, mid, far, tris: [a, b, c] };
}
// hi = 2048 sheet and clear coat, meant for the vehicle the player is using
export function vehicleMaterials(id: string, night: { value: number }, hi = false): MatSet {
  if (hasReal(id)) { const m = materialSet(realTex(id) ?? [blank(), blank()], night, [0, 0, 0, 0], 1, hi); m.opaque.side = m.far.side = THREE.FrontSide; return m; }
  const a = new Art(hi ? 1 : .5), c = CARS[id]; if (c) { c.art(a.car(c.L, c.W, c.H), c); const ax = c.ax ?? 0; return materialSet(a.textures(), night, [ax + c.wb / 2, ax - c.wb / 2, c.r + .012, c.archR ?? c.r + .05], c.W / 2, hi); }
  const e = BIKES[id] ?? BIGS[id]; e.art(a); return materialSet(a.textures(), night, e.arch ?? [0, 0, 0, 0], e.halfW ?? 1, hi);
}
