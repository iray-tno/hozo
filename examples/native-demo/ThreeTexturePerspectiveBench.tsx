import type { CanvasScene } from '@hozo/canvas'
import { Text, View } from '@hozo/core'
import { projectThreeScene } from '@hozo/three'
import {
  AlphaType,
  BlendMode,
  ColorType,
  FilterMode,
  MipmapMode,
  type SkImage,
  Skia,
  TileMode,
  VertexMode,
} from '@shopify/react-native-skia'
import { useEffect, useState } from 'react'
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three'

const LIGHT = [248, 250, 252] as const // #f8fafc
const DARK = [15, 23, 42] as const // #0f172a
const CELLS = 8
const TEX_SIZE = 128

function createCheckerboardImage(): SkImage {
  const bytes = new Uint8Array(TEX_SIZE * TEX_SIZE * 4)
  const step = TEX_SIZE / CELLS
  for (let y = 0; y < TEX_SIZE; y += 1) {
    const row = Math.floor(y / step)
    for (let x = 0; x < TEX_SIZE; x += 1) {
      const col = Math.floor(x / step)
      const rgb = (row + col) % 2 === 0 ? LIGHT : DARK
      const offset = (y * TEX_SIZE + x) * 4
      bytes[offset] = rgb[0]
      bytes[offset + 1] = rgb[1]
      bytes[offset + 2] = rgb[2]
      bytes[offset + 3] = 255
    }
  }
  const image = Skia.Image.MakeImage(
    {
      width: TEX_SIZE,
      height: TEX_SIZE,
      alphaType: AlphaType.Premul,
      colorType: ColorType.RGBA_8888,
    },
    Skia.Data.fromBytes(bytes),
    TEX_SIZE * 4,
  )
  if (!image) throw new Error('Skia.Image.MakeImage returned null')
  return image
}

function createPortableTexture(): Texture {
  const texture = new Texture({ uri: '/checkerboard.png' } as unknown as HTMLImageElement)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  texture.minFilter = NearestFilter
  texture.generateMipmaps = false
  return texture
}

function emittedTriangleCount(scene: CanvasScene): number {
  let count = 0
  for (const node of scene) {
    if (node.kind !== 'triangle-mesh') continue
    count += node.props.indices
      ? Math.floor(node.props.indices.length / 3)
      : Math.floor(node.props.vertices.length / 3)
  }
  return count
}

function drawSceneToSkia(
  scene: CanvasScene,
  image: SkImage,
  width: number,
  height: number,
): Uint8Array {
  const surface = Skia.Surface.MakeOffscreen(width, height)
  if (!surface) throw new Error(`Skia.Surface.MakeOffscreen(${width}, ${height}) returned null`)
  const canvas = surface.getCanvas()
  canvas.clear(Skia.Color('rgba(0, 0, 0, 0)'))
  const shader = image.makeShaderOptions(
    TileMode.Clamp,
    TileMode.Clamp,
    FilterMode.Nearest,
    MipmapMode.None,
  )
  const paint = Skia.Paint()
  paint.setShader(shader)

  for (const node of scene) {
    if (node.kind !== 'triangle-mesh' || !node.props.texture) continue
    const positions = node.props.vertices.map((p) => Skia.Point(p.x, p.y))
    const texCoords = node.props.texture.coordinates.map((c) =>
      Skia.Point(c.x * TEX_SIZE, c.y * TEX_SIZE),
    )
    const indices = node.props.indices ? [...node.props.indices] : undefined
    const verts = Skia.MakeVertices(VertexMode.Triangles, positions, texCoords, undefined, indices)
    canvas.drawVertices(verts, BlendMode.SrcOver, paint)
    verts.dispose()
  }

  surface.flush()
  const snapshot = surface.makeImageSnapshot()
  const pixels = snapshot.readPixels(0, 0, {
    width,
    height,
    alphaType: AlphaType.Premul,
    colorType: ColorType.RGBA_8888,
  })
  snapshot.dispose()
  paint.dispose()
  shader.dispose()
  surface.dispose()
  if (!(pixels instanceof Uint8Array)) throw new Error('Skia readPixels did not return Uint8Array')
  return pixels
}

interface QuadDescriptor {
  mesh: Mesh
  width: number
  height: number
}

/**
 * Exact analytical perspective-projected checkerboard reference (identical to
 * unlit nearest-neighbor WebGLRenderer sampling on planar quads).
 */
function renderAnalyticalReference(
  quads: readonly QuadDescriptor[],
  camera: PerspectiveCamera,
  width: number,
  height: number,
): Uint8Array {
  const out = new Uint8Array(width * height * 4)
  const invProj = camera.projectionMatrixInverse.clone()
  const camWorld = camera.matrixWorld.clone()
  const camPos = new Vector3().setFromMatrixPosition(camWorld)
  const prepared = quads.map((q) => ({
    invWorld: q.mesh.matrixWorld.clone().invert(),
    halfW: q.width * 0.5,
    halfH: q.height * 0.5,
  }))
  const rayTarget = new Vector3()
  const rayDir = new Vector3()
  const localOrigin = new Vector3()
  const localTarget = new Vector3()
  const localDir = new Vector3()
  const hitWorld = new Vector3()
  const hitView = new Vector3()
  const viewMatrix = camera.matrixWorldInverse

  for (let y = 0; y < height; y += 1) {
    const ndcY = 1 - ((y + 0.5) / height) * 2
    for (let x = 0; x < width; x += 1) {
      const ndcX = ((x + 0.5) / width) * 2 - 1
      rayTarget.set(ndcX, ndcY, -1).applyMatrix4(invProj).applyMatrix4(camWorld)
      rayDir.copy(rayTarget).sub(camPos)
      let bestDepth = Number.POSITIVE_INFINITY
      let bestRgb: readonly [number, number, number] | undefined

      for (const q of prepared) {
        localOrigin.copy(camPos).applyMatrix4(q.invWorld)
        localTarget.copy(camPos).add(rayDir).applyMatrix4(q.invWorld)
        localDir.copy(localTarget).sub(localOrigin)
        if (Math.abs(localDir.z) < 1e-9) continue
        const t = -localOrigin.z / localDir.z
        if (t <= 0) continue
        const lx = localOrigin.x + localDir.x * t
        const ly = localOrigin.y + localDir.y * t
        if (lx < -q.halfW || lx > q.halfW || ly < -q.halfH || ly > q.halfH) continue
        hitWorld.copy(camPos).addScaledVector(rayDir, t)
        hitView.copy(hitWorld).applyMatrix4(viewMatrix)
        const depth = -hitView.z
        if (depth < camera.near || depth > camera.far || depth >= bestDepth) continue
        bestDepth = depth
        const u = (lx + q.halfW) / (2 * q.halfW)
        // Three flipY=true maps v=1 to top (row 0) of the canvas texture.
        const vTop = 1 - (ly + q.halfH) / (2 * q.halfH)
        const col = Math.min(CELLS - 1, Math.max(0, Math.floor(u * CELLS)))
        const row = Math.min(CELLS - 1, Math.max(0, Math.floor(vTop * CELLS)))
        bestRgb = (row + col) % 2 === 0 ? LIGHT : DARK
      }
      if (bestRgb) {
        const offset = (y * width + x) * 4
        out[offset] = bestRgb[0]
        out[offset + 1] = bestRgb[1]
        out[offset + 2] = bestRgb[2]
        out[offset + 3] = 255
      }
    }
  }
  return out
}

function comparePixels(
  reference: Uint8Array,
  candidate: Uint8Array,
  width: number,
  height: number,
) {
  let samples = 0
  let mismatches = 0
  let totalError = 0
  let minInteriorAlpha = 255
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const off = (y * width + x) * 4
      if (
        reference[off + 3] !== 255 ||
        reference[((y - 1) * width + x) * 4 + 3] !== 255 ||
        reference[((y + 1) * width + x) * 4 + 3] !== 255 ||
        reference[(y * width + x - 1) * 4 + 3] !== 255 ||
        reference[(y * width + x + 1) * 4 + 3] !== 255
      ) {
        continue
      }
      const alpha = candidate[off + 3]!
      if (alpha < minInteriorAlpha) minInteriorAlpha = alpha
      let maxDiff = 0
      for (let channel = 0; channel < 3; channel += 1) {
        const diff = Math.abs(candidate[off + channel]! - reference[off + channel]!)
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

function maxLandmarkErrorPx(
  scene: CanvasScene,
  mesh: Mesh,
  planeWidth: number,
  planeHeight: number,
  camera: PerspectiveCamera,
  width: number,
  height: number,
): number {
  const samples = [0.25, 0.5, 0.75]
  let maxErr = 0
  for (const v of samples) {
    for (const u of samples) {
      const pos = mesh.localToWorld(new Vector3((u - 0.5) * planeWidth, (v - 0.5) * planeHeight, 0))
      pos.project(camera)
      if (pos.z < -1 || pos.z > 1) continue
      const exactX = ((pos.x + 1) * width) / 2
      const exactY = ((1 - pos.y) * height) / 2
      const targetU = u
      const targetV = 1 - v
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
          best = Math.min(best, Math.hypot(px - exactX, py - exactY))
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
  left: Mesh,
  right: Mesh,
  seamX: number,
): number {
  const collect = (target: Mesh) => {
    const ys = new Set<string>()
    for (let index = 0; index < scene.length; index += 1) {
      if (objects[index] !== target) continue
      const node = scene[index]
      if (node?.kind !== 'triangle-mesh') continue
      for (const vertex of node.props.vertices) {
        if (Math.abs(vertex.x - seamX) < 1e-3) ys.add(vertex.y.toFixed(4))
      }
    }
    return ys
  }
  const a = collect(left)
  const b = collect(right)
  let mismatches = 0
  for (const y of a) if (!b.has(y)) mismatches += 1
  for (const y of b) if (!a.has(y)) mismatches += 1
  return mismatches
}

export function ThreeTexturePerspectiveBench() {
  const [status, setStatus] = useState('running')

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const image = createCheckerboardImage()
        const texture = createPortableTexture()
        const width = 256
        const height = 256

        const fixtures: Array<{
          name: string
          build: () => {
            camera: PerspectiveCamera
            scene: Scene
            quads: QuadDescriptor[]
            landmarkQuad: QuadDescriptor
            sharedEdge?: { left: Mesh; right: Mesh; seamX: number }
          }
        }> = [
          {
            name: 'front-facing-control',
            build: () => {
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
              const quad = { mesh, width: 2, height: 2 }
              return { camera, scene, quads: [quad], landmarkQuad: quad }
            },
          },
          {
            name: 'oblique-quad',
            build: () => {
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
              const quad = { mesh, width: 2.4, height: 2.4 }
              return { camera, scene, quads: [quad], landmarkQuad: quad }
            },
          },
          {
            name: 'receding-checkerboard',
            build: () => {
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
              const quad = { mesh, width: 3, height: 5 }
              return { camera, scene, quads: [quad], landmarkQuad: quad }
            },
          },
          {
            name: 'shared-edge',
            build: () => {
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
              const leftQuad = { mesh: left, width: 1.5, height: 4 }
              const rightQuad = { mesh: right, width: 1.5, height: 4 }
              return {
                camera,
                scene,
                quads: [leftQuad, rightQuad],
                landmarkQuad: leftQuad,
                sharedEdge: { left, right, seamX: 128 },
              }
            },
          },
          {
            name: 'near-plane-clipping',
            build: () => {
              const scene = new Scene()
              const mesh = new Mesh(
                new PlaneGeometry(3, 5),
                new MeshBasicMaterial({ map: texture, side: DoubleSide }),
              )
              mesh.position.set(0, -0.55, -2.0)
              mesh.rotation.x = (-75 * Math.PI) / 180
              scene.add(mesh)
              const camera = new PerspectiveCamera(65, 1, 0.8, 50)
              scene.updateMatrixWorld(true)
              camera.updateMatrixWorld(true)
              const quad = { mesh, width: 3, height: 5 }
              return { camera, scene, quads: [quad], landmarkQuad: quad }
            },
          },
        ]

        for (const fixture of fixtures) {
          const { camera, scene, quads, landmarkQuad, sharedEdge } = fixture.build()
          const reference = renderAnalyticalReference(quads, camera, width, height)

          const affineProjected = projectThreeScene(scene, camera, {
            width,
            height,
            textureProjection: 'affine',
          })
          const affinePixels = drawSceneToSkia(affineProjected.scene, image, width, height)
          const affineStats = comparePixels(reference, affinePixels, width, height)

          const boundedProjected = projectThreeScene(scene, camera, {
            width,
            height,
            textureProjection: 'bounded',
          })
          const boundedPixels = drawSceneToSkia(boundedProjected.scene, image, width, height)
          const boundedStats = comparePixels(reference, boundedPixels, width, height)

          const row = {
            name: fixture.name,
            size: `${width}x${height}`,
            samples: boundedStats.samples,
            affineTriangles: emittedTriangleCount(affineProjected.scene),
            boundedTriangles: emittedTriangleCount(boundedProjected.scene),
            affineMismatchRate: affineStats.mismatchRate,
            boundedMismatchRate: boundedStats.mismatchRate,
            affineMeanChannelError: affineStats.meanChannelError,
            boundedMeanChannelError: boundedStats.meanChannelError,
            affineMaxLandmarkErrorPx: maxLandmarkErrorPx(
              affineProjected.scene,
              landmarkQuad.mesh,
              landmarkQuad.width,
              landmarkQuad.height,
              camera,
              width,
              height,
            ),
            boundedMaxLandmarkErrorPx: maxLandmarkErrorPx(
              boundedProjected.scene,
              landmarkQuad.mesh,
              landmarkQuad.width,
              landmarkQuad.height,
              camera,
              width,
              height,
            ),
            affineMinInteriorAlpha: affineStats.minInteriorAlpha,
            boundedMinInteriorAlpha: boundedStats.minInteriorAlpha,
            ...(sharedEdge
              ? {
                  sharedEdgeTjunctions: countSharedEdgeTjunctions(
                    boundedProjected.scene,
                    boundedProjected.objects,
                    sharedEdge.left,
                    sharedEdge.right,
                    sharedEdge.seamX,
                  ),
                }
              : {}),
          }
          console.info(`[hozo-three-textures] fixture ${JSON.stringify(row)}`)
        }

        for (const size of [256, 512]) {
          for (const quads of [1, 25, 100]) {
            const scene = new Scene()
            const geometry = new PlaneGeometry(1.6, 2.8)
            const material = new MeshBasicMaterial({ map: texture, side: DoubleSide })
            const cols = Math.ceil(Math.sqrt(quads))
            for (let index = 0; index < quads; index += 1) {
              const mesh = new Mesh(geometry, material)
              const col = index % cols
              const row = Math.floor(index / cols)
              mesh.position.set(
                (col - (cols - 1) / 2) * 0.45,
                -0.35 + row * 0.08,
                -2.5 - row * 0.25,
              )
              mesh.rotation.x = (-70 * Math.PI) / 180
              scene.add(mesh)
            }
            const camera = new PerspectiveCamera(65, 1, 0.2, 50)
            for (const textureProjection of ['affine', 'bounded'] as const) {
              for (const workload of [
                'cached-scene-draw',
                'animated-projection-and-draw',
              ] as const) {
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
                  drawSceneToSkia(projected.scene, image, size, size)
                  if (trial > 0) trials.push(performance.now() - started)
                }
                trials.sort((a, b) => a - b)
                console.info(
                  `[hozo-three-textures] timing ${JSON.stringify({
                    quads,
                    size,
                    workload,
                    textureProjection,
                    emittedTriangles,
                    trials: 3,
                    medianMs: Number(trials[1]!.toFixed(2)),
                  })}`,
                )
              }
            }
            geometry.dispose()
            material.dispose()
          }
        }

        image.dispose()
        console.info('[hozo-three-textures] done')
        setStatus('done')
      } catch (error: unknown) {
        const message = error instanceof Error ? (error.stack ?? error.message) : String(error)
        console.error(`[hozo-three-textures] error ${message}`)
        setStatus(`error: ${message}`)
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [])

  return (
    <View className="flex-1 bg-slate-50 p-6">
      <Text className="text-lg font-bold">Three portable textures (Native Skia)</Text>
      <Text testID="three-textures-status">{status}</Text>
    </View>
  )
}
