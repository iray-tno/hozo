import { createNoiseTexture, createSoftTexture, solid } from '@hozo/example-three-common'
import * as THREE from 'three'
import { createGround } from './ground.ts'
import { DOWN, footFaces, pillarFaces, RISE } from './joint.ts'
import { createPlate } from './plate.ts'
import { type OtemonStep, OUT, ROUND, restOf, type State, stateAt, stepAt } from './timeline.ts'
import { type GateLight, granite, wood } from './wood.ts'

const SLOPE = Math.tan(THREE.MathUtils.degToRad(13))
/** How hard a step that is asked for pulls, and how long it takes to be there. */
const PULL = 4.2
const ARRIVES = 2.6

const mix = (from: number, to: number, amount: number) => from + (to - from) * amount
const { smoothstep, clamp } = THREE.MathUtils

/** Hozo owns the renderer and the frames; this owns the scene and its resources. */
export function createOtemonScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x080806)
  const fog = new THREE.Fog(0x080806)
  scene.fog = fog
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40)

  // One lamp, to the left of where one stands, so that a pillar in the dark has a
  // bright side and a long shadow.
  scene.add(new THREE.HemisphereLight(0xc4cde4, 0x4a3524, 0.55))
  const spot = new THREE.SpotLight(0xffe2be, 210, 0, 0.36, 0.9, 2)
  spot.position.set(-2.6, 5.6, 5.2)
  spot.target.position.set(0, -0.1, 0)
  spot.castShadow = true
  spot.shadow.mapSize.set(2048, 2048)
  spot.shadow.bias = -0.0006
  spot.shadow.normalBias = 0.012
  spot.shadow.camera.near = 3
  spot.shadow.camera.far = 14
  const rim = new THREE.DirectionalLight(0x9fb8dd, 0.8)
  rim.position.set(5, 3, -4)
  // What the plate throws on the ground.
  const shine = new THREE.PointLight(0x8fdcff, 0, 5, 2)
  scene.add(spot, spot.target, rim, shine)

  const noise = createNoiseTexture()
  const soft = createSoftTexture()
  const light: GateLight = {
    noise: { value: noise },
    lamp: { value: new THREE.Vector4() },
    seams: { value: new THREE.Vector2() },
    plate: { value: new THREE.Vector4() },
  }

  // The pillar turns with the ground under it, and the light and the camera stay where
  // they are: it is a walk around the pillar with a lamp.
  const place = new THREE.Group()
  scene.add(place)
  const trees = {
    pillar: new THREE.Vector3(3.1, 0.35, 0.2),
    foot: new THREE.Vector3(11.7, 1.1, 2.6),
  }
  const old = { tree: trees.pillar, old: true }
  const fresh = { tree: trees.foot, old: false }
  const woods = {
    pillar: [
      wood({ color: 0x6d5443, roughness: 0.85 }, light, { ...old, cut: false }),
      wood({ color: 0x9a6b45, roughness: 0.75 }, light, { ...old, cut: true }),
    ],
    foot: [
      wood({ color: 0xd9b485, roughness: 0.62 }, light, { ...fresh, cut: false }),
      wood({ color: 0xe0bd8a, roughness: 0.7 }, light, { ...fresh, cut: true }),
    ],
  }
  const pillar = new THREE.Mesh(solid(pillarFaces(), 0.014), woods.pillar)
  const foot = new THREE.Mesh(solid(footFaces(), 0.014), woods.foot)
  for (const timber of [pillar, foot]) {
    timber.castShadow = true
    timber.receiveShadow = true
    timber.raycast = () => {}
  }
  const stone = granite({ color: 0x8a857b, roughness: 0.9 }, light)
  const ground = createGround(stone)
  place.add(pillar, foot, ground)

  // A press lands on this instead, which is not drawn: it takes in the gap between the
  // two when they are apart.
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0.5),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  post.position.set(0, -DOWN, -0.6)
  place.add(post)

  const plate = createPlate(noise, trees, { pillar, foot }, light.plate)
  scene.add(plate.mesh)

  const flare = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: soft, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  flare.scale.setScalar(0.8)
  flare.raycast = () => {}
  scene.add(flare)

  let clock = 0
  let time = 0
  let aspect = 1
  /** Whether time goes on by itself. */
  let going = false
  /** The way to a step that was asked for, from where everything was and how fast it went. */
  let way: { to: OtemonStep; from: State; speed: State; time: number } | undefined
  /** The plate stays while this is on. */
  let look = false
  let held = 0

  const each = (value: (of: keyof State) => number): State => ({
    turn: value('turn'),
    out: value('out'),
    plate: value('plate'),
    dovetails: value('dovetails'),
    peaks: value('peaks'),
  })

  /** Where everything is so many seconds from now, if nothing else is asked for. */
  function stateIn(seconds: number): State {
    if (!way) return stateAt((clock + (going ? seconds : 0)) % ROUND)
    const { from, speed, to } = way
    const end = stateAt(restOf(to))
    const t = way.time + seconds
    // A spring that is damped just enough not to swing.
    const left = Math.exp(-PULL * t)
    return each((of) => {
      const off = from[of] - end[of]
      return end[of] + (off + (speed[of] + PULL * off) * t) * left
    })
  }

  const target = new THREE.Vector3()
  const back = new THREE.Vector3()
  const middle = new THREE.Vector3()

  function pose() {
    const now = stateIn(0)
    // Whatever speed it has, it cannot go past where it is shut.
    const out = Math.max(0, now.out)
    const apart = smoothstep(out, 0, 0.75 * OUT)
    place.rotation.y = -now.turn
    foot.position.z = out
    // The foot stays on the ground. The slope asks the pillar to go up for it.
    pillar.position.y = 2 * RISE * out
    post.scale.set(1.2, DOWN + 1.6, 1.2 + out)
    place.updateMatrixWorld(true)

    const sway = (time * Math.PI * 2) / 23
    const yaw = Math.sin(sway) * 0.05
    const pitch = mix(0.36, 0.42, apart) + Math.sin(sway * 1.3) * 0.02
    back.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    target.set(-0.52 * out * Math.sin(now.turn), mix(0.04, -0.05, apart), 0)
    const visible = Math.max(mix(2.25, 2.95, apart), mix(1.8, 2.8, apart) / aspect)
    const distance = visible / 2 / SLOPE + 0.3
    camera.position.copy(target).addScaledVector(back, distance)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    fog.near = distance + 0.6
    fog.far = distance + 7

    const there = clamp(Math.max(now.plate, held), 0, 1)
    plate.show(there > 0)
    // Without a plate there is nothing that the wood has to make way for.
    const slopes = light.plate.value.set(0, 0, -1, -1)
    if (there > 0) {
      // It stands on the ground, straight across the way the camera looks, and leans back.
      const behind = mix(0.85, 0.15, apart)
      const depth = distance + behind
      const low = (0.01 - DOWN - target.y + behind * Math.sin(pitch)) / Math.cos(pitch) / depth
      const high = mix(0.78, 1.12, apart) / distance
      const wide = Math.min(mix(1.35, 1.75, apart), 0.47 * visible * aspect) / distance
      const beside = (mix(3.2, 4.8, apart) * (1 - there)) / distance
      slopes.set(beside, (high + low) / 2, wide, (high - low) / 2)
      plate.mesh.quaternion.copy(camera.quaternion)
      plate.mesh.position
        .set(slopes.x, slopes.y, -1)
        .multiplyScalar(depth)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
      plate.size.value.set(slopes.z, slopes.w).multiplyScalar(depth)
      plate.mesh.scale.set(2 * plate.size.value.x, 2 * plate.size.value.y, 1)
      // It comes out of the dark, and is all there before it is behind anything.
      plate.light.value = smoothstep(there, 0, 0.35)
      plate.expose(smoothstep(out, 0, 0.1))
      shine.position.copy(plate.mesh.position).addScaledVector(back, 0.1)
    }
    shine.intensity = 1.1 * smoothstep(there, 0, 0.35)

    place.localToWorld(middle.set(0, RISE * (0.5 + out), out / 2))
    const glow = smoothstep(out, 0, 0.3)
    light.lamp.value.set(middle.x, middle.y, middle.z, glow)
    light.seams.value.set(Math.max(0, now.dovetails), Math.max(0, now.peaks))
    flare.position.copy(middle)
    // The plate does not show light.
    flare.material.color.setRGB(0.35, 0.175, 0.056).multiplyScalar(glow * (1 - there))
  }

  /** Let the plate come, or go. Whether it is still on its way. */
  function hold(seconds: number) {
    const want = look ? 1 : 0
    const before = held
    held = mix(want, held, Math.exp(-seconds * 4))
    if (Math.abs(held - want) < 0.002) held = want
    return held !== before
  }

  /** Go on towards the step that was asked for. Whether there was one. */
  function follow(seconds: number) {
    if (!way) return false
    way.time += seconds
    if (way.time > ARRIVES) {
      clock = restOf(way.to)
      way = undefined
    }
    return true
  }

  pose()

  return {
    scene,
    camera,
    pillar,
    foot,
    plate: plate.mesh,
    /** The one thing here a press can land on. */
    post,
    get step(): OtemonStep {
      return way?.to ?? stepAt(clock)
    },
    fit(width: number, height: number) {
      aspect = width / height
      pose()
    },
    /** Go straight to a step, from wherever everything is. */
    go(to: OtemonStep) {
      const from = stateIn(0)
      const soon = stateIn(0.01)
      const speed = each((of) => (soon[of] - from[of]) / 0.01)
      // Whichever way round is shorter.
      const { turn } = stateAt(restOf(to))
      from.turn = turn + THREE.MathUtils.euclideanModulo(from.turn - turn + Math.PI, Math.PI * 2)
      from.turn -= Math.PI
      way = { to, from, speed, time: 0 }
    },
    /** Show a step at once, or the one it is on its way to, with nothing moving. */
    show(to: OtemonStep = way?.to ?? stepAt(clock)) {
      way = undefined
      going = false
      clock = restOf(to)
      held = look ? 1 : 0
      pose()
    },
    /** Put the plate behind the joint, or take it away. */
    xray(on: boolean) {
      look = on
    },
    advance(seconds: number) {
      going = false
      const moving = follow(seconds)
      const sliding = hold(seconds)
      pose()
      return moving || sliding
    },
    /** Go on by itself, round after round. */
    play(seconds: number) {
      time += seconds
      going = true
      if (!follow(seconds)) clock = (clock + seconds) % ROUND
      hold(seconds)
      pose()
    },
    dispose() {
      for (const { geometry } of [pillar, foot, ground, post]) geometry.dispose()
      for (const { material } of [post, flare]) material.dispose()
      for (const material of [...woods.pillar, ...woods.foot, stone]) material.dispose()
      for (const texture of [noise, soft]) texture.dispose()
      ground.dispose()
      plate.dispose()
      spot.shadow.dispose()
    },
  }
}
