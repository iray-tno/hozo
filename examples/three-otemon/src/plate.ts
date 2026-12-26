import { LATTICE } from '@hozo/example-three-common'
import {
  AdditiveBlending,
  type BufferGeometry,
  type DataTexture,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  type Vector3,
  type Vector4,
} from 'three'
import { DOWN, FOOT_PARTS, RISE, UP } from './joint.ts'
import { RINGS } from './wood.ts'

const glsl = (value: number) => value.toFixed(5)

/** GLSL for where a ray goes into each part of the foot, and where it comes out. */
const PARTS = FOOT_PARTS.map((part, i) => {
  const clips = part.map(({ facing, most }) => {
    const plane = [...facing, most].map(glsl).join(', ')
    return `  clip(span, from, way, vec4(${plane}));`
  })
  return `vec2 part${i}(vec3 from, vec3 way) {
  vec2 span = vec2(-1e4, 1e4);
${clips.join('\n')}
  return span;
}`
}).join('\n')

/**
 * The picture on the plate. The rays start at the camera, and what each of them goes
 * through on its way is added up: wood, and the dark wood that ends a year.
 */
const SHADOW = `uniform mat4 intoPillar;
uniform mat4 intoFoot;
uniform vec3 pillarTree;
uniform vec3 footTree;
uniform float light;
uniform vec2 size;
varying vec3 vPlace;
varying vec2 vPlate;
${LATTICE}
const int STEPS = 16;

/** Leave out what is on the wrong side of a plane. */
void clip(inout vec2 span, vec3 from, vec3 way, vec4 plane) {
  float speed = dot(plane.xyz, way);
  if (abs(speed) < 1e-6) speed = 1e-6;
  float at = (plane.w - dot(plane.xyz, from)) / speed;
  if (speed > 0.0) span.y = min(span.y, at);
  else span.x = max(span.x, at);
}
${PARTS}
vec2 box(vec3 from, vec3 way, float low, float high) {
  vec3 one = (vec3(-0.5, low, -0.5) - from) / way;
  vec3 other = (vec3(0.5, high, 0.5) - from) / way;
  vec3 first = min(one, other);
  vec3 last = max(one, other);
  return vec2(max(max(first.x, first.y), first.z), min(min(last.x, last.y), last.z));
}

// The same years as in the wood, whose dark ends are what shows.
float years(vec3 p) {
  vec2 heart = p.yz - vec2(-1.9, 0.7);
  heart += (vec2(lattice(vec3(p.x * 0.3, p.yz)), lattice(vec3(p.x * 0.3 + 9.0, p.zy))) - 0.5) * 0.34;
  return length(heart) * ${glsl(RINGS)};
}
// The dark wood up to an age, so that a step from one to another takes in all the years
// that are between them, however long the step is.
float ends(float age) {
  float part = fract(age);
  return (floor(age) + part * part * part * part) / 4.0;
}

/** Wood and dark wood on the way through the foot, or through what it leaves of the pillar. */
vec2 through(vec3 from, vec3 way, vec2 range, bool foot, vec3 tree) {
  float stride = (range.y - range.x) / float(STEPS);
  if (stride <= 0.0) return vec2(0.0);
  vec2 spans[3] = vec2[3](part0(from, way), part1(from, way), part2(from, way));
  float at = range.x;
  float old = years((from + way * at).yzx + tree);
  vec2 sum = vec2(0.0);
  for (int i = 0; i < STEPS; i++) {
    float next = at + stride;
    float inside = 0.0;
    for (int k = 0; k < 3; k++) inside += max(0.0, min(next, spans[k].y) - max(at, spans[k].x));
    float young = years((from + way * next).yzx + tree);
    float dark = abs(young - old) > 1e-3 ? (ends(young) - ends(old)) / (young - old) : pow(fract(old), 3.0);
    sum += (foot ? inside : stride - inside) * vec2(1.0, dark);
    at = next;
    old = young;
  }
  return sum;
}

void main() {
  vec3 way = normalize(vPlace - cameraPosition);
  vec3 from = (intoPillar * vec4(cameraPosition, 1.0)).xyz;
  vec3 on = mat3(intoPillar) * way;
  vec2 wood = through(from, on, box(from, on, 0.0, ${glsl(UP)}), false, pillarTree);
  from = (intoFoot * vec4(cameraPosition, 1.0)).xyz;
  on = mat3(intoFoot) * way;
  wood += through(from, on, box(from, on, ${glsl(-DOWN)}, ${glsl(RISE)}), true, footTree);

  vec2 rim = size - abs(vPlate);
  vec2 fade = smoothstep(0.0, 0.7, rim);
  vec3 colour = vec3(0.045, 0.14, 0.2) * (0.5 + 0.5 * fade.x * fade.y);
  colour = mix(vec3(0.004, 0.012, 0.018), colour, exp(-0.5 * wood.x - 2.6 * wood.y));
  colour = mix(colour, vec3(0.3, 0.62, 0.72), 1.0 - smoothstep(0.004, 0.011, min(rim.x, rim.y)));
  gl_FragColor = vec4(colour, light);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/**
 * The faces of the joint on the plate. The gap between them lets an X-ray through, and
 * the nearer a ray runs to a face, the more of its way it is in the gap.
 */
const FACES = `uniform vec4 plate;
uniform float bright;
varying vec3 vFacing;
varying vec3 vFrom;
varying float vEdge;
void main() {
  vec2 beside = abs(-vFrom.xy / vFrom.z - plate.xy) - plate.zw;
  if (max(beside.x, beside.y) > 0.0) discard;
  float along = 0.035 / max(0.035, abs(dot(normalize(vFacing), normalize(vFrom))));
  float line = max(vEdge, 0.0);
  gl_FragColor = vec4(vec3(0.42, 0.86, 1.0) * bright * (along + 0.05 + 0.5 * line * line * line), 1.0);
}`

/** A plate that shows what an X-ray would of the timbers that stand before it. */
export function createPlate(
  noise: DataTexture,
  trees: { pillar: Vector3; foot: Vector3 },
  timbers: { pillar: Mesh<BufferGeometry>; foot: Mesh<BufferGeometry> },
  /** Where it is, its middle and half its size, as slopes of the rays that end on it. */
  plate: { value: Vector4 },
) {
  const uniforms = {
    noise: { value: noise },
    intoPillar: { value: new Matrix4() },
    intoFoot: { value: new Matrix4() },
    pillarTree: { value: trees.pillar },
    footTree: { value: trees.foot },
    light: { value: 1 },
    size: { value: new Vector2() },
  }
  const mesh = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms,
      vertexShader: `uniform vec2 size;
varying vec3 vPlace;
varying vec2 vPlate;
void main() {
  vPlate = position.xy * 2.0 * size;
  vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
}`,
      fragmentShader: SHADOW,
      transparent: true,
    }),
  )
  // The faces of the joint are drawn on it.
  mesh.renderOrder = -1

  const none = new MeshBasicMaterial({ visible: false })
  const facesOf = (timber: Mesh<BufferGeometry>) => {
    const bright = { value: 1 }
    const material = new ShaderMaterial({
      uniforms: { plate, bright },
      vertexShader: `attribute float edge;
varying vec3 vFacing;
varying vec3 vFrom;
varying float vEdge;
void main() {
  vec4 place = modelViewMatrix * vec4(position, 1.0);
  vFacing = normalMatrix * normal;
  vFrom = -place.xyz;
  vEdge = edge;
  gl_Position = projectionMatrix * place;
}`,
      fragmentShader: FACES,
      transparent: true,
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
    })
    const faces = new Mesh(timber.geometry, [none, material])
    timber.add(faces)
    return { faces, material, bright }
  }
  const [pillar, foot] = [facesOf(timbers.pillar), facesOf(timbers.foot)]
  for (const part of [mesh, pillar.faces, foot.faces]) {
    part.raycast = () => {}
    part.frustumCulled = false
  }

  return {
    mesh,
    light: uniforms.light,
    size: uniforms.size,
    /** Take the picture of the timbers as they stand, so far apart. */
    expose(open: number) {
      uniforms.intoPillar.value.copy(timbers.pillar.matrixWorld).invert()
      uniforms.intoFoot.value.copy(timbers.foot.matrixWorld).invert()
      // While they are shut, the faces of one are those of the other as well.
      foot.bright.value = 1 - 0.3 * open
      pillar.bright.value = 0.7 * open
    },
    show(on: boolean) {
      mesh.visible = pillar.faces.visible = foot.faces.visible = on
    },
    dispose() {
      mesh.geometry.dispose()
      for (const { material } of [mesh, pillar, foot]) material.dispose()
      none.dispose()
    },
  }
}
