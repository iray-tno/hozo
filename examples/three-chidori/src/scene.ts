import { createNoiseTexture, createSoftTexture } from '@hozo/example-three-common'
import * as THREE from 'three'
import { createPieces, PIECES } from './bars.ts'
import { bend, columnAt, DEPTH, nextBar, PITCH, placeOf, sideOf, WIDTH } from './loom.ts'
import { CHIDORI_PATTERNS, type ChidoriPattern, ROWS, WEAVES } from './weave.ts'
import { type WoodLight, wood, woodDepth } from './wood.ts'

const { smoothstep, lerp, clamp } = THREE.MathUtils

/** Finished bars that are drawn, and notches in the bars across that wait for theirs. */
const BEHIND = 28
const AHEAD = 16
/** How far the upright bars stick out above and below. */
const TIP = 2.1
const TOP = ((ROWS - 1) / 2) * PITCH + WIDTH / 2 + TIP
/** A bar across is so many upright ones long, and then there is another. */
const STOCK = 17
/** What is left at a notch reaches so far into the wood beside it, or light would get through. */
const LAP = 0.03

/** Seconds to a bar, and how many times as fast it goes when there is somewhere to go. */
const BEAT = 1.05
const HURRY = 9
/** Seconds to cut the lattice open. */
const CUT = 1.5

/** How the lattice is looked at, whole and cut open, in a narrow view and a wide one. */
const VIEWS = {
  whole: {
    narrow: { yaw: -0.85, pitch: 0.36, distance: 158, x: -19, y: 0 },
    wide: { yaw: -0.3, pitch: 0.36, distance: 122, x: -12, y: 0 },
  },
  open: {
    narrow: { yaw: -0.3, pitch: 1.05, distance: 62, x: -1, y: -1 },
    wide: { yaw: -0.24, pitch: 1.05, distance: 52, x: -2.5, y: -1 },
  },
}
type View = (typeof VIEWS)['whole']['wide']

function between(from: View, to: View, part: number): View {
  return {
    yaw: lerp(from.yaw, to.yaw, part),
    pitch: lerp(from.pitch, to.pitch, part),
    distance: lerp(from.distance, to.distance, part),
    x: lerp(from.x, to.x, part),
    y: lerp(from.y, to.y, part),
  }
}

/** From this upright bar on, the bars across are cut for another pattern. */
interface Start {
  pattern: ChidoriPattern
  from: number
  id: number
}

/** Hozo owns the renderer and the frames; this owns the scene and its resources. */
export function createChidoriScene() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x080806)
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 600)

  scene.add(new THREE.HemisphereLight(0xc4cde4, 0x5c3a20, 0.9))
  const key = new THREE.DirectionalLight(0xffe9cf, 2.7)
  key.position.set(-50, 62, 60)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, {
    left: -90,
    right: 60,
    top: 45,
    bottom: -45,
    near: 1,
    far: 220,
  })
  key.shadow.bias = -0.0008
  key.shadow.normalBias = 0.05
  // Into the open end, and along the edges from behind.
  const fill = new THREE.DirectionalLight(0xffc48f, 1.1)
  fill.position.set(70, 25, 45)
  const rim = new THREE.DirectionalLight(0xffb27a, 1.6)
  rim.position.set(40, 45, -50)
  scene.add(key, fill, rim)

  const soft = createSoftTexture()
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(230, 120),
    new THREE.MeshBasicMaterial({
      map: soft,
      color: new THREE.Color(0.17, 0.08, 0.032),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      dithering: true,
    }),
  )
  haze.raycast = () => {}
  scene.add(haze)

  const noise = createNoiseTexture()
  const light: WoodLight = {
    noise: { value: noise },
    cut: { value: TOP + 1 },
    hot: { value: 0 },
    laid: { value: 0 },
    gone: { value: new THREE.Vector2(9 * PITCH, AHEAD * PITCH) },
  }
  const material = wood({ roughness: 0.62 }, light)
  const depth = woodDepth(light)
  const most = (2 * BEHIND + AHEAD + 2) * ROWS
  const pieces = {
    notched: createPieces(PIECES.notched(), material, depth, most),
    same: createPieces(PIECES.same(), material, depth, most),
    other: createPieces(PIECES.other(), material, depth, most),
    first: createPieces(PIECES.first(), material, depth, BEHIND + 1),
    last: createPieces(PIECES.last(), material, depth, BEHIND + 1),
  }
  for (const { mesh } of Object.values(pieces)) scene.add(mesh)

  // A press lands on this instead, which is not drawn. It widens to the open end
  // and is only as high as what the cut has left.
  const shape = new THREE.Shape()
  const mouth = bend(AHEAD * PITCH) + DEPTH / 2
  shape.moveTo(-BEHIND * PITCH, -DEPTH / 2)
  shape
    .lineTo(0, -DEPTH / 2 - 1)
    .lineTo(AHEAD * PITCH, -mouth)
    .lineTo(AHEAD * PITCH, mouth)
  shape.lineTo(0, DEPTH / 2 + 1).lineTo(-BEHIND * PITCH, DEPTH / 2)
  const lattice = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  lattice.position.y = -TOP
  scene.add(lattice)

  /** Where the weaving is, in upright bars. */
  let now = 0
  let pace = 1
  let target: number | undefined
  let time = 0
  let cutting = false
  let opened = 0
  let wide = 1
  let away = 1
  let made = 0
  /** The newest one last. */
  let starts: Start[] = []
  const middle = new THREE.Vector3()

  function begin(pattern: ChidoriPattern, from: number) {
    starts.push({ pattern, from, id: made++ })
  }
  const newest = () => starts[starts.length - 1]

  /** What the bars across are cut for where an upright one goes, and which of its bars that is. */
  function weaveAt(column: number) {
    let start = starts[0]
    for (const other of starts) if (other.from <= column) start = other
    const weave = WEAVES[start.pattern]
    const own = (((column - start.from) % weave.repeat) + weave.repeat) % weave.repeat
    return { start, weave, over: (row: number) => weave.over(own, row), own }
  }
  const height = (row: number) => (row - (ROWS - 1) / 2) * PITCH

  /** The bars across, from one notch to the next. */
  function layRows() {
    const next = nextBar(now)
    const [before, after] = [weaveAt(next - 1), weaveAt(next)]
    const sides = Array.from({ length: ROWS }, (_, row) =>
      sideOf(now, before.over(row), after.over(row)),
    )
    for (let column = next - BEHIND; column <= next + AHEAD; column++) {
      const { start, weave, over } = weaveAt(column)
      const beyond = weaveAt(column + 1)
      const x = placeOf(column, now)
      const [a, b, c] = [x - WIDTH / 2, x + WIDTH / 2, x + PITCH - WIDTH / 2]
      const bends = [a, b, c].map(bend)
      for (let row = 0; row < ROWS; row++) {
        const y = height(row)
        const [zA, zB, zC] = bends.map((value) => value * sides[row])
        // Not all of them end in one place.
        const count = column - start.from + row * 7
        const stock = Math.floor(count / STOCK)
        const along = (count - stock * STOCK) * PITCH
        const seed = start.id * 7 + stock * 13 + row * 31
        const pale = weave.lightRow(row)
        const back = over(row)
        const { notched, same, other } = pieces
        notched.lay(a - LAP, b + LAP, y, zA, zB, back, along, seed, pale)
        const piece = back === beyond.over(row) ? same : other
        piece.lay(b, c, y, zB, zC, back, along + PITCH / 2, seed, pale)
      }
    }
  }

  /** The upright ones, from below. */
  function standColumns() {
    const next = nextBar(now)
    const { notched, same, other, first, last } = pieces
    for (let column = next - BEHIND; column <= next; column++) {
      const { weave, own, over } = weaveAt(column)
      const x = columnAt(column, now)
      const seed = column * 17 + 1000
      const pale = weave.lightColumn(own)
      first.stand(x, -TOP, -TOP + TIP, !over(0), seed, pale)
      for (let row = 0; row < ROWS; row++) {
        const [from, to] = [height(row) - WIDTH / 2, height(row) + WIDTH / 2]
        const back = !over(row)
        notched.stand(x, from - LAP, to + LAP, back, seed, pale)
        if (row === ROWS - 1) last.stand(x, to, TOP, back, seed, pale)
        else {
          const piece = back === !over(row + 1) ? same : other
          piece.stand(x, to, to + PITCH - WIDTH, back, seed, pale)
        }
      }
    }
  }

  function look(part: number) {
    const swing = (time * Math.PI * 2) / 37
    const { yaw, pitch, distance, x, y } = between(
      between(VIEWS.whole.narrow, VIEWS.whole.wide, wide),
      between(VIEWS.open.narrow, VIEWS.open.wide, wide),
      part,
    )
    middle.set(x, y, 0)
    camera.position
      .setFromSphericalCoords(
        distance * away,
        Math.PI / 2 - pitch - Math.sin(swing * 1.3) * 0.03,
        yaw + Math.sin(swing) * 0.05,
      )
      .add(middle)
    camera.lookAt(middle)
    camera.getWorldDirection(haze.position).multiplyScalar(195).add(camera.position)
    haze.quaternion.copy(camera.quaternion)
  }

  function pose() {
    for (const { clear } of Object.values(pieces)) clear()
    layRows()
    standColumns()
    light.laid.value = placeOf(nextBar(now) - 1, now)
    const part = smoothstep(opened, 0, 1)
    light.cut.value = lerp(TOP + 0.5, 0, part)
    light.hot.value = Math.sin(Math.PI * opened) ** 2
    lattice.scale.y = Math.min(light.cut.value, TOP) + TOP
    look(part)
  }

  function weave(seconds: number, want: number, left = Number.POSITIVE_INFINITY) {
    pace = lerp(want, pace, Math.exp(-seconds * 6))
    now += Math.min(left, (seconds * pace) / BEAT)
    // Forget what is no longer anywhere on the lattice.
    while (starts.length > 1 && starts[1].from < nextBar(now) - BEHIND) starts.shift()
  }

  function advance(seconds: number) {
    const before = opened
    opened = clamp(opened + ((cutting ? 1 : -1) * seconds) / CUT, 0, 1)
    let moving = opened !== before
    if (target !== undefined) {
      const left = target - now
      // It hurries, and slows down evenly for the last bars.
      weave(seconds, clamp(2.9 * Math.sqrt(left), 0.5, HURRY), left)
      if (left > 1e-6) moving = true
    }
    pose()
    return moving
  }

  /** A lattice of one pattern as far as it goes back, with a full one of it at the end. */
  function startOver(pattern: ChidoriPattern) {
    const { repeat, full } = WEAVES[pattern]
    starts = []
    begin(pattern, now + 1 - full - repeat * BEHIND)
  }

  startOver(CHIDORI_PATTERNS[0])
  begin(CHIDORI_PATTERNS[1], 4)
  pose()

  return {
    scene,
    camera,
    /** The one thing here a press can land on. */
    lattice,
    get pattern() {
      return target === undefined ? weaveAt(nextBar(now)).start.pattern : newest().pattern
    },
    fit(width: number, height: number) {
      wide = smoothstep(width / height, 0.9, 2.2)
      away = Math.max(1, (0.9 * height) / width)
      pose()
    },
    /** Weave on until a full one of a pattern is there to be seen. */
    go(pattern: ChidoriPattern) {
      const edge = nextBar(now) + AHEAD
      // What is not in sight yet can still be cut for something else.
      while (starts.length > 1 && newest().from > edge) starts.pop()
      if (newest().pattern !== pattern) begin(pattern, edge + 1)
      const { repeat, full } = WEAVES[pattern]
      const last = newest().from + full - 1
      target = last + Math.max(0, Math.ceil((Math.ceil(now) - last) / repeat)) * repeat
    },
    /** Show a lattice of one pattern at once, or of the one on its way, with nothing moving. */
    show(pattern?: ChidoriPattern) {
      const chosen =
        pattern ?? (target === undefined ? weaveAt(nextBar(now)).start.pattern : newest().pattern)
      now = Math.round(now)
      startOver(chosen)
      target = undefined
      opened = cutting ? 1 : 0
      pose()
    },
    /** Saw it through along the bar in the middle, and look at what is inside. */
    cutOpen(on: boolean) {
      cutting = on
    },
    advance,
    /** Go on by itself, one pattern after another. */
    play(seconds: number) {
      time += seconds
      target = undefined
      weave(seconds, 1)
      const { pattern, from } = newest()
      const { repeat, long } = WEAVES[pattern]
      // One ends where it would begin again, and not where it has been cut already.
      const edge = nextBar(now) + AHEAD + 1
      const end = from + Math.max(long, Math.ceil((edge - from) / repeat) * repeat)
      if (end <= edge) {
        const next = CHIDORI_PATTERNS.indexOf(pattern) + 1
        begin(CHIDORI_PATTERNS[next % CHIDORI_PATTERNS.length], end)
      }
      advance(seconds)
    },
    dispose() {
      for (const { mesh } of Object.values(pieces)) {
        mesh.geometry.dispose()
        mesh.dispose()
      }
      material.dispose()
      depth.dispose()
      noise.dispose()
      lattice.geometry.dispose()
      lattice.material.dispose()
      haze.geometry.dispose()
      haze.material.dispose()
      soft.dispose()
      key.shadow.dispose()
    },
  }
}
