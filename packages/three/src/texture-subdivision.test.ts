import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector2, Vector4 } from 'three'
import type { TexturedVertex } from './project-clipping.ts'
import {
  MAX_SUBDIVIDED_TRIANGLES_PER_TRIANGLE,
  perspectiveEdgeErrorSq,
  subdivideTexturedTriangle,
} from './texture-subdivision.ts'

function clipVertex(ndcX: number, ndcY: number, w: number, u: number, v: number): TexturedVertex {
  return {
    position: new Vector4(ndcX * w, ndcY * w, 0, w),
    texture: new Vector2(u, v),
  }
}

function signedArea(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

test('constant-depth and constant-UV triangles skip subdivision without allocations', () => {
  const flat: readonly [TexturedVertex, TexturedVertex, TexturedVertex] = [
    clipVertex(-0.5, -0.5, 2, 0, 0),
    clipVertex(0.5, -0.5, 2, 1, 0),
    clipVertex(0, 0.5, 2, 0.5, 1),
  ]
  assert.equal(subdivideTexturedTriangle(flat, 256, 256, { budget: 2048 }), undefined)

  const constantUv: readonly [TexturedVertex, TexturedVertex, TexturedVertex] = [
    clipVertex(-0.8, -0.8, 1, 0.5, 0.5),
    clipVertex(0.8, -0.8, 1, 0.5, 0.5),
    clipVertex(0, 0.8, 8, 0.5, 0.5),
  ]
  assert.equal(subdivideTexturedTriangle(constantUv, 256, 256, { budget: 2048 }), undefined)
})

test('perspectiveEdgeErrorSq is symmetric and matches exact clip-to-screen midpoint drift', () => {
  const a = { cx: -0.5, cy: 0, cz: 0, cw: 1, sx: 64, sy: 128, u: 0, v: 0 }
  const b = { cx: 3, cy: 0, cz: 0, cw: 6, sx: 192, sy: 128, u: 1, v: 0 }
  const ab = perspectiveEdgeErrorSq(a, b)
  const ba = perspectiveEdgeErrorSq(b, a)
  assert.equal(ab, ba)
  // ((6 - 1) / (2 * 7)) * 128 = (5 / 14) * 128 = 45.7142857 px
  const expected = ((5 / 14) * 128) ** 2
  assert.ok(Math.abs(ab - expected) < 1e-9)
})

test('bounded subdivision preserves winding and respects per-triangle and scene budgets', () => {
  const receding: readonly [TexturedVertex, TexturedVertex, TexturedVertex] = [
    clipVertex(-0.8, -0.8, 1, 0, 0),
    clipVertex(0.8, -0.8, 1, 1, 0),
    clipVertex(0.2, 0.8, 7, 0.5, 1),
  ]
  const refined = subdivideTexturedTriangle(receding, 256, 256, { budget: 2048 })
  if (!refined) throw new Error('expected bounded subdivision for receding triangle')
  const triCount = refined.indices.length / 3
  assert.ok(triCount >= 4 && triCount <= MAX_SUBDIVIDED_TRIANGLES_PER_TRIANGLE)
  assert.equal(refined.extraTriangles, triCount - 1)

  const parentSign = Math.sign(
    signedArea(
      { x: ((-0.8 + 1) * 256) / 2, y: ((1 - -0.8) * 256) / 2 },
      { x: ((0.8 + 1) * 256) / 2, y: ((1 - -0.8) * 256) / 2 },
      { x: ((0.2 + 1) * 256) / 2, y: ((1 - 0.8) * 256) / 2 },
    ),
  )
  const { indices, vertices } = refined
  for (let offset = 0; offset < indices.length; offset += 3) {
    const i0 = indices[offset]
    const i1 = indices[offset + 1]
    const i2 = indices[offset + 2]
    if (i0 === undefined || i1 === undefined || i2 === undefined) continue
    const va: { x: number; y: number } | undefined = vertices[i0]
    const vb: { x: number; y: number } | undefined = vertices[i1]
    const vc: { x: number; y: number } | undefined = vertices[i2]
    if (!va || !vb || !vc) continue
    assert.equal(Math.sign(signedArea(va, vb, vc)), parentSign)
  }

  const tightBudget = subdivideTexturedTriangle(receding, 256, 256, { budget: 4 })
  if (!tightBudget) throw new Error('expected bounded subdivision within tight budget')
  assert.ok(tightBudget.extraTriangles <= 4)
  assert.equal(subdivideTexturedTriangle(receding, 256, 256, { budget: 0 }), undefined)
})

test('shared edges between adjacent triangles split at identical vertices with zero T-junctions', () => {
  // Two triangles sharing the receding diagonal (vNearRight -> vFarLeft)
  const nearLeft = clipVertex(-0.8, -0.8, 1, 0, 0)
  const nearRight = clipVertex(0.8, -0.8, 1, 1, 0)
  const farRight = clipVertex(0.25, 0.75, 6, 1, 1)
  const farLeft = clipVertex(-0.25, 0.75, 6, 0, 1)

  const first = subdivideTexturedTriangle([nearLeft, nearRight, farLeft], 256, 256, {
    budget: 2048,
  })
  const second = subdivideTexturedTriangle([nearRight, farRight, farLeft], 256, 256, {
    budget: 2048,
  })
  assert.ok(first && second)

  // Shared edge runs from nearRight (sx, sy) to farLeft (sx, sy)
  const ax = ((0.8 + 1) * 256) / 2
  const ay = ((1 - -0.8) * 256) / 2
  const bx = ((-0.25 + 1) * 256) / 2
  const by = ((1 - 0.75) * 256) / 2
  const onSharedEdge = (p: { x: number; y: number }) => {
    const cross = Math.abs((p.x - ax) * (by - ay) - (p.y - ay) * (bx - ax))
    return cross < 1e-4
  }

  const edgePoints = (mesh: NonNullable<typeof first>) =>
    mesh.vertices
      .filter(onSharedEdge)
      .map((p) => `${p.x.toFixed(6)},${p.y.toFixed(6)}`)
      .sort()

  assert.deepEqual(edgePoints(first), edgePoints(second))
  assert.ok(edgePoints(first).length >= 3)
})
