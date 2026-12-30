import { ShaderChunk, ShaderLib } from 'three';
// Lighting shared by every material: shadow cascades on one sun, a pool of street lamps, height haze.
// Float32Array values are kept by reference when three clones uniforms, so one write reaches all materials.
export const FOG = { uFogS: { value: new Float32Array([0, 1, 0, 0]) }, uFogC: { value: new Float32Array(4) } };
for (const k of ['standard', 'physical', 'lambert', 'basic', 'phong']) Object.assign((ShaderLib as any)[k].uniforms, FOG);
const C = ShaderChunk as any;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vFogW; uniform vec3 fogColor; uniform float fogNear,fogFar; uniform vec4 uFogS,uFogC;\n#endif';
// fogNear = density at the camera, fogFar = how fast it thins with height
C.fog_fragment = `#ifdef USE_FOG
{ float fd=length(vFogW); vec3 fv=vFogW/max(fd,1e-3); float hy=clamp(vFogW.y*fogFar,-6.,30.); float fi=fogNear*fd*(abs(hy)>1e-3?(1.-exp(-hy))/hy:1.);
  vec3 fc=fogColor+uFogC.rgb*pow(max(dot(fv,uFogS.xyz),0.),6.); gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,min(1.-exp(-fi),.985)); }
#endif`;
let s: string = C.lights_fragment_begin; const cut = (a: string, b: string, f: (x: string) => string) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('light chunk: ' + a); s = s.slice(0, i) + f(s.slice(i, j)) + s.slice(j); };
cut('#if ( NUM_DIR_LIGHTS > 0 )', '#if ( NUM_RECT_AREA_LIGHTS', old => `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && defined( RE_Direct )
{ getDirectionalLightInfo( directionalLights[ 0 ], directLight ); float sh=1., rem=1.;
  if( receiveShadow ){
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		if( rem>.001 ){ vec2 e=abs(vDirectionalShadowCoord[ i ].xy-.5)*2.; float m=max(e.x,e.y); if( m<.98 ){ float f=1.-smoothstep(.86,.98,m); sh-=rem*f*(1.-getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] )); rem*=1.-f; } }
	}
	#pragma unroll_loop_end
  }
  directLight.color*=sh; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
#else
${old}
#endif
`);
cut('#if ( NUM_POINT_LIGHTS > 0 )', '#if ( NUM_SPOT_LIGHTS', old => `
#if NUM_POINT_LIGHTS > 5 && defined( RE_Direct )
if( pointLights[ 0 ].color.r>0. ){
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		{ vec3 lv=pointLights[ i ].position-geometryPosition; float d2=dot(lv,lv), R=pointLights[ i ].distance; if( d2<R*R ){ float d=sqrt(d2); directLight.direction=lv/d; float q=d2/(R*R), dn=smoothstep(.05,.62,dot(directLight.direction,viewMatrix[ 1 ].xyz)); directLight.color=pointLights[ i ].color*dn*(1.-q)*(1.-q)/(d2+1.5); directLight.visible=true; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
	}
	#pragma unroll_loop_end
}
#else
${old}
#endif
`);
s = s.replace(/getSpotLightInfo\( spotLight, geometryPosition, directLight \);([\s\S]*?)RE_Direct\( (.*?) \);/, 'if( spotLight.color.r>0. ){ getSpotLightInfo( spotLight, geometryPosition, directLight );$1if( directLight.visible ) RE_Direct( $2 ); }');
C.lights_fragment_begin = s;
