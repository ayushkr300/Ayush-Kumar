/* ==========================================================================
   Materials and the shader patches every surface in the world shares.

   - Fog: exponential, thicker near the ground, and tinted toward the horizon
     light when you look that way (cheap atmospheric scattering).
   - Build cut: a rising horizontal section that reveals a structure with a
     thin lit edge, the same way for every building in the story.
   - Facade: windows, mullions and lit rooms computed in world space, so any
     building at any scale gets correctly sized windows without textures.
   - Floor: polished stone tiles with seams and a blurred planar reflection.
   ========================================================================== */

const PRELUDE = /* glsl */ `
float xHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float xNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(xHash(i), xHash(i+vec2(1,0)), f.x), mix(xHash(i+vec2(0,1)), xHash(i+vec2(1,1)), f.x), f.y); }
`;

export function installChunks(THREE) {
  const C = THREE.ShaderChunk;
  if (C.__worldPatched) return;
  C.__worldPatched = true;
  C.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif`;
  C.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vec4 fogW = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    fogW = instanceMatrix * fogW;
  #endif
  vFogWorld = ( modelMatrix * fogW ).xyz;
#endif`;
  C.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  uniform vec3 uHorizonColor;
  uniform vec3 uHorizonDir;
  uniform float uHorizonGlow;
  uniform float uFogHeight;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float fogH = uFogHeight > 0.0 ? exp( - max( vFogWorld.y, 0.0 ) / uFogHeight ) : 1.0;
  fogFactor *= mix( 0.5, 1.0, fogH );
  vec3 fogDir = normalize( vFogWorld - cameraPosition );
  float fogSun = pow( max( dot( fogDir, uHorizonDir ), 0.0 ), 5.0 ) * uHorizonGlow;
  gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, uHorizonColor, clamp( fogSun, 0.0, 1.0 ) ), fogFactor );
#endif`;
}

/* One set of uniforms shared by every patched material. */
export function sharedUniforms(THREE) {
  return {
    uTime: { value: 0 },
    uHorizonColor: { value: new THREE.Color("#7fe9dd") },
    uHorizonDir: { value: new THREE.Vector3(0, -0.02, -1).normalize() },
    uHorizonGlow: { value: 0.25 },
    uFogHeight: { value: 16 },
    uWindow: { value: 1 },          // window light multiplier (lower in daylight)
    uBuildColor: { value: new THREE.Color("#7ff0e4").multiplyScalar(3.2) },
  };
}

/* A build uniform: x = world height of the cut, y = edge brightness. */
export const buildUniform = (THREE) => ({ value: new THREE.Vector2(-1, 1) });

// The seed is flat: interpolated, its tiny jitter would be amplified by the hash into per-pixel noise.
const VARYINGS = /* glsl */ `varying vec3 vXW; varying vec3 vXN; flat varying vec2 vXSeed;`;
const VERT_WORLD = /* glsl */ `
  vec4 xw = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    xw = instanceMatrix * xw;
  #endif
  xw = modelMatrix * xw;
  vXW = xw.xyz;
  vec3 xn = objectNormal;
  #ifdef USE_INSTANCING
    xn = mat3( instanceMatrix ) * xn;
    vXSeed = instanceMatrix[3].xz;
  #else
    vXSeed = modelMatrix[3].xz;
  #endif
  vXN = normalize( mat3( modelMatrix ) * xn );
`;

/**
 * Patch a MeshStandardMaterial / MeshPhysicalMaterial.
 * opts.build   build uniform (see buildUniform)
 * opts.facade  { cell:[w,h], frame:[x,y], lit, litStrength, glass, frameColor, accent }
 * opts.floor   { tile, reflect: { texture, matrix, strength } }
 * opts.groundAO darken surfaces near the floor (contact occlusion)
 */
export function patch(THREE, m, S, opts = {}) {
  const { build, facade, floor, groundAO = 0, blink } = opts;
  const extra = {};
  if (build) extra.uBuild = build;
  if (facade) {
    extra.uCell = { value: new THREE.Vector2(...(facade.cell || [1.6, 3.6])) };
    extra.uFrame = { value: new THREE.Vector2(...(facade.frame || [0.08, 0.16])) };
    extra.uLit = { value: facade.lit ?? 0.3 };
    extra.uLitStrength = { value: facade.litStrength ?? 2.2 };
    extra.uGlassColor = { value: new THREE.Color(facade.glass || "#0b1216") };
    extra.uFrameColor = { value: new THREE.Color(facade.frameColor || "#2a2f34") };
    extra.uAccent = { value: new THREE.Color(facade.accent || "#7ff0e4") };
  }
  if (floor) {
    extra.uTile = { value: floor.tile || 4 };
    if (floor.reflect) {
      extra.tReflect = floor.reflect.texture;
      extra.uReflMatrix = floor.reflect.matrix;
      extra.uReflStrength = floor.reflect.strength;
    }
  }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, S, extra);
    const defs = [];
    if (build) defs.push("#define X_BUILD");
    if (facade) defs.push("#define X_FACADE");
    if (floor) defs.push("#define X_FLOOR");
    if (floor?.reflect) defs.push("#define X_REFLECT");
    if (groundAO) defs.push(`#define X_GROUND_AO ${groundAO.toFixed(2)}`);
    if (blink) defs.push("#define X_BLINK");
    const head = defs.join("\n") + "\n";

    sh.vertexShader = head + sh.vertexShader
      .replace("#include <common>", `#include <common>\n${PRELUDE}\n${VARYINGS}\n#ifdef X_REFLECT\nuniform mat4 uReflMatrix; varying vec4 vReflUv;\n#endif`)
      .replace("#include <fog_vertex>", `#include <fog_vertex>\n${VERT_WORLD}\n#ifdef X_REFLECT\nvReflUv = uReflMatrix * vec4( vXW, 1.0 );\n#endif`);

    sh.fragmentShader = head + sh.fragmentShader
      .replace("#include <common>", /* glsl */ `#include <common>
${PRELUDE}
${VARYINGS}
uniform float uTime; uniform float uWindow; uniform vec3 uBuildColor;
#ifdef X_BUILD
  uniform vec2 uBuild;
#endif
#ifdef X_FACADE
  uniform vec2 uCell, uFrame; uniform float uLit, uLitStrength; uniform vec3 uGlassColor, uFrameColor, uAccent;
#endif
#ifdef X_FLOOR
  uniform float uTile;
#endif
#ifdef X_REFLECT
  uniform sampler2D tReflect; uniform float uReflStrength; varying vec4 vReflUv;
#endif`)
      .replace("#include <clipping_planes_fragment>", /* glsl */ `#include <clipping_planes_fragment>
#ifdef X_BUILD
  if ( vXW.y > uBuild.x ) discard;
#endif`)
      .replace("#include <color_fragment>", /* glsl */ `#include <color_fragment>
#ifdef X_FACADE
  vec3 fAn = abs( vXN );
  float fRoof = step( 0.72, fAn.y );
  vec2 fP = ( fAn.x > fAn.z ? vec2( vXW.z, vXW.y ) : vec2( vXW.x, vXW.y ) ) / uCell;
  vec2 fC = floor( fP ), fF = fract( fP );
  float fGlass = step( uFrame.x, fF.x ) * step( fF.x, 1.0 - uFrame.x ) * step( uFrame.y, fF.y ) * step( fF.y, 1.0 - uFrame.y );
  float fW = max( fwidth( fP.x ), fwidth( fP.y ) );
  fGlass = mix( 0.72, fGlass, smoothstep( 0.55, 0.2, fW ) ) * ( 1.0 - fRoof );
  vec2 fSeed = vXSeed * 0.173;
  float fGrp = xHash( vec2( floor( fC.x / 3.0 ), fC.y ) + fSeed );
  float fLit = step( 1.0 - uLit, fGrp ) * step( 0.22, xHash( fC + fSeed + 7.1 ) );
  float fTone = xHash( fC * 1.7 + fSeed );
  vec3 fWin = mix( vec3( 1.0, 0.78, 0.52 ), vec3( 0.78, 0.9, 1.0 ), step( 0.62, fTone ) );
  fWin = mix( fWin, uAccent, step( 0.94, fTone ) );
  diffuseColor.rgb = mix( uFrameColor, uGlassColor, fGlass );
#endif
#ifdef X_FLOOR
  vec2 tP = vXW.xz / uTile;
  vec2 tC = floor( tP ), tF = fract( tP );
  float tH = xHash( tC );
  float tE = min( min( tF.x, 1.0 - tF.x ), min( tF.y, 1.0 - tF.y ) ) * uTile;
  float tSeam = 1.0 - smoothstep( 0.0, 0.035, tE );
  float tGrain = xNoise( vXW.xz * 3.1 ) * 0.5 + xNoise( vXW.xz * 17.0 ) * 0.5;
  diffuseColor.rgb *= mix( 0.86, 1.1, tH ) * mix( 0.94, 1.04, tGrain ) * ( 1.0 - tSeam * 0.5 );
#endif
#ifdef X_GROUND_AO
  diffuseColor.rgb *= mix( X_GROUND_AO, 1.0, smoothstep( 0.0, 1.6, vXW.y ) );
#endif`)
      .replace("#include <roughnessmap_fragment>", /* glsl */ `#include <roughnessmap_fragment>
#ifdef X_FACADE
  roughnessFactor = mix( 0.5, 0.08, fGlass );
#endif
#ifdef X_FLOOR
  roughnessFactor = clamp( roughnessFactor * mix( 0.7, 1.25, tH ) * mix( 0.85, 1.15, tGrain ) + tSeam * 0.5, 0.04, 1.0 );
#endif`)
      .replace("#include <metalnessmap_fragment>", /* glsl */ `#include <metalnessmap_fragment>
#ifdef X_FACADE
  metalnessFactor = mix( 0.75, 0.2, fGlass );
#endif`)
      .replace("#include <emissivemap_fragment>", /* glsl */ `#include <emissivemap_fragment>
#ifdef X_FACADE
  totalEmissiveRadiance += fWin * fLit * fGlass * uWindow * uLitStrength * ( 0.5 + 0.5 * fF.y ) * ( 0.55 + 0.45 * xHash( fC + 3.3 ) );
#endif
#ifdef X_BLINK
  totalEmissiveRadiance *= 0.25 + 0.75 * step( 0.45, fract( uTime * ( 0.35 + xHash( vXSeed ) * 0.9 ) + xHash( floor( vXW.xz * 0.5 ) + vXSeed ) ) );
#endif
#ifdef X_BUILD
  float bEdge = uBuild.x - vXW.y;
  totalEmissiveRadiance += uBuildColor * ( 1.0 - smoothstep( 0.0, 0.12, bEdge ) ) * uBuild.y;
#endif`)
      .replace("#include <opaque_fragment>", /* glsl */ `
#ifdef X_REFLECT
  vec2 rUv = vReflUv.xy / vReflUv.w;
  rUv += ( vec2( xNoise( vXW.xz * 2.3 ), xNoise( vXW.zx * 2.3 + 4.0 ) ) - 0.5 ) * 0.006;
  float rLod = mix( 0.5, 5.0, clamp( roughnessFactor * 2.4, 0.0, 1.0 ) );
  vec3 rCol = textureLod( tReflect, rUv, rLod ).rgb;
  float rNv = clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 );
  float rFr = 0.04 + 0.96 * pow( 1.0 - rNv, 5.0 );
  outgoingLight += rCol * mix( 0.22, 1.0, rFr ) * uReflStrength * ( 1.0 - tSeam ) * ( 1.0 - roughnessFactor * 0.6 );
#endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => [build ? "b" : "", facade ? "f" : "", floor ? "fl" : "", floor?.reflect ? "r" : "", groundAO, blink ? "k" : ""].join("|");
  return m;
}

/* Depth material for shadows that respects the build cut. */
export function buildDepth(THREE, build) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBuild = build;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vBY;")
      .replace("#include <project_vertex>", `#include <project_vertex>
  vec4 bw = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    bw = instanceMatrix * bw;
  #endif
  vBY = ( modelMatrix * bw ).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vBY; uniform vec2 uBuild;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif ( vBY > uBuild.x ) discard;");
  };
  m.customProgramCacheKey = () => "buildDepth";
  return m;
}

/* The material library. Every material is created per structure so each one can carry its own build cut. */
export function materialKit(THREE, S, envMap) {
  const std = (params, opts) => patch(THREE, new THREE.MeshStandardMaterial(envMap ? { envMap, ...params } : params), S, opts);
  const phys = (params, opts) => patch(THREE, new THREE.MeshPhysicalMaterial(envMap ? { envMap, ...params } : params), S, opts);
  return {
    std, phys,
    graphite: (o) => std({ color: "#1b1f23", metalness: 0.82, roughness: 0.34, envMapIntensity: 1.0 }, o),
    steel: (o) => std({ color: "#8d959c", metalness: 1, roughness: 0.26, envMapIntensity: 1.0 }, o),
    darkSteel: (o) => std({ color: "#3a4046", metalness: 1, roughness: 0.32, envMapIntensity: 0.9 }, o),
    paint: (o) => std({ color: "#15181b", metalness: 0.25, roughness: 0.52, envMapIntensity: 0.8 }, o),
    stone: (o) => std({ color: "#25282b", metalness: 0.0, roughness: 0.78, envMapIntensity: 0.6 }, o),
    glass: (o) => phys({ color: "#0e171b", metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.38, envMapIntensity: 1.6, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false, side: THREE.DoubleSide }, o),
    emissive: (hex, k = 2, o) => std({ color: "#000000", emissive: new THREE.Color(hex).multiplyScalar(k), metalness: 0, roughness: 1 }, o),
    facade: (f, o = {}) => std({ color: "#ffffff", metalness: 0.6, roughness: 0.2, envMapIntensity: 1.1 }, { ...o, facade: f }),
  };
}
