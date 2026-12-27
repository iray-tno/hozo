import assert from 'node:assert/strict'
import test from 'node:test'
import {
  type BufferGeometry,
  DataTexture,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Raycaster,
  ShaderLib,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three'
import { createLattice, KUMIKO_PATTERNS, LEAVES_PER_CELL, TO_SIDE } from './lattice.ts'
import { createKumikoScene } from './scene.ts'
import { createKumikoTextures } from './textures.ts'
import { backlitWood } from './timber.ts'

type Study = ReturnType<typeof createKumikoScene>
const FRAME = 1 / 60
const { cells } = createLattice(11, 3)

function play(study: Study, seconds: number, watch = () => {}) {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    study.play(FRAME)
    watch()
  }
}

/** Where each piece of a mesh starts and ends on the panel. */
function pieces(mesh: InstancedMesh, start: number, end: number) {
  const matrix = new Matrix4()
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix)
    return [start, end].map((x) => new Vector3(x, 0, 0).applyMatrix4(matrix))
  })
}
const leavesOf = (study: Study) => pieces(study.leaves, 0, 1)
const isOut = ([a, b]: Vector3[]) => a.distanceTo(b) > 1e-6

test('the textures are deterministic DOM-free opaque RGBA images', () => {
  assert.equal(typeof globalThis.document, 'undefined')
  const first = createKumikoTextures()
  const second = createKumikoTextures()
  for (const key of ['grainTexture', 'paperTexture', 'haloTexture'] as const) {
    const texture = first[key]
    assert.ok(texture instanceof DataTexture)
    assert.equal(texture.colorSpace, SRGBColorSpace)
    assert.equal(texture.image.data.length, texture.image.width * texture.image.height * 4)
    assert.deepEqual(texture.image.data, second[key].image.data)
    assert.ok(texture.image.data.every((value, index) => index % 4 !== 3 || value === 255))
  }
})

test('the strips come in from out of view, and the leaves only once they are in', () => {
  const study = createKumikoScene()
  study.fit(1150, 480)
  const before = pieces(study.strips, -0.5, 0.5)
  let first = 0
  let seconds = 0
  play(study, 8, () => {
    seconds += FRAME
    if (!first && leavesOf(study).some(isOut)) first = seconds
  })
  const after = pieces(study.strips, -0.5, 0.5)
  before.forEach((ends, i) => {
    assert.ok(ends[0].distanceTo(after[i][0]) > 10, `strip ${i} was already in place`)
  })
  createLattice(11, 3).strips.forEach((strip, i) => {
    const middle = after[i][0].clone().add(after[i][1]).multiplyScalar(0.5)
    assert.ok(middle.distanceTo(new Vector3(strip.x, strip.y, 0)) < 1e-5)
    assert.ok(Math.abs(after[i][0].distanceTo(after[i][1]) - strip.length) < 1e-5)
  })
  assert.ok(first > 1.8 && first < 2.6, `the first leaf came out at ${first}s`)
  assert.ok(leavesOf(study).every(isOut), 'and by now every leaf is out')
})

test('one pattern follows another by itself, and stops where it is when not played', () => {
  const study = createKumikoScene()
  const seen: string[] = []
  play(study, 30, () => {
    if (seen.at(-1) !== study.pattern) seen.push(study.pattern)
  })
  assert.deepEqual(seen.slice(0, 4), ['asanoha', 'goma', 'kikko', 'asanoha'])
  // Without the tour, what is on its way arrives, and then nothing moves.
  let steps = 0
  while (study.advance(FRAME)) steps += 1
  assert.ok(steps * FRAME < 8)
  const still = leavesOf(study)
  assert.equal(study.advance(FRAME), false)
  assert.deepEqual(leavesOf(study), still)
})

test('a pattern sent from a point changes the leaves nearest to it first', () => {
  const study = createKumikoScene()
  study.fit(1150, 480)
  study.show('asanoha')
  const rest = leavesOf(study)
  const at = new Vector3(4, 1, 0)
  study.send('kikko', study.paper.parent?.localToWorld(at.clone()))
  assert.equal(study.pattern, 'kikko')
  let moved: number[] = []
  while (moved.length === 0) {
    study.advance(FRAME)
    const now = leavesOf(study)
    moved = cells.flatMap((_, i) =>
      now[i * LEAVES_PER_CELL][1].distanceTo(rest[i * LEAVES_PER_CELL][1]) > 1e-6 ? [i] : [],
    )
  }
  const far = Math.max(...moved.map((i) => Math.hypot(cells[i].x - at.x, cells[i].y - at.y)))
  const near = Math.min(...cells.map((cell) => Math.hypot(cell.x - at.x, cell.y - at.y)))
  assert.ok(far < near + 0.6, `a cell ${far} away moved before one ${near} away`)
})

test('a turning leaf keeps to its triangle, and never jumps when a wave is cut short', () => {
  const study = createKumikoScene()
  study.show('asanoha')
  let before = leavesOf(study)
  let frame = 0
  play(study, 20, () => {
    // Send one before the last has crossed, from wherever, again and again.
    if (++frame % 47 === 0) {
      const from = new Vector3(Math.sin(frame) * 5, Math.cos(frame * 1.7) * 2, 0)
      study.send(KUMIKO_PATTERNS[(frame * 7) % 3], from)
    }
    const now = leavesOf(study)
    cells.forEach((cell, i) => {
      const own = [0, 1, 2].map((k) => i * LEAVES_PER_CELL + k)
      for (const at of own) {
        // The three can take each other's places, so any of them will do.
        const jump = Math.min(
          ...own.map((was) => Math.max(...now[at].map((end, n) => end.distanceTo(before[was][n])))),
        )
        assert.ok(jump < 0.1, `a leaf jumped ${jump} in a frame`)
        for (const { x, y } of now[at]) {
          for (let side = 0; side < 3; side++) {
            const out = cell.corner + Math.PI / 3 + (side * 2 * Math.PI) / 3
            const reach = (x - cell.x) * Math.cos(out) + (y - cell.y) * Math.sin(out)
            // Half the width of a strip lies on this side of its line.
            assert.ok(reach < TO_SIDE + 0.045, `a leaf went ${reach - TO_SIDE} through a strip`)
          }
        }
      }
    })
    before = now
  })
})

test('a wide view holds the whole panel through its sway, and a narrow one passes along it', () => {
  const bounds = (width: number, height: number) => {
    const study = createKumikoScene()
    study.show('asanoha')
    study.fit(width, height)
    study.camera.aspect = width / height
    study.camera.updateProjectionMatrix()
    study.camera.updateMatrixWorld(true)
    const frame = new Set<BufferGeometry>()
    study.scene.traverse((object) => {
      if (object instanceof InstancedMesh && ![study.strips, study.leaves].includes(object)) {
        frame.add(object.geometry)
      }
    })
    const result = { up: 0, left: { least: Infinity, most: -Infinity } }
    play(study, 60, () => {
      study.scene.updateMatrixWorld(true)
      let left = Infinity
      study.scene.traverse((object) => {
        if (!(object instanceof InstancedMesh) || !frame.has(object.geometry)) return
        const matrix = new Matrix4()
        object.geometry.computeBoundingBox()
        const { min, max } = object.geometry.boundingBox ?? {
          min: new Vector3(),
          max: new Vector3(),
        }
        for (let i = 0; i < object.count; i++) {
          object.getMatrixAt(i, matrix)
          matrix.premultiply(object.matrixWorld)
          for (const x of [min.x, max.x]) {
            for (const z of [min.z, max.z]) {
              const point = new Vector3(x, min.y, z).applyMatrix4(matrix).project(study.camera)
              result.up = Math.max(result.up, Math.abs(point.y))
              left = Math.min(left, point.x)
            }
          }
        }
      })
      result.left.least = Math.min(result.left.least, left)
      result.left.most = Math.max(result.left.most, left)
    })
    return result
  }
  const wide = bounds(1150, 480)
  assert.ok(wide.up < 1, `the frame reaches ${wide.up} up`)
  assert.ok(wide.left.least > -1, `the frame reaches ${wide.left.least} to the left`)
  const narrow = bounds(330, 360)
  assert.ok(narrow.up < 1, `the frame reaches ${narrow.up} up`)
  assert.ok(narrow.left.least < -1.5, 'most of the panel does not fit')
  assert.ok(narrow.left.most > -1, 'but its end comes into view')
})

test('a press lands on the paper, whatever is passing in front of it', () => {
  const study = createKumikoScene()
  study.fit(1150, 480)
  const raycaster = new Raycaster()
  const hits = (x: number, y: number) => {
    study.scene.updateMatrixWorld(true)
    study.camera.updateMatrixWorld(true)
    raycaster.setFromCamera(new Vector2(x, y), study.camera)
    const found = raycaster.intersectObjects(study.scene.children, true)
    return found.map(({ object }) => (object === study.paper ? 'paper' : 'something else'))
  }
  play(study, 12, () => assert.deepEqual(hits(0.1, 0.2), ['paper']))
  assert.deepEqual(hits(0.99, 0.99), [], 'and beside the panel there is nothing to press')
})

test('the light from the paper still finds its place in the shader of Three.js', () => {
  // `onBeforeCompile` edits shader text. A chunk renamed by a new release would
  // not fail: it would leave every piece unlit from behind, with nothing said.
  const { grainTexture } = createKumikoTextures()
  const material = backlitWood(
    { map: grainTexture },
    { field: grainTexture, width: 1, height: 1, z: 0, strength: 1 },
  )
  const { uniforms, vertexShader, fragmentShader } = ShaderLib.standard
  const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader }
  material.onBeforeCompile(shader as never, undefined as never)
  assert.match(shader.vertexShader, /varying float vTurnedAway;/)
  assert.match(shader.vertexShader, /vTurnedAway = /)
  assert.match(shader.fragmentShader, /uniform sampler2D backlight;/)
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= diffuseColor\.rgb \* seen/)
  // It reads names that the chunks around it declare.
  for (const chunk of ['#include <beginnormal_vertex>', '#include <begin_vertex>']) {
    assert.ok(shader.vertexShader.indexOf(chunk) < shader.vertexShader.indexOf('vTurnedAway = '))
    assert.ok(shader.vertexShader.includes(chunk))
  }
})

test('disposing releases every geometry, material, instance buffer and texture', () => {
  const study = createKumikoScene()
  const resources = new Set<BufferGeometry | Material | InstancedMesh | DataTexture>()
  study.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    resources.add(object.geometry)
    resources.add(object.material)
    if (object instanceof InstancedMesh) resources.add(object)
    for (const map of ['map', 'lightMap']) {
      if (object.material[map] instanceof DataTexture) resources.add(object.material[map])
    }
  })
  const textures = [...resources].filter((resource) => resource instanceof DataTexture)
  assert.equal(textures.length, 4, 'grain, paper, halo and the light over the paper')
  let disposed = 0
  for (const resource of resources) {
    resource.addEventListener('dispose' as never, (() => disposed++) as never)
  }
  study.dispose()
  assert.equal(disposed, resources.size)
})
