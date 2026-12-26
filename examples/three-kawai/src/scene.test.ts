import assert from 'node:assert/strict'
import test from 'node:test'
import { createNoiseTexture } from '@hozo/example-three-common'
import {
  BackSide,
  type BufferGeometry,
  DataTexture,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Points,
  Raycaster,
  ShaderLib,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { LENGTH } from './joint.ts'
import { TIMBERS } from './ring.ts'
import { createKawaiScene } from './scene.ts'
import { momentAt, ROUND, stayOf } from './timeline.ts'
import { SHAPES } from './ways.ts'
import { floorboards, type RingLight, wood } from './wood.ts'

type Study = ReturnType<typeof createKawaiScene>
const FRAME = 1 / 60

function play(study: Study, seconds: number, watch = () => {}) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    study.play(FRAME)
    watch()
  }
}

/** Runs what has been set going until it is still, and says how long that took. */
function settle(study: Study, limit = 8) {
  let seconds = 0
  while (study.advance(FRAME)) {
    seconds += FRAME
    assert.ok(seconds < limit, 'it does not come to rest')
  }
  return seconds
}

const placed = ({ timbers }: Study) => [...timbers.instanceMatrix.array]
function assertSame(a: number[], b: number[], within = 1e-4) {
  a.forEach((value, i) => {
    assert.ok(Math.abs(value - b[i]) < within, `${value} is not ${b[i]}`)
  })
}

function lightOf({ timbers }: Study) {
  const uniforms = {}
  const [material] = timbers.material as Material[]
  const shader = { uniforms, vertexShader: '', fragmentShader: '' }
  material.onBeforeCompile(shader as never, undefined as never)
  return uniforms as RingLight
}
/** How bright the light in the joints is. */
const lit = (study: Study) => Math.max(...lightOf(study).lamps.value.map(({ w }) => w))

test('it goes from shape to shape, and the end of a round is the beginning of the next', () => {
  const study = createKawaiScene()
  const seen: string[] = []
  let last = placed(study)
  play(study, ROUND * 2 + 1, () => {
    if (seen.at(-1) !== study.shape) seen.push(study.shape)
    const now = placed(study)
    assertSame(now, last, 0.12)
    last = now
  })
  assert.deepEqual(seen, [...SHAPES, ...SHAPES, SHAPES[0]])
})

test('everything starts and stops gently', () => {
  let [last, before] = [momentAt(0), momentAt(0)]
  for (let time = FRAME; time < ROUND; time += FRAME) {
    const now = momentAt(time)
    if (now.shape === last.shape && last.shape === before.shape) {
      for (const part of ['along', 'open'] as const) {
        assert.ok(Math.abs(now[part] - 2 * last[part] + before[part]) < 1.5e-3, `${part}, ${time}`)
      }
    }
    before = last
    last = now
  }
  for (const shape of SHAPES) {
    const [from, to] = stayOf(shape)
    for (const time of [from, (from + to) / 2, to]) {
      const now = momentAt(time)
      assert.equal(now.shape, shape)
      assert.ok(now.along + now.open < 1e-9)
    }
  }
})

test('going to a shape ends where showing it does, and then everything is still', () => {
  for (const from of SHAPES) {
    for (const to of SHAPES) {
      const [gone, shown] = [createKawaiScene(), createKawaiScene()]
      gone.show(from)
      gone.go(to)
      assert.equal(gone.shape, to, 'the shape is the one it is on its way to')
      const seconds = settle(gone)
      if (from !== to) assert.ok(seconds > 1.5 && seconds < 5, `${from} to ${to}: ${seconds}s`)
      shown.show(to)
      assertSame(placed(gone), placed(shown))
      const still = placed(gone)
      assert.equal(gone.advance(FRAME), false)
      assert.deepEqual(placed(gone), still)
    }
  }
})

test('it can be sent to a shape from anywhere on its way, and nothing jumps', () => {
  for (let i = 0; i < 12; i++) {
    for (const to of SHAPES) {
      const study = createKawaiScene()
      play(study, (ROUND * (i + 0.5)) / 12)
      let last = placed(study)
      study.go(to)
      while (study.advance(FRAME)) {
        assertSame(placed(study), last, 0.4)
        last = placed(study)
      }
      const shown = createKawaiScene()
      shown.show(to)
      assertSame(placed(study), placed(shown))
    }
  }
})

test('it stops where it is when it is not played', () => {
  const study = createKawaiScene()
  play(study, 5)
  const still = placed(study)
  assert.equal(study.advance(FRAME), false)
  assertSame(placed(study), still, 1e-9)
})

test('there is light in the joints while they are open, and they can be left so', () => {
  const study = createKawaiScene()
  assert.equal(lit(study), 0)
  study.keepOpen(true)
  assert.ok(study.open)
  const seconds = settle(study)
  assert.ok(seconds > 0.5 && seconds < 3, `it took ${seconds}s`)
  assert.equal(lit(study), 1)
  // However long it goes on, no joint closes.
  play(study, ROUND, () => assert.ok(lit(study) > 0.85))
  // And at once, when that is only shown.
  study.keepOpen(false)
  study.show('chair')
  assert.equal(lit(study), 0)
  study.keepOpen(true)
  study.show('cube')
  assert.equal(lit(study), 1)
})

test('the whole ring is in view at every size, open or not, however the camera sways', () => {
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (i) =>
      new Vector3((i & 1 ? 1 : -1) * (LENGTH / 2 + 0.5), i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5),
  )
  for (const [width, height] of [
    [1150, 480],
    [700, 480],
    [330, 360],
  ]) {
    for (const open of [false, true]) {
      const study = createKawaiScene()
      study.fit(width, height)
      study.camera.aspect = width / height
      study.camera.updateProjectionMatrix()
      study.keepOpen(open)
      const reach = { across: 0, up: 0 }
      const [matrix, point] = [new Matrix4(), new Vector3()]
      for (let time = 0; time < 90; time += 0.1) {
        study.play(0.1)
        study.camera.updateMatrixWorld(true)
        for (let i = 0; i < TIMBERS; i++) {
          study.timbers.getMatrixAt(i, matrix)
          for (const corner of corners) {
            point.copy(corner).applyMatrix4(matrix).project(study.camera)
            reach.across = Math.max(reach.across, Math.abs(point.x))
            reach.up = Math.max(reach.up, Math.abs(point.y))
          }
        }
      }
      const { across, up } = reach
      assert.ok(across < 1 && up < 1, `${width}x${height}, open ${open}: ${across}, ${up}`)
      assert.ok(Math.max(across, up) > 0.85, `${width}x${height}: it is far away`)
    }
  }
})

test('a press lands on the ring, its middle included, and on nothing else', () => {
  for (const [width, height] of [
    [1150, 480],
    [254, 358],
  ]) {
    const study = createKawaiScene()
    study.fit(width, height)
    study.camera.aspect = width / height
    study.camera.updateProjectionMatrix()
    const raycaster = new Raycaster()
    const hits = (x: number, y: number) => {
      study.scene.updateMatrixWorld(true)
      raycaster.setFromCamera(new Vector2(x, y), study.camera)
      const found = raycaster.intersectObjects(study.scene.children, true)
      return found.map(({ object }) => (object === study.ring ? 'ring' : 'something else'))
    }
    const [matrix, point] = [new Matrix4(), new Vector3()]
    for (let time = 0; time < ROUND; time += 0.5) {
      study.play(0.5)
      study.camera.updateMatrixWorld(true)
      for (let i = 0; i < TIMBERS; i++) {
        study.timbers.getMatrixAt(i, matrix)
        point.setFromMatrixPosition(matrix).project(study.camera)
        assert.equal(hits(point.x, point.y)[0], 'ring', `timber ${i} at ${time}s`)
      }
      const middle = hits(0, -0.2)
      assert.ok(middle.length > 0 && middle.every((hit) => hit === 'ring'), `at ${time}s`)
      assert.deepEqual(hits(-0.98, -0.98), [], 'the floor is nothing to press')
    }
  }
})

test('the light in the joints still finds its place in the shaders of Three.js', () => {
  // `onBeforeCompile` edits shader text. A chunk renamed by a new release would
  // not fail: it would leave the wood plain and dark, with nothing said.
  const light: RingLight = {
    noise: { value: createNoiseTexture() },
    lamps: { value: [new Vector4()] },
    seam: { value: 0 },
  }
  const compile = (material: Material) => {
    const { uniforms, vertexShader, fragmentShader } = ShaderLib.standard
    const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader }
    material.onBeforeCompile(shader as never, undefined as never)
    return shader as typeof shader & { uniforms: Record<string, unknown> }
  }
  const shader = compile(wood({}, light, { cut: true, reflected: false }))
  for (const [name, uniform] of Object.entries(light)) {
    assert.ok(shader.uniforms[name] === uniform, name)
  }
  assert.match(shader.vertexShader, /attribute vec3 tree;/)
  assert.match(shader.vertexShader, /vPlace = \(instanceMatrix/)
  const at = (text: string) => {
    const found = shader.fragmentShader.indexOf(text)
    assert.ok(found >= 0, text)
    return found
  }
  // It reads names that the chunks around it declare.
  assert.ok(at('vec4 diffuseColor') < at('grain(vTree, late)'))
  assert.ok(at('#include <normal_fragment_maps>') < at('inverseTransformDirection(normal'))
  assert.ok(at('vec3 totalEmissiveRadiance') < at('totalEmissiveRadiance += lampsAt'))
  assert.ok(at('#include <opaque_fragment>') < at('gl_FragColor.rgb *= exp'))
  // What the floor shows of them is the same timbers, turned over after they were lit.
  const upside = wood({}, light, { cut: true, reflected: true })
  assert.equal(upside.side, BackSide)
  const vertex = compile(upside).vertexShader
  const order = [
    '#include <defaultnormal_vertex>',
    'transformedNormal = -transformedNormal',
    '#include <project_vertex>',
    'gl_Position = projectionMatrix * viewMatrix * vec4(vPlace',
  ].map((text) => vertex.indexOf(text))
  assert.ok(order.every((place, i) => place >= 0 && place > (order[i - 1] ?? -1)))

  const floor = compile(floorboards({}, light, { from: 4, to: 11 }))
  assert.ok(floor.uniforms.lamps === light.lamps)
  assert.match(floor.vertexShader, /vPlace = \(modelMatrix/)
  assert.match(floor.fragmentShader, /diffuseColor\.a \*= 1\.0 - smoothstep\(4\.0, 11\.0/)
  assert.match(floor.fragmentShader, /totalEmissiveRadiance \+= lampsAt/)
})

test('disposing releases every geometry, material, instance buffer and texture', () => {
  const study = createKawaiScene()
  const resources = new Set<BufferGeometry | Material | InstancedMesh | DataTexture>()
  study.scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Points)) return
    resources.add(object.geometry)
    if (object instanceof InstancedMesh) resources.add(object)
    for (const material of [object.material].flat()) {
      resources.add(material)
      if (material.map instanceof DataTexture) resources.add(material.map)
      const uniforms: Record<string, { value: unknown }> = {}
      const shader = { uniforms, vertexShader: '', fragmentShader: '' }
      material.onBeforeCompile(shader as never, undefined as never)
      for (const { value } of Object.values(uniforms)) {
        if (value instanceof DataTexture) resources.add(value)
      }
    }
  })
  // The timbers and their reflection share a geometry. Then there are the floor, the
  // flares, and what is pressed.
  assert.equal(resources.size, 2 + 4 + 7 + 2)
  let disposed = 0
  for (const resource of resources) {
    resource.addEventListener('dispose' as never, (() => disposed++) as never)
  }
  study.dispose()
  assert.equal(disposed, resources.size)
})
