import {
  BackSide,
  DataTexture,
  DoubleSide,
  LinearFilter,
  MeshDepthMaterial,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  RepeatWrapping,
  RGBADepthPacking,
  RGBAFormat,
  type Vector2,
} from 'three'
import { DEPTH, WIDTH } from './loom.ts'

/** Values of a lattice of random numbers, two layers to a texel so that one lookup spans both. */
export function createNoiseTexture() {
  const size = 64
  let state = 0x2f6e2b1
  const random = () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state >>> 24
  }
  const layer = Uint8Array.from({ length: size * size }, random)
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (y * size + x) * 4
      pixels[at] = layer[y * size + x]
      // The next layer up is the same one, shifted.
      pixels[at + 1] = layer[((y + 17) % size) * size + ((x + 37) % size)]
      pixels[at + 3] = 255
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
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

export interface WoodLight {
  noise: { value: DataTexture }
  /** Nothing is left of the lattice above this height. */
  cut: { value: number }
  /** Where the last of the finished lattice is. */
  laid: { value: number }
  /** How hot the saw is. */
  hot: { value: number }
  /** From here to there the bars go out of sight. */
  gone: { value: Vector2 }
}

const glsl = (value: number) => value.toFixed(3)

/**
 * Two woods, all the way through: the grain is worked out from where a point is in
 * its bar, so it runs on over the edges and into the notches. `bar` has how far
 * along its bar a piece is, which bar that is, whether it is of the light wood, and
 * whether it is turned over; the sign of the last but one says that it stands.
 */
export function wood(parameters: MeshStandardMaterialParameters, light: WoodLight) {
  // The far side of a bar is seen where it is cut, and only there. In two passes,
  // as Three.js draws both sides of what is transparent, it would pass for the near one.
  const material = new MeshStandardMaterial({
    ...parameters,
    side: DoubleSide,
    shadowSide: BackSide,
    transparent: true,
    forceSinglePass: true,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 bar;
varying vec3 vPlace;
varying vec3 vTree;
varying vec3 vBar;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vPlace = (instanceMatrix * vec4(position, 1.0)).xyz;
vTree = vec3(bar.x + position.x * length(instanceMatrix[0].xyz), position.yz * bar.w);
vBar = vec3(bar.yz, bar.z < 0.0 ? 0.0 : instanceMatrix[0].z / instanceMatrix[0].x);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D noise;
uniform float cut;
uniform float laid;
uniform vec2 gone;
uniform float hot;
varying vec3 vPlace;
varying vec3 vTree;
varying vec3 vBar;
float lattice(vec3 p) {
  vec3 cell = floor(p);
  vec3 part = p - cell;
  part = part * part * (3.0 - 2.0 * part);
  vec2 uv = cell.xy + vec2(37.0, 17.0) * cell.z + part.xy;
  vec2 layers = texture2D(noise, (uv + 0.5) / 64.0).rg;
  return mix(layers.x, layers.y, part.z);
}
vec3 grain(vec3 p, float seed, float pale) {
  // Where the heart of its tree was, seen from this bar.
  vec4 from = fract(floor(seed + 0.5) * vec4(0.618, 0.754, 0.569, 0.438));
  vec2 heart = p.yz - vec2((from.x - 0.5) * 9.0, 2.6 + from.y * 5.0);
  p.x += from.z * 60.0;
  heart += (vec2(lattice(vec3(p.x * 0.11, p.yz * 0.4)), lattice(vec3(p.x * 0.11 + 9.0, p.zy * 0.4))) - 0.5) * 1.1;
  float age = length(heart) * 2.7;
  float ring = fract(age);
  float blur = fwidth(age);
  float late = smoothstep(0.3, 0.93, ring) * (1.0 - smoothstep(0.96 - blur, 1.0, ring));
  late *= (1.0 - smoothstep(0.3, 0.9, blur)) * (0.6 + 0.6 * lattice(vec3(floor(age) * 0.7, 3.0, 1.0)));
  float fibre = lattice(vec3(p.x * 0.7, p.yz * 22.0));
  fibre = mix(fibre, 0.5, smoothstep(0.4, 1.2, fwidth(p.y * 22.0) + fwidth(p.z * 22.0)));
  float cloud = lattice(vec3(p.x * 0.23 + 4.0, p.yz * 0.55));
  vec3 light = mix(vec3(0.80, 0.60, 0.37), vec3(0.56, 0.34, 0.16), late * 0.62);
  vec3 dark = mix(vec3(0.225, 0.088, 0.042), vec3(0.085, 0.030, 0.016), late * 0.8);
  return mix(dark, light, pale) * (0.86 + 0.28 * fibre) * (0.84 + 0.32 * cloud) * (0.86 + 0.28 * from.w);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `if (vPlace.y > cut) discard;
bool sawn = !gl_FrontFacing;
vec3 place = vPlace;
vec3 tree = vTree;
if (sawn) {
  // This is the inside of the far side. What is to be seen is the wood at the cut.
  vec3 ray = vPlace - cameraPosition;
  vec3 back = ray * (cut - vPlace.y) / ray.y;
  place += back;
  tree += vBar.y < 0.0 ? vec3(back.y, -back.x, back.z) : vec3(back.xy, back.z - back.x * vBar.z);
  // Or it shows through a bar that is on its way out of sight.
  if (abs(tree.y) > ${glsl(WIDTH / 2 + 0.01)} || abs(tree.z) > ${glsl(DEPTH / 2 + 0.01)}) discard;
}
diffuseColor.rgb *= grain(tree, vBar.x, abs(vBar.y) - 1.0);
// Wood is paler where it has just been cut.
if (sawn) diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.78));
diffuseColor.a = 1.0 - smoothstep(gone.x, gone.y, place.x);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (sawn) normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `float near = 1.0 - smoothstep(0.0, 1.1, cut - place.y);
totalEmissiveRadiance += vec3(1.0, 0.36, 0.07) * hot * near * near * (0.25 + diffuseColor.rgb);`,
      )
      .replace(
        '#include <lights_pars_begin>',
        `#include <lights_pars_begin>
// Nothing is left above a cut that could shade it.
#define receiveShadow (receiveShadow && gl_FrontFacing)`,
      )
      .replace(
        '#include <aomap_fragment>',
        `// The further in between the bars, the less of the light gets there.
float room = mix(1.1, 5.0, smoothstep(0.0, 9.0, place.x - laid));
float deep = max(0.0, min(${glsl(DEPTH / 2)} - place.z, cut - place.y)) / room;
float reached = 1.0 / (1.0 + deep * deep);
reflectedLight.indirectDiffuse *= reached;
reflectedLight.indirectSpecular *= reached;
reflectedLight.directDiffuse *= mix(1.0, reached, 0.7);
reflectedLight.directSpecular *= reached;`,
      )
  }
  material.customProgramCacheKey = () => 'chidori-wood'
  return material
}

/** For the shadows, which are of what the cut has left. */
export function woodDepth({ cut }: WoodLight) {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { cut })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHeight;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vHeight = (instanceMatrix * vec4(position, 1.0)).y;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float cut;\nvarying float vHeight;')
      .replace('#include <map_fragment>', 'if (vHeight > cut) discard;')
  }
  material.customProgramCacheKey = () => 'chidori-wood-depth'
  return material
}
