import * as THREE from 'three';
import { TYPES } from './models';
import { hasReal } from './vehicles-real';
import { buildVehicle, vehicleMaterials, type VehicleGeo } from './vehicles';
import { casts } from './sky';
import { U } from './materials';
import { VIEW } from './view';

type IA = THREE.InstancedBufferAttribute;
interface Part { m: THREE.InstancedMesh; a: [IA, IA, IA]; slot: Slot }
interface Slot { n: number; cap: number; parts: Part[] }
export interface VehPose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; col: number; spin: number; steer: number; brake: number; lights: number; ind: number; rev: number; plate: number; dirt: number }
const D0 = 7, D1 = 30;
/* One vehicle type: near, mid and far geometry, each drawn with instancing. Shadows come from the lighter
   geometry, so a 40k-triangle car costs 8k in the sharp shadow range and 1k in the long one. */
export class VehicleKit {
  geo: VehicleGeo; mat; lod: Slot[]; sh: Slot[]; hero: Slot | null = null; heroMat: ReturnType<typeof vehicleMaterials> | null = null;
  R = 4; get keep() { return hasReal(this.id) || this.id === 'cd70'; }
  constructor(public scene: THREE.Scene, public id: string, cap: number) { this.R = (TYPES.find(t => t.id === id)?.L ?? 5) / 2 + 1.5;
    this.geo = buildVehicle(id); this.mat = vehicleMaterials(id, U.uNight); const g = this.geo, m = this.mat;
    this.lod = [this.slot(3, [[g.near.opaque, m.opaque], [g.near.glass, m.glass]]), this.slot(16, [[g.mid.opaque, m.opaque], [g.mid.glass, m.glass]]), this.slot(cap, [[g.far.opaque, m.far]])];
    this.sh = [this.slot(16, [[g.mid.opaque, m.opaque]], 0), this.slot(cap, [[g.far.opaque, m.far]], 1)]; if (this.keep) this.setHero(true);
  }
  slot(cap: number, parts: [THREE.BufferGeometry | null, THREE.Material][], shadow = -1): Slot {
    const s: Slot = { n: 0, cap, parts: [] }, mk = (k: number) => new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k).setUsage(THREE.DynamicDrawUsage) as IA, a: [IA, IA, IA] = [mk(3), mk(4), mk(4)]; let im: IA | null = null;
    for (const [src, mat] of parts) { if (!src) continue; const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); if (src.index) g.setIndex(src.index); g.setAttribute('iCol', a[0]); g.setAttribute('iDyn', a[1]); g.setAttribute('iDyn2', a[2]); const m = new THREE.InstancedMesh(g, mat, cap); if (im) m.instanceMatrix = im as any; else im = m.instanceMatrix as any; m.frustumCulled = false; m.count = 0; m.visible = false; if (shadow < 0) { m.receiveShadow = true; if (mat.transparent) m.renderOrder = 6; } else { m.layers.disableAll(); casts(m, shadow); } this.scene.add(m); s.parts.push({ m, a, slot: s }); }
    return s;
  }
  // sharper artwork and clear coat for the one vehicle the player is using
  // real models share one small texture, so theirs is made once and kept: its shader is then compiled on the loading screen
  setHero(on: boolean) { if (on === !!this.hero || !on && this.keep) return; if (on) { this.heroMat = vehicleMaterials(this.id, U.uNight, true); this.hero = this.slot(1, [[(this.geo.hero ?? this.geo.near).opaque, this.heroMat.opaque], [(this.geo.hero ?? this.geo.near).glass, this.heroMat.glass]]); } else { for (const p of this.hero!.parts) { this.scene.remove(p.m); p.m.dispose(); } this.heroMat!.dispose(); this.hero = null; this.heroMat = null; } }
  private put(s: Slot, M: THREE.Matrix4, c: THREE.Color, v: VehPose) { if (s.n >= s.cap) return false; const i = s.n++, p = s.parts[0]; p.m.setMatrixAt(i, M); p.a[0].setXYZ(i, c.r, c.g, c.b); p.a[1].setXYZW(i, v.spin, v.steer, v.brake, v.lights); p.a[2].setXYZW(i, v.ind, v.rev, v.plate, v.dirt); return true; }
  add(d: number, M: THREE.Matrix4, c: THREE.Color, v: VehPose, hero = false, shadowOnly = false) {
    const seen = hero || VIEW.sees(M.elements[12], M.elements[13] + 1, M.elements[14], this.R); if (seen && !shadowOnly && !(hero && this.hero && this.put(this.hero, M, c, v))) { const k = d < D0 ? 0 : d < D1 ? 1 : 2; if (!(k < 1 && this.put(this.lod[0], M, c, v)) && !(k < 2 && this.put(this.lod[1], M, c, v))) this.put(this.lod[2], M, c, v); }
    if (d < (seen ? 24 : 12)) this.put(this.sh[0], M, c, v); if (d < (seen ? 90 : 30)) this.put(this.sh[1], M, c, v);
  }
  each(f: (s: Slot) => void) { this.lod.forEach(f); this.sh.forEach(f); if (this.hero) f(this.hero); }
  begin() { this.each(s => { s.n = 0; }); }
  end() { this.each(s => { for (const p of s.parts) { p.m.count = s.n; p.m.visible = s.n > 0; } if (s.n) { const p = s.parts[0]; for (const a of [p.m.instanceMatrix, ...p.a]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * a.itemSize); a.needsUpdate = true; } } }); }
}
export const capOf = (t: number) => TYPES[t].kind === 'car' || TYPES[t].kind === 'bike' ? 44 : 22;
