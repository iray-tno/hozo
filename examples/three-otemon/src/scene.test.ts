import assert from 'node:assert/strict'
import test from 'node:test'
import { createNoiseTexture } from '@hozo/example-three-common'
import {
  type BufferGeometry,
  DataTexture,
  InstancedMesh,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Raycaster,
  ShaderChunk,
  ShaderLib,
  type ShaderMaterial,
  Sprite,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import { DOWN, footFaces, RISE, UP } from './joint.ts'
import { createOtemonScene } from './scene.ts'
import { OTEMON_STEPS, OUT, ROUND, restOf, type State, stateAt, stepAt } from './timeline.ts'
import { type GateLight, granite, wood } from './wood.ts'

type Study = ReturnType<typeof createOtemonScene>
const FRAME = 1 / 60
const TURN = 2 * Math.PI
const SIZES = [
  [1150, 480],
  [700, 480],
  [330, 360],
  [254, 358],
]

function sized([width, height]: number[]) {
  const study = createOtemonScene()
  study.fit(width, height)
  study.camera.aspect = width / height
  study.camera.updateProjectionMatrix()
  return study
}

/** Plays, and looks after every frame. */
function play(study: Study, seconds: number, watch = () => {}) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    study.play(FRAME)
    watch()
  }
}

/** Runs what has been set going until it is still, and says how long that took. */
function settle(study: Study, watch = () => {}, limit = 5) {
  let seconds = 0
  while (study.advance(FRAME)) {
    seconds += FRAME
    watch()
    assert.ok(seconds < limit, 'it does not come to rest')
  }
  return seconds
}

const glowOf = ({ pillar }: Study) => {
  const uniforms = {}
  const [material] = pillar.material as Material[]
  const shader = { uniforms, vertexShader: '', fragmentShader: '' }
  material.onBeforeCompile(shader as never, undefined as never)
  return uniforms as GateLight
}

/** How much there is to see of the plate. */
const shownOf = ({ plate }: Study): number =>
  plate.visible ? (plate.material as ShaderMaterial).uniforms.light.value : 0

/** Everything that can be seen to change, but for where the plate is. */
function look(study: Study) {
  const { pillar, foot, camera } = study
  const { seams, lamp } = glowOf(study)
  const turn = pillar.parent?.rotation.y ?? 0
  return [
    Math.sin(turn),
    Math.cos(turn),
    ...pillar.position,
    ...foot.position,
    ...camera.position,
    ...seams.value,
    lamp.value.w,
    shownOf(study),
  ]
}
function assertSame(a: number[], b: number[], within: number, what = '') {
  a.forEach((value, i) => {
    assert.ok(Math.abs(value - b[i]) < within, `${what}: ${i} is ${value}, not ${b[i]}`)
  })
}

test('the end of a round is the beginning of the next, and nothing jumps in between', () => {
  const [first, last] = [stateAt(0), stateAt(ROUND)]
  assert.ok(Math.abs(last.turn - first.turn - TURN) < 1e-9)
  for (const part of ['out', 'plate', 'dovetails', 'peaks'] as const) {
    assert.ok(Math.abs(last[part] - first[part]) < 2e-3, part)
  }
  let before = first
  for (let time = 0; time <= ROUND; time += FRAME) {
    const now = stateAt(time)
    for (const part of Object.keys(now) as (keyof State)[]) {
      assert.ok(Math.abs(now[part] - before[part]) < 0.1, `${part} jumps at ${time}`)
    }
    before = now
  }
})

test('the X-ray is there while the pillar turns and the foot comes out, and not when it goes home', () => {
  let [turned, last] = [0, stateAt(0)]
  for (let time = 0; time < ROUND; time += FRAME) {
    const now = stateAt(time)
    if (last.plate === 1) turned += now.turn - last.turn
    if (now.out > last.out) assert.equal(now.plate, 1, `it comes out unseen at ${time}`)
    if (now.out < last.out) assert.equal(now.plate, 0, `the plate is in the way at ${time}`)
    last = now
  }
  assert.ok(turned > 0.95 * TURN, `it has turned by ${turned}`)
})

test('a step is at rest when it is there, and is what it says', () => {
  for (const step of OTEMON_STEPS) {
    const time = restOf(step)
    assert.equal(stepAt(time), step)
    const [before, now, after] = [-0.1, 0, 0.1].map((by) => stateAt(time + by))
    for (const part of ['turn', 'out', 'plate'] as const) {
      assertSame([before[part], after[part]], [now[part], now[part]], 1e-9, `${step} ${part}`)
    }
    assert.equal(now.plate, 0)
    assert.ok(Math.abs(now.out - (step === 'apart' ? OUT : 0)) < 1e-9)
  }
  // The face that a step is about is the one that looks this way, with light in its seam.
  const dovetail = stateAt(restOf('dovetail'))
  const peak = stateAt(restOf('peak'))
  assert.ok(Math.cos(dovetail.turn) > 0.9 && dovetail.dovetails > 0.8 && dovetail.peaks < 1e-9)
  assert.ok(Math.sin(peak.turn) > 0.9 && peak.peaks > 0.8 && peak.dovetails < 1e-9)
})

test('going to a step ends where showing it does, and then everything is still', () => {
  for (const from of OTEMON_STEPS) {
    for (const to of OTEMON_STEPS) {
      const [going, shown] = [createOtemonScene(), createOtemonScene()]
      going.show(from)
      going.go(to)
      assert.equal(going.step, to)
      const seconds = settle(going)
      assert.ok(seconds < 3, `${seconds}s from ${from} to ${to}`)
      shown.show(to)
      assertSame(look(going), look(shown), 1e-9, `${from} to ${to}`)
      assert.equal(going.advance(FRAME), false)
    }
  }
})

test('a step can be asked for at any time, and nothing jumps or goes through anything', () => {
  for (let time = 0.3; time < ROUND; time += 1.1) {
    for (const to of OTEMON_STEPS) {
      const study = createOtemonScene()
      // The first frames build up the speed that it goes on with.
      play(study, time)
      let before = look(study)
      let plate = shownOf(study) > 0 ? study.plate.position.clone() : undefined
      const watch = () => {
        const now = look(study)
        assertSame(now, before, 0.17, `at ${time}s to ${to}`)
        assert.ok(study.foot.position.z >= 0, 'the foot goes through the pillar')
        const moved = plate?.distanceTo(study.plate.position) ?? 0
        assert.ok(shownOf(study) === 0 || moved < 0.3, `the plate jumps by ${moved}`)
        before = now
        plate = shownOf(study) > 0 ? study.plate.position.clone() : undefined
      }
      study.go(to)
      assertSame(look(study), before, 1e-9, 'asking alone moves it')
      settle(study, watch)
      // It goes on from there by itself.
      play(study, 0.5, watch)
    }
  }
})

test('the foot stays on the ground, and the pillar goes up as its slope asks', () => {
  const study = createOtemonScene()
  let most = 0
  play(study, ROUND, () => {
    const { foot, pillar } = study
    assert.deepEqual([foot.position.x, foot.position.y], [0, 0])
    assert.deepEqual([pillar.position.x, pillar.position.z], [0, 0])
    assert.ok(Math.abs(pillar.position.y - 2 * RISE * foot.position.z) < 1e-9)
    most = Math.max(most, foot.position.z)
  })
  assert.ok(Math.abs(most - OUT) < 1e-6)
})

test('it stops where it is when it is not played', () => {
  const study = createOtemonScene()
  play(study, 13.1)
  const before = look(study)
  assert.equal(study.advance(FRAME), false)
  assertSame(look(study), before, 1e-12)
})

test('the plate comes for whoever asks and stays, whatever else goes on', () => {
  const study = createOtemonScene()
  study.show('peak')
  assert.equal(study.plate.visible, false)
  study.xray(true)
  settle(study)
  assert.equal(study.plate.visible, true)
  play(study, ROUND, () => assert.equal(study.plate.visible, true))
  study.go('dovetail')
  settle(study)
  assert.equal(study.plate.visible, true)
  study.xray(false)
  settle(study)
  assert.equal(study.plate.visible, false)
  // With nothing moving it is there, or gone, at once.
  study.xray(true)
  study.show()
  assert.equal(study.plate.visible, true)
  study.xray(false)
  study.show()
  assert.equal(study.plate.visible, false)
})

const cornersOf = (timber: Object3D, keep: (point: Vector3, cut: boolean) => boolean) =>
  footFaces()
    .flatMap(({ points, cut }) => points.map((point) => ({ point: new Vector3(...point), cut })))
    .filter(({ point, cut }) => keep(point, cut))
    .map(({ point }) => point.applyMatrix4(timber.matrixWorld))

test('the joint and the foot are in view at every size, and the top of the pillar is not', () => {
  for (const size of SIZES) {
    const study = sized(size)
    const reach = { across: 0, up: 0 }
    play(study, ROUND, () => {
      const { pillar, foot, camera, scene } = study
      scene.updateMatrixWorld(true)
      const corners = [...cornersOf(foot, () => true), ...cornersOf(pillar, (_, cut) => cut)]
      for (const corner of corners) {
        const { x, y } = corner.project(camera)
        reach.across = Math.max(reach.across, Math.abs(x))
        reach.up = Math.max(reach.up, Math.abs(y))
      }
      for (const [x, z] of [
        [0.5, 0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [-0.5, -0.5],
      ]) {
        const top = new Vector3(x, UP, z).applyMatrix4(pillar.matrixWorld).project(camera)
        assert.ok(top.y > 1, 'the pillar ends in the picture')
      }
    })
    const { across, up } = reach
    assert.ok(across < 1 && up < 1, `${size}: it reaches ${across} across and ${up} up`)
    assert.ok(Math.max(across, up) > 0.85, `${size}: it is far away`)
  }
})

test('all of the joint is on the plate while that is there, and none of the ground', () => {
  for (const size of SIZES) {
    const study = sized(size)
    study.xray(true)
    study.show('dovetail')
    play(study, ROUND, () => {
      const { pillar, foot, plate, camera, scene } = study
      scene.updateMatrixWorld(true)
      const middle = plate.position.clone().applyMatrix4(camera.matrixWorldInverse)
      const slope = ({ x, y, z }: Vector3) => new Vector2(x / -z, y / -z)
      const half = new Vector2(plate.scale.x, plate.scale.y).divideScalar(-2 * middle.z)
      for (const timber of [pillar, foot]) {
        for (const corner of cornersOf(timber, (_, cut) => cut)) {
          const off = slope(corner.applyMatrix4(camera.matrixWorldInverse)).sub(slope(middle))
          const within = Math.abs(off.x) < half.x && Math.abs(off.y) < half.y
          assert.ok(within, `${size}: ${off.divide(half).toArray()} with ${foot.position.z} open`)
        }
      }
      // It stands on the ground.
      const low = new Vector3(0, -0.5, 0).applyMatrix4(plate.matrixWorld).y
      assert.ok(low > -DOWN && low < -DOWN + 0.02, `its edge is at ${low}`)
      // And the same rectangle is what the wood leaves out.
      const { x, y, z, w } = glowOf(study).plate.value
      assertSame([x, y, z, w], [...slope(middle), ...half], 1e-9)
    })
  }
})

test('a press lands on the pillar and the gap below it, and on nothing else', () => {
  for (const size of SIZES) {
    const study = sized(size)
    const raycaster = new Raycaster()
    const hits = (point: { x: number; y: number }) => {
      raycaster.setFromCamera(new Vector2(point.x, point.y), study.camera)
      const found = raycaster.intersectObjects(study.scene.children, true)
      return found.map(({ object }) => (object === study.post ? 'post' : 'something else'))
    }
    for (let time = 0; time < ROUND; time += 0.25) {
      play(study, 0.25)
      const { scene, camera, pillar, foot } = study
      scene.updateMatrixWorld(true)
      for (const timber of [pillar, foot]) {
        for (const y of [-DOWN / 2, 0.1, 0.5]) {
          if (timber === foot ? y > RISE : y < 0) continue
          const point = new Vector3(0, y, 0).applyMatrix4(timber.matrixWorld).project(camera)
          assert.deepEqual([...new Set(hits(point))], ['post'], `${size}: ${y} at ${time}s`)
        }
      }
      // Where the page's browser check presses.
      assert.deepEqual([...new Set(hits({ x: 0, y: -0.2 }))], ['post'], `${size} at ${time}s`)
      assert.deepEqual(hits({ x: 0.97, y: -0.97 }), [], 'the ground is nothing to press')
    }
  }
})

test('there is light between the two while they are apart, and in the seam once they shut', () => {
  const study = createOtemonScene()
  let [shut, open, flash] = [0, 0, 0]
  play(study, ROUND, () => {
    const { lamp, seams } = glowOf(study)
    const out = study.foot.position.z
    if (out === 0) shut = Math.max(shut, lamp.value.w)
    if (out > 0.4) open = Math.max(open, lamp.value.w)
    if (out === 0 && Math.min(...seams.value) > flash) flash = Math.min(...seams.value)
  })
  assert.equal(shut, 0)
  assert.equal(open, 1)
  assert.ok(flash > 0.8, `only ${flash} is shut in`)
})

test('the light still finds its place in the shaders of Three.js', () => {
  // `onBeforeCompile` edits shader text. A chunk renamed by a new release would
  // not fail: it would leave the wood plain, or before the plate, with nothing said.
  const light: GateLight = {
    noise: { value: createNoiseTexture() },
    lamp: { value: new Vector4() },
    seams: { value: new Vector2() },
    plate: { value: new Vector4() },
  }
  const compile = (material: Material) => {
    const { uniforms, vertexShader, fragmentShader } = ShaderLib.standard
    const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader }
    material.onBeforeCompile(shader as never, undefined as never)
    return shader as typeof shader & { uniforms: Record<string, unknown> }
  }
  /** That all of these are in a shader, and in this order. */
  const inOrder = (shader: string, ...texts: string[]) => {
    const places = texts.map((text) => shader.indexOf(text))
    places.forEach((place, i) => {
      assert.ok(place > (places[i - 1] ?? -1), `${texts[i]} is at ${place}`)
    })
  }
  const timber = compile(wood({}, light, { tree: new Vector3(), old: true, cut: false }))
  for (const [name, uniform] of Object.entries(light)) {
    assert.ok(timber.uniforms[name] === uniform, name)
  }
  inOrder(timber.vertexShader, 'attribute float edge;', 'void main()', 'vPlace = (modelMatrix')
  inOrder(
    timber.fragmentShader,
    'varying vec3 vViewPosition',
    'vec3 relief(vec3 facing',
    'void main()',
    'vec4 diffuseColor',
    'if (max(beside.x, beside.y) < 0.0) discard;',
    'grain(vTree, late)',
    '#include <normal_fragment_maps>',
    'normal = relief(normal, height)',
    'totalEmissiveRadiance += lampAt',
  )
  const stone = compile(granite({}, light))
  assert.ok(stone.uniforms.noise === light.noise && stone.uniforms.lamp === light.lamp)
  inOrder(stone.vertexShader, 'varying vec3 vStone;', 'void main()', 'vStone = (instanceMatrix')
  inOrder(
    stone.fragmentShader,
    'vec3 relief(vec3 facing',
    'void main()',
    'vec4 diffuseColor',
    'float worn =',
    'normal = relief(normal, ',
    'totalEmissiveRadiance += lampAt',
  )
  // The plate has a shader of its own, and ends as the ones of Three.js do.
  const { fragmentShader } = createOtemonScene().plate.material as ShaderMaterial
  for (const [, chunk] of fragmentShader.matchAll(/#include <(\w+)>/g)) {
    assert.ok(chunk in ShaderChunk, chunk)
  }
  assert.equal([...fragmentShader.matchAll(/^ {2}clip\(span/gm)].length, 7 + 6 + 6)
})

test('disposing releases every geometry, material, instance buffer and texture', () => {
  const study = createOtemonScene()
  const resources = new Set<BufferGeometry | Material | InstancedMesh | DataTexture>()
  study.scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Sprite)) return
    // Every sprite has the one geometry of Three.js.
    if (object instanceof Mesh) resources.add(object.geometry)
    if (object instanceof InstancedMesh) resources.add(object)
    for (const material of [object.material].flat() as (MeshStandardMaterial & ShaderMaterial)[]) {
      resources.add(material)
      const uniforms: Record<string, { value: unknown }> = { ...material.uniforms }
      const shader = { uniforms, vertexShader: '', fragmentShader: '' }
      material.onBeforeCompile(shader as never, undefined as never)
      for (const value of [material.map, ...Object.values(uniforms).map(({ value }) => value)]) {
        if (value instanceof DataTexture) resources.add(value)
      }
    }
  })
  // Two timbers, the ground, what is pressed and the plate. Then two woods for each timber,
  // stone, what is pressed, the plate, its two faces and none, and the flare.
  assert.equal(resources.size, 5 + 1 + 4 + 1 + 1 + 1 + 3 + 1 + 2)
  let disposed = 0
  for (const resource of resources) {
    resource.addEventListener('dispose' as never, (() => disposed++) as never)
  }
  study.dispose()
  assert.equal(disposed, resources.size)
})
