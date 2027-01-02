import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

import { createRef } from 'react'
import {
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
} from 'three'

import { ThreeCanvas, type ThreeCanvasHandle } from './three-canvas.tsx'

const require = createRequire(import.meta.url)
const testRenderer = require('react-test-renderer') as {
  act(callback: () => void | Promise<void>): Promise<void>
  create(
    node: React.ReactNode,
    options: { createNodeMock(element: { type: unknown }): unknown },
  ): {
    root: {
      findAllByType(type: string): { props: Record<string, unknown> }[]
      findByType(type: string): { props: Record<string, unknown> }
    }
    unmount(): void
    update(node: React.ReactNode): void
  }
}

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function triangleScene() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 0, 1, 0], 3))
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ color: '#2563eb' }))
  const scene = new Scene()
  scene.add(mesh)
  const camera = new PerspectiveCamera(90, 1, 1, 10)
  camera.position.z = 5
  return { camera, mesh, scene }
}

function recordingSurface(
  paths: string[],
  rectangles: number[][] = [],
  gradientStops: string[] = [],
) {
  class RecordedPath {
    constructor(path: string) {
      paths.push(path)
    }
  }
  ;(globalThis as { Path2D?: typeof Path2D }).Path2D = RecordedPath as unknown as typeof Path2D
  const context = new Proxy(
    {
      globalAlpha: 1,
      lineWidth: 1,
      createLinearGradient: () => ({
        addColorStop: (_offset: number, color: string) => gradientStops.push(color),
      }),
      isPointInPath: () => true,
      rect: (x: number, y: number, width: number, height: number) =>
        rectangles.push([x, y, width, height]),
    } as Record<string, unknown>,
    {
      get: (target, property) =>
        property in target ? target[property as string] : () => undefined,
      set: (target, property, value) => {
        target[property as string] = value
        return true
      },
    },
  ) as unknown as CanvasRenderingContext2D
  return {
    getContext: () => context,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setPointerCapture: () => undefined,
  }
}

test('ThreeCanvas draws projected mesh vertex colours through the portable mesh', async () => {
  const { camera, mesh, scene } = triangleScene()
  mesh.geometry.setAttribute('color', new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3))
  mesh.material.color.set('#ffffff')
  mesh.material.vertexColors = true
  const gradientStops: string[] = []
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  await testRenderer.act(async () => {
    renderer = testRenderer.create(
      <ThreeCanvas decorative scene={scene} camera={camera} width={100} height={100} />,
      {
        createNodeMock: (element) =>
          element.type === 'canvas' ? recordingSurface([], [], gradientStops) : null,
      },
    )
  })

  assert.equal(gradientStops.length, 6)
  assert.ok(gradientStops.some((color) => color.startsWith('rgba(255, 0, 0,')))
  assert.ok(gradientStops.some((color) => color.startsWith('rgba(0, 255, 0,')))
  assert.ok(gradientStops.some((color) => color.startsWith('rgba(0, 0, 255,')))
  await testRenderer.act(async () => renderer?.unmount())
})

test('portable ThreeCanvas follows the measured Canvas size and camera aspect', async () => {
  const { camera, scene } = triangleScene()
  const sizes: string[] = []
  const surface = recordingSurface([])
  surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 240, height: 120 })
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  await testRenderer.act(async () => {
    renderer = testRenderer.create(
      <ThreeCanvas
        decorative
        scene={scene}
        camera={camera}
        style={{ width: '100%', height: '100%' }}
        onResize={({ width, height }) => sizes.push(`${width}x${height}`)}
      />,
      { createNodeMock: (element) => (element.type === 'canvas' ? surface : null) },
    )
  })

  assert.equal(camera.aspect, 2)
  assert.equal(sizes.at(-1), '240x120')
  assert.deepEqual(renderer?.root.findByType('canvas').props.style, {
    width: '100%',
    height: '100%',
  })
  await testRenderer.act(async () => renderer?.unmount())
})

test('ThreeCanvas paints scene backgrounds without creating an object control', async () => {
  const scene = new Scene()
  scene.background = new Color('#123456')
  const camera = new PerspectiveCamera(90, 1, 1, 10)
  camera.position.z = 5
  const rectangles: number[][] = []
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  await testRenderer.act(async () => {
    renderer = testRenderer.create(
      <ThreeCanvas
        accessibilityLabel="Background scene"
        scene={scene}
        camera={camera}
        width={100}
        height={80}
        onObjectPress={() => undefined}
      />,
      {
        createNodeMock: (element) =>
          element.type === 'canvas' ? recordingSurface([], rectangles) : null,
      },
    )
  })

  assert.deepEqual(rectangles.at(-1), [0, 0, 100, 80])
  assert.equal(renderer?.root.findAllByType('button').length, 0)
  await testRenderer.act(async () => renderer?.unmount())
})

test('ThreeCanvas switches line interpolation without leaking the option to the host', async () => {
  const { camera, mesh, scene } = triangleScene()
  mesh.material.wireframe = true
  mesh.material.vertexColors = true
  mesh.material.color.set('#ffffff')
  mesh.geometry.setAttribute('color', new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3))
  const gradientStops: string[] = []
  const surface = recordingSurface([], [], gradientStops)
  let renderer: ReturnType<typeof testRenderer.create> | undefined
  const render = (lineColorInterpolation: 'endpoints' | 'bounded') => (
    <ThreeCanvas
      decorative
      scene={scene}
      camera={camera}
      width={100}
      height={100}
      lineColorInterpolation={lineColorInterpolation}
    />
  )
  await testRenderer.act(async () => {
    renderer = testRenderer.create(render('endpoints'), {
      createNodeMock: (element) => (element.type === 'canvas' ? surface : null),
    })
  })
  assert.equal(gradientStops.length, 6)
  assert.equal(renderer?.root.findByType('canvas').props.lineColorInterpolation, undefined)
  gradientStops.length = 0
  await testRenderer.act(async () => renderer?.update(render('bounded')))
  assert.ok(gradientStops.length > 6 && gradientStops.length <= 96)
  await testRenderer.act(async () => renderer?.unmount())
})

test('ThreeCanvas forwards textureProjection and textureSubdivisionBudget without leaking to host', async () => {
  const { camera, scene } = triangleScene()
  const map = new Texture({ uri: '/checker.png' } as unknown as HTMLImageElement)
  map.colorSpace = SRGBColorSpace
  const plane = new Mesh(
    new PlaneGeometry(2.4, 3.6),
    new MeshBasicMaterial({ map, side: DoubleSide }),
  )
  plane.position.set(0, -0.4, -2.8)
  plane.rotation.x = (-70 * Math.PI) / 180
  scene.clear()
  scene.add(plane)
  camera.position.set(0, 0, 0)
  camera.lookAt(0, 0, -1)
  let renderer: ReturnType<typeof testRenderer.create> | undefined
  const render = (textureProjection: 'affine' | 'bounded', textureSubdivisionBudget?: number) => (
    <ThreeCanvas
      decorative
      scene={scene}
      camera={camera}
      width={256}
      height={256}
      textureProjection={textureProjection}
      textureSubdivisionBudget={textureSubdivisionBudget}
    />
  )
  await testRenderer.act(async () => {
    renderer = testRenderer.create(render('affine'), {
      createNodeMock: (element) => (element.type === 'canvas' ? recordingSurface([]) : null),
    })
  })
  const hostCanvas = renderer?.root.findByType('canvas')
  assert.equal(hostCanvas?.props.textureProjection, undefined)
  assert.equal(hostCanvas?.props.textureSubdivisionBudget, undefined)
  await testRenderer.act(async () => renderer?.update(render('bounded', 64)))
  assert.equal(renderer?.root.findByType('canvas').props.textureProjection, undefined)
  await testRenderer.act(async () => renderer?.unmount())
})

test('ThreeCanvas draws a projected Three scene and invalidates imperative mutations', async () => {
  const { camera, mesh, scene } = triangleScene()
  const paths: string[] = []
  const handle = createRef<ThreeCanvasHandle>()
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  await testRenderer.act(async () => {
    renderer = testRenderer.create(
      <ThreeCanvas
        ref={handle}
        decorative
        scene={scene}
        camera={camera}
        width={100}
        height={100}
      />,
      { createNodeMock: (element) => (element.type === 'canvas' ? recordingSurface(paths) : null) },
    )
  })
  assert.equal(paths.at(-1), 'M 40 60 L 60 60 L 50 40 Z')

  mesh.position.x = 1
  await testRenderer.act(async () => handle.current?.invalidate())
  assert.equal(paths.at(-1), 'M 50 60 L 70 60 L 60 40 Z')

  await testRenderer.act(async () => renderer?.unmount())
})

test('revision re-projects imperative scene mutations', async () => {
  const { camera, mesh, scene } = triangleScene()
  const paths: string[] = []
  const surface = recordingSurface(paths)
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  await testRenderer.act(async () => {
    renderer = testRenderer.create(
      <ThreeCanvas
        decorative
        scene={scene}
        camera={camera}
        width={100}
        height={100}
        revision={0}
      />,
      { createNodeMock: (element) => (element.type === 'canvas' ? surface : null) },
    )
  })
  assert.equal(paths.at(-1), 'M 40 60 L 60 60 L 50 40 Z')

  mesh.position.x = 1
  await testRenderer.act(async () => {
    renderer?.update(
      <ThreeCanvas
        decorative
        scene={scene}
        camera={camera}
        width={100}
        height={100}
        revision={1}
      />,
    )
  })
  assert.equal(paths.at(-1), 'M 50 60 L 70 60 L 60 40 Z')

  await testRenderer.act(async () => renderer?.unmount())
})

test('projected triangles raycast as one named Three object', async () => {
  const scene = new Scene()
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial({ color: '#2563eb' }))
  mesh.name = 'Cube'
  scene.add(mesh)
  const camera = new PerspectiveCamera(90, 1, 1, 10)
  camera.position.z = 5
  const paths: string[] = []
  const events: { object: unknown; intersection?: unknown }[] = []
  const active: ({ object: unknown; intersection?: unknown } | undefined)[] = []
  const surface = recordingSurface(paths)
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  await testRenderer.act(async () => {
    renderer = testRenderer.create(
      <ThreeCanvas
        accessibilityLabel="Cube scene"
        scene={scene}
        camera={camera}
        width={100}
        height={100}
        onObjectActiveChange={(event) => active.push(event)}
        onObjectPress={(event) => events.push(event)}
      />,
      { createNodeMock: (element) => (element.type === 'canvas' ? surface : null) },
    )
  })

  const buttons = renderer?.root.findAllByType('button') ?? []
  assert.equal(buttons.length, 1, 'one mesh produced one control per triangle')
  assert.equal(buttons[0]?.props.children, 'Cube')

  const canvas = renderer?.root.findByType('canvas')
  assert.ok(canvas)
  const pointer = {
    button: 0,
    clientX: 50,
    clientY: 50,
    currentTarget: surface,
    ctrlKey: false,
    isPrimary: true,
    metaKey: false,
    pointerId: 1,
    pointerType: 'mouse',
    shiftKey: false,
  }
  ;(canvas.props.onPointerMove as (event: typeof pointer) => void)(pointer)
  assert.equal(active[0]?.object, mesh)
  assert.ok(active[0]?.intersection)
  ;(canvas.props.onPointerLeave as () => void)()
  assert.equal(active[1], undefined)

  ;(canvas.props.onPointerDown as (event: typeof pointer) => void)(pointer)
  ;(canvas.props.onPointerUp as (event: typeof pointer) => void)(pointer)

  assert.equal(events.length, 1)
  assert.equal(events[0]?.object, mesh)
  assert.ok(events[0]?.intersection, 'the centre activation did not carry a Three intersection')
  await testRenderer.act(async () => renderer?.unmount())
})

test('the continuous loop updates before projecting and stops on unmount', async () => {
  const { camera, mesh, scene } = triangleScene()
  const paths: string[] = []
  const scheduled = new Map<number, FrameRequestCallback>()
  const cancelled: number[] = []
  let nextRequest = 1
  const originalRequest = globalThis.requestAnimationFrame
  const originalCancel = globalThis.cancelAnimationFrame
  globalThis.requestAnimationFrame = (callback) => {
    const id = nextRequest++
    scheduled.set(id, callback)
    return id
  }
  globalThis.cancelAnimationFrame = (id) => {
    if (id == null) return
    cancelled.push(id)
    scheduled.delete(id)
  }
  let frames = 0
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  try {
    await testRenderer.act(async () => {
      renderer = testRenderer.create(
        <ThreeCanvas
          decorative
          scene={scene}
          camera={camera}
          width={100}
          height={100}
          frameloop="always"
          onFrame={() => {
            frames += 1
            mesh.position.x = 1
          }}
        />,
        {
          createNodeMock: (element) => (element.type === 'canvas' ? recordingSurface(paths) : null),
        },
      )
    })
    const first = scheduled.entries().next().value as [number, FrameRequestCallback] | undefined
    assert.ok(first)
    scheduled.delete(first[0])
    await testRenderer.act(async () => first[1](1000))

    assert.equal(frames, 1)
    assert.equal(paths.at(-1), 'M 50 60 L 70 60 L 60 40 Z')
    await testRenderer.act(async () => renderer?.unmount())
    assert.equal(cancelled.length, 1)
  } finally {
    globalThis.requestAnimationFrame = originalRequest
    globalThis.cancelAnimationFrame = originalCancel
  }
})

test('portable ThreeCanvas pauses frameloop="always" off screen and resumes with delta 0', async () => {
  const { camera, scene } = triangleScene()
  const paths: string[] = []
  const scheduled = new Map<number, FrameRequestCallback>()
  let nextRequest = 1
  const originalRequest = globalThis.requestAnimationFrame
  const originalCancel = globalThis.cancelAnimationFrame
  const originalObserver = globalThis.IntersectionObserver
  const originalDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')

  globalThis.requestAnimationFrame = (callback) => {
    const id = nextRequest++
    scheduled.set(id, callback)
    return id
  }
  globalThis.cancelAnimationFrame = (id) => {
    if (id == null) return
    scheduled.delete(id)
  }

  let intersectionCallback: IntersectionObserverCallback | undefined
  class TestIntersectionObserver {
    constructor(callback: IntersectionObserverCallback) {
      intersectionCallback = callback
    }
    observe() {}
    disconnect() {}
    unobserve() {}
    takeRecords() {
      return []
    }
  }
  globalThis.IntersectionObserver =
    TestIntersectionObserver as unknown as typeof IntersectionObserver

  const fakeDocument = {
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
  }
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: fakeDocument,
  })

  const frames: { delta: number; elapsed: number }[] = []
  const surface = recordingSurface(paths)
  let renderer: ReturnType<typeof testRenderer.create> | undefined

  const stepFrame = async (timestamp: number) => {
    const next = scheduled.entries().next().value as [number, FrameRequestCallback] | undefined
    assert.ok(next, 'expected a scheduled animation frame')
    scheduled.delete(next[0])
    await testRenderer.act(async () => next[1](timestamp))
  }

  try {
    await testRenderer.act(async () => {
      renderer = testRenderer.create(
        <ThreeCanvas
          decorative
          scene={scene}
          camera={camera}
          width={100}
          height={100}
          frameloop="always"
          onFrame={({ delta, elapsed }) => frames.push({ delta, elapsed })}
        />,
        { createNodeMock: (element) => (element.type === 'canvas' ? surface : null) },
      )
    })

    assert.equal(scheduled.size, 0)
    assert.equal(frames.length, 0)

    await testRenderer.act(async () => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    })
    await stepFrame(1000)
    await stepFrame(1020)
    assert.equal(frames[0]?.delta, 0)
    assert.ok(Math.abs((frames[1]?.elapsed ?? 0) - 0.02) < 1e-9)

    await testRenderer.act(async () => {
      intersectionCallback?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    })
    assert.equal(scheduled.size, 0)

    await testRenderer.act(async () => {
      intersectionCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      )
    })
    await stepFrame(9020)
    assert.equal(frames[2]?.delta, 0)
    assert.ok(Math.abs((frames[2]?.elapsed ?? 0) - 0.02) < 1e-9)
  } finally {
    await testRenderer.act(async () => renderer?.unmount())
    globalThis.requestAnimationFrame = originalRequest
    globalThis.cancelAnimationFrame = originalCancel
    globalThis.IntersectionObserver = originalObserver
    if (originalDocumentDescriptor) {
      Object.defineProperty(globalThis, 'document', originalDocumentDescriptor)
    } else {
      Reflect.deleteProperty(globalThis, 'document')
    }
  }
})
