import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Matrix4, MeshBasicMaterial, Vector3 } from 'three'
import { createGround, type Slab, slabs } from './ground.ts'
import { DOWN } from './joint.ts'
import { OUT } from './timeline.ts'

const areaOf = ([left, back, right, front]: Slab) => (right - left) * (front - back)

test('the paving covers the ground, and no stone lies on another', () => {
  const stones = slabs()
  const edges = [0, 1, 2, 3].map((side) => {
    const all = stones.map((stone) => stone[side])
    return side < 2 ? Math.min(...all) : Math.max(...all)
  }) as unknown as Slab
  const covered = stones.reduce((sum, stone) => sum + areaOf(stone), 0)
  assert.ok(Math.abs(covered - areaOf(edges)) < 1e-6)
  stones.forEach((one, i) => {
    assert.ok(Math.min(one[2] - one[0], one[3] - one[1]) > 0.4, `stone ${i} is a sliver`)
    for (const other of stones.slice(i + 1)) {
      const wide = Math.min(one[2], other[2]) - Math.max(one[0], other[0])
      const deep = Math.min(one[3], other[3]) - Math.max(one[1], other[1])
      assert.ok(wide < 1e-9 || deep < 1e-9, `${one} lies on ${other}`)
    }
  })
})

test('the foot has one stone under it all the way, and none is in its way', () => {
  const [[left, back, right, front]] = slabs()
  assert.ok(left < -0.5 && right > 0.5 && back < -0.5 && front > OUT + 0.5)
  const ground = createGround(new MeshBasicMaterial())
  const matrix = new Matrix4()
  const unit = new Box3(new Vector3(-0.5, -1, -0.5), new Vector3(0.5, 0, 0.5))
  for (let i = 0; i < ground.count; i++) {
    ground.getMatrixAt(i, matrix)
    const top = unit.clone().applyMatrix4(matrix).max.y
    if (i === 0) assert.ok(Math.abs(top + DOWN) < 1e-6, `the pillar floats over ${top}`)
    else assert.ok(top < -DOWN && top > -DOWN - 0.05, `stone ${i} comes up to ${top}`)
  }
})
