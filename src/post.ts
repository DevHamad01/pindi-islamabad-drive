import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
// Scene -> HDR target -> ambient occlusion (half size) -> bloom -> grading
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (u: Record<string, any>, f: string) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false });
const DEP = 'uniform sampler2D tD; uniform vec4 uP; uniform vec2 uN; float vz(vec2 u){ float d=texture2D(tD,u).r*2.-1.; return 2.*uN.x*uN.y/(uN.y+uN.x-d*(uN.y-uN.x)); }\n';
export interface PostQ { ao: boolean; bloom: boolean; samples: number; blur: boolean }
export class Post {
  rt!: THREE.WebGLRenderTarget; ao!: THREE.WebGLRenderTarget; ao2!: THREE.WebGLRenderTarget; bl: THREE.WebGLRenderTarget[] = []; q = new FullScreenQuad(); w = 0; h = 0; o: PostQ = { ao: true, bloom: true, samples: 4, blur: false }; prev = new THREE.Matrix4(); first = true;
  look = { exposure: 1, sat: 1, con: 1, tint: new THREE.Color(1, 1, 1), bloom: .05 };
  mAO = mk({ tD: null, uP: new THREE.Vector4(), uN: new THREE.Vector2(), uR: new THREE.Vector2() }, DEP + `uniform vec2 uR;
    vec3 vp(vec2 u){ float z=vz(u); return vec3((u*2.-1.)*uP.xy*z,-z); }
    void main(){ float z=vz(vUv); if(z>170.){ gl_FragColor=vec4(1.); return; } vec3 p=vp(vUv); vec2 e=uR;
      vec3 r=vp(vUv+vec2(e.x,0.))-p,l=p-vp(vUv-vec2(e.x,0.)),t=vp(vUv+vec2(0.,e.y))-p,b=p-vp(vUv-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, rad=min(1.7/(z*uP.y)*.5,.22), o=0.; p+=n*z*.0016;
      for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., a=ph+float(i)*2.39996; vec2 u=vUv+vec2(cos(a)*uP.y/uP.x,sin(a))*rad*f*f; vec3 v=vp(u)-p; float d=dot(v,v); o+=max(0.,dot(v,n)-.012-z*.0004)/(d+.035)*sqrt(d)*(1.-smoothstep(1.2,3.6,d)); }
      gl_FragColor=vec4(mix(pow(clamp(1.-o*.17,0.,1.),1.35),1.,smoothstep(90.,170.,z))); }`);
  mBl = mk({ tA: null, tD: null, uP: new THREE.Vector4(), uN: new THREE.Vector2(), uD: new THREE.Vector2() }, DEP + `uniform sampler2D tA; uniform vec2 uD;
    void main(){ float z=vz(vUv),s=texture2D(tA,vUv).r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 u=vUv+uD*float(i); float k=exp(-abs(vz(u)-z)*(12./(1.+z*.12))-float(i*i)*.09); s+=texture2D(tA,u).r*k; w+=k; } gl_FragColor=vec4(s/w); }`);
  mDn = mk({ tA: null, uR: new THREE.Vector2(), uT: 0 }, `uniform sampler2D tA; uniform vec2 uR; uniform float uT; vec3 g(vec2 o){ vec3 c=min(texture2D(tA,vUv+uR*o).rgb,vec3(24.)); return uT>0.?c*smoothstep(uT,uT*2.2,max(c.r,max(c.g,c.b))):c; }
    void main(){ gl_FragColor=vec4((g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))/8.,1.); }`);
  mUp = mk({ tA: null, uR: new THREE.Vector2() }, `uniform sampler2D tA; uniform vec2 uR; vec3 g(float x,float y){ return texture2D(tA,vUv+uR*vec2(x,y)).rgb; } void main(){ gl_FragColor=vec4((g(-2.,0.)+g(2.,0.)+g(0.,2.)+g(0.,-2.)+2.*(g(1.,1.)+g(-1.,1.)+g(1.,-1.)+g(-1.,-1.)))/12.,1.); }`);
  mOut = mk({ tC: null, tA: null, tB: null, tD: null, uP: new THREE.Vector4(), uN: new THREE.Vector2(), uX: new THREE.Vector4(), uTint: new THREE.Color(), uBloom: 0, uAo: 0, uPV: new THREE.Matrix4(), uMB: 0, uR: new THREE.Vector2() }, DEP + `uniform sampler2D tC,tA,tB; uniform vec4 uX; uniform vec3 uTint; uniform float uBloom,uAo,uMB; uniform mat4 uPV; uniform vec2 uR;
    vec3 agx(vec3 v){ const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104),B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
      v=clamp((log2(max(A*v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; float l=dot(v,vec3(.2126,.7152,.0722)); v=l+(pow(max(v,0.),vec3(uX.z))-l)*uX.y; return B*v; }
    void main(){ vec3 c=texture2D(tC,vUv).rgb; 
      if(uMB>0.){ float z=vz(vUv); if(z>7.){ vec4 q=uPV*vec4((vUv*2.-1.)*uP.xy*z,-z,1.); vec2 d=clamp((vUv-(q.xy/q.w*.5+.5))*uMB,-.022,.022); for(int i=1;i<5;i++) c+=texture2D(tC,vUv-d*(float(i)/4.-.5)).rgb; c/=5.; } }
      if(uAo>0.){ float a=texture2D(tA,vUv).r; float l=dot(c,vec3(.3,.6,.1)); a=mix(a,1.,.35*smoothstep(.5,2.5,l)); c*=mix(vec3(1.),mix(vec3(a),vec3(1.),(1.-a)*c*.4),uAo); }
      if(uBloom>0.) c+=texture2D(tB,vUv).rgb*uBloom; c=max(c*uX.x*uTint,0.); c=agx(c); 
      c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; gl_FragColor=vec4(clamp(c,0.,1.),1.); }`);
  constructor(public r: THREE.WebGLRenderer) {}
  size(w: number, h: number) {
    this.w = w; this.h = h; for (const t of [this.rt, this.ao, this.ao2, ...this.bl]) { t?.depthTexture?.dispose(); t?.dispose(); } const W = Math.max(2, w >> 1), H = Math.max(2, h >> 1), o = { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter } as const;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.o.samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); this.ao = new THREE.WebGLRenderTarget(W, H, { ...o, format: THREE.RedFormat }); this.ao2 = this.ao.clone(); this.bl = []; if (this.o.bloom) for (let i = 1; i < 6; i++) this.bl.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { ...o, type: THREE.HalfFloatType }));
  }
  pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(to); this.q.render(this.r); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, moving = 0) {
    const r = this.r, u = (m: THREE.ShaderMaterial) => m.uniforms, e = cam.projectionMatrix.elements; r.setRenderTarget(this.rt); r.render(scene, cam); const info = { ...r.info.render }, D = this.rt.depthTexture, ac = r.autoClear; r.autoClear = false;
    for (const m of [this.mAO, this.mBl, this.mOut]) { u(m).tD.value = D; u(m).uP.value.set(1 / e[0], 1 / e[5], 0, 0); u(m).uN.value.set(cam.near, cam.far); }
    if (this.o.ao) { u(this.mAO).uR.value.set(1 / this.w, 1 / this.h); this.pass(this.mAO, this.ao); u(this.mBl).tA.value = this.ao.texture; u(this.mBl).uD.value.set(2 / this.w, 0); this.pass(this.mBl, this.ao2); u(this.mBl).tA.value = this.ao2.texture; u(this.mBl).uD.value.set(0, 2 / this.h); this.pass(this.mBl, this.ao); }
    if (this.o.bloom) { let src = this.rt; u(this.mDn).uT.value = 1.5 / this.look.exposure; for (const b of this.bl) { u(this.mDn).tA.value = src.texture; u(this.mDn).uR.value.set(1 / src.width, 1 / src.height); this.pass(this.mDn, b); u(this.mDn).uT.value = 0; src = b; } this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true; for (let i = this.bl.length - 1; i > 0; i--) { u(this.mUp).tA.value = this.bl[i].texture; u(this.mUp).uR.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); this.pass(this.mUp, this.bl[i - 1]); } }
    const o = u(this.mOut), L = this.look; o.tC.value = this.rt.texture; o.tA.value = this.ao.texture; o.tB.value = this.bl[0]?.texture ?? null; o.uX.value.set(L.exposure, L.sat, L.con, 0); o.uTint.value.copy(L.tint); o.uAo.value = this.o.ao ? 1 : 0; o.uBloom.value = this.o.bloom ? L.bloom : 0;
    o.uMB.value = this.o.blur && moving > 4 && !this.first ? .5 : 0; o.uPV.value.multiplyMatrices(this.prev, cam.matrixWorld); this.prev.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.first = false;
    this.pass(this.mOut, null); r.autoClear = ac; Object.assign(r.info.render, info);
  }
}
