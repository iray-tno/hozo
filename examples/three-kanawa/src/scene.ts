import { createNoiseTexture, createSoftTexture, solid } from '@hozo/example-three-common'
import * as THREE from 'three'
import { createDust } from './dust.ts'
import { keyFaces, PITCH, timberFaces } from './joint.ts'
import {
  type KanawaStep,
  keyOut,
  lightInside,
  movedOn,
  type Placement,
  placeTimber,
  ROUND,
  restOf,
  seenThrough,
  sinceBlow,
  stepAt,
  upClose,
} from './timeline.ts'
import { wood } from './wood.ts'

/** Two timbers in the joint, the next one on its way, and one of slack. */
const TIMBERS = 4

function mix(from: number, to: number, amount: number) {
  return from + (to - from) * amount
}

/** Hozo owns the renderer and the frames; this owns the scene and its resources. */
export function createKanawaScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x080806)
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 80)

  // One lamp over the joint, so that the beam comes out of the dark and goes back
  // into it, and the light between the timbers is not lost in daylight.
  scene.add(new THREE.HemisphereLight(0xc4cde4, 0x5c3a20, 0.75))
  const spot = new THREE.SpotLight(0xffe6c8, 190, 0, 0.42, 1, 2)
  spot.position.set(-2.4, 8, -1.2)
  spot.target.position.set(0.1, 0, 0)
  spot.castShadow = true
  spot.shadow.mapSize.set(2048, 2048)
  spot.shadow.bias = -0.0006
  spot.shadow.normalBias = 0.012
  spot.shadow.camera.near = 3
  spot.shadow.camera.far = 14
  scene.add(spot, spot.target)
  const fill = new THREE.DirectionalLight(0xffe4c4, 0.75)
  fill.position.set(-4, 1.5, 6)
  scene.add(fill)

  const soft = createSoftTexture()
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(17, 9),
    new THREE.MeshBasicMaterial({
      map: soft,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      dithering: true,
    }),
  )
  haze.position.set(0, -1.4, -5)
  haze.raycast = () => {}
  scene.add(haze)
  const dust = createDust(soft)
  scene.add(dust.points)

  const noise = createNoiseTexture()
  const light = {
    noise: { value: noise },
    joint: { value: 0 },
    glow: { value: 0 },
    glass: { value: 0 },
  }
  const skin = wood({ color: 0xd9b485, roughness: 0.62, transparent: true }, light, {
    rings: 7,
    cut: false,
  })
  const fresh = wood({ color: 0xf0d3a4, roughness: 0.7 }, light, { rings: 7, cut: true })
  const oak = wood({ color: 0x8d5733, roughness: 0.42 }, light, { rings: 30, cut: false })

  const timberGeometry = solid(timberFaces(), 0.02)
  const keyGeometry = solid(keyFaces(), 0.012)
  const timbers = new THREE.InstancedMesh(timberGeometry, [skin, fresh], TIMBERS)
  const keys = new THREE.InstancedMesh(keyGeometry, oak, TIMBERS)
  const trees = new Float32Array(TIMBERS * 3).map((_, i) => ((i * 7.31) % 3) + i * 2.7)
  timberGeometry.setAttribute('tree', new THREE.InstancedBufferAttribute(trees, 3))
  keyGeometry.setAttribute('tree', new THREE.InstancedBufferAttribute(trees.slice(), 3))
  for (const mesh of [timbers, keys]) {
    mesh.castShadow = true
    mesh.receiveShadow = true
    // There is always one of them in view.
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  // No two trees are quite the same shade, which is all that tells a good joint.
  const tone = new THREE.Color()
  for (const [i, shade] of [1, 0.9, 0.96, 0.87].entries()) {
    timbers.setColorAt(i, tone.setRGB(shade, shade * 0.985, shade * 0.96))
  }

  const matrix = new THREE.Matrix4()
  const turn = new THREE.Matrix4()

  let clock = 0
  let time = 0
  /** Joints finished so far. */
  let round = 0
  let target: number | undefined
  let inside = 0
  let look = false

  function setTimber(index: number, joint: number, { x, y, z, roll }: Placement) {
    // Rolling is about the timber's own length, which is where its origin is.
    matrix.makeTranslation(joint + PITCH + x, y, z).multiply(turn.makeRotationX(roll))
    timbers.setMatrixAt(index % TIMBERS, matrix)
  }

  function pose() {
    // The last joint is still in the middle when a round begins.
    const joint = PITCH * (1 - movedOn(clock))
    const rest = { x: 0, y: 0, z: 0, roll: 0 }
    setTimber(round, joint - 2 * PITCH, rest)
    setTimber(round + 1, joint - PITCH, rest)
    setTimber(round + 2, joint, placeTimber(clock))
    timbers.setMatrixAt((round + 3) % TIMBERS, matrix.makeScale(0, 0, 0))
    timbers.instanceMatrix.needsUpdate = true

    for (let i = 0; i < TIMBERS; i++) keys.setMatrixAt(i, matrix.makeScale(0, 0, 0))
    keys.setMatrixAt(round % TIMBERS, matrix.makeTranslation(joint - PITCH, 0, 0))
    keys.setMatrixAt((round + 1) % TIMBERS, matrix.makeTranslation(joint, 0, keyOut(clock)))
    keys.instanceMatrix.needsUpdate = true

    const since = sinceBlow(clock)
    dust.at(since)
    dust.points.position.x = joint
    scene.position.y = since < 1 ? Math.exp(-since * 16) * Math.sin(since * 90) * 0.008 : 0
    light.joint.value = joint
    light.glow.value = lightInside(clock)
    light.glass.value = Math.max(seenThrough(clock), inside)
    haze.material.color
      .setRGB(0.055, 0.026, 0.011)
      .multiplyScalar(0.6 + light.glow.value * 0.6 + light.glass.value * 1.2)

    const swing = (time * Math.PI * 2) / 26
    const yaw = Math.sin(swing) * 0.13 - turned
    const pitch = 0.5 + Math.sin(swing * 1.3) * 0.06
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance * (1 - 0.08 * upClose(clock)))
    // Look up a little while there is a timber above the beam, or behind it.
    const { y, z } = placeTimber(clock)
    const above = Math.min(1, Math.max(0, y, -z / 1.75))
    camera.lookAt(-0.22 * turned, -0.06 + above * 0.34, 0.1 - above * 0.34)
  }

  let distance = 10
  let turned = 0.3

  function step(seconds: number) {
    clock += seconds
    while (clock >= ROUND) {
      clock -= ROUND
      round += 1
    }
  }

  function advance(seconds: number) {
    const want = look ? 1 : 0
    const before = inside
    inside = mix(want, inside, Math.exp(-seconds * 5))
    if (Math.abs(inside - want) < 0.002) inside = want
    let moving = inside !== before
    if (target !== undefined) {
      const left = (target - clock + ROUND) % ROUND
      // However far off it is, it does not take longer than this.
      const move = Math.min(left, seconds * Math.max(1, left / 1.6))
      step(move)
      moving = left > 0
      if (left - move < 1e-6) target = undefined
    }
    pose()
    return moving
  }

  pose()

  return {
    scene,
    camera,
    /** The one thing here a press can land on. */
    timbers,
    get step(): KanawaStep {
      return stepAt(target ?? clock)
    },
    get inside() {
      return look
    },
    fit(width: number, height: number) {
      const aspect = width / height
      // The narrower the view, the more it looks along the beam, which would
      // otherwise be a thin line across the middle.
      turned = mix(0.62, 0.32, Math.max(0, Math.min(1, (aspect - 1) / 1.3)))
      const visible = Math.max(2.6 + turned, (4.25 * Math.cos(turned)) / aspect)
      distance = visible / 2 / Math.tan((camera.fov * Math.PI) / 360) + 0.5
      pose()
    },
    /** Run on to the next time a step is reached. */
    go(to: KanawaStep) {
      target = restOf(to)
    },
    /** Show a step at once, or the one it is on its way to, with nothing moving. */
    show(to: KanawaStep = stepAt(target ?? clock)) {
      target = undefined
      clock = restOf(to)
      inside = look ? 1 : 0
      pose()
    },
    /** Turn the wood around the joint to glass, or back. */
    lookInside(on: boolean) {
      look = on
    },
    advance,
    /** Go on by itself, one timber after another. */
    play(seconds: number) {
      time += seconds
      target = undefined
      step(seconds)
      advance(seconds)
    },
    dispose() {
      timbers.dispose()
      keys.dispose()
      timberGeometry.dispose()
      keyGeometry.dispose()
      spot.shadow.dispose()
      haze.geometry.dispose()
      dust.dispose()
      for (const material of [skin, fresh, oak, haze.material]) material.dispose()
      for (const texture of [noise, soft]) texture.dispose()
    },
  }
}
