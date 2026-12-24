import assert from 'node:assert/strict'
import test from 'node:test'
import { canvasFocusRing } from './focus-ring.ts'
import type { CanvasScene, CanvasSceneNode } from './scene.tsx'

const viewport = { width: 200, height: 100 }
const measure = () => ({ width: 40, ascent: 8, descent: 2 })
const corners = (
  scene: CanvasScene,
  view: Parameters<typeof canvasFocusRing>[2] = viewport,
): number[][] => {
  const ring = canvasFocusRing(scene, 'shape', view, measure)
  assert.ok(ring && 'corners' in ring)
  return ring.corners.map(({ x, y }) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])
}
const shape = (kind: CanvasSceneNode['kind'], props: object) =>
  ({ id: 'shape', kind, props }) as CanvasSceneNode

test('the ring stands three pixels off every kind of shape', () => {
  const around = (left: number, top: number, right: number, bottom: number) => [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ]
  const rect = { x: 20, y: 30, width: 40, height: 20 }
  assert.deepEqual(corners([shape('rect', rect)]), around(17, 27, 63, 53))
  assert.deepEqual(corners([shape('rounded-rect', { ...rect, radius: 4 })]), around(17, 27, 63, 53))
  assert.deepEqual(
    corners([shape('circle', { cx: 50, cy: 50, radius: 10 })]),
    around(37, 37, 63, 63),
  )
  assert.deepEqual(
    corners([shape('ellipse', { cx: 50, cy: 50, radiusX: 20, radiusY: 10 })]),
    around(27, 37, 73, 63),
  )
  assert.deepEqual(
    corners([shape('line', { x1: 20, y1: 50, x2: 80, y2: 50, strokeWidth: 4 })]),
    around(17, 45, 83, 55),
  )
  assert.deepEqual(
    corners([shape('text', { text: 'Jan', x: 50, y: 60, fontSize: 10, textAlign: 'center' })]),
    around(27, 49, 73, 65),
  )
})

test('it follows the viewBox and the groups around the shape, at the same width', () => {
  const scene: CanvasScene = [
    {
      id: 'group',
      kind: 'group',
      props: { transform: { translateX: 10 } },
      children: [shape('rect', { x: 0, y: 10, width: 10, height: 10 })],
    },
  ]
  assert.deepEqual(corners(scene, { ...viewport, viewBox: [0, 0, 100, 50] }), [
    [17, 17],
    [43, 17],
    [43, 43],
    [17, 43],
  ])
})

test('it stays on the canvas, and a line drawn at a slant is ringed at one', () => {
  assert.deepEqual(corners([shape('rect', { x: 0, y: 0, width: 200, height: 100 })]), [
    [2, 2],
    [198, 2],
    [198, 98],
    [2, 98],
  ])
  const [a, b] = corners([shape('line', { x1: 40, y1: 20, x2: 80, y2: 60, strokeWidth: 2 })])
  assert.ok(a && b)
  const [ax = 0, ay = 0] = a
  const [bx = 0, by = 0] = b
  assert.ok(Math.abs(bx - ax - (by - ay)) < 0.2, `45 degrees: ${a} to ${b}`)
})

test('a path is ringed along itself, and a shape that is gone has none', () => {
  const ring = canvasFocusRing([shape('path', { path: 'M0 0 L10 10' })], 'shape', viewport, measure)
  assert.deepEqual(ring, { path: 'M0 0 L10 10', matrix: [1, 0, 0, 1, 0, 0] })
  assert.equal(canvasFocusRing([], 'shape', viewport, measure), undefined)
})
