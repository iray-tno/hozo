import { createNoiseTexture, createSoftTexture, solid } from '@hozo/example-three-common'
import * as THREE from 'three'
import { boxOf, standingFrom } from './floor.ts'
import { timberFaces } from './joint.ts'
import { TIMBERS } from './ring.ts'
import { momentAt, ROUND, stayOf } from './timeline.ts'
import { type Shot, shotOf, towards } from './view.ts'
import { after, OPEN, SHAPES, type Shape, through } from './ways.ts'
import { floorboards, wood } from './wood.ts'

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
const smooth = (part: number) => part * part * (3 - 2 * part)

/** How far the camera looks down, and how far it goes to either side. */
const PITCH = 0.44
const SWAY = 0.2
/** What is left free around the timbers. */
const MARGIN = 1.12

/** Hozo owns the renderer and the frames; this owns the scene and its resources. */
export function createKawaiScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x080806)
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 120)

  scene.add(new THREE.HemisphereLight(0xc4cde4, 0x4a3020, 0.7))
  const spot = new THREE.SpotLight(0xffe6c8, 560, 0, 0.5, 0.9, 2)
  spot.position.set(-4.5, 12, 3.5)
  spot.target.position.set(0, 0.8, 0)
  spot.castShadow = true
  spot.shadow.mapSize.set(2048, 2048)
  spot.shadow.bias = -0.0006
  spot.shadow.normalBias = 0.015
  spot.shadow.camera.near = 5
  spot.shadow.camera.far = 20
  scene.add(spot, spot.target)
  const fill = new THREE.DirectionalLight(0xffe0c0, 0.9)
  fill.position.set(5, 3, 8)
  const rim = new THREE.DirectionalLight(0xbfd0ff, 0.6)
  rim.position.set(6, 5, -7)
  scene.add(fill, rim)

  const soft = createSoftTexture()
  const noise = createNoiseTexture()
  const lamps = Array.from({ length: TIMBERS }, () => new THREE.Vector4())
  const light = { noise: { value: noise }, lamps: { value: lamps }, seam: { value: 0 } }

  const geometry = solid(timberFaces(), 0.02)
  const trees = new Float32Array(TIMBERS * 3).map((_, i) => ((i * 7.31) % 3) + i * 2.7)
  geometry.setAttribute('tree', new THREE.InstancedBufferAttribute(trees, 3))
  const materials = [false, true].flatMap((reflected) =>
    [false, true].map((cut) =>
      wood({ color: 0xffffff, roughness: cut ? 0.7 : 0.55 }, light, { cut, reflected }),
    ),
  )
  const timbers = new THREE.InstancedMesh(geometry, materials.slice(0, 2), TIMBERS)
  timbers.castShadow = true
  timbers.receiveShadow = true
  const reflection = new THREE.InstancedMesh(geometry, materials.slice(2), TIMBERS)
  reflection.receiveShadow = true
  for (const mesh of [timbers, reflection]) {
    mesh.frustumCulled = false
    mesh.raycast = () => {}
    scene.add(mesh)
  }
  const tone = new THREE.Color()
  for (let i = 0; i < TIMBERS; i++) {
    const shade = [1, 0.92, 0.97, 0.9][i % 4]
    if (i % 2) tone.set(0x8a5a38).multiplyScalar(shade)
    else tone.set(0xdcb583).multiplyScalar(shade)
    for (const mesh of [timbers, reflection]) mesh.setColorAt(i, tone)
  }

  // A press lands on this instead, which is not drawn: a finger may miss a timber, or
  // go through the ring.
  const ring = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  scene.add(ring)

  const boards = floorboards({ color: 0x2a211a, roughness: 0.75, opacity: 0.8 }, light, {
    from: 4,
    to: 11,
  })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), boards)
  ground.receiveShadow = true
  ground.raycast = () => {}
  scene.add(ground)

  const sparks = new THREE.BufferGeometry()
  sparks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TIMBERS * 3), 3))
  sparks.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TIMBERS * 3), 3))
  const flares = new THREE.Points(
    sparks,
    new THREE.PointsMaterial({
      map: soft,
      size: 2.6,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  flares.frustumCulled = false
  flares.raycast = () => {}
  scene.add(flares)

  const ways = Object.fromEntries(SHAPES.map((shape) => [shape, standingFrom(shape)])) as Record<
    Shape,
    ReturnType<typeof standingFrom>
  >
  const shotsOf = {} as Record<Shape, { closed: Shot; opened: (along: number) => Shot }>
  const matrix = new THREE.Matrix4()
  const one = new THREE.Vector3(1, 1, 1)

  let clock = 0
  let time = 0
  let target: { shape: Shape; way: 1 | -1 } | undefined
  let pace = 1
  let keep = false
  let kept = 0
  let ember = 0

  let turned = 0.6
  let aspect = 2.4

  function measure() {
    const high = Math.tan((camera.fov * Math.PI) / 360)
    const view = { yaw: turned, sway: SWAY, pitch: PITCH, wide: high * aspect, high }
    const shot = (shape: Shape, along: number, open: number) =>
      shotOf(ways[shape](along, open).poses, view)
    for (const shape of SHAPES) {
      const on = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
      const shots = on.map((along) => shot(shape, along, 1))
      const [x, y, z] = [0, 1, 2].map((i) =>
        through(shots.map(({ target }) => target.getComponent(i))),
      )
      const distance = through(shots.map((each) => each.distance))
      shotsOf[shape] = {
        closed: shot(shape, 0, 0),
        opened: (along) => ({
          target: new THREE.Vector3(x(along), y(along), z(along)),
          distance: distance(along),
        }),
      }
    }
  }

  function pose() {
    const moment = momentAt(clock)
    const { shape, along } = moment
    const open = kept + (1 - kept) * moment.open
    const { poses, lights } = ways[shape](along, open)
    poses.forEach(({ position, quaternion }, i) => {
      matrix.compose(position, quaternion, one)
      timbers.setMatrixAt(i, matrix)
      reflection.setMatrixAt(i, matrix)
    })
    const position = sparks.getAttribute('position')
    const colour = sparks.getAttribute('color')
    lights.forEach(({ position: at, gap }, i) => {
      const strength = smooth(Math.min(1, Math.max(0, gap / OPEN)))
      lamps[i].set(at.x, at.y, at.z, strength)
      position.setXYZ(i, at.x, at.y, at.z)
      colour.setXYZ(i, strength * 0.6, strength * 0.25, strength * 0.07)
    })
    for (const changed of [timbers.instanceMatrix, reflection.instanceMatrix, position, colour])
      changed.needsUpdate = true
    light.seam.value = ember * (1 - kept)
    const box = boxOf(poses).expandByScalar(0.3)
    box.getCenter(ring.position)
    box.getSize(ring.scale)

    // The camera comes nearer when the ring has closed, and gives it room to change.
    const [from, to] = [shotsOf[shape].closed, shotsOf[after(shape)].closed]
    const opened = shotsOf[shape].opened(along)
    const on = smooth(along)
    const target = from.target.clone().lerp(to.target, on).lerp(opened.target, open)
    const distance = mix(mix(from.distance, to.distance, on), opened.distance, open) * MARGIN
    const swing = (time * Math.PI * 2) / 28
    camera.position
      .copy(towards(turned + Math.sin(swing) * SWAY, PITCH + Math.sin(swing * 1.3) * 0.03))
      .multiplyScalar(distance)
      .add(target)
    camera.lookAt(target)
  }

  function advance(seconds: number) {
    const want = keep ? 1 : 0
    const before = kept
    kept = mix(want, kept, Math.exp(-seconds * 3.5))
    if (Math.abs(kept - want) < 0.002) kept = want
    let moving = kept !== before
    if (target) {
      const [from, to] = stayOf(target.shape)
      const end = target.way > 0 ? from : to
      const left = ((end - clock) * target.way + ROUND) % ROUND
      const wanted = Math.max(1, left / 1.2)
      pace = mix(wanted, pace, Math.exp(-seconds * 6))
      const move = Math.min(left, seconds * pace)
      clock = (clock + move * target.way + ROUND) % ROUND
      moving = true
      if (left - move < 1e-6) {
        clock = from
        target = undefined
      }
    } else pace = 1
    ember = mix(momentAt(clock).ember, ember, Math.exp(-seconds * 14))
    pose()
    return moving
  }

  function shapeNow(): Shape {
    if (target) return target.shape
    const { shape, along } = momentAt(clock)
    return along > 0.5 ? after(shape) : shape
  }

  measure()
  pose()

  return {
    scene,
    camera,
    timbers,
    /** The one thing here a press can land on. */
    ring,
    /** The shape it is, or the one it is becoming. */
    get shape() {
      return shapeNow()
    },
    get open() {
      return keep
    },
    fit(width: number, height: number) {
      aspect = width / height
      // The narrower the view, the more it looks along the frame.
      turned = mix(0.95, 0.6, Math.max(0, Math.min(1, (aspect - 0.9) / 1.2)))
      measure()
      pose()
    },
    /** Change into a shape, whichever way round is shorter. */
    go(shape: Shape) {
      const [from, to] = stayOf(shape)
      if (clock >= from && clock <= to) {
        target = undefined
        return
      }
      const now = stayOf(momentAt(clock).shape)
      const staying = clock <= now[1]
      const ahead = (from - (staying ? now[1] : clock) + ROUND) % ROUND
      const behind = ((staying ? now[0] : clock) - to + ROUND) % ROUND
      const way = ahead <= behind ? 1 : -1
      if (staying) clock = way > 0 ? now[1] : now[0]
      target = { shape, way }
    },
    show(shape = shapeNow()) {
      target = undefined
      clock = stayOf(shape)[0]
      kept = keep ? 1 : 0
      ember = 0
      pose()
    },
    /** Leave the joints open from now on, or let them close. */
    keepOpen(on: boolean) {
      keep = on
    },
    advance,
    /** Go on by itself, from shape to shape. */
    play(seconds: number) {
      time += seconds
      target = undefined
      clock = (clock + seconds) % ROUND
      advance(seconds)
    },
    dispose() {
      timbers.dispose()
      reflection.dispose()
      geometry.dispose()
      ground.geometry.dispose()
      ring.geometry.dispose()
      sparks.dispose()
      spot.shadow.dispose()
      for (const { material } of [ring, flares]) material.dispose()
      for (const material of [...materials, boards]) material.dispose()
      for (const texture of [noise, soft]) texture.dispose()
    },
  }
}
