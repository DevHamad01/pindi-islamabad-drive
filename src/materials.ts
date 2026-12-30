import * as THREE from 'three';
import './light';
import { facadeArray, noiseTex } from './facades';
import type { Meta } from './common';
export const U = { uNight: { value: 0 }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uNoise: { value: null as any }, uFac: { value: null as any }, uFan: { value: null as any }, uSA: { value: null as any }, uSN: { value: null as any }, uSat: { value: null as any }, uSatR: { value: new THREE.Vector4() }, uHole: { value: new THREE.Vector4() } };
// surface layers (public/tex/srf, CC0 from Poly Haven) and their mean linear colour, so a layer can act as pure detail over any tint
export const SRF = { ASPHALT: 0, CRACKED: 1, CONCRETE: 2, PAVER: 3, SLAB: 4, PLASTER: 5, STAINED: 6, DAMAGED: 7, BRICK: 8, DIRT: 9, GRASS: 10, GRAVEL: 11, ROCK: 12, SHUTTER: 13, IRON: 14, WOOD: 15 };
const MEAN = [[.239, .223, .211], [.092, .09, .08], [.223, .204, .168], [.134, .11, .084], [.194, .159, .121], [.404, .363, .348], [.625, .494, .356], [.301, .232, .176], [.396, .172, .088], [.452, .252, .121], [.257, .21, .122], [.189, .094, .046], [.119, .057, .027], [.205, .219, .229], [.181, .176, .17], [.19, .065, .015]];
export let srfImg: HTMLImageElement[] = [];
export async function loadSurfaces(base: string, size: number) {
  const n = MEAN.length, get = (f: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Texture missing: ' + f)); i.src = base + 'tex/srf/' + f; }), im = await Promise.all(MEAN.flatMap((_, i) => [get(`a${i}.webp`), get(`n${i}.jpg`)])), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true })!; srfImg = im.filter((_, i) => i % 2 === 0);
  const mk = (o: number, srgb: boolean) => { const d = new Uint8Array(size * size * 4 * n); for (let i = 0; i < n; i++) { g.drawImage(im[i * 2 + o], 0, 0, size, size); d.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); } const t = new THREE.DataArrayTexture(d, size, size, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null as any; }; return t; };
  U.uSA.value = mk(0, true); U.uSN.value = mk(1, false);
}
const patch = <T extends THREE.Material>(m: T, v: [string, string][], f: [string, string][]) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); for (const [a, b] of v) s.vertexShader = s.vertexShader.replace(a, b); for (const [a, b] of f) s.fragmentShader = s.fragmentShader.replace(a, b); }; const k = JSON.stringify([v, f]); m.customProgramCacheKey = () => k; return m; };
export let M: ReturnType<typeof make>;
export function initMaterials(meta: Meta, sat: THREE.Texture, aniso: number) {
  U.uNoise.value = noiseTex(); const f = facadeArray(aniso, srfImg); U.uFac.value = f.col; U.uFan.value = f.nor; U.uSat.value = sat; const h = meta.h; U.uSatR.value.set(h.x0, h.z0, (h.w - 1) * h.s, (h.h - 1) * h.s); M = make();
}
const SAT = `vec3 satAt(vec2 p){ vec2 q=(p-uSatR.xy)/uSatR.zw; vec3 s=texture2D(uSat,vec2(q.x,1.-q.y)).rgb; float l=dot(s,vec3(.3,.6,.1)); return clamp(mix(vec3(l),s,1.05)*1.5+vec3(.012,.008,.0),0.,1.); }`;
const v3 = (a: number[]) => `vec3(${a.map(x => x.toFixed(3)).join(',')})`;
// shared by every patched material. pn = tangent normal xy + roughness, pm = metalness, bump = strength
export const SURF = `precision highp sampler2DArray; uniform sampler2DArray uSA,uSN; uniform sampler2D uNoise; uniform vec3 uCam; uniform float uNight,uTime; varying vec3 vW,vNw; vec3 pn=vec3(0.,0.,.9); float pm=0.,bump=1.; vec3 glow=vec3(0.);
const vec3 MN[16]=vec3[16](${MEAN.map(v3).join(',')});
vec3 sA(vec2 u,int l){ return texture(uSA,vec3(u,float(l))).rgb/MN[l]; } vec3 sN(vec2 u,int l){ vec3 n=texture(uSN,vec3(u,float(l))).rgb; return vec3(n.xy*2.-1.,n.z); }
float h1(float n){ return fract(sin(n)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec2 wallUv(){ vec3 n=normalize(vNw); return abs(n.y)>.6?vW.xz:vec2(dot(vW.xz,normalize(vec2(n.z,-n.x)+1e-5)),vW.y); }`;
const VP: [string, string][] = [['#include <common>', '#include <common>\nvarying vec3 vW,vNw;'], ['#include <project_vertex>', '#include <project_vertex>\nvec4 pw=vec4(transformed,1.), pq=vec4(objectNormal,0.);\n#ifdef USE_INSTANCING\npw=instanceMatrix*pw; pq=instanceMatrix*pq;\n#endif\nvW=(modelMatrix*pw).xyz; vNw=(modelMatrix*pq).xyz;']];
const FP: [string, string][] = [['#include <roughnessmap_fragment>', 'float roughnessFactor=pn.z;'], ['#include <metalnessmap_fragment>', 'float metalnessFactor=pm;'], ['#include <normal_fragment_begin>', `vec3 nW=normalize(vNw); { bool up=abs(nW.y)>.6; vec3 T=up?vec3(1.,0.,0.):normalize(vec3(nW.z,0.,-nW.x)),B=up?vec3(0.,0.,1.):vec3(0.,1.,0.); nW=normalize(nW+(T*pn.x+B*pn.y)*bump); }
  vec3 normal=normalize((viewMatrix*vec4(nW,0.)).xyz), nonPerturbedNormal=normal;`], ['#include <normal_fragment_maps>', ''], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;']];
const mat = (o: THREE.MeshStandardMaterialParameters, v: [string, string][], pars: string, body: string, slot = '#include <color_fragment>') => { const vv = VP.map(a => [...a] as [string, string]); for (const [a, b] of v) { const q = vv.find(x => x[0] === a); if (q) q[1] = q[1] + '\n' + b; else vv.push([a, a + '\n' + b]); } return patch(new THREE.MeshStandardMaterial(o), vv, [['#include <common>', '#include <common>\n' + SURF + '\n' + pars], [slot, body], ...FP]); };
// small parts, landmarks and street furniture: vertex colour, aM = tint, roughness, metalness, light
export const partMat = (o: THREE.MeshStandardMaterialParameters = {}, inst = false, fade = inst) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...o }), [[VP[0][0], VP[0][1] + '\nattribute vec4 aM; varying vec4 vM; varying vec3 vL;' + (inst ? 'attribute vec3 iTint;' : '')], VP[1] as [string, string], ['#include <begin_vertex>', '#include <begin_vertex>\nvM=aM; vL=position;' + (inst ? ' vColor.rgb=mix(vColor.rgb,vColor.rgb*iTint,aM.x);' : '')]],
  [['#include <common>', '#include <common>\n' + SURF + '\nvarying vec4 vM; varying vec3 vL;'], ['#include <color_fragment>', (fade ? 'if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(1.2,2.6,distance(vW,uCam))) discard;\n' : '') + `vec3 c=vColor.rgb; vec2 wu=wallUv(); float r0=vM.y<.01?.85:vM.y; vec3 dt=sA(wu*.5,2); vec3 nn=texture2D(uNoise,wu*.13).rgb; float k=smoothstep(.35,.8,r0)*(1.-vM.z); c*=mix(vec3(1.),dt*(.8+.4*nn.r),k*.75); c=mix(c,c*vec3(.72,.66,.58),smoothstep(.55,.8,nn.b)*k*.5); pn=mix(vec3(0.,0.,r0),vec3(sN(wu*.5,2).xy,r0),k); pn.z=clamp(r0+(nn.g-.5)*.25,.05,1.); pm=vM.z; bump=.8; if(vM.w>.5) glow=vColor.rgb*(vM.w>2.5?1.6:uNight*2.6); diffuseColor.rgb=c;`], ...FP]);
function make() {
  const terrain = mat({}, [], `uniform sampler2D uSat; uniform vec4 uSatR; ${SAT}`, `#ifdef USE_MAP
      vec4 lc=texture2D(map,vMapUv); vec3 s=satAt(vW.xz); float d=distance(vW,uCam); vec2 w=vW.xz;
      vec3 n1=texture2D(uNoise,w*.021).rgb,n2=texture2D(uNoise,w*.19).rgb,n3=texture2D(uNoise,w*.9).rgb; vec3 c=mix(lc.rgb,s,.4+.35*smoothstep(150.,900.,d)); float gr=smoothstep(.0,.045,c.g-max(c.r,c.b)*.97);
      c*=.74+.32*n1.r+.2*n2.g; float near=1.-smoothstep(50.,190.,d), wt=smoothstep(.55,.95,lc.a);
      if(near>.01&&wt<.99){ vec2 u=w*.36,u3=mat2(.8,-.6,.6,.8)*w*.21; float g=smoothstep(.35,.62,gr*.75+(n2.r-.5)*.8+(n1.b-.5)*.5), gv=smoothstep(.56,.68,n1.g+(n3.g-.5)*.3)*(1.-g), rk=smoothstep(.93,.84,normalize(vNw).y);
        vec3 a=mix(sA(u,9),sA(u3,9),.5), n=mix(sN(u,9),sN(u3,9),.5); a=mix(a,sA(u,10)*vec3(.94,1.06,.86),g); n=mix(n,sN(u,10),g); a=mix(a,sA(u,11)*.9,gv*.8); n=mix(n,sN(u,11),gv*.8); if(rk>0.){ a=mix(a,sA(w*.12,12),rk); n=mix(n,sN(w*.12,12),rk); }
        c*=mix(vec3(1.),a,near);  pn=vec3(n.xy*near,mix(.95,n.z,near)); bump=1.25; } else pn.z=.95;
      if(wt>.01){ vec2 q=w*.09; vec2 a=texture2D(uNoise,q+uTime*vec2(.011,.006)).rg+texture2D(uNoise,q*1.7-uTime*vec2(.008,.012)).gr, b=texture2D(uNoise,q+vec2(.012,0.)+uTime*vec2(.011,.006)).rg+texture2D(uNoise,q*1.7+vec2(.0,.012)-uTime*vec2(.008,.012)).gr; vec2 nn=(a-b)*.35; float ed=smoothstep(.55,.72,lc.a+(n2.g-.5)*.12); c=mix(c*.55,mix(vec3(.05,.075,.06),vec3(.018,.05,.05),wt),ed); pn=mix(vec3(pn.xy,.55),vec3(nn,.07),ed); bump=mix(1.,.5,ed); }
      diffuseColor.rgb=c;
    #endif`, '#include <map_fragment>');
  const far = mat({}, [], `uniform sampler2D uSat; uniform vec4 uSatR,uHole; ${SAT}`, `if(vW.x>uHole.x&&vW.x<uHole.z&&vW.z>uHole.y&&vW.z<uHole.w) discard; diffuseColor.rgb=satAt(vW.xz)*(.8+.4*texture2D(uNoise,vW.xz*.004).r); pn.z=1.;
      { float rk=smoothstep(.95,.8,normalize(vNw).y); diffuseColor.rgb*=mix(1.,.7+.6*texture2D(uNoise,vW.xz*.011).g,rk); float cl=step(.93,texture2D(uNoise,vW.xz*.0061).a)*smoothstep(.0,.04,diffuseColor.r-diffuseColor.g*.92); glow=vec3(1.,.72,.4)*cl*uNight*.4; }`, '#include <map_fragment>');
  const road = mat({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }, [['#include <common>', 'attribute vec4 aA; varying vec4 vA; varying vec2 vU; varying float vJ;'], ['#include <color_vertex>', 'vColor=vec4(pow(color.rgb,vec3(2.2)),1.); vJ=color.a*25.5; vA=aA; vU=uv;']],
    'varying vec4 vA; varying vec2 vU; varying float vJ; float ln(float x,float c,float w){float a=fwidth(x)*.8; return 1.-smoothstep(w-a,w+a,abs(x-c));}',
    `vec3 c=vColor.rgb; float k=floor(vA.x+.5),hw=vA.y*.1,fl=floor(vA.z+.5),one=mod(fl,2.),cl=floor(fl*.5); vec2 w=vW.xz,wu=k==7.||k==11.||k==6.?vU.yx:wallUv();
      vec3 n1=texture2D(uNoise,w*.03).rgb,n2=texture2D(uNoise,w*.7).rgb,n4=texture2D(uNoise,w*.13).rgb; float J=smoothstep(7.,8.,vJ), ax=abs(vU.x); vec3 dirt=vec3(.23,.175,.115);
      if(k==1.||k==5.){ vec2 u1=w*.4,u2=mat2(.8,-.6,.6,.8)*w*.19; vec3 a0=sA(u1,0),a1=sA(u2,1),m0=sN(u1,0),m1=sN(u2,1); float bad=clamp((cl-1.)*.22,.1,.8), cr=smoothstep(.62-bad*.3,.8-bad*.3,n1.b+(n4.g-.5)*.4);
        vec3 a=mix(a0,a1,cr*.8); pn=mix(m0,m1,cr*.8); c*=vec3(1.72,1.58,1.4)*mix(vec3(1.),a,.9)*(.72+.34*n1.r+.24*n4.r); pn.z=mix(.93,.8,cr); bump=1.1;
        vec2 pc=vec2(vU.x/3.3+.5,vU.y/8.5),id=floor(pc),pf=fract(pc)-.5; float ph=h2(id+hw); if(ph>.8&&k==1.){ vec2 sz=vec2(.16+.28*h1(ph*91.),.1+.32*h1(ph*37.)),q=(abs(pf+(n2.rg-.5)*.03)-sz)*vec2(3.3,8.5); float e=max(q.x,q.y),in1=1.-smoothstep(-.03,.03,e); c=mix(c,c*(ph>.9?.62:1.28),in1); c*=1.-.45*(1.-smoothstep(.02,.07,abs(e))); pn.z=mix(pn.z,.82,in1); }
        float lanes=max(1.,floor(hw*2./3.3)),lw=hw*2./lanes,lx=mod(vU.x+hw,lw),lc=abs(lx-lw*.5); 
        if(cl<4.5){ c*=1.-.13*exp(-pow((lc-.78)*3.4,2.)); c=mix(c,c*.55,exp(-lc*lc*7.)*smoothstep(.5,.75,n4.g+(n2.g-.5)*.5)*.7); pn.z-=.12*exp(-pow((lc-.78)*3.4,2.)); }
        if(k==1.){ vec3 white=vec3(.52,.51,.48),yel=vec3(.5,.31,.045); float wr=smoothstep(.2,.52,n2.r*.55+n4.b*.45-(a.g-1.)*.1+.02)*(.62+.38*n1.g), pt=0.; vec3 pcol=white;
          if(cl<3.5){ float e=ln(ax,hw-.35,.07); if(one>.5&&vU.x<0.) pcol=mix(pcol,yel,step(.01,e)); pt=e; float dash=step(fract(vU.y/9.),.38), inner=step(lw*.5,vU.x+hw)*step(vU.x+hw,hw*2.-lw*.5), l=(1.-smoothstep(.06,.1,min(lx,lw-lx)))*inner, mid=step(ax,lw*.4);
            if(one<.5){ float y=ln(ax,.11,.06)*step(3.5,lanes); pcol=mix(pcol,yel,step(.01,y)); pt=max(pt,y); pt=max(pt,l*dash*(1.-mid*step(3.5,lanes))); } else pt=max(pt,l*dash); }
          pt*=wr*J; c=mix(c,pcol*(.7+.3*a.g),pt*.92); pn.z=mix(pn.z,.62,pt); }
        float du=smoothstep(hw*.62,hw*1.02,ax+(n4.r-.5)*2.2+(n2.g-.5)*.8)*(.35+.1*cl); c=mix(c,dirt*(.7+.6*n2.r)*sA(w*.5,9),clamp(du,0.,.85)); 
        if(cl>2.5&&k==1.){ float po=smoothstep(.735,.775,texture2D(uNoise,w*.083+.37).b+(n2.r-.5)*.07); c=mix(c,dirt*.62*sA(w*.6,11),po*.9); pn=mix(pn,vec3(sN(w*.6,11).xy*1.6,.96),po); }
        if(k==5.) c=mix(c,vec3(.4,.08,.06),ln(ax,hw-.3,.12)*.8); }
      else if(k==2.){ bool g=cl>5.5; vec2 u=w*(g?.62:.5); int L=g&&n1.r>.5?2:3; vec3 a=sA(u,L); pn=sN(u,L); c*=.92*a*(.72+.3*n1.r+.3*n4.g); c=mix(c,c*vec3(1.25,.78,.62),step(.8,h1(floor(vU.y/3.)+floor(vU.x)))*.0); c=mix(c,dirt*(.6+.6*n2.r),smoothstep(.5,.78,n4.b+(n2.g-.5)*.3)*.55); bump=1.2; c=mix(c,vec3(.07,.02,.012),smoothstep(.83,.86,texture2D(uNoise,w*1.3).g)*.5*step(.6,n1.b)); }
      else if(k==4.||k==3.){ int L=k==4.?9:2; vec3 a=sA(w*.4,L); pn=sN(w*.4,L); c*=a; if(k==3.) c*=.62+.38*step(.16,fract(vU.y*2.9)); }
      else if(k==6.){ vec3 a=sA(wu*.8,2); pn=vec3(sN(wu*.8,2).xy,.8); vec3 p=step(.5,fract(vU.y*.5))>.5?vec3(.028):vec3(.6,.36,.035); float ch=smoothstep(.36,.5,n2.r*.6+n4.g*.4+(a.g-1.)*.12); c=mix(c*a*.8,p*(.75+.25*a.g),ch*.94); c=mix(c,dirt*.7,smoothstep(.45,.8,n4.r)*.45); }
      else if(k==9.){ vec3 a=mix(sA(w*.55,10),sA(w*.23,10),.4),b=sA(w*.5,9); float t=smoothstep(.42,.7,n4.r*.6+n2.g*.4+(vColor.r>vColor.b*1.9?.12:0.)); pn=mix(sN(w*.55,10),sN(w*.5,9),t); c=mix(c*a*(.72+.45*n1.g),dirt*1.25*b,t*.8); bump=1.2; }
      else if(k==8.){ float sl=step(.55,fract(vU.y*1.5))*step(ax,1.25); vec3 a=sA(w*.7,11); pn=sN(w*.7,11); c=mix(c*a,vec3(.2,.17,.14)*sA(w,2),sl); c=mix(c,vec3(.3,.22,.18),ln(ax,.8,.05)); pm=ln(ax,.8,.03)*.7; pn.z=mix(pn.z,.35,pm); }
      else if(k==11.){ vec2 u=vec2(vU.y,vW.y)/1.5; u.x+=.5*mod(floor(u.y),2.); vec2 f=abs(fract(u)-.5); float g=smoothstep(.462,.49,max(f.x,f.y)), r=h2(floor(u)); vec3 a=mix(vec3(1.),sA(wu*.5,2),.5); pn=sN(wu*.5,2); vec2 q=fract(u)-.5; pn.xy+=sign(q)*smoothstep(.43,.47,f)*(1.-g)*.7; c*=a*(.78+.2*r+.12*n1.r); c*=1.-.6*g; c=mix(c,c*vec3(.55,.5,.44),smoothstep(.45,.75,texture2D(uNoise,vec2(wu.x*.22,wu.y*.03)).r)*.7); }
      else if(k==12.){ vec3 a=sA(wu*.8,2); float s=step(.5,fract((vW.x+vW.z+vW.y*1.0)*.9)); vec3 p=mix(vec3(.028),vec3(.62,.38,.03),s); c=mix(c*a,p*(.75+.25*a.g),smoothstep(.3,.42,n2.r*.6+n4.g*.4)*.95); pn=vec3(sN(wu*.8,2).xy,.75); }
      else if(k==13.){ pn=vec3(0.,0.,.45); pm=.7; c*=.8+.3*n2.r; }
      else if(k==14.){ glow=vec3(1.,.9,.72)*2.2; }
      else { vec3 a=sA(wu*.35,2); pn=sN(wu*.35,2); if(k==7.) a=mix(vec3(1.),a,.4); c*=a*(.8+.3*n1.r); c*=1.-.35*smoothstep(.45,.75,texture2D(uNoise,vec2(wu.x*.25,wu.y*.03)).r); }
      diffuseColor.rgb=c;`);
  const bld = mat({ vertexColors: true, side: THREE.DoubleSide }, [['#include <common>', 'attribute vec4 aA; varying vec4 vA; varying vec2 vU; varying float vS;'], ['#include <color_vertex>', 'vColor=vec4(pow(color.rgb,vec3(2.2)),1.); vS=color.a*255.; vA=aA; vU=uv;']],
    'varying vec4 vA; varying vec2 vU; varying float vS; uniform sampler2DArray uFac,uFan;',
    `vec3 c=vColor.rgb,N0=normalize(vNw); float g0=floor(vA.x+.5),s=floor(vS+.5),hs=h1(s*1.7+.3); vec2 wu=wallUv(),gx=dFdx(vU),gy=dFdy(vU); vec3 n1=texture2D(uNoise,wu*.045+s*.13).rgb,n2=texture2D(uNoise,wu*.4).rgb;
      bool roof=abs(N0.y)>.6; float st=texture2D(uNoise,vec2(wu.x*.21+s*.1,wu.y*.022)).r; int wl=roof?2:hs<.46?5:hs<.7?6:hs<.87?7:g0>28.5&&g0<34.5?8:5; vec2 wv=wu*(wl==8?.45:.3); vec3 wd=sA(wv,wl),wn=sN(wv,wl);
      if(wl==7) wd=mix(vec3(1.),wd,smoothstep(.35,.6,n1.b)); if(wl==8) wd*=1.05; vec3 w=c*wd; w*=.8+.32*n1.r; st=st*.6+texture2D(uNoise,vec2(wu.x*.07+s*.3,wu.y*.05)).b*.4; w=mix(w,w*vec3(.62,.57,.5),smoothstep(.5,.72,st)*(roof?.3:.5)); if(roof) w=mix(w,w*vec3(1.05,.98,.88)*.72,smoothstep(.4,.66,n1.g));
      if(g0<200.){ vec2 cell=floor(vU),f=fract(vU); bool gnd=cell.y<.5; vec2 L=floor((gnd?vA.xy:vA.zw)+.5); float r=h1(cell.x*3.17+s*7.31), ly=L.x+floor(r*L.y*.999); 
        vec4 t=textureGrad(uFac,vec3(f,ly),gx,gy),q=textureGrad(uFan,vec3(f,ly),gx,gy); vec3 V=normalize(uCam-vW),T=vec3(N0.z,0.,-N0.x); float dp=q.a*2.2, edge=1.;
        bool shop=L.x>14.5&&L.x<28.5; if(dp>.03){ vec2 vt=vec2(dot(V,T),V.y)/max(dot(V,N0),.3), f2=f-vt*(shop?.62:dp)/vec2(3.8,3.4); if(shop){ vec2 lo=vec2(.036,.004),hi=vec2(.964,.7),m2=f2; m2=mix(m2,2.*lo-m2,step(m2,lo)); m2=mix(m2,2.*hi-m2,step(hi,m2)); m2=clamp(m2,lo,hi); edge=1.-.55*step(.0001,length(m2-f2)); f2=m2; } else f2=clamp(f2,.004,.996);
          vec4 q2=textureGrad(uFan,vec3(f2,ly),gx,gy),t2=textureGrad(uFac,vec3(f2,ly),gx,gy); if(shop) t=vec4(t2.rgb*edge,t.a); else { edge=smoothstep(.35,.75,q2.a/max(q.a,.01)); t=vec4(mix(t2.rgb*.3+.02,t2.rgb,edge),mix(t.a,t2.a,edge)); q.xy=mix(q.xy,q2.xy,edge); } }
        float wall=smoothstep(.55,.95,t.a)*step(q.a,.1),win=smoothstep(.2,.45,t.a)*(1.-smoothstep(.55,.8,t.a)); float in1=shop?smoothstep(.2,.4,q.a):0.;
        w=mix(w,w*vec3(.5,.45,.38),gnd?smoothstep(.34,.0,f.y+(n2.r-.5)*.25)*.7:0.); vec3 own=t.rgb*(.82+.3*n2.r); own=mix(own,vec3(dot(own,vec3(.33))),.12); c=mix(own,w*mix(1.,dot(t.rgb,vec3(.4)),.8),wall);
        pn=mix(vec3(q.xy*2.-1.,q.z),vec3(wn.xy+(q.xy*2.-1.)*1.2,mix(wn.z,.92,.5)),wall); bump=1.; 
        float cw=h1(cell.x*5.1+cell.y*17.7+s*3.3),lit=step(shop?.1:.56,cw); vec3 lc=mix(vec3(1.,.66,.34),vec3(.82,.93,1.),step(.78,h1(cw*77.)))*(.45+.9*h1(cw*31.));
        if(shop){ c*=mix(1.,.34,in1); glow=t.rgb*in1*mix(.16,lit*1.7,uNight); if(f.y>.71&&f.y<.965&&L.x!=24.&&L.x!=27.) glow+=t.rgb*uNight*lit*.75; glow+=c*vec3(1.,.9,.7)*uNight*lit*wall*.12; }
        else { c=mix(c,c*vec3(.55,.62,.66),win); pn=mix(pn,vec3((texture2D(uNoise,wu*.31).rg-.5)*.1,.07),win); pm=win*.42; glow=win*lit*uNight*lc*(.25+t.g*1.6)*(.55+.6*f.y); } }
      else { c=w; pn=wn; if(roof) bump=.8; }
      diffuseColor.rgb=c;`);
  return { terrain, far, road, bld };
}
