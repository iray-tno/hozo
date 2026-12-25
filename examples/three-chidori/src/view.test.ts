import assert from 'node:assert/strict'
import test from 'node:test'
import { Raycaster, Vector2, Vector3 } from 'three'
import { DEPTH, PITCH, WIDTH } from './loom.ts'
import { createChidoriScene } from './scene.ts'
import {
  type Bar,
  barsOf,
  heightOf,
  meshesOf,
  play,
  type Study,
  settle,
  uniformsOf,
} from './test-study.ts'
import { ROWS, WEAVES } from './weave.ts'

const SIZES = [
  [1150, 480],
  [900, 480],
  [700, 480],
  [560, 480],
  [330, 360],
  [270, 360],
]

function fitted(width: number, height: number) {
  const study = createChidoriScene()
  study.fit(width, height)
  study.camera.aspect = width / height
  study.camera.updateProjectionMatrix()
  return study
}

/** Where a point is in the picture, from -1 to 1, or undefined if it is not in it. */
function seen({ camera }: Study, x: number, y: number, z: number, room = 1) {
  camera.updateMatrixWorld(true)
  const place = new Vector3(x, y, z)
  if (place.clone().applyMatrix4(camera.matrixWorldInverse).z > 0) return undefined
  place.project(camera)
  return Math.abs(place.x) < room && Math.abs(place.y) < room ? place : undefined
}

const goneAt = (study: Study) =>
  uniformsOf([meshesOf(study)[0].material].flat()[0]).gone.value as Vector2

for (const [width, height] of SIZES) {
  test(`at ${width}x${height} no bar across is seen to end, and the weaving stays in the middle`, () => {
    const study = fitted(width, height)
    const gone = goneAt(study).y
    let ends = 0
    const look = () => {
      for (const { at, pieces } of barsOf(study).rows) {
        const [first, last] = [pieces[0], pieces[pieces.length - 1]]
        for (const z of [-DEPTH / 2, DEPTH / 2]) {
          assert.ok(!seen(study, first.from, heightOf(at), z, 1.05), 'the finished end is seen')
        }
        assert.ok(last.to > gone, 'it ends before it is out of sight')
        ends += 1
      }
      const { x, y } = seen(study, 0, 0, 0) ?? assert.fail('the weaving is not in the picture')
      assert.ok(Math.abs(x) < 0.62 && Math.abs(y) < 0.4, `it is at ${x}, ${y}`)
    }
    play(study, 40, look, 0.1)
    study.cutOpen(true)
    settle(study, look)
    play(study, 40, look, 0.1)
    assert.ok(ends > 800 * ROWS)
  })

  test(`at ${width}x${height} the whole word can be read when it is woven`, () => {
    const study = fitted(width, height)
    study.show('hozo')
    const { over, full } = WEAVES.hozo
    const { uprights } = barsOf(study)
    const bars: Bar[] = uprights.slice(-full - 1, -1)
    let least = 1
    bars.forEach(({ at }, column) => {
      for (let row = 2; row < ROWS - 2; row++) {
        if (!over(column, row)) continue
        for (const side of [-WIDTH / 2, WIDTH / 2]) {
          const place = seen(study, at + side, heightOf(row), DEPTH / 2)
          assert.ok(place, `bar ${column} of it is not in the picture`)
          least = Math.min(least, 1 - Math.abs(place.x), 1 - Math.abs(place.y))
        }
      }
    })
    assert.ok(least > 0.03, `${least}`)
  })
}

test('a press lands on the lattice wherever it is seen, and on nothing else', () => {
  const study = fitted(1150, 480)
  const raycaster = new Raycaster()
  const hits = (x: number, y: number) => {
    raycaster.setFromCamera(new Vector2(x, y), study.camera)
    return raycaster
      .intersectObjects(study.scene.children, true)
      .map(({ object }) => (object === study.lattice ? 'lattice' : 'something else'))
  }
  const look = (cut: number) => {
    study.scene.updateMatrixWorld(true)
    const { x: fades } = goneAt(study)
    const { rows, uprights } = barsOf(study)
    let count = 0
    const press = (x: number, y: number, z: number) => {
      if (y > cut || x > fades) return
      const place = seen(study, x, y, z)
      if (!place) return
      assert.equal(hits(place.x, place.y)[0], 'lattice', `at ${x}, ${y}`)
      count += 1
    }
    for (const { at, pieces } of rows) {
      for (const { from, to, zFrom, zTo, front } of pieces) {
        press((from + to) / 2, heightOf(at), (zFrom + zTo) / 2 + front)
      }
    }
    for (const { at, pieces } of uprights) {
      if (at > PITCH) continue
      for (const { from, to, front } of pieces) press(at, (from + to) / 2, front)
    }
    return count
  }
  play(study, 3.3)
  assert.ok(look(Number.POSITIVE_INFINITY) > 400)
  let empty = 0
  for (let x = -0.98; x < 1; x += 0.04) {
    for (let y = -0.96; y < 1; y += 0.08) {
      const all = hits(x, y)
      assert.ok(!all.includes('something else'), `not only the lattice is at ${x}, ${y}`)
      if (all.length === 0) empty += 1
    }
  }
  assert.ok(empty > 300, `${empty}`)
  study.cutOpen(true)
  settle(study)
  assert.ok(look(0) > 80)
  assert.equal(hits(-0.5, 0.9).length, 0, 'what is sawn off is not there to press')
})
