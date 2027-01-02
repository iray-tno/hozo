import assert from 'node:assert/strict'
import test from 'node:test'
import { hitTestCanvas } from '@hozo/canvas'
import { pinch, viewport } from '../src/canvas-viewport.ts'

const diagram = { width: 280, height: 180, viewBox: [0, 0, 280, 180] }
function close(actual, expected) {
  for (const axis of ['x', 'y'])
    assert.ok(Math.abs(actual[axis] - expected[axis]) < 1e-9, JSON.stringify({ actual, expected }))
}

for (const { name, layout, scene, point, local } of [
  {
    name: 'Museum in translated station and line groups',
    layout: diagram,
    point: { x: 120, y: 70 },
    local: { x: 0, y: 0 },
    scene: [
      {
        kind: 'group',
        props: { transform: { translateX: 20, translateY: 10 } },
        children: [
          {
            kind: 'group',
            props: { transform: { translateX: 100, translateY: 60 } },
            children: [{ kind: 'circle', id: 'target', props: { cx: 0, cy: 0, radius: 14 } }],
          },
        ],
      },
    ],
  },
  {
    name: 'normalized image annotation in a non-square image',
    layout: { width: 400, height: 240, viewBox: [0, 0, 1, 1], fit: 'stretch' },
    point: { x: 0.6, y: 0.4 },
    local: { x: 0.6, y: 0.4 },
    scene: [{ kind: 'rect', id: 'target', props: { x: 0.58, y: 0.38, width: 0.04, height: 0.04 } }],
  },
]) {
  test(name, () => {
    function check(view, surfacePoint) {
      close(view.toSurface(point), surfacePoint)
      close(view.toScene(surfacePoint), point)
      const hit = hitTestCanvas(scene, surfacePoint, view.surface, () => true)
      assert.equal(hit?.id, 'target')
      close(hit.localPoint, local)
    }
    const initial = viewport(layout)
    const from = initial.toSurface(point)
    check(initial, from)
    const zoomed = viewport(layout, initial.move({ from, to: from, factor: 2 }))
    check(zoomed, from)
    const start = pinch({ x: from.x - 20, y: from.y }, { x: from.x + 20, y: from.y })
    const end = pinch({ x: from.x - 20, y: from.y + 8 }, { x: from.x + 40, y: from.y + 8 })
    const moved = viewport(
      layout,
      zoomed.move({ from: start.point, to: end.point, factor: end.distance / start.distance }),
    )
    assert.equal(moved.zoom, 3)
    check(moved, end.point)
    const to = { x: end.point.x + 12, y: end.point.y }
    const camera = moved.move({ from: end.point, to, factor: 1 })
    check(viewport(layout, camera), to)
    const resized = { ...layout, height: layout.height * 2 }
    const next = viewport(resized, camera)
    check(next, { x: to.x, y: layout.fit === 'stretch' ? to.y * 2 : to.y + layout.height / 2 })
    check(viewport(resized), {
      x: from.x,
      y: layout.fit === 'stretch' ? from.y * 2 : from.y + layout.height / 2,
    })
  })
}

test('zoom clamps before anchoring, pan stops at edges and zooming out restores fit', () => {
  const initial = viewport(diagram)
  const from = { x: 70, y: 120 }
  const max = viewport(diagram, initial.move({ from, to: from, factor: 20 }))
  assert.equal(max.zoom, 8)
  close(max.toScene(from), from)
  const edge = viewport(diagram, max.move({ from, to: { x: 5000, y: -5000 }, factor: 1 }))
  assert.deepEqual(edge.surface.viewBox, [0, 157.5, 35, 22.5])
  assert.deepEqual(
    viewport(diagram, edge.move({ from, to: from, factor: 0.01 })).surface,
    initial.surface,
  )
})

test('reject singular or nonfinite layouts and ignore invalid gestures', () => {
  for (const width of [0, -1, Infinity, NaN]) {
    assert.equal(viewport({ ...diagram, width }), undefined)
    assert.equal(viewport({ ...diagram, viewBox: [0, 0, width, 180] }), undefined)
  }
  const view = viewport(diagram)
  for (const factor of [0, -1, Infinity, NaN]) {
    assert.equal(view.move({ from: view.middle, to: view.middle, factor }).zoom, 1)
  }
})

test('contain accounts for a nonzero origin and margins before and after zoom', () => {
  const layout = { width: 400, height: 200, viewBox: [-50, 20, 100, 100] }
  const view = viewport(layout)
  const from = { x: 150, y: 50 }
  const point = { x: -25, y: 45 }
  close(view.toScene(from), point)
  const zoomed = viewport(layout, view.move({ from, to: from, factor: 4 }))
  close(zoomed.toSurface(point), from)
  const scene = [{ kind: 'circle', id: 'pin', props: { cx: -25, cy: 45, radius: 2 } }]
  assert.equal(hitTestCanvas(scene, from, zoomed.surface, () => true)?.id, 'pin')
  assert.equal(
    hitTestCanvas(scene, { x: 170, y: 50 }, zoomed.surface, () => true),
    undefined,
  )
})
