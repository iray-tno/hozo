import * as THREE from 'three'

interface Timber {
  width: number
  depth: number
  chamfer: number
  /** Where the piece starts and ends along x, at a distance `y` across it. */
  start: (y: number) => number
  end: (y: number) => number
  /** The near edge across it. Half the width either side of 0 when left out. */
  near?: number
}

/** A straight piece along x with eased edges, in flat faces. */
export function timber({ width, depth, chamfer, start, end, near = -width / 2 }: Timber) {
  const far = near + width
  const middle = near + width / 2
  const front = depth / 2
  const c = chamfer
  // Round the section. The middle of each broad face is a point of its own,
  // so an end that comes to a point has a vertex to come to.
  const section = [
    [near, front - c],
    [near, -front + c],
    [near + c, -front],
    [middle, -front],
    [far - c, -front],
    [far, -front + c],
    [far, front - c],
    [far - c, front],
    [middle, front],
    [near + c, front],
  ]
  const position: number[] = []
  const uv: number[] = []
  const color: number[] = []
  const vertex = (x: number, [y, z]: number[], u: number, v: number, light: number) => {
    position.push(x, y, z)
    uv.push(u, v)
    // The ends are end grain, which is darker and redder than the length.
    color.push(light, light * light, light * light * light)
  }
  let round = 0
  section.forEach((from, i) => {
    const to = section[(i + 1) % section.length]
    const next = round + Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.6
    for (const [x, point, u, v] of [
      [start(from[0]), from, 0, round],
      [start(to[0]), to, 0, next],
      [end(from[0]), from, 1, round],
      [end(from[0]), from, 1, round],
      [start(to[0]), to, 0, next],
      [end(to[0]), to, 1, next],
    ] as const) {
      vertex(x, point, u, v, 1)
    }
    round = next
  })
  for (let i = 1; i < section.length - 1; i++) {
    const [p, q, r] = [section[0], section[i], section[i + 1]]
    for (const point of [p, r, q]) vertex(start(point[0]), point, point[1], point[0], 0.8)
    for (const point of [p, q, r]) vertex(end(point[0]), point, point[1], point[0], 0.8)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** A sheet of light behind the pieces: what it shows, and where it is. */
export interface Backlight {
  /** The light over the sheet, which is centred on the panel's own origin. */
  field: THREE.Texture
  width: number
  height: number
  /** How far along the panel's z the sheet lies. */
  z: number
  strength: number
}

/**
 * Wood that the sheet behind it lights: on the faces turned away from the
 * viewer, and less the further they stand from the sheet. Scene lights cannot
 * say this, because each point of the sheet is as bright as the wave passing
 * it. For instanced pieces only: where a piece is on the panel is its matrix.
 */
export function backlitWood(
  parameters: THREE.MeshStandardMaterialParameters,
  { field, width, height, z, strength }: Backlight,
) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, ...parameters })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.backlight = { value: field }
    shader.uniforms.backlightSheet = { value: new THREE.Vector4(width, height, z, strength) }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vOnPanel;
varying float vTurnedAway;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
mat3 piece = mat3(instanceMatrix);
vec3 stretch = vec3(dot(piece[0], piece[0]), dot(piece[1], piece[1]), dot(piece[2], piece[2]));
vOnPanel = (instanceMatrix * vec4(transformed, 1.0)).xyz;
vTurnedAway = 0.5 - 0.5 * normalize(piece * (objectNormal / stretch)).z;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D backlight;
uniform vec4 backlightSheet;
varying vec3 vOnPanel;
varying float vTurnedAway;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float above = max(0.0, vOnPanel.z - backlightSheet.z);
float seen = vTurnedAway * (1.0 - above / length(vec2(above, 0.8)));
totalEmissiveRadiance += diffuseColor.rgb * seen * backlightSheet.w
  * texture2D(backlight, vOnPanel.xy / backlightSheet.xy + 0.5).rgb;`,
      )
  }
  return material
}
