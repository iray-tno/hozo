// The ring around the shape a keyboard has reached.
//
// Its control is a clipped `<button>` or `<a>` beside the canvas, so the ring a
// browser gives that is never seen, and a person tabbing through a chart could
// not tell where they were (WCAG 2.4.7). The picture draws one instead.

import {
  apply,
  type CanvasHitTestViewport,
  type CanvasPoint,
  type CanvasTextMeasure,
  findCanvasNode,
  type Matrix,
  textBox,
} from './hit-test.ts'
import type { CanvasScene, CanvasSceneNode } from './scene.tsx'
import { triangleMeshIndices } from './scene.tsx'
import { textLines } from './wrap-text.ts'

/** Logical pixels between a shape's edge and the ring around it. */
const GAP = 3

type Quad = readonly [CanvasPoint, CanvasPoint, CanvasPoint, CanvasPoint]

/** A path is ringed along its own edge: only the renderer knows its bounds. */
export type CanvasFocusRing = { corners: Quad } | { path: string; matrix: Matrix }

const box = (points: readonly CanvasPoint[]): Quad | undefined => {
  if (points.length === 0) return undefined
  const left = Math.min(...points.map(({ x }) => x))
  const right = Math.max(...points.map(({ x }) => x))
  const top = Math.min(...points.map(({ y }) => y))
  const bottom = Math.max(...points.map(({ y }) => y))
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ]
}

/** The box around a shape in its own coordinates, turned with a line. */
function localQuad(node: CanvasSceneNode, measure: CanvasTextMeasure): Quad | undefined {
  switch (node.kind) {
    case 'rect':
    case 'rounded-rect': {
      const { x = 0, y = 0, width, height } = node.props
      return box([
        { x, y },
        { x: x + width, y: y + height },
      ])
    }
    case 'circle': {
      const { cx, cy, radius } = node.props
      return box([
        { x: cx - radius, y: cy - radius },
        { x: cx + radius, y: cy + radius },
      ])
    }
    case 'ellipse': {
      const { cx, cy, radiusX, radiusY } = node.props
      return box([
        { x: cx - radiusX, y: cy - radiusY },
        { x: cx + radiusX, y: cy + radiusY },
      ])
    }
    case 'line': {
      const { x1, y1, x2, y2, strokeWidth = 1 } = node.props
      const length = Math.hypot(x2 - x1, y2 - y1) || 1
      const dx = ((x2 - x1) / length) * (strokeWidth / 2)
      const dy = ((y2 - y1) / length) * (strokeWidth / 2)
      return [
        { x: x1 + dy, y: y1 - dx },
        { x: x2 + dy, y: y2 - dx },
        { x: x2 - dy, y: y2 + dx },
        { x: x1 - dy, y: y1 + dx },
      ]
    }
    case 'text': {
      const width = (run: string) => measure({ ...node.props, text: run }).width
      return box(
        textLines(node.props, width).flatMap((line) => {
          const props = { ...node.props, text: line.text, y: line.y }
          const at = textBox(props, measure(props))
          return [
            { x: at.x, y: at.y },
            { x: at.x + at.width, y: at.y + at.height },
          ]
        }),
      )
    }
    case 'triangle-mesh':
      return box(
        triangleMeshIndices(node.props).flatMap((index) => node.props.vertices[index] ?? []),
      )
    default:
      return undefined
  }
}

/** The unit vector from one point to another, or `other` turned when they are the same. */
function direction(from: CanvasPoint, to: CanvasPoint): CanvasPoint | undefined {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  return length === 0 ? undefined : { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}

/** Where to ring a shape, in surface coordinates. */
export function canvasFocusRing(
  scene: CanvasScene,
  id: string,
  viewport: CanvasHitTestViewport,
  measure: CanvasTextMeasure,
): CanvasFocusRing | undefined {
  const found = findCanvasNode(scene, id, viewport)
  if (!found) return undefined
  const { node, matrix } = found
  if (node.kind === 'path') return { path: node.props.path, matrix }
  const quad = localQuad(node, measure)
  if (!quad) return undefined
  const [a, b, c, d] = quad.map((point) => apply(matrix, point)) as unknown as Quad
  const along = direction(a, b)
  const across = direction(a, d)
  // A shape with no width or no height still has a direction to grow in.
  const u = along ?? (across ? { x: across.y, y: -across.x } : { x: 1, y: 0 })
  const v = across ?? { x: -u.y, y: u.x }
  // The canvas ends at its edge, and a ring past it would not be drawn.
  const inside = (value: number, size: number) => Math.min(Math.max(value, 2), size - 2)
  const grown = (point: CanvasPoint, alongSign: number, acrossSign: number): CanvasPoint => ({
    x: inside(point.x + (u.x * alongSign + v.x * acrossSign) * GAP, viewport.width),
    y: inside(point.y + (u.y * alongSign + v.y * acrossSign) * GAP, viewport.height),
  })
  return { corners: [grown(a, -1, -1), grown(b, 1, -1), grown(c, 1, 1), grown(d, -1, 1)] }
}

/** Dark inside white, so that one of the two stands out on any drawing. */
export function drawCanvasFocusRing(
  context: CanvasRenderingContext2D,
  ring: CanvasFocusRing,
  pixelRatio: number,
) {
  context.save()
  const ratio = Math.max(1, pixelRatio || 1)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.lineJoin = 'round'
  let path: Path2D | undefined
  if ('path' in ring) {
    const [a, b, c, d, e, f] = ring.matrix
    path = new Path2D()
    path.addPath(new Path2D(ring.path), { a, b, c, d, e, f })
  } else {
    const [first, ...rest] = ring.corners
    context.beginPath()
    context.moveTo(first.x, first.y)
    for (const corner of rest) context.lineTo(corner.x, corner.y)
    context.closePath()
  }
  for (const [color, width] of [
    ['#ffffff', 4],
    ['#0f172a', 2],
  ] as const) {
    context.strokeStyle = color
    context.lineWidth = width
    if (path) context.stroke(path)
    else context.stroke()
  }
  context.restore()
}
