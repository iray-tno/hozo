import { type CanvasScene, renderCanvas2D } from '@hozo/canvas'
import {
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three'
import { projectThreeScene } from '../src/project.ts'

export interface PortableTexturePerspectiveResult {
  name: string
  width: number
  height: number
  samples: number
  affineTriangles: number
  boundedTriangles: number
  affineMismatchRate: number
  boundedMismatchRate: number
  affineMeanChannelError: number
  boundedMeanChannelError: number
  affineMaxLandmarkErrorPx: number
  boundedMaxLandmarkErrorPx: number
  affineMinInteriorAlpha: number
  boundedMinInteriorAlpha: number
  sharedEdgeTjunctions?: number
}

export interface PortableTexturePerspectiveTiming {
  quads: number
  size: number
  workload: 'cached-scene-draw' | 'animated-projection-and-draw'
  textureProjection: 'affine' | 'bounded'
  emittedTriangles: number
  trials: number
  medianMs: number
}

function createCheckerboardCanvas(cells = 8, size = 128): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size })
  const ctx = canvas.getContext('2d')!
  const step = size / cells
  for (let row = 0; row < cells; row += 1) {
    for (let col = 0; col < cells; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#0f172a'
      ctx.fillRect(col * step, row * step, step, step)
    }
  }
  return canvas
}

function createCheckerboardTexture(source: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(source)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  // Supply a synthetic URI on source.data so portable projection accepts the
  // same texture object that WebGLRenderer uploads directly from the canvas.
  ;(texture.source.data as unknown as { uri: string }).uri = '/checkerboard.png'
  texture.needsUpdate = true
  return texture
}

function emittedTriangleCount(scene: CanvasScene): number {
  let count = 0
  for (const node of scene) {
    if (node.kind !== 'triangle-mesh') continue
    if (node.props.indices) count += Math.floor(node.props.indices.length / 3)
    else count += Math.floor(node.props.vertices.length / 3)
  }
  return count
}

/**
 * Computes maximum screen-space landmark error (in px) across interior UV
 * landmarks by comparing where each projected affine patch maps (u, v) versus
 * the exact perspective-projected world position of that (u, v).
 */
function maxLandmarkErrorPx(
  scene: CanvasScene,
  exactLandmark: (u: number, v: number) => { x: number; y: number } | undefined,
): number {
  const samples = [0.25, 0.5, 0.75]
  let maxErr = 0
  for (const v of samples) {
    for (const u of samples) {
      // Three's flipY=true maps UV (u, v) to Canvas texture coord (u, 1 - v).
      const targetU = u
      const targetV = 1 - v
      const exact = exactLandmark(u, v)
      if (!exact) continue
      let best = Number.POSITIVE_INFINITY
      for (const node of scene) {
        if (node.kind !== 'triangle-mesh' || !node.props.texture) continue
        const verts = node.props.vertices
        const coords = node.props.texture.coordinates
        const indices = node.props.indices ?? verts.map((_, index) => index)
        for (let offset = 0; offset + 2 < indices.length; offset += 3) {
          const i0 = indices[offset]!
          const i1 = indices[offset + 1]!
          const i2 = indices[offset + 2]!
          const t0 = coords[i0]!
          const t1 = coords[i1]!
          const t2 = coords[i2]!
          const denom = (t1.y - t2.y) * (t0.x - t2.x) + (t2.x - t1.x) * (t0.y - t2.y)
          if (Math.abs(denom) < 1e-12) continue
          const l0 = ((t1.y - t2.y) * (targetU - t2.x) + (t2.x - t1.x) * (targetV - t2.y)) / denom
          const l1 = ((t2.y - t0.y) * (targetU - t2.x) + (t0.x - t2.x) * (targetV - t2.y)) / denom
          const l2 = 1 - l0 - l1
          if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue
          const p0 = verts[i0]!
          const p1 = verts[i1]!
          const p2 = verts[i2]!
          const px = l0 * p0.x + l1 * p1.x + l2 * p2.x
          const py = l0 * p0.y + l1 * p1.y + l2 * p2.y
          best = Math.min(best, Math.hypot(px - exact.x, py - exact.y))
        }
      }
      if (Number.isFinite(best)) maxErr = Math.max(maxErr, best)
    }
  }
  return Number(maxErr.toFixed(2))
}

function countSharedEdgeTjunctions(
  scene: CanvasScene,
  objects: readonly (unknown | undefined)[],
  leftObject: unknown,
  rightObject: unknown,
  seamX: number,
): number {
  const collectSeamYs = (targetObject: unknown) => {
    const ys = new Set<string>()
    for (let index = 0; index < scene.length; index += 1) {
      if (objects[index] !== targetObject) continue
      const node = scene[index]
      if (node?.kind !== 'triangle-mesh') continue
      for (const vertex of node.props.vertices) {
        if (Math.abs(vertex.x - seamX) < 1e-3) ys.add(vertex.y.toFixed(4))
      }
    }
    return ys
  }
  const left = collectSeamYs(leftObject)
  const right = collectSeamYs(rightObject)
  let mismatches = 0
  for (const y of left) if (!right.has(y)) mismatches += 1
  for (const y of right) if (!left.has(y)) mismatches += 1
  return mismatches
}

interface PerspectiveFixture {
  name: string
  width: number
  height: number
  build: (texture: CanvasTexture) => {
    camera: PerspectiveCamera
    scene: Scene
    exactLandmark: (u: number, v: number) => { x: number; y: number } | undefined
    sharedEdge?: { left: Mesh; right: Mesh; seamX: number }
  }
}

function projectWorldPoint(
  mesh: Mesh,
  camera: PerspectiveCamera,
  width: number,
  height: number,
  localX: number,
  localY: number,
): { x: number; y: number } | undefined {
  const pos = mesh.localToWorld(camera.position.clone().set(localX, localY, 0))
  pos.project(camera)
  if (pos.z < -1 || pos.z > 1) return undefined
  return { x: ((pos.x + 1) * width) / 2, y: ((1 - pos.y) * height) / 2 }
}

const FIXTURES: readonly PerspectiveFixture[] = [
  {
    name: 'front-facing-control',
    width: 256,
    height: 256,
    build: (texture) => {
      const scene = new Scene()
      const mesh = new Mesh(
        new PlaneGeometry(2, 2),
        new MeshBasicMaterial({ map: texture, side: DoubleSide }),
      )
      mesh.position.set(0, 0, -2.5)
      scene.add(mesh)
      const camera = new PerspectiveCamera(60, 1, 0.2, 50)
      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      return {
        camera,
        scene,
        exactLandmark: (u, v) =>
          projectWorldPoint(mesh, camera, 256, 256, (u - 0.5) * 2, (v - 0.5) * 2),
      }
    },
  },
  {
    name: 'oblique-quad',
    width: 256,
    height: 256,
    build: (texture) => {
      const scene = new Scene()
      const mesh = new Mesh(
        new PlaneGeometry(2.4, 2.4),
        new MeshBasicMaterial({ map: texture, side: DoubleSide }),
      )
      mesh.position.set(0, -0.1, -2.2)
      mesh.rotation.x = -Math.PI / 3
      scene.add(mesh)
      const camera = new PerspectiveCamera(60, 1, 0.2, 50)
      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      return {
        camera,
        scene,
        exactLandmark: (u, v) =>
          projectWorldPoint(mesh, camera, 256, 256, (u - 0.5) * 2.4, (v - 0.5) * 2.4),
      }
    },
  },
  {
    name: 'receding-checkerboard',
    width: 256,
    height: 256,
    build: (texture) => {
      const scene = new Scene()
      const mesh = new Mesh(
        new PlaneGeometry(3, 5),
        new MeshBasicMaterial({ map: texture, side: DoubleSide }),
      )
      mesh.position.set(0, -0.5, -3.2)
      mesh.rotation.x = (-75 * Math.PI) / 180
      scene.add(mesh)
      const camera = new PerspectiveCamera(65, 1, 0.2, 50)
      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      return {
        camera,
        scene,
        exactLandmark: (u, v) =>
          projectWorldPoint(mesh, camera, 256, 256, (u - 0.5) * 3, (v - 0.5) * 5),
      }
    },
  },
  {
    name: 'shared-edge',
    width: 256,
    height: 256,
    build: (texture) => {
      const scene = new Scene()
      const material = new MeshBasicMaterial({ map: texture, side: DoubleSide })
      const left = new Mesh(new PlaneGeometry(1.5, 4), material)
      left.position.set(-0.75, -0.4, -2.8)
      left.rotation.x = (-70 * Math.PI) / 180
      const right = new Mesh(new PlaneGeometry(1.5, 4), material)
      right.position.set(0.75, -0.4, -2.8)
      right.rotation.x = (-70 * Math.PI) / 180
      scene.add(left, right)
      const camera = new PerspectiveCamera(65, 1, 0.2, 50)
      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      return {
        camera,
        scene,
        sharedEdge: { left, right, seamX: 128 },
        exactLandmark: (u, v) =>
          projectWorldPoint(left, camera, 256, 256, (u - 0.5) * 1.5, (v - 0.5) * 4),
      }
    },
  },
  {
    name: 'near-plane-clipping',
    width: 256,
    height: 256,
    build: (texture) => {
      const scene = new Scene()
      const mesh = new Mesh(
        new PlaneGeometry(3, 5),
        new MeshBasicMaterial({ map: texture, side: DoubleSide }),
      )
      mesh.position.set(0, -0.55, -2.0)
      mesh.rotation.x = (-75 * Math.PI) / 180
      scene.add(mesh)
      // Near plane cuts straight across the front edge of the receding floor.
      const camera = new PerspectiveCamera(65, 1, 0.8, 50)
      scene.updateMatrixWorld(true)
      camera.updateMatrixWorld(true)
      return {
        camera,
        scene,
        exactLandmark: (u, v) =>
          projectWorldPoint(mesh, camera, 256, 256, (u - 0.5) * 3, (v - 0.5) * 5),
      }
    },
  },
]

function comparePixels(
  upstream: Uint8Array,
  candidate: Uint8ClampedArray,
  width: number,
  height: number,
): {
  samples: number
  mismatchRate: number
  meanChannelError: number
  minInteriorAlpha: number
} {
  let samples = 0
  let mismatches = 0
  let totalError = 0
  let minInteriorAlpha = 255
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      // WebGL readPixels is bottom-up; Canvas 2D getImageData is top-down.
      const glRow = height - 1 - y
      const glOff = (glRow * width + x) * 4
      // Require interior pixels strictly inside the upstream silhouette
      // (all 4 cardinal neighbours also opaque in WebGL) so outer silhouette AA
      // does not hide or pollute interior seam/drift measurements.
      if (
        upstream[glOff + 3] !== 255 ||
        upstream[((glRow - 1) * width + x) * 4 + 3] !== 255 ||
        upstream[((glRow + 1) * width + x) * 4 + 3] !== 255 ||
        upstream[(glRow * width + x - 1) * 4 + 3] !== 255 ||
        upstream[(glRow * width + x + 1) * 4 + 3] !== 255
      ) {
        continue
      }
      const cOff = (y * width + x) * 4
      const alpha = candidate[cOff + 3]!
      if (alpha < minInteriorAlpha) minInteriorAlpha = alpha
      // Premultiply over mid-grey if alpha < 255 so any transparent seam
      // registers as a real visible error.
      let maxDiff = 0
      for (let channel = 0; channel < 3; channel += 1) {
        const diff = Math.abs(candidate[cOff + channel]! - upstream[glOff + channel]!)
        totalError += diff
        if (diff > maxDiff) maxDiff = diff
      }
      if (maxDiff > 32 || alpha < 240) mismatches += 1
      samples += 1
    }
  }
  return {
    samples,
    mismatchRate: samples > 0 ? Number(((mismatches / samples) * 100).toFixed(2)) : 0,
    meanChannelError: samples > 0 ? Number((totalError / (samples * 3)).toFixed(2)) : 0,
    minInteriorAlpha,
  }
}

export function probePortableTexturePerspective(): PortableTexturePerspectiveResult[] {
  const source = createCheckerboardCanvas(8, 128)
  const texture = createCheckerboardTexture(source)
  const renderer = new WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true })
  renderer.setClearColor(0, 0)
  const results: PortableTexturePerspectiveResult[] = []

  try {
    for (const fixture of FIXTURES) {
      const { width, height } = fixture
      renderer.setSize(width, height)
      const gl = renderer.getContext()
      const upstream = new Uint8Array(width * height * 4)
      const target = Object.assign(document.createElement('canvas'), { width, height })
      const context = target.getContext('2d', { willReadFrequently: true })!

      const { camera, scene, exactLandmark, sharedEdge } = fixture.build(texture)
      renderer.render(scene, camera)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, upstream)

      const affineProjected = projectThreeScene(scene, camera, {
        width,
        height,
        textureProjection: 'affine',
      })
      if (affineProjected.diagnostics.length) {
        throw new Error(`affine diagnostics: ${JSON.stringify(affineProjected.diagnostics)}`)
      }
      renderCanvas2D(context, affineProjected.scene, { width, height, pixelRatio: 1 }, () => source)
      const affinePixels = context.getImageData(0, 0, width, height).data
      const affineStats = comparePixels(upstream, affinePixels, width, height)

      const boundedProjected = projectThreeScene(scene, camera, {
        width,
        height,
        textureProjection: 'bounded',
      })
      if (boundedProjected.diagnostics.length) {
        throw new Error(`bounded diagnostics: ${JSON.stringify(boundedProjected.diagnostics)}`)
      }
      renderCanvas2D(
        context,
        boundedProjected.scene,
        { width, height, pixelRatio: 1 },
        () => source,
      )
      const boundedPixels = context.getImageData(0, 0, width, height).data
      const boundedStats = comparePixels(upstream, boundedPixels, width, height)

      results.push({
        name: fixture.name,
        width,
        height,
        samples: boundedStats.samples,
        affineTriangles: emittedTriangleCount(affineProjected.scene),
        boundedTriangles: emittedTriangleCount(boundedProjected.scene),
        affineMismatchRate: affineStats.mismatchRate,
        boundedMismatchRate: boundedStats.mismatchRate,
        affineMeanChannelError: affineStats.meanChannelError,
        boundedMeanChannelError: boundedStats.meanChannelError,
        affineMaxLandmarkErrorPx: maxLandmarkErrorPx(affineProjected.scene, exactLandmark),
        boundedMaxLandmarkErrorPx: maxLandmarkErrorPx(boundedProjected.scene, exactLandmark),
        affineMinInteriorAlpha: affineStats.minInteriorAlpha,
        boundedMinInteriorAlpha: boundedStats.minInteriorAlpha,
        ...(sharedEdge === undefined
          ? {}
          : {
              sharedEdgeTjunctions: countSharedEdgeTjunctions(
                boundedProjected.scene,
                boundedProjected.objects,
                sharedEdge.left,
                sharedEdge.right,
                sharedEdge.seamX,
              ),
            }),
      })

      scene.traverse((object) => {
        if ((object as Mesh).isMesh) {
          ;(object as Mesh).geometry.dispose()
          const material = (object as Mesh).material
          if (!Array.isArray(material)) material.dispose()
        }
      })
    }
  } finally {
    texture.dispose()
    renderer.dispose()
  }

  return results
}

export function probePortableTexturePerspectiveTimings(): PortableTexturePerspectiveTiming[] {
  const source = createCheckerboardCanvas(8, 128)
  const texture = createCheckerboardTexture(source)
  const results: PortableTexturePerspectiveTiming[] = []
  try {
    for (const size of [256, 512]) {
      const target = Object.assign(document.createElement('canvas'), { width: size, height: size })
      const context = target.getContext('2d', { willReadFrequently: true })!
      for (const quads of [1, 25, 100]) {
        const scene = new Scene()
        const geometry = new PlaneGeometry(1.6, 2.8)
        const material = new MeshBasicMaterial({ map: texture, side: DoubleSide })
        const cols = Math.ceil(Math.sqrt(quads))
        for (let index = 0; index < quads; index += 1) {
          const mesh = new Mesh(geometry, material)
          const col = index % cols
          const row = Math.floor(index / cols)
          mesh.position.set((col - (cols - 1) / 2) * 0.45, -0.35 + row * 0.08, -2.5 - row * 0.25)
          mesh.rotation.x = (-70 * Math.PI) / 180
          scene.add(mesh)
        }
        const camera = new PerspectiveCamera(65, 1, 0.2, 50)
        for (const textureProjection of ['affine', 'bounded'] as const) {
          for (const workload of ['cached-scene-draw', 'animated-projection-and-draw'] as const) {
            camera.position.z = 0
            const cached = projectThreeScene(scene, camera, {
              width: size,
              height: size,
              textureProjection,
            })
            const emittedTriangles = emittedTriangleCount(cached.scene)
            const trials: number[] = []
            for (let trial = 0; trial < 4; trial += 1) {
              const started = performance.now()
              camera.position.z = trial * 0.02
              const projected =
                workload === 'cached-scene-draw'
                  ? cached
                  : projectThreeScene(scene, camera, {
                      width: size,
                      height: size,
                      textureProjection,
                    })
              renderCanvas2D(
                context,
                projected.scene,
                { width: size, height: size, pixelRatio: 1 },
                () => source,
              )
              context.getImageData(0, 0, size, size)
              if (trial > 0) trials.push(performance.now() - started)
            }
            trials.sort((a, b) => a - b)
            results.push({
              quads,
              size,
              workload,
              textureProjection,
              emittedTriangles,
              trials: 3,
              medianMs: Number(trials[1]!.toFixed(2)),
            })
          }
        }
        geometry.dispose()
        material.dispose()
      }
    }
  } finally {
    texture.dispose()
  }
  return results
}
