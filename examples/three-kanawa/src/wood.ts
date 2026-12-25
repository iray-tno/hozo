import {
  DataTexture,
  LinearFilter,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  RepeatWrapping,
  RGBAFormat,
} from 'three'
import { LENGTH, PITCH, STUB } from './joint.ts'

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
      pixels.fill(
        Math.round(255 * Math.max(0, 1 - out) ** 2.2),
        (y * size + x) * 4,
        (y * size + x) * 4 + 3,
      )
    }
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

const END = LENGTH / 2 + STUB
const glsl = (value: number) => value.toFixed(3)

export interface WoodLight {
  noise: { value: DataTexture }
  /** Where the joint is, along the beam. There is another one a timber's length away. */
  joint: { value: number }
  /** Light held between the timbers. */
  glow: { value: number }
  /** How far the wood around the joint has turned to glass. */
  glass: { value: number }
}

/**
 * Wood all the way through: the grain is worked out from where a point is in the
 * tree, so it runs on over the edges and into whatever has been cut.
 */
export function wood(
  parameters: MeshStandardMaterialParameters,
  light: WoodLight,
  { rings, cut }: { rings: number; cut: boolean },
) {
  const material = new MeshStandardMaterial(parameters)
  Object.assign(material, { defines: { STANDARD: '', RINGS: glsl(rings), CUT: cut ? 1 : 0 } })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float edge;
attribute vec3 tree;
varying vec3 vTree;
varying float vEdge;
varying vec3 vPlace;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vTree = position + tree;
vEdge = edge;
vec4 place = vec4(position, 1.0);
#ifdef USE_INSTANCING
  place = instanceMatrix * place;
#endif
vPlace = (modelMatrix * place).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D noise;
uniform float joint;
uniform float glow;
uniform float glass;
varying vec3 vTree;
varying float vEdge;
varying vec3 vPlace;
float lattice(vec3 p) {
  vec3 cell = floor(p);
  vec3 part = p - cell;
  part = part * part * (3.0 - 2.0 * part);
  vec2 uv = cell.xy + vec2(37.0, 17.0) * cell.z + part.xy;
  vec2 layers = texture2D(noise, (uv + 0.5) / 64.0).rg;
  return mix(layers.x, layers.y, part.z);
}
vec3 grain(vec3 p, out float late) {
  vec2 heart = p.yz - vec2(-1.9, 0.7);
  heart += (vec2(lattice(vec3(p.x * 0.3, p.yz)), lattice(vec3(p.x * 0.3 + 9.0, p.zy))) - 0.5) * 0.34;
  float age = length(heart) * RINGS;
  float ring = fract(age);
  float blur = fwidth(age);
  late = smoothstep(0.35, 0.93, ring) * (1.0 - smoothstep(0.96 - blur, 1.0, ring));
  late *= 1.0 - smoothstep(0.3, 0.9, blur);
  float width = 0.75 + 0.5 * lattice(vec3(floor(age) * 0.7, 3.0, 1.0));
  float fibre = lattice(vec3(p.x * 2.2, p.yz * 70.0));
  fibre = mix(fibre, 0.5, smoothstep(0.4, 1.2, fwidth(p.y * 70.0) + fwidth(p.z * 70.0)));
  float cloud = lattice(vec3(p.x * 0.7 + 4.0, p.yz * 1.7));
  vec3 tint = mix(vec3(1.0), vec3(0.80, 0.60, 0.42), late * width * 0.62);
  return tint * (0.93 + 0.14 * fibre) * (0.9 + 0.2 * cloud);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `float late;
diffuseColor.rgb *= grain(vTree, late);
float seam = max(vEdge, 0.0);
float arris = max(-vEdge, 0.0);
float along = mod(vPlace.x - joint + ${glsl(PITCH / 2)}, ${glsl(PITCH)}) - ${glsl(PITCH / 2)};
float clear = glass * (1.0 - smoothstep(${glsl(END)}, ${glsl(END + 0.7)}, abs(along)));
#if CUT == 0
  // The seam of two timbers that fit is no more than a hairline.
  diffuseColor.rgb *= 1.0 - 0.65 * seam * seam;
  diffuseColor.a *= mix(1.0, 0.07 + 0.35 * arris * arris, clear);
#else
  diffuseColor.rgb *= 1.0 - 0.94 * clear;
#endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `// The light between the timbers is as long as the joint, not a point in it.
vec3 toLight = vec3(clamp(vPlace.x, joint - ${glsl(LENGTH / 2)}, joint + ${glsl(LENGTH / 2)}), 0.0, 0.0) - vPlace;
float facing = dot(inverseTransformDirection(normal, viewMatrix), normalize(toLight));
float reach = 1.0 / (1.0 + 7.0 * dot(toLight, toLight));
vec3 ember = vec3(1.0, 0.39, 0.08);
totalEmissiveRadiance += ember * diffuseColor.rgb * glow * reach * smoothstep(-0.25, 1.0, facing) * 5.0;
#if CUT == 1
  totalEmissiveRadiance += ember * glow * 0.12;
  totalEmissiveRadiance += ember * clear * (0.62 - 0.3 * late + 3.5 * seam * seam);
#else
  totalEmissiveRadiance += ember * clear * arris * arris * 2.0;
#endif`,
      )
  }
  material.customProgramCacheKey = () => 'kanawa-wood'
  return material
}
