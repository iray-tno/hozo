import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  Texture,
} from 'three'
import { projectThreeScene } from '../src/project.ts'

const map = new Texture({ uri: '/checker.png' })
map.colorSpace = SRGBColorSpace

function countTriangles(scene) {
  let count = 0
  for (const node of scene) {
    if (node.kind !== 'triangle-mesh') continue
    count += node.props.indices ? node.props.indices.length / 3 : node.props.vertices.length / 3
  }
  return count
}

function benchmarkProjection(quads, size, textureProjection) {
  const scene = new Scene()
  const geometry = new PlaneGeometry(1.6, 2.8)
  const material = new MeshBasicMaterial({ map, side: DoubleSide })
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
  const trials = []
  let emittedTriangles = 0
  for (let trial = 0; trial < 6; trial += 1) {
    camera.position.z = trial * 0.02
    const started = performance.now()
    const projected = projectThreeScene(scene, camera, {
      width: size,
      height: size,
      textureProjection,
    })
    if (projected.diagnostics.length) throw new Error(JSON.stringify(projected.diagnostics))
    emittedTriangles = countTriangles(projected.scene)
    if (trial > 0) trials.push(performance.now() - started)
  }
  trials.sort((a, b) => a - b)
  geometry.dispose()
  material.dispose()
  return {
    quads,
    size,
    textureProjection,
    emittedTriangles,
    trials: 5,
    medianProjectionMs: Number(trials[2].toFixed(3)),
  }
}

console.log(
  JSON.stringify(
    {
      fullProjection: [256, 512].flatMap((size) =>
        [1, 25, 100].flatMap((quads) =>
          ['affine', 'bounded'].map((mode) => benchmarkProjection(quads, size, mode)),
        ),
      ),
    },
    null,
    2,
  ),
)
