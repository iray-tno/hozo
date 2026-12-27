import { GRAIN, LATTICE } from '@hozo/example-three-common'
import {
  BackSide,
  type DataTexture,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  type Vector4,
} from 'three'
import { TIMBERS } from './ring.ts'

export interface RingLight {
  noise: { value: DataTexture }
  /** Where the light in every joint is, and how strong. */
  lamps: { value: Vector4[] }
  /** How much of the light is still in the seams that have just closed. */
  seam: { value: number }
}

/** GLSL for what the lights in the joints do to a surface. Nothing stands in their way. */
const LAMPS = `uniform vec4 lamps[${TIMBERS}];
const vec3 ember = vec3(1.0, 0.39, 0.08);
vec3 lampsAt(vec3 place, vec3 facing, float reach) {
  float sum = 0.0;
  for (int i = 0; i < ${TIMBERS}; i++) {
    vec3 to = lamps[i].xyz - place;
    float square = dot(to, to);
    sum += lamps[i].w * smoothstep(-0.25, 1.0, dot(facing, to) * inversesqrt(square + 1e-4)) / (1.0 + reach * square);
  }
  return ember * sum;
}`

/**
 * Wood all the way through: the grain is worked out from where a point is in the
 * tree, so it runs on over the edges and into whatever has been cut. Upside down, it
 * is what a polished floor shows of the timbers above it.
 */
export function wood(
  parameters: MeshStandardMaterialParameters,
  light: RingLight,
  { cut, reflected }: { cut: boolean; reflected: boolean },
) {
  const material = new MeshStandardMaterial(parameters)
  Object.assign(material, {
    defines: { STANDARD: '', RINGS: '6.0', CUT: cut ? 1 : 0, REFLECTED: reflected ? 1 : 0 },
  })
  // A mirror turns the outside of a solid in.
  if (reflected) material.side = BackSide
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
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
#if REFLECTED == 1
  transformedNormal = -transformedNormal;
#endif`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vTree = position + tree;
vEdge = edge;
vPlace = (instanceMatrix * vec4(position, 1.0)).xyz;
#if REFLECTED == 1
  // It is lit as the timber above the floor is. Only its picture is upside down.
  gl_Position = projectionMatrix * viewMatrix * vec4(vPlace * vec3(1.0, -1.0, 1.0), 1.0);
#endif`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float seam;
varying vec3 vTree;
varying float vEdge;
varying vec3 vPlace;
${LAMPS}
${LATTICE}
${GRAIN}`,
      )
      .replace(
        '#include <map_fragment>',
        `float late;
diffuseColor.rgb *= grain(vTree, late);
float joined = max(vEdge, 0.0);
#if CUT == 0
  // The seam of two timbers that fit is no more than a hairline.
  diffuseColor.rgb *= 1.0 - 0.65 * joined * joined;
#endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `vec3 facing = inverseTransformDirection(normal, viewMatrix);
totalEmissiveRadiance += lampsAt(vPlace, facing, 6.0) * diffuseColor.rgb * 5.0;
#if CUT == 0
  totalEmissiveRadiance += ember * seam * pow(joined, 5.0) * 2.5;
#endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
#if REFLECTED == 1
  // The floor is not a mirror: what is higher up is lost in it.
  gl_FragColor.rgb *= exp(-0.55 * vPlace.y);
#endif`,
      )
  }
  material.customProgramCacheKey = () => 'kawai-wood'
  return material
}

/** A dark floor that ends where the light on it does. */
export function floorboards(
  parameters: MeshStandardMaterialParameters,
  { lamps }: Pick<RingLight, 'lamps'>,
  { from, to }: { from: number; to: number },
) {
  const material = new MeshStandardMaterial({ ...parameters, transparent: true, depthWrite: false })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { lamps })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\n${LAMPS}`)
      .replace(
        '#include <map_fragment>',
        `diffuseColor.a *= 1.0 - smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, length(vPlace.xz));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += lampsAt(vPlace, vec3(0.0, 1.0, 0.0), 1.6) * 0.16;',
      )
  }
  material.customProgramCacheKey = () => 'kawai-floor'
  return material
}
