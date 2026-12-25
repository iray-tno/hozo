import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  LinearFilter,
  MeshDepthMaterial,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  NearestFilter,
  RGBADepthPacking,
  RGBAFormat,
} from 'three'

/**
 * The middle line of every strand, one texel to a point, in two rows to a strand:
 * where it is and how loose, and then its colour and which silk it is. The shader
 * makes the rest of the strand around it, so this is all that changes in a frame.
 */
export function createLines(points: number, strands: number) {
  const data = new Float32Array(points * strands * 2 * 4)
  const texture = new DataTexture(data, points, strands * 2, RGBAFormat, FloatType)
  texture.minFilter = texture.magFilter = NearestFilter
  return { data, texture }
}

/** A soft round glow, brightest in the middle. */
export function createSoftTexture() {
  const size = 64
  const pixels = new Uint8Array(size * size * 4).fill(255)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const out = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      const at = (y * size + x) * 4
      pixels.fill(Math.round(255 * Math.max(0, 1 - out) ** 2.2), at, at + 3)
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

const AROUND = 14

/** Tubes with nothing in them yet but which point and which angle a vertex is at. */
export function tubes(points: number, strands: number) {
  const position: number[] = []
  const index: number[] = []
  for (let strand = 0; strand < strands; strand++) {
    // The first and the last point only say which way the strand goes there.
    for (let point = 1; point < points - 1; point++) {
      for (let i = 0; i <= AROUND; i++) {
        if (point < points - 2 && i < AROUND) {
          const a = position.length / 3
          const b = a + AROUND + 1
          index.push(a, b, a + 1, a + 1, b, b + 1)
        }
        position.push(point, strand, (i / AROUND) * Math.PI * 2)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setIndex(index)
  return geometry
}

const STRAND = `
uniform highp sampler2D lines;
uniform float thin;
vec3 turned(vec3 v, vec3 t) {
  // The least turn that takes up to \`t\`. A strand never goes straight down.
  vec3 c = cross(vec3(0.0, 1.0, 0.0), t);
  return v + cross(c, v) + cross(c, cross(c, v)) / (1.0 + t.y);
}
vec4 strand(out vec3 along, out vec3 facing) {
  ivec2 at = ivec2(int(position.x), int(position.y) * 2);
  vec4 here = texelFetch(lines, at, 0);
  along = normalize(texelFetch(lines, at + ivec2(1, 0), 0).xyz - texelFetch(lines, at - ivec2(1, 0), 0).xyz);
  vec3 away = normalize(vec3(here.x, 0.0, here.z));
  vec3 over = turned(away, along);
  vec3 beside = turned(vec3(-away.z, 0.0, away.x), along);
  // In the cord the strands are pressed flat against each other.
  float high = mix(mix(1.12, 1.0, here.w), 0.3, thin);
  float wide = mix(mix(1.52, 1.08, here.w), 0.3, thin);
  vec2 ring = vec2(cos(position.z), sin(position.z));
  facing = normalize(over * ring.x / high + beside * ring.y / wide);
  return vec4(here.xyz + over * ring.x * high + beside * ring.y * wide, here.w);
}`

export interface SilkLight {
  lines: { value: DataTexture }
  /** How far the strands have been drawn out to threads. */
  thin: { value: number }
}

export function silk(parameters: MeshStandardMaterialParameters, light: SilkLight) {
  const material = new MeshStandardMaterial({ transparent: true, ...parameters })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${STRAND}
varying vec3 vDye;
varying vec3 vFibre;
varying vec4 vSilk;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 along;
vec3 objectNormal;
vec4 place = strand(along, objectNormal);
vec4 dye = texelFetch(lines, ivec2(int(position.x), int(position.y) * 2 + 1), 0);
vDye = dye.rgb;
vFibre = normalMatrix * along;
vSilk = vec4(position.z, dye.w, place.w, length(place.xz));`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = place.xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vDye;
varying vec3 vFibre;
varying vec4 vSilk;
uniform float thin;
vec3 fibre;
float hash(float n) {
  return fract(sin(n * 12.9898) * 43758.5453);
}
// How far a thread stands out, of \`count\` around the strand. The last is beside the first.
float thread(float at, float count) {
  float cell = floor(at);
  return mix(hash(mod(cell, count)), hash(mod(cell + 1.0, count)), smoothstep(0.0, 1.0, at - cell)) - 0.5;
}`,
      )
      .replace(
        '#include <color_fragment>',
        `diffuseColor.rgb *= vDye;
// Between the strands of the cord it is dark.
float deep = 1.0 - smoothstep(2.9, 4.4, vSilk.w);
diffuseColor.rgb *= 1.0 - 0.88 * deep * (1.0 - vSilk.z) * (1.0 - thin);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `// Threads this thin would be lost in the dark.
totalEmissiveRadiance += vDye * thin * 0.55;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `fibre = normalize(vFibre);
float turn = vSilk.x / 6.2831853;
float lean = vSilk.y * 0.05;
// Threads finer than a pixel would only flicker.
float blur = fwidth(turn);
float groove = thread((turn + lean) * 23.0, 23.0) * (1.0 - smoothstep(0.02, 0.05, blur));
groove += 0.9 * thread((turn - lean * 0.4) * 61.0, 61.0) * (1.0 - smoothstep(0.007, 0.018, blur));
normal = normalize(normal + normalize(cross(normal, fibre)) * groove * 0.62);`,
      )
      .replace(
        '#include <fog_fragment>',
        `// Into the light behind it, which it would be a dark shape against in the colour of the fog.
gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);`,
      )
      .replace(
        '#include <lights_physical_pars_fragment>',
        `#include <lights_physical_pars_fragment>
// Silk shines along a line across its threads, whatever is round about them.
void RE_Direct_Silk(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float across = dot(fibre, normalize(directLight.direction + geometryViewDir));
  float lit = saturate(dot(geometryNormal, directLight.direction) * 0.8 + 0.2);
  float shine = pow(max(0.0, 1.0 - across * across), 60.0);
  reflectedLight.directSpecular += directLight.color * lit * shine * mix(material.diffuseColor, vec3(1.0), 0.25) * 0.16;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Silk`,
      )
  }
  material.customProgramCacheKey = () => 'kumihimo-silk'
  return material
}

/** The same strands, for their shadows. */
export function silkDepth(light: SilkLight) {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${STRAND}`)
      .replace(
        '#include <begin_vertex>',
        `vec3 along;
vec3 facing;
vec3 transformed = strand(along, facing).xyz;`,
      )
  }
  material.customProgramCacheKey = () => 'kumihimo-silk-depth'
  return material
}
