import { GRAIN, LATTICE } from '@hozo/example-three-common'
import { type DataTexture, MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three'
import { LENGTH, PITCH, STUB } from './joint.ts'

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
uniform float joint;
uniform float glow;
uniform float glass;
varying vec3 vTree;
varying float vEdge;
varying vec3 vPlace;
${LATTICE}
${GRAIN}`,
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
