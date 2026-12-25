import assert from 'node:assert/strict'
import test from 'node:test'
import {
  type BufferGeometry,
  DataTexture,
  type InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Points,
  Raycaster,
  ShaderLib,
  Vector2,
  Vector3,
} from 'three'
import { LENGTH, PITCH, STUB } from './joint.ts'
import { createKanawaScene } from './scene.ts'
import { KANAWA_STEPS, ROUND } from './timeline.ts'
import { createNoiseTexture, createSoftTexture, wood } from './wood.ts'

type Study = ReturnType<typeof createKanawaScene>
const FRAME = 1 / 60

function play(study: Study, seconds: number, watch = () => {}) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    study.play(FRAME)
    watch()
  }
}

/** Where the instances of a mesh are that can be seen at all, from left to right. */
function placed(mesh: InstancedMesh) {
  const matrix = new Matrix4()
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix)
    return matrix.toArray()
  })
    .filter((elements) => elements[0] !== 0)
    .sort((a, b) => a[12] - b[12])
}

function keysOf(study: Study) {
  const found: InstancedMesh[] = []
  study.scene.traverse((object) => {
    if ('isInstancedMesh' in object && object !== study.timbers) found.push(object as InstancedMesh)
  })
  assert.equal(found.length, 1)
  return found[0]
}

function assertSame(a: number[][], b: number[][], within = 1e-4) {
  assert.equal(a.length, b.length)
  a.forEach((elements, i) => {
    elements.forEach((value, k) => {
      assert.ok(Math.abs(value - b[i][k]) < within, `${value} is not ${b[i][k]}`)
    })
  })
}

test('the textures are deterministic DOM-free images', () => {
  assert.equal(typeof globalThis.document, 'undefined')
  for (const create of [createNoiseTexture, createSoftTexture]) {
    const [first, second] = [create(), create()]
    assert.ok(first instanceof DataTexture)
    assert.equal(first.image.data.length, first.image.width * first.image.height * 4)
    assert.deepEqual(first.image.data, second.image.data)
  }
  // Two layers of the lattice are in one texel, so that a lookup can go between them.
  const { data, width } = createNoiseTexture().image
  const at = (x: number, y: number) => (((y + width) % width) * width + ((x + width) % width)) * 4
  for (let i = 0; i < width; i++) assert.equal(data[at(i, 5) + 1], data[at(i + 37, 5 + 17)])
})

test('it begins with a finished joint and goes on for ever, one timber at a time', () => {
  const study = createKanawaScene()
  const keys = keysOf(study)
  const joints = () => placed(study.timbers).map((elements) => elements[12])
  assert.ok(joints().includes(0) && joints().includes(PITCH), 'two timbers meet in the middle')
  assert.ok(placed(keys).some((elements) => elements[12] === 0 && elements[14] === 0))
  const seen: string[] = []
  play(study, ROUND * 2, () => {
    if (seen.at(-1) !== study.step) seen.push(study.step)
  })
  assert.deepEqual(seen.slice(0, 8), [...KANAWA_STEPS, ...KANAWA_STEPS])
})

test('nothing in view jumps when one round runs into the next', () => {
  const study = createKanawaScene()
  const keys = keysOf(study)
  const VIEW = 4
  const inView = () => ({
    // A timber reaches back by its own length from where it is.
    timbers: placed(study.timbers).filter(
      ({ 12: x }) => x + LENGTH / 2 + STUB > -VIEW && x - PITCH - LENGTH / 2 - STUB < VIEW,
    ),
    keys: placed(keys).filter(({ 12: x }) => Math.abs(x) < VIEW),
  })
  for (let round = 0; round < 5; round++) {
    while (study.step !== 'locked') study.play(FRAME)
    let before = inView()
    while (study.step === 'locked') {
      before = inView()
      study.play(FRAME)
    }
    assert.equal(before.timbers.length, 2)
    assert.equal(before.keys.length, 1)
    assertSame(before.timbers, inView().timbers, 0.01)
    assertSame(before.keys, inView().keys, 0.01)
  }
})

test('going to a step ends where showing it does, and then everything is still', () => {
  for (const from of KANAWA_STEPS) {
    for (const to of KANAWA_STEPS) {
      if (from === to) continue
      const [gone, shown] = [createKanawaScene(), createKanawaScene()]
      gone.show(from)
      gone.go(to)
      assert.equal(gone.step, to, 'the step is the one it is on its way to')
      let seconds = 0
      while (gone.advance(FRAME)) {
        seconds += FRAME
        assert.ok(seconds < 6, `${from} to ${to} takes too long`)
      }
      shown.show(to)
      assertSame(placed(gone.timbers), placed(shown.timbers))
      assertSame(placed(keysOf(gone)), placed(keysOf(shown)))
      const still = placed(gone.timbers)
      assert.equal(gone.advance(FRAME), false)
      assert.deepEqual(placed(gone.timbers), still)
    }
  }
})

test('it stops where it is when it is not played', () => {
  const study = createKanawaScene()
  play(study, 4)
  const still = placed(study.timbers)
  assert.equal(study.advance(FRAME), false)
  assertSame(placed(study.timbers), still, 1e-9)
})

test('looking inside turns the wood to glass and back, and says when it has', () => {
  const study = createKanawaScene()
  study.show('locked')
  const glass = () => {
    const material = (study.timbers.material as Material[])[0]
    const uniforms: Record<string, { value: number }> = {}
    material.onBeforeCompile(
      { uniforms, vertexShader: '', fragmentShader: '' } as never,
      undefined as never,
    )
    return uniforms.glass.value
  }
  assert.equal(glass(), 0)
  study.lookInside(true)
  let seconds = 0
  while (study.advance(FRAME)) seconds += FRAME
  assert.equal(glass(), 1)
  assert.ok(seconds > 0.3 && seconds < 2, `it took ${seconds}s`)
  // Still there at the next step, and at once when that is only shown.
  study.show('home')
  assert.equal(glass(), 1)
  study.lookInside(false)
  study.show('home')
  assert.equal(glass(), 0)
})

test('the whole joint is in view at every size, however the camera sways', () => {
  for (const [width, height] of [
    [1150, 480],
    [700, 480],
    [330, 360],
  ]) {
    const study = createKanawaScene()
    study.fit(width, height)
    study.camera.aspect = width / height
    study.camera.updateProjectionMatrix()
    const end = LENGTH / 2 + STUB
    const reach = { across: 0, up: 0 }
    const look = (point: Vector3) => {
      point.project(study.camera)
      reach.across = Math.max(reach.across, Math.abs(point.x))
      reach.up = Math.max(reach.up, Math.abs(point.y))
    }
    const corners = [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => [y, z]))
    play(study, 90, () => {
      // While the beam moves on, there is no joint in the middle.
      if (study.step === 'apart') return
      study.camera.updateMatrixWorld(true)
      for (const [y, z] of corners) {
        look(new Vector3(-end, y, z))
        look(new Vector3(end, y, z))
        // And the end of the timber that is on its way.
        const arriving = placed(study.timbers).at(-1) ?? []
        look(new Vector3(-PITCH - end, y, z).applyMatrix4(new Matrix4().fromArray(arriving)))
      }
    })
    assert.ok(reach.across < 1, `${width}x${height}: it reaches ${reach.across} to a side`)
    assert.ok(reach.up < 1, `${width}x${height}: it reaches ${reach.up} up or down`)
  }
})

test('a press lands on a timber, whatever is in front of it, and nothing else', () => {
  const study = createKanawaScene()
  study.fit(1150, 480)
  study.camera.aspect = 1150 / 480
  study.camera.updateProjectionMatrix()
  const raycaster = new Raycaster()
  const hits = (x: number, y: number) => {
    study.scene.updateMatrixWorld(true)
    study.camera.updateMatrixWorld(true)
    raycaster.setFromCamera(new Vector2(x, y), study.camera)
    const found = raycaster.intersectObjects(study.scene.children, true)
    return found.map(({ object }) => (object === study.timbers ? 'timber' : 'something else'))
  }
  const middle = new Vector3(-0.6, -0.1, 0.5)
  for (let time = 0; time < ROUND; time += 0.25) {
    study.play(0.25)
    if (study.step === 'apart') continue
    study.camera.updateMatrixWorld(true)
    const { x, y } = middle.clone().project(study.camera)
    assert.equal(hits(x, y)[0], 'timber', `at ${time}s`)
  }
  assert.deepEqual(hits(-0.95, 0.95), [], 'above the beam there is nothing to press')
})

test('the light between the timbers still finds its place in the shader of Three.js', () => {
  // `onBeforeCompile` edits shader text. A chunk renamed by a new release would
  // not fail: it would leave the wood plain and dark, with nothing said.
  const light = {
    noise: { value: createNoiseTexture() },
    joint: { value: 0 },
    glow: { value: 0 },
    glass: { value: 0 },
  }
  const material = wood({}, light, { rings: 7, cut: true })
  const { uniforms, vertexShader, fragmentShader } = ShaderLib.standard
  const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  for (const [name, uniform] of Object.entries(light)) {
    assert.ok((shader.uniforms as Record<string, unknown>)[name] === uniform, name)
  }
  assert.match(shader.vertexShader, /attribute float edge;/)
  assert.match(shader.vertexShader, /vPlace = \(modelMatrix/)
  assert.match(shader.fragmentShader, /vec3 grain\(vec3 p/)
  assert.match(shader.fragmentShader, /diffuseColor\.rgb \*= grain\(vTree, late\);/)
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= ember \* diffuseColor/)
  // It reads names that the chunks around it declare.
  const at = (text: string) => shader.fragmentShader.indexOf(text)
  assert.ok(at('vec4 diffuseColor') < at('grain(vTree, late)'))
  assert.ok(at('#include <normal_fragment_maps>') < at('inverseTransformDirection(normal'))
  assert.ok(at('vec3 totalEmissiveRadiance') < at('totalEmissiveRadiance += ember'))
})

test('disposing releases every geometry, material, instance buffer and texture', () => {
  const study = createKanawaScene()
  const resources = new Set<BufferGeometry | Material | InstancedMesh | DataTexture>()
  study.scene.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Points)) return
    resources.add(object.geometry)
    if ('isInstancedMesh' in object) resources.add(object as InstancedMesh)
    for (const material of [object.material].flat()) {
      resources.add(material)
      if (material.map instanceof DataTexture) resources.add(material.map)
      const uniforms: Record<string, { value: unknown }> = {}
      material.onBeforeCompile(
        { uniforms, vertexShader: '', fragmentShader: '' } as never,
        undefined as never,
      )
      for (const { value } of Object.values(uniforms)) {
        if (value instanceof DataTexture) resources.add(value)
      }
    }
  })
  const textures = [...resources].filter((resource) => resource instanceof DataTexture)
  assert.equal(textures.length, 2, 'the noise in the grain, and the soft glow')
  assert.equal(resources.size, 2 + 4 + 5 + 2)
  let disposed = 0
  for (const resource of resources) {
    resource.addEventListener('dispose' as never, (() => disposed++) as never)
  }
  study.dispose()
  assert.equal(disposed, resources.size)
})
