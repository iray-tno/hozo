import { createSoftTexture } from '@hozo/example-three-common'
import * as THREE from 'three'
import { braidedTo, CYCLE, inCord, outOfCord, type Point, RISE, STRANDS } from './braid.ts'
import { dye, KUMIHIMO_PATTERNS, type KumihimoPattern } from './dye.ts'
import { createLines, silk, silkDepth, tubes } from './silk.ts'
import { BEAT, slackAt, stepsAt } from './timeline.ts'

const { smoothstep, lerp, clamp } = THREE.MathUtils

/** Steps of finished cord, points of a strand to a step, and points on its way out of the cord. */
const CORD = 46
const FINE = 7
const WAY = 46
const POINTS = CORD * FINE + WAY + 3
/** The silk between the cord and where it is held, in steps of braiding, and those it dyes a second. */
const HELD = 22
const DYED = 16
/** Steps of a pattern before it is seen for what it is, and before the next one comes by itself. */
const SEEN = 16
const LONG = 30

/** Silk of these colours, from here on. While it is still on its way, how far it is from the cord. */
interface Dyed {
  pattern: KumihimoPattern
  colours: THREE.Color[]
  from: number
  coming: number
}

function dyed(pattern: KumihimoPattern, from = Number.NEGATIVE_INFINITY, coming = 0): Dyed {
  return { pattern, colours: dye(pattern), from, coming }
}

/** Hozo owns the renderer and the frames; this owns the scene and its resources. */
export function createKumihimoScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x080806)
  const fog = new THREE.Fog(0x080806)
  scene.fog = fog
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 200)

  scene.add(new THREE.HemisphereLight(0xbfcbe6, 0x4a3020, 0.55))
  const key = new THREE.DirectionalLight(0xffeedd, 2.7)
  key.position.set(-30, 60, 45)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -42,
    right: 42,
    top: 34,
    bottom: -34,
    near: 1,
    far: 170,
  })
  key.shadow.bias = -0.0008
  key.shadow.normalBias = 0.12
  scene.add(key)
  const rim = new THREE.DirectionalLight(0xffb27a, 2)
  rim.position.set(40, 10, -40)
  scene.add(rim)

  const soft = createSoftTexture()
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 78),
    new THREE.MeshBasicMaterial({
      map: soft,
      color: new THREE.Color(0.075, 0.042, 0.024),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      dithering: true,
      fog: false,
    }),
  )
  haze.position.set(10, 0, -46)
  haze.raycast = () => {}
  scene.add(haze)

  const { data, texture } = createLines(POINTS, STRANDS)
  const light = { lines: { value: texture }, thin: { value: 0 } }
  const geometry = tubes(POINTS, STRANDS)
  const material = silk({ roughness: 0.5 }, light)
  const depth = silkDepth(light)
  const strands = new THREE.Mesh(geometry, material)
  strands.customDepthMaterial = depth
  strands.castShadow = true
  strands.receiveShadow = true
  // Where they are is known to the shader alone.
  strands.frustumCulled = false
  strands.raycast = () => {}
  // So a press lands on this instead, which is not drawn.
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.6, CORD * RISE, 12).translate(0, (-CORD * RISE) / 2, 0),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  const stand = new THREE.Group()
  stand.add(strands, cord)
  scene.add(stand)

  let clock = 0
  let time = 0
  let target: number | undefined
  let through = false
  /** The newest one last. */
  let dyes = [dyed(KUMIHIMO_PATTERNS[0])]
  let changed = stepsAt(clock)
  const newest = () => dyes[dyes.length - 1]

  let distance = 66
  const middle = new THREE.Vector3()
  const axis = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  const colour = new THREE.Color()
  function put(strand: number, point: number, at: Point, made: number, loose: number) {
    const i = (strand * 2 * POINTS + point) * 4
    data[i] = at.x
    data[i + 1] = at.y
    data[i + 2] = at.z
    data[i + 3] = loose
    colour.copy(dyes[0].colours[strand])
    for (let d = 1; d < dyes.length; d++) {
      const { colours, from } = dyes[d]
      colour.lerp(colours[strand], smoothstep(made, from - 0.5, from + 0.5))
    }
    colour.toArray(data, i + POINTS * 4)
    data[i + POINTS * 4 + 3] = made
  }

  function pose() {
    const now = stepsAt(clock)
    for (let strand = 0; strand < STRANDS; strand++) {
      const end = braidedTo(strand, now)
      // Points stay with the silk they are on, or it would shimmer as it goes by.
      const last = Math.ceil(end * FINE) - 1
      for (let i = 0; i <= CORD * FINE; i++) {
        const made = (last - CORD * FINE + i) / FINE
        put(strand, i, inCord(strand, made, now), made, 0)
      }
      for (let i = 0; i <= WAY + 1; i++) {
        const way = (i / WAY) ** 1.6
        put(
          strand,
          CORD * FINE + 1 + i,
          outOfCord(strand, way, now),
          end + way * HELD,
          Math.min(1, way * 9),
        )
      }
    }
    texture.needsUpdate = true
    strands.position.y = slackAt(clock) * 0.35

    const swing = (time * Math.PI * 2) / 31
    const yaw = Math.sin(swing) * 0.1
    const pitch = Math.sin(swing * 1.3) * 0.05
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(middle)
    camera.lookAt(middle)
  }

  function step(seconds: number) {
    clock += seconds
    const now = stepsAt(clock)
    for (const silk of dyes) {
      if (silk.coming === 0) continue
      silk.coming = Math.max(0, silk.coming - seconds * DYED)
      silk.from = now + silk.coming
    }
    // Forget what is no longer anywhere on the cord.
    while (dyes.length > 1 && dyes[1].from < now - CORD - CYCLE) dyes.shift()
  }

  function send(pattern: KumihimoPattern) {
    if (pattern === newest().pattern) return
    changed = stepsAt(clock)
    dyes.push(dyed(pattern, changed + HELD, HELD))
  }

  function advance(seconds: number) {
    const want = through ? 1 : 0
    const before = light.thin.value
    const near = lerp(want, before, Math.exp(-seconds * 5))
    light.thin.value = Math.abs(near - want) < 0.002 ? want : near
    let moving = light.thin.value !== before
    if (target !== undefined) {
      const left = target - clock
      // It hurries, and slows down for the last moves.
      step(Math.min(left, seconds * clamp(left / 1.2, 1, 4)))
      if (left > 1e-6) moving = true
    }
    pose()
    return moving
  }

  pose()

  return {
    scene,
    camera,
    /** The one thing here a press can land on. */
    cord,
    get pattern() {
      return newest().pattern
    },
    get through() {
      return through
    },
    fit(width: number, height: number) {
      // In a wide view the cord lies down, and in a narrow one it stands up.
      const wide = smoothstep(width / height, 0.9, 2.2)
      axis.set(lerp(0.6, 0.93, wide), lerp(0.75, 0.32, wide), lerp(-0.2, -0.12, wide)).normalize()
      stand.quaternion.setFromUnitVectors(up, axis)
      middle.set(lerp(0, -8, wide), lerp(1, 0, wide), 0)
      distance = lerp(80, 66, wide)
      // Strands that lead away from the view are gone before they end.
      fog.near = distance + 6
      fog.far = distance + 34
      pose()
    },
    /** Braid on in the silk of another pattern, until it can be seen. */
    go(pattern: KumihimoPattern) {
      send(pattern)
      target = (Math.ceil(clock / BEAT) + SEEN) * BEAT
    },
    /** Show a cord of one pattern at once, or of the one on its way, with nothing moving. */
    show(pattern: KumihimoPattern = newest().pattern) {
      dyes = [dyed(pattern)]
      changed = stepsAt(clock)
      target = undefined
      clock = Math.round(clock / BEAT) * BEAT
      light.thin.value = through ? 1 : 0
      pose()
    },
    /** Make the silk thin enough to see how the strands run, or full again. */
    lookThrough(on: boolean) {
      through = on
    },
    advance,
    /** Go on by itself, one pattern after another. */
    play(seconds: number) {
      time += seconds
      target = undefined
      step(seconds)
      if (stepsAt(clock) - changed > LONG) {
        const next = KUMIHIMO_PATTERNS.indexOf(newest().pattern) + 1
        send(KUMIHIMO_PATTERNS[next % KUMIHIMO_PATTERNS.length])
      }
      advance(seconds)
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      depth.dispose()
      cord.geometry.dispose()
      cord.material.dispose()
      texture.dispose()
      haze.geometry.dispose()
      haze.material.dispose()
      soft.dispose()
      key.shadow.dispose()
    },
  }
}
