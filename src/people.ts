import * as THREE from 'three';
import { VIEW } from './view';
// Skinned pedestrians: bodies, clothes and motion baked offline by tools/people/rb.mjs (people: Microsoft Rocketbox, MIT).
// Every variant and level of detail is one InstancedMesh; bone matrices come from a texture.
export type ClipId = 'walk' | 'run' | 'idle' | 'talk' | 'listen' | 'phone' | 'text' | 'wait' | 'look' | 'ride' | 'pillion' | 'drive' | 'fall';
export interface Clip { id: ClipId; len: number; n: number; speed: number; row: number; seat?: boolean; once?: boolean }
/** speed = ground speed (m/s) at which the feet do not slide. seat clips have their origin on the seat, the others on the ground. */
export const CLIPS: Record<ClipId, Clip> = {} as any;
import { VARIANTS } from './people-variants';
export { VARIANTS };
export type { Variant } from './people-variants';
export const VI: Record<string, number> = Object.fromEntries(VARIANTS.map((v, i) => [v.id, i]));
/** Who walks here: a weighted draw for Rawalpindi or Islamabad; test narrows the choice. */
export const pick = (r: () => number, pindi = true, test?: (v: (typeof VARIANTS)[0]) => boolean) => { const w = (v: (typeof VARIANTS)[0]) => test && !test(v) ? 0 : pindi ? v.pindi : v.isb; let q = r() * VARIANTS.reduce((a, v) => a + w(v), 0); for (let i = 0; i < VARIANTS.length; i++) if ((q -= w(VARIANTS[i])) < 0) return i; return 0; };
const MAX = 120, D0 = 9, D1 = 30;

const SKIN = `
attribute vec4 aB, aW, aM; attribute vec4 iA, iB; attribute vec3 iTop, iBot; uniform highp sampler2D uAnim; varying vec3 vTint; varying vec3 vSkin; varying vec3 vMat; mat4 pB(float b, float r0, float r1, float f){ int x=int(b+.5)*3; ivec2 p=ivec2(x,int(r0+.5)), q=ivec2(x,int(r1+.5));
  return mat4(mix(texelFetch(uAnim,p,0),texelFetch(uAnim,q,0),f),mix(texelFetch(uAnim,p+ivec2(1,0),0),texelFetch(uAnim,q+ivec2(1,0),0),f),mix(texelFetch(uAnim,p+ivec2(2,0),0),texelFetch(uAnim,q+ivec2(2,0),0),f),vec4(0.,0.,0.,1.)); }
mat4 pose(float r0,float r1,float f){ mat4 m=pB(aB.x,r0,r1,f)*aW.x; if(aW.y>.003) m+=pB(aB.y,r0,r1,f)*aW.y; if(aW.z>.003) m+=pB(aB.z,r0,r1,f)*aW.z; if(aW.w>.003) m+=pB(aB.w,r0,r1,f)*aW.w; return m; }`;
const patchV = (s: { vertexShader: string; uniforms: any }, anim: THREE.Texture) => {
  s.uniforms.uAnim = { value: anim };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN)
    .replace('#include <beginnormal_vertex>', 'mat4 pm=pose(iA.x,iA.y,iA.z); if(iB.w>.002) pm=pm*(1.-iB.w)+pose(iB.x,iB.y,iB.z)*iB.w; vec3 objectNormal=normalize(vec4(normal,0.)*pm).xyz;')
    .replace('#include <begin_vertex>', 'vec3 transformed=(vec4(position*1.2+vec3(0.,1.,0.),1.)*pm).xyz; vTint=aM.x>1.5?iBot:aM.x>.5?iTop:vec3(1.); vMat=vec3(aM.y/255.,aM.z/255.,aM.w); vSkin=aM.w>.5&&aM.w<1.5?vec3(iA.w,1.-(1.-iA.w)*1.12,1.-(1.-iA.w)*1.25):vec3(1.);');
};
// colour map: photo texture. normal map: rg = normal, b = how much of the texel takes the cloth colour
function material(c: THREE.Texture, n: THREE.Texture, anim: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map: c, normalMap: n, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: true, roughness: 1, metalness: 0, envMapIntensity: .8 });
  m.onBeforeCompile = s => { patchV(s, anim);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying vec3 vSkin; varying vec3 vMat;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 pn=texture2D(normalMap,vNormalMapUv).xyz; diffuseColor.rgb*=mix(vec3(1.),vTint,smoothstep(.12,.88,pn.b))*vSkin;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vMat.x,.06,1.);')
      .replace('#include <normal_fragment_maps>', 'vec2 pq=pn.xy*2.-1.004; normal=normalize(tbn*vec3(pq*normalScale,sqrt(max(.05,1.-dot(pq,pq)))));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vMat.z>.5&&vMat.z<1.5){ float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); diffuseColor.rgb*=1.+vec3(.22,.07,.03)*rim; }'); };
  m.customProgramCacheKey = () => 'people-2'; return m;
}
const depthMat = (c: THREE.Texture, anim: THREE.Texture) => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: c, alphaTest: .42, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uAnim = { value: anim }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <begin_vertex>', 'mat4 pm=pose(iA.x,iA.y,iA.z); if(iB.w>.002) pm=pm*(1.-iB.w)+pose(iB.x,iB.y,iB.z)*iB.w; vec3 transformed=(vec4(position*1.2+vec3(0.,1.,0.),1.)*pm).xyz;'); }; m.customProgramCacheKey = () => 'people-depth-2'; return m; };

interface Slot { m: THREE.InstancedMesh; A: THREE.InstancedBufferAttribute; B: THREE.InstancedBufferAttribute; T: THREE.InstancedBufferAttribute; O: THREE.InstancedBufferAttribute; n: number }
export class People {
  ready: Promise<void>; ok = false; slots: Slot[][] = []; tris: number[][] = []; cam = new THREE.Vector3(); M = new THREE.Matrix4(); q = new THREE.Quaternion(); e = new THREE.Euler(0, 0, 0, 'YXZ'); p = new THREE.Vector3(); s = new THREE.Vector3(); c = new THREE.Color();
  constructor(public scene: THREE.Scene, public base: string, public dir = 'people/') { this.ready = this.load(); }
  private async load() {
    const dir = this.base + this.dir, idx = await (await fetch(dir + 'index.json')).json(); for (const c of idx.clips as Clip[]) CLIPS[c.id] = c; const tl = new THREE.TextureLoader();
    await Promise.all((idx.variants as any[]).map(async (v, i) => {
      const [b, c, n] = await Promise.all([fetch(`${dir}${v.id}.bin`).then(r => r.arrayBuffer()), tl.loadAsync(`${dir}${v.id}c.webp`), tl.loadAsync(`${dir}${v.id}n.webp`)]); c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = n.anisotropy = 4;
      const anim = new THREE.DataTexture(new Uint16Array(b, v.anim.d[0], v.anim.d[1]), v.anim.w, v.anim.h, THREE.RGBAFormat, THREE.HalfFloatType); anim.needsUpdate = true; const mat = material(c, n, anim), dm = depthMat(c, anim); this.slots[i] = []; this.tris[i] = v.lods.map((l: any) => l.tri);
      v.lods.forEach((l: any, k: number) => { const g = new THREE.BufferGeometry(), at = (nm: string, a: ArrayBufferView, z: number, norm: boolean) => g.setAttribute(nm, new THREE.BufferAttribute(a as any, z, norm)); at('position', new Int16Array(b, ...(l.p as [number, number])), 4, true); at('normal', new Int8Array(b, ...(l.n as [number, number])), 4, true); at('uv', new Uint16Array(b, ...(l.u as [number, number])), 2, true); at('aB', new Uint8Array(b, ...(l.b as [number, number])), 4, false); at('aW', new Uint8Array(b, ...(l.w as [number, number])), 4, true); at('aM', new Uint8Array(b, ...(l.a as [number, number])), 4, false); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, ...(l.i as [number, number])), 1));
        const f = (z: number) => new THREE.InstancedBufferAttribute(new Float32Array(MAX * z), z).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute, A = f(4), B = f(4), T = f(3), O = f(3); g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iTop', T); g.setAttribute('iBot', O); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
        const m = new THREE.InstancedMesh(g, mat, MAX); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = dm; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.visible = false; m.name = `person-${v.id}-${k}`; this.scene.add(m); this.slots[i][k] = { m, A, B, T, O, n: 0 }; }); }));
    this.ok = true;
  }
  begin(cam: THREE.Vector3) { this.cam.copy(cam); for (const v of this.slots) for (const s of v ?? []) s.n = 0; }
  private rows(c: Clip, t: number): [number, number, number] { const f = c.once ? Math.min(Math.max(t / c.len, 0), 1) * (c.n - 1) : (((t / c.len) % 1) + 1) % 1 * c.n, i = Math.min(Math.floor(f), c.n - 1); return [c.row + i, c.row + i + 1, f - i]; }
  /** time in seconds. For walk/run advance it by (ground speed / CLIPS[clip].speed) * dt. clip2, time2, mix: optional cross-fade (mix 0 = clip, 1 = clip2). */
  add(variant: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, top: number, bot: number, clip: ClipId, time: number, scale = 1, clip2?: ClipId, time2 = 0, mix = 0) {
    if (!this.ok) return; const d = Math.hypot(x - this.cam.x, y + 1 - this.cam.y, z - this.cam.z); if (d > 12 && !VIEW.sees(x, y + 1, z, 1.3)) return; const S = this.slots[variant], s = S[d < D0 ? 0 : d < D1 ? 1 : 2]; if (s.n >= MAX) return; const i = s.n++;
    this.M.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(pitch, yaw, roll)), this.s.setScalar(scale)); s.m.setMatrixAt(i, this.M); const a = this.rows(CLIPS[clip], time), tone = .86 + .14 * (((top * 7 + bot * 13 + variant * 5) % 17) / 16); s.A.setXYZW(i, a[0], a[1], a[2], tone);
    if (clip2 && mix > .002) { const b = this.rows(CLIPS[clip2], time2); s.B.setXYZW(i, b[0], b[1], b[2], Math.min(mix, 1)); } else s.B.setXYZW(i, 0, 0, 0, 0); this.c.setHex(top); s.T.setXYZ(i, this.c.r, this.c.g, this.c.b); this.c.setHex(bot); s.O.setXYZ(i, this.c.r, this.c.g, this.c.b);
  }
  end() { for (const v of this.slots) for (const s of v ?? []) { s.m.count = s.n; s.m.visible = s.n > 0; if (!s.n) continue; for (const a of [s.m.instanceMatrix, s.A, s.B, s.T, s.O]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * a.itemSize); a.needsUpdate = true; } } }
}
