import assert from 'node:assert/strict'
import test from 'node:test'
import { type Fog, MathUtils, Raycaster, Vector2, Vector3 } from 'three'
import { STRANDS } from './braid.ts'
import { createKumihimoScene } from './scene.ts'
import { linesOf, play, pointsOf, strandsOf } from './test-study.ts'

const SIZES = [
  [1150, 480],
  [900, 480],
  [700, 480],
  [560, 480],
  [330, 360],
  [270, 360],
]

function fitted(width: number, height: number) {
  const study = createKumihimoScene()
  study.fit(width, height)
  study.camera.aspect = width / height
  study.camera.updateProjectionMatrix()
  return study
}

for (const [width, height] of SIZES) {
  test(`at ${width}x${height} no strand is seen to end, however the camera sways`, () => {
    const study = fitted(width, height)
    const { near, far } = study.scene.fog as Fog
    const strands = strandsOf(study)
    const { count, read } = pointsOf(study)
    let ends = 0
    let furthest = [0, 0]
    play(study, 34, () => {
      study.scene.updateMatrixWorld(true)
      study.camera.updateMatrixWorld(true)
      for (let strand = 0; strand < STRANDS; strand++) {
        // Both ends are drawn up to the last point but one.
        for (const point of [1, count - 2]) {
          const world = read(strand, point).place.applyMatrix4(strands.matrixWorld)
          const depth = -world.clone().applyMatrix4(study.camera.matrixWorldInverse).z
          const { x, y } = world.project(study.camera)
          const inside = depth > 0 && Math.abs(x) < 1.05 && Math.abs(y) < 1.08
          const gone = MathUtils.smoothstep(depth, near, far)
          assert.ok(!inside || gone > 0.97, `an end at ${x}, ${y}, ${gone} gone`)
          ends += 1
        }
      }
      // Where it is braided stays in the middle of things.
      const { x, y } = strands.getWorldPosition(new Vector3()).project(study.camera)
      furthest = [Math.max(furthest[0], Math.abs(x)), Math.max(furthest[1], Math.abs(y))]
    })
    assert.equal(ends, 34 * 60 * STRANDS * 2)
    assert.ok(furthest[0] < 0.45 && furthest[1] < 0.3, `it goes out to ${furthest}`)
  })
}

test('a press lands on the cord wherever it is seen, and on nothing else', () => {
  const study = fitted(1150, 480)
  const raycaster = new Raycaster()
  play(study, 3)
  study.scene.updateMatrixWorld(true)
  study.camera.updateMatrixWorld(true)
  const hits = (x: number, y: number) => {
    raycaster.setFromCamera(new Vector2(x, y), study.camera)
    return raycaster
      .intersectObjects(study.scene.children, true)
      .map(({ object }) => (object === study.cord ? 'cord' : 'something else'))
  }
  const strands = strandsOf(study)
  let seen = 0
  for (const line of linesOf(study)) {
    for (const { place, loose } of line) {
      const { x, y } = place.applyMatrix4(strands.matrixWorld).project(study.camera)
      if (loose > 0 || Math.abs(x) > 1 || Math.abs(y) > 1) continue
      assert.equal(hits(x, y)[0], 'cord', `at ${x}, ${y}`)
      seen += 1
    }
  }
  assert.ok(seen > 500)
  let empty = 0
  for (let x = -0.98; x < 1; x += 0.04) {
    for (let y = -0.96; y < 1; y += 0.08) {
      const all = hits(x, y)
      assert.ok(!all.includes('something else'), `not only the cord is at ${x}, ${y}`)
      if (all.length === 0) empty += 1
    }
  }
  assert.ok(empty > 600, 'most of the picture is not the cord')
})
