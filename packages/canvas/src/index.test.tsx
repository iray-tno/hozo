import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { canvasAccessibilityMode } from './accessibility.ts'
import { Canvas, type CanvasScene, CanvasSceneStore, renderCanvas2D } from './index.tsx'

const checkAccessibilityTypes = () => {
  // @ts-expect-error A meaningful Canvas must choose one accessibility mode.
  const missingMode = <Canvas width={10} height={10} />
  // @ts-expect-error A decorative surface cannot also expose an alternative.
  const decorativeFallback = <Canvas decorative accessibleFallback="data" />
  // @ts-expect-error A null React node is not an accessible equivalent.
  const emptyFallback = <Canvas accessibleFallback={null} />
  const interactiveRect = <Canvas.Rect width={10} height={10} onPress={(event) => event.point.x} />
  // A line is pressable now that its stroke geometry is hit tested, cap
  // and all. The type is the contract: what accepts `onPress` is exactly
  // what `pointInNode` can answer for.
  const interactiveLine = <Canvas.Line x1={0} y1={0} x2={10} y2={10} onPress={() => undefined} />
  // A path is pressable now that each surface answers containment with
  // its own renderer rather than a shared reimplementation.
  const interactivePath = <Canvas.Path path="M0 0 L10 10" onPress={() => undefined} />
  // A label is pressable now that each surface measures its own ink,
  // which is the box both renderers have reported all along.
  const interactiveText = <Canvas.Text text="Jan" x={0} y={0} fontSize={12} onPress={() => {}} />
  const interactiveMesh = (
    <Canvas.TriangleMesh
      vertices={[
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 0, y: 10 },
      ]}
      onPress={() => {}}
    />
  )
  return [
    missingMode,
    decorativeFallback,
    emptyFallback,
    interactiveRect,
    interactiveLine,
    interactivePath,
    interactiveText,
    interactiveMesh,
  ]
}
void checkAccessibilityTypes

test('the retained store builds a nested scene without coupling it to semantic nodes', () => {
  const store = new CanvasSceneStore()
  store.upsert('group', undefined, { kind: 'group', props: { opacity: 0.5 } })
  store.upsert('rect', 'group', {
    kind: 'rect',
    props: { x: 2, y: 3, width: 10, height: 12, fill: '#2563eb' },
  })
  store.upsert('circle', undefined, {
    kind: 'circle',
    props: { cx: 8, cy: 8, radius: 4, fill: '#ef4444' },
  })

  assert.deepEqual(store.snapshot(), [
    {
      id: 'group',
      kind: 'group',
      props: { opacity: 0.5 },
      children: [
        { id: 'rect', kind: 'rect', props: { x: 2, y: 3, width: 10, height: 12, fill: '#2563eb' } },
      ],
    },
    { id: 'circle', kind: 'circle', props: { cx: 8, cy: 8, radius: 4, fill: '#ef4444' } },
  ])
})

test('Canvas 2D rendering applies DPR and a contained viewBox before drawing', () => {
  const calls: Array<readonly unknown[]> = []
  const context = new Proxy(
    {
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
    } as Record<string, unknown>,
    {
      get(target, property) {
        if (property in target) return target[property as string]
        return (...args: unknown[]) => calls.push([property, ...args])
      },
      set(target, property, value) {
        target[property as string] = value
        calls.push([`set:${String(property)}`, value])
        return true
      },
    },
  ) as unknown as CanvasRenderingContext2D
  const scene: CanvasScene = [
    {
      kind: 'rect',
      props: { x: 1, y: 2, width: 10, height: 5, fill: '#2563eb' },
    },
  ]

  renderCanvas2D(context, scene, {
    width: 200,
    height: 100,
    pixelRatio: 2,
    viewBox: [0, 0, 100, 100],
  })

  assert.deepEqual(calls.slice(0, 5), [
    ['setTransform', 1, 0, 0, 1, 0, 0],
    ['clearRect', 0, 0, 400, 200],
    ['setTransform', 2, 0, 0, 2, 0, 0],
    ['save'],
    ['translate', 50, 0],
  ])
  assert.ok(calls.some((call) => call[0] === 'rect' && call[1] === 1 && call[2] === 2))
  assert.ok(calls.some((call) => call[0] === 'fill'))
})

test('the three accessibility modes stay mutually exclusive', () => {
  assert.equal(canvasAccessibilityMode({ decorative: true }), 'decorative')
  assert.equal(canvasAccessibilityMode({ accessibilityLabel: 'Revenue' }), 'label')
  assert.equal(canvasAccessibilityMode({ accessibleFallback: 'Revenue was 42' }), 'fallback')
})

test('a label-only Canvas is exposed as one named image', () => {
  const html = renderToStaticMarkup(
    <Canvas width={100} height={50} accessibilityLabel="Quarterly revenue" />,
  )

  assert.match(html, /<canvas[^>]+aria-label="Quarterly revenue"[^>]+role="img"/)
  assert.doesNotMatch(html, /aria-hidden/)
  assert.doesNotMatch(html, /data-hozo-canvas-fallback/)
})

test('the Web fallback is a semantic sibling rather than a child of role=img', () => {
  const html = renderToStaticMarkup(
    <Canvas
      width={100}
      height={50}
      accessibilityLabel="Quarterly revenue"
      accessibleFallback={
        <table>
          <tbody>
            <tr>
              <td>Q1</td>
              <td>42</td>
            </tr>
          </tbody>
        </table>
      }
    >
      <Canvas.Rect width={42} height={10} fill="#2563eb" />
    </Canvas>,
  )

  const canvasEnd = html.indexOf('</canvas>')
  const fallbackStart = html.indexOf('data-hozo-canvas-fallback')
  const tableStart = html.indexOf('<table>')
  assert.ok(canvasEnd >= 0 && fallbackStart > canvasEnd && tableStart > fallbackStart)
  assert.match(html, /<canvas[^>]+aria-hidden="true"/)
  assert.doesNotMatch(html.slice(0, canvasEnd), /role="img"|aria-label/)
  assert.match(
    html,
    /<div[^>]+role="group"[^>]+aria-label="Quarterly revenue"[^>]+data-hozo-canvas-fallback=""/,
  )
  assert.match(html, /<table><tbody><tr><td>Q1<\/td><td>42<\/td><\/tr><\/tbody><\/table>/)
})

test('decorative canvases are explicitly hidden from accessibility APIs', () => {
  const html = renderToStaticMarkup(
    <Canvas decorative width={10} height={10}>
      <Canvas.Circle cx={5} cy={5} radius={5} />
    </Canvas>,
  )
  assert.match(html, /aria-hidden="true"/)
  assert.doesNotMatch(html, /role="img"/)
})

test('a shape inside a path clip is no longer refused', () => {
  // It used to throw: nothing could answer whether a point was inside a
  // path, so a press there would have been silently inert and an explicit
  // refusal was the better of two bad answers. Each surface answers now,
  // so the refusal has gone with the reason for it.
  assert.doesNotThrow(() =>
    renderToStaticMarkup(
      <Canvas accessibilityLabel="Clipped chart">
        <Canvas.Clip path="M0 0H10V10Z">
          <Canvas.Rect width={10} height={10} onPress={() => undefined} />
        </Canvas.Clip>
      </Canvas>,
    ),
  )
})

test('Canvas 2D rendering applies blendMode and strokeDash on shapes and groups', () => {
  const calls: Array<readonly unknown[]> = []
  const context = new Proxy(
    {
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
    } as Record<string, unknown>,
    {
      get(target, property) {
        if (property in target) return target[property as string]
        return (...args: unknown[]) => calls.push([property, ...args])
      },
      set(target, property, value) {
        target[property as string] = value
        calls.push([`set:${String(property)}`, value])
        return true
      },
    },
  ) as unknown as CanvasRenderingContext2D
  const scene: CanvasScene = [
    {
      kind: 'group',
      props: { blendMode: 'multiply' },
      children: [
        {
          kind: 'rect',
          props: {
            width: 20,
            height: 10,
            stroke: '#2563eb',
            strokeWidth: 2,
            strokeDash: [6, 4],
            blendMode: 'normal',
          },
        },
      ],
    },
  ]

  renderCanvas2D(context, scene, { width: 100, height: 100, pixelRatio: 1 })

  assert.ok(
    calls.some((call) => call[0] === 'set:globalCompositeOperation' && call[1] === 'multiply'),
  )
  assert.ok(
    calls.some((call) => call[0] === 'set:globalCompositeOperation' && call[1] === 'source-over'),
  )
  assert.ok(
    calls.some(
      (call) =>
        call[0] === 'setLineDash' && Array.isArray(call[1]) && call[1][0] === 6 && call[1][1] === 4,
    ),
  )
})

test('Canvas 2D rendering applies blur, single shadow, shadowColor tint, and multi-layer shadows', () => {
  const calls: Array<readonly unknown[]> = []
  const context = new Proxy(
    {
      globalAlpha: 1,
      filter: 'none',
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      shadowBlur: 0,
      shadowColor: 'transparent',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
    } as Record<string, unknown>,
    {
      get(target, property) {
        if (property in target) return target[property as string]
        return (...args: unknown[]) => calls.push([property, ...args])
      },
      set(target, property, value) {
        target[property as string] = value
        calls.push([`set:${String(property)}`, value])
        return true
      },
    },
  ) as unknown as CanvasRenderingContext2D

  const scene: CanvasScene = [
    {
      kind: 'rect',
      props: {
        width: 20,
        height: 10,
        fill: '#ffffff',
        blur: 8,
        shadow: { offsetX: 0, offsetY: 3, blur: 4, color: 'rgba(0, 0, 0, 0.12)' },
        shadowColor: '#2b7fff',
      },
    },
    {
      kind: 'rect',
      props: {
        width: 10,
        height: 10,
        fill: '#000000',
        shadow: [
          { offsetX: 0, offsetY: 1, blur: 1, color: 'rgba(0, 0, 0, 0.1)' },
          { offsetX: 0, offsetY: 2, blur: 4, color: 'rgba(0, 0, 0, 0.2)' },
        ],
      },
    },
  ]

  renderCanvas2D(context, scene, { width: 100, height: 100, pixelRatio: 1 })

  assert.ok(calls.some((call) => call[0] === 'set:filter' && call[1] === 'blur(8px)'))
  assert.ok(calls.some((call) => call[0] === 'set:shadowOffsetY' && call[1] === 3))
  assert.ok(calls.some((call) => call[0] === 'set:shadowBlur' && call[1] === 4))
  assert.ok(calls.some((call) => call[0] === 'set:shadowColor' && call[1] === '#2b7fff'))
  // First rect fills once; second rect draws 2 shadow passes + 1 crisp foreground pass.
  assert.equal(calls.filter((call) => call[0] === 'fill').length, 4)
})

test('Canvas 2D rendering applies skewX and skewY transforms on Canvas.Group', () => {
  const calls: Array<readonly unknown[]> = []
  const context = new Proxy(
    {
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
    } as Record<string, unknown>,
    {
      get(target, property) {
        if (property in target) return target[property as string]
        return (...args: unknown[]) => calls.push([property, ...args])
      },
      set(target, property, value) {
        target[property as string] = value
        calls.push([`set:${String(property)}`, value])
        return true
      },
    },
  ) as unknown as CanvasRenderingContext2D

  const scene: CanvasScene = [
    {
      kind: 'group',
      props: { transform: { skewX: 45, skewY: -45 } },
      children: [{ kind: 'rect', props: { width: 10, height: 10, fill: '#2563eb' } }],
    },
  ]

  renderCanvas2D(context, scene, { width: 100, height: 100, pixelRatio: 1 })

  const transforms = calls.filter((call) => call[0] === 'transform')
  assert.equal(transforms.length, 2)
  assert.ok(Math.abs((transforms[0]![3] as number) - 1) < 1e-9)
  assert.ok(Math.abs((transforms[1]![2] as number) + 1) < 1e-9)
})
