import * as THREE from 'three';
import { FOG } from './light';
import { U } from './materials';
import { clamp, lerp } from './common';
// Sun position for ~33.65 N, sky dome, height haze, and one sun split into up to three shadow ranges
export const CAST = [1, 2, 3]; // layers: an object casts into range k when layer CAST[k] is on
export const casts = (o: THREE.Object3D, ...k: number[]) => { o.castShadow = true; for (const i of k) o.layers.enable(CAST[i]); };
const RANGE = [[17, 9], [62, 38], [300, 190]]; // half size of the box, how far ahead of the player it sits
export class Sky {
  hour = 16.4; suns: THREE.DirectionalLight[] = []; hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a62, 1); dir = new THREE.Vector3(); dome: THREE.Mesh; night = 0; fog: THREE.Fog; speed = 1 / 60; n = 0; low = 0; day = 1; stale = true; lit = new THREE.Vector3(); // speed: hours per second
  u = { uSun: { value: this.dir }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, ...U };
  constructor(public scene: THREE.Scene) {
    this.fog = new THREE.Fog(0xcfd8de, 1, 1); scene.fog = this.fog;
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(9500, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u as any, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 uSun,uTop,uHor,uSunC; uniform float uTime,uNight; uniform sampler2D uNoise;
      float fb(vec2 p){ return texture2D(uNoise,p).r*.55+texture2D(uNoise,p*2.3+.31).r*.27+texture2D(uNoise,p*5.1+.7).r*.12+texture2D(uNoise,p*11.).g*.06; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,uSun),0.), az=max(dot(normalize(v.xz+1e-4),normalize(uSun.xz+1e-4)),0.), dl=1.-uNight, low=1.-smoothstep(.05,.45,uSun.y);
        vec3 c=mix(uHor,uTop,1.-exp(-y*4.2)); c=mix(c,uHor*(1.+.5*low*az)+uSunC*low*.22*az*az,exp(-y*9.)*.8*dl); c+=uSunC*(pow(s,6.)*.16+pow(s,48.)*.45+pow(s,420.)*3.5+smoothstep(.99985,.99993,s)*60.)*dl;
        if(v.y>.02){ vec2 p=v.xz/(v.y+.16)*.05+uTime*.00025; float n=fb(p), cl=smoothstep(.50,.68,n)*smoothstep(.02,.22,v.y), th=smoothstep(.55,.8,n), n2=fb(p+uSun.xz*.012); vec3 lc=mix(uHor*1.05,uSunC*1.25+uTop*.35,clamp(.55+(n-n2)*5.,0.,1.)); lc=mix(lc,uHor*.62+uTop*.2,th*.55); c=mix(c,lc*(dl+.05),cl*.72); }
        vec2 q=v.xz/(abs(v.y)+.2)*2.2; float st=step(.9968,texture2D(uNoise,q).a)*uNight*smoothstep(.1,.5,v.y); c+=st*.12; gl_FragColor=vec4(c,1.); }` }));
    this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome, this.hemi);
  }
  shadows(n: number, size: number) { // rebuilt when the quality changes, no reload needed
    for (const l of this.suns) { this.scene.remove(l, l.target); l.dispose(); } this.suns = [];
    for (let i = 0; i < Math.max(2, n); i++) { const l = new THREE.DirectionalLight(0xffffff, 1), h = RANGE[i][0] * (n < 2 && i ? .8 : 1), s = l.shadow, c = s.camera; l.castShadow = true; s.mapSize.set(size, size); c.left = c.bottom = -h; c.right = c.top = h; c.near = 1; c.far = i > 1 ? 900 : 420; c.layers.set(CAST[i]); s.bias = [-.00012, -.0003, -.0009][i]; s.normalBias = [.018, .05, .25][i]; s.radius = [1.6, 1.2, 1][i]; s.autoUpdate = i === 0; s.needsUpdate = true; this.scene.add(l, l.target); this.suns.push(l); } this.stale = true;
  }
  snap = new THREE.Matrix4(); v = new THREE.Vector3(); Yp = new THREE.Vector3(0, 1, 0); O = new THREE.Vector3();
  update(dt: number, at: THREE.Vector3, cam: THREE.Vector3, fx = 0, fz = 0) {
    this.hour = (this.hour + dt * this.speed) % 24; const a = (this.hour - 12.1) / 24 * Math.PI * 2, el = Math.cos(a); // sun arcs through the south
    this.dir.set(-Math.sin(a) * .95, el * .78 - .02, .42 + .25 * (1 - Math.max(el, 0))).normalize(); const y = this.dir.y, day = this.day = clamp((y + .07) / .2, 0, 1), low = this.low = 1 - clamp(y / .42, 0, 1); this.night = U.uNight.value = 1 - clamp((y + .1) / .16, 0, 1);
    const L3 = (o: THREE.Color, a: number[], b: number[], c: number[]) => { const l = low * low, d = [0, 1, 2].map(i => lerp(lerp(a[i], b[i], l), c[i], 1 - day)); o.setRGB(d[0], d[1], d[2]); }, u = this.u;
    L3(u.uTop.value, [.085, .2, .47], [.24, .25, .31], [.0025, .004, .012]); L3(u.uHor.value, [.5, .6, .7], [1.15, .66, .29], [.014, .013, .018]); L3(u.uSunC.value, [1, .93, .82], [1, .5, .19], [.2, .1, .06]);
    this.fog.color.copy(u.uHor.value).lerp(u.uTop.value, .22).multiplyScalar(.92); const morn = clamp(1 - Math.abs(this.hour - 7) / 2.5, 0, 1), eve = clamp(1 - Math.abs(this.hour - 18.5) / 3, 0, 1), dens = lerp(.00021, .00085, Math.max(morn, eve * .75, this.night * .45)); this.fog.far = .0035; this.fog.near = dens * Math.exp(-Math.max(0, cam.y - at.y) * .0035);
    const f = FOG.uFogS.value, fc = FOG.uFogC.value; f[0] = this.dir.x; f[1] = this.dir.y; f[2] = this.dir.z; fc[0] = u.uSunC.value.r * .55 * day * low; fc[1] = u.uSunC.value.g * .5 * day * low; fc[2] = u.uSunC.value.b * .4 * day * low;
    const up = this.night < .5, I = up ? 5.4 * clamp((y + .02) / .22, 0, 1) ** .45 : .1; this.hemi.color.setRGB(.6, .74, 1).lerp(u.uHor.value, .4 + .4 * low); this.hemi.groundColor.setRGB(.42, .36, .29); this.hemi.intensity = lerp(.05, .42, day);
    const d = this.dir.clone(); if (!up) d.set(.4, .8, .3).normalize(); if (d.y < .1) { d.y = .1; d.normalize(); } const turned = d.angleTo(this.lit) > .004; if (turned) this.lit.copy(d); this.n++;
    this.snap.lookAt(d, this.O, this.Yp); const inv = this.snap.clone().invert();
    this.suns.forEach((l, i) => { l.color.copy(up ? u.uSunC.value : this.v.set(.5, .62, 1) && new THREE.Color(.5, .62, 1)); l.intensity = I; if (i && !this.stale && this.n % [1, 2, 12][i] !== 0) return; l.shadow.needsUpdate = true; const h = l.shadow.camera.right, t = h * 2 / l.shadow.mapSize.x, F = RANGE[i][1]; this.v.set(at.x + fx * F, at.y, at.z + fz * F).applyMatrix4(inv); this.v.x = Math.round(this.v.x / t) * t; this.v.y = Math.round(this.v.y / t) * t; this.v.applyMatrix4(this.snap); l.target.position.copy(this.v); l.position.copy(this.v).addScaledVector(d, i > 1 ? 450 : 200); });
    this.stale = false; this.dome.position.copy(cam);
  }
}
