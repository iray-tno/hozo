import { GRAIN, LATTICE } from '@hozo/example-three-common'
import {
  type DataTexture,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  type Vector2,
  type Vector3,
  type Vector4,
} from 'three'

/** How many years there are to a width of the pillar. */
export const RINGS = 9

export interface GateLight {
  noise: { value: DataTexture }
  /** The light between the timbers when they are apart: where it is, and how strong. */
  lamp: { value: Vector4 }
  /** Light in the seams of the faces with the dovetails, and of those with the peaks. */
  seams: { value: Vector2 }
  /** Where the plate is, its middle and half its size, as slopes of the rays that end on it. */
  plate: { value: Vector4 }
}

/** GLSL for what the light between the timbers does to a surface. */
const LAMP = `uniform vec4 lamp;
const vec3 ember = vec3(1.0, 0.39, 0.08);
vec3 lampAt(vec3 place, vec3 facing) {
  vec3 to = lamp.xyz - place;
  float square = dot(to, to);
  return ember * lamp.w * smoothstep(-0.25, 1.0, dot(facing, to) * inversesqrt(square + 1e-4)) / (1.0 + 7.0 * square);
}`

/** GLSL for a surface that is as uneven as a height says, in widths of the pillar. */
const RELIEF = `vec3 relief(vec3 facing, float height) {
  vec3 right = dFdx(-vViewPosition);
  vec3 up = dFdy(-vViewPosition);
  vec3 a = cross(up, facing);
  vec3 b = cross(facing, right);
  float size = dot(right, a);
  return normalize(abs(size) * facing - sign(size) * (dFdx(height) * a + dFdy(height) * b));
}`

/**
 * Wood all the way through: the grain is worked out from where a point is in the
 * tree, so it runs on over the edges and into whatever has been cut. What stands
 * before the plate is left out, because the plate shows what is in it.
 */
export function wood(
  parameters: MeshStandardMaterialParameters,
  light: GateLight,
  { tree, old, cut }: { tree: Vector3; old: boolean; cut: boolean },
) {
  const material = new MeshStandardMaterial(parameters)
  Object.assign(material, {
    defines: { STANDARD: '', RINGS: RINGS.toFixed(1), OLD: old ? 1 : 0, CUT: cut ? 1 : 0 },
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light, { tree: { value: tree } })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float edge;
uniform vec3 tree;
varying vec3 vTree;
varying float vEdge;
varying float vFront;
varying vec3 vPlace;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vTree = position.yzx + tree;
vEdge = edge;
vFront = step(abs(normal.x), abs(normal.z));
vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec2 seams;
uniform vec4 plate;
varying vec3 vTree;
varying float vEdge;
varying float vFront;
varying vec3 vPlace;
${LAMP}
${LATTICE}
${GRAIN}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
vec2 beside = abs(-vViewPosition.xy / vViewPosition.z - plate.xy) - plate.zw;
if (max(beside.x, beside.y) < 0.0) discard;`,
      )
      .replace(
        '#include <normal_pars_fragment>',
        `#include <normal_pars_fragment>
${RELIEF}`,
      )
      .replace(
        '#include <map_fragment>',
        `float late;
diffuseColor.rgb *= grain(vTree, late);
float seam = max(vEdge, 0.0);
float height = 0.0;
#if CUT == 0
  // The seam of two timbers that fit is no more than a hairline.
  diffuseColor.rgb *= 1.0 - 0.75 * seam * seam;
#endif
#if OLD == 1 && CUT == 0
  // The weather takes the soft wood of a summer first, and opens cracks along the grain.
  float dry = lattice(vec3(vTree.x * 0.4, vTree.yz * 6.0));
  float open = smoothstep(0.42, 0.7, lattice(vec3(vTree.x * 0.6 + 20.0, vTree.yz * 1.6)));
  float crack = open * (1.0 - smoothstep(0.0, 0.045, abs(dry - 0.5)));
  float silver = lattice(vec3(vTree.x * 0.5 + 40.0, vTree.yz * 2.3));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2))) * vec3(1.0, 0.96, 0.9), 0.25 + 0.5 * silver);
  diffuseColor.rgb *= 1.0 - 0.85 * crack;
  height = 0.0025 * late - 0.02 * crack;
#endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
#if OLD == 1 && CUT == 0
  normal = relief(normal, height);
#endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance += lampAt(vPlace, inverseTransformDirection(normal, viewMatrix)) * diffuseColor.rgb * 5.0;
#if CUT == 0
  totalEmissiveRadiance += ember * mix(seams.y, seams.x, vFront) * pow(seam, 3.0) * 6.0;
#endif`,
      )
  }
  material.customProgramCacheKey = () => 'otemon-wood'
  return material
}

/** Granite, for the ground. */
export function granite(
  parameters: MeshStandardMaterialParameters,
  { noise, lamp }: Pick<GateLight, 'noise' | 'lamp'>,
) {
  const material = new MeshStandardMaterial(parameters)
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { noise, lamp })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPlace;
varying vec3 vStone;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vStone = (instanceMatrix * vec4(position, 1.0)).xyz;
vPlace = (modelMatrix * vec4(vStone, 1.0)).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPlace;
varying vec3 vStone;
${LAMP}
${LATTICE}`,
      )
      .replace(
        '#include <normal_pars_fragment>',
        `#include <normal_pars_fragment>
${RELIEF}`,
      )
      .replace(
        '#include <map_fragment>',
        `float worn = lattice(vStone * 2.3) * 0.6 + lattice(vStone * 7.1) * 0.4;
float grit = lattice(vStone * 43.0);
float speck = lattice(vStone * 91.0 + 7.0);
diffuseColor.rgb *= 0.55 + 0.5 * worn + 0.35 * (grit - 0.5) + 0.3 * smoothstep(0.7, 0.9, speck) - 0.3 * smoothstep(0.3, 0.1, speck);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal = relief(normal, 0.02 * worn + 0.0025 * grit);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance += lampAt(vPlace, vec3(0.0, 1.0, 0.0)) * diffuseColor.rgb * 5.0;`,
      )
  }
  material.customProgramCacheKey = () => 'otemon-granite'
  return material
}
