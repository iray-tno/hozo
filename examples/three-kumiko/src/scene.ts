import * as THREE from 'three'
import {
  createLattice,
  KUMIKO_PATTERNS,
  type KumikoPattern,
  LEAVES_PER_CELL,
  type Leaf,
  leafIn,
  ROW,
  TO_SIDE,
} from './lattice.ts'
import { createMotion, EMPTY } from './motion.ts'
import { createKumikoTextures } from './textures.ts'
import { backlitWood, timber } from './timber.ts'

const LONG = 11
const SHORT = 3
const STRIP = { width: 0.09, depth: 0.32 }
const LEAF = { width: 0.055, depth: 0.25 }
const FRAME = { width: 0.34, depth: 0.6 }
/** A frame's corners are a third of a turn wide, so its mitres lean by this. */
const MITRE = 1 / Math.sqrt(3)
/** The paper is pasted to the back of the strips. */
const PAPER = -STRIP.depth / 2
const PANEL = {
  width: LONG + SHORT + 4 * MITRE * FRAME.width,
  height: 2 * (SHORT * ROW + FRAME.width),
}

// Seconds into the making of the panel: when the light comes up, when the first
// leaves set out, when the frame has closed and when nothing is left to settle.
const LIT = 1.5
const FIRST_WAVE = 1.9
const FRAMED = 2.3
const MADE = 3.1

/** Seconds a finished pattern stays before the next one. */
const HOLD = 2.2
/** Where each wave sets out in turn, so that no two in a row cross the same way. */
const ORIGINS = [
  [0, 0],
  [-5.9, -0.6],
  [3.4, 2.2],
  [5.9, -0.4],
  [-2.8, 2],
]

/** Texels of the light over the paper: about four to the side of a triangle. */
const FIELD = { columns: 48, rows: 24 }
const GLOW = 1.8
/** The paper at rest, and at the crest of a wave. */
const REST = [182, 122, 70]
const CREST = [255, 220, 164]

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value))
}
function smooth(value: number) {
  const x = clamp01(value)
  return x * x * (3 - 2 * x)
}
function mix(from: number, to: number, amount: number) {
  return from + (to - from) * amount
}

/** Hozo owns the renderer and the frames; this owns the scene and its resources. */
export function createKumikoScene() {
  const lattice = createLattice(LONG, SHORT)
  const motion = createMotion(lattice.cells)
  const { grainTexture, paperTexture, haloTexture } = createKumikoTextures()

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x080806)
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80)
  const panel = new THREE.Group()
  scene.add(panel)

  // The room is dark and a little cold, so that the wood's own faces stay quiet
  // and the light in the paper is what draws the pattern.
  scene.add(new THREE.HemisphereLight(0xa9bfe8, 0x2b1d12, 0.42))
  const moon = new THREE.DirectionalLight(0xdbe6ff, 0.85)
  moon.position.set(-5, 7, 8)
  scene.add(moon)
  const ember = new THREE.DirectionalLight(0xffb676, 1.1)
  ember.position.set(7, -2, 3)
  scene.add(ember)

  const pixels = new Uint8Array(FIELD.columns * FIELD.rows * 4).fill(255)
  const field = new THREE.DataTexture(pixels, FIELD.columns, FIELD.rows)
  field.colorSpace = THREE.SRGBColorSpace
  field.minFilter = field.magFilter = THREE.LinearFilter
  field.repeat.set(1 / PANEL.width, 1 / PANEL.height)
  field.offset.set(0.5, 0.5)

  const backlight = { field, ...PANEL, z: PAPER, strength: GLOW }
  const hinoki = backlitWood({ color: 0xe2c093, map: grainTexture, roughness: 0.6 }, backlight)
  const cedar = backlitWood({ color: 0x7a6451, map: grainTexture, roughness: 0.55 }, backlight)

  const strips = new THREE.InstancedMesh(
    timber({ ...STRIP, chamfer: 0.012, start: () => -0.5, end: () => 0.5 }),
    hinoki,
    lattice.strips.length,
  )
  // Three leaves meet at the middle of a triangle, a third of a turn apart, so
  // each comes to a point there with a sixth of a turn to either side. A leaf
  // is drawn at 1/√3 of the length it has here, which makes that slope 1.
  const leaves = new THREE.InstancedMesh(
    timber({ ...LEAF, chamfer: 0.009, start: Math.abs, end: () => 1 }),
    hinoki,
    lattice.cells.length * LEAVES_PER_CELL,
  )
  const beams = [LONG, SHORT].map((length) => {
    const sides = lattice.sides.filter((side) => Math.abs(side.length - length) < 1e-6)
    const geometry = timber({
      ...FRAME,
      chamfer: 0.04,
      near: -FRAME.width,
      start: (y) => y * MITRE - length / 2,
      end: (y) => length / 2 - y * MITRE,
    })
    return { sides, mesh: new THREE.InstancedMesh(geometry, cedar, sides.length) }
  })

  // Every piece is cut from its own stick, so no two are quite the same shade.
  const tone = new THREE.Color()
  let shade = 0.37
  const vary = () => {
    shade = (shade * 7.13 + 0.291) % 1
    return shade
  }
  for (let i = 0; i < strips.count; i++) strips.setColorAt(i, tone.setScalar(0.84 + vary() * 0.16))
  for (let i = 0; i < leaves.count; i += LEAVES_PER_CELL) {
    const light = 0.86 + vary() * 0.18
    tone.setRGB(light, light * (0.94 + vary() * 0.06), light * 0.9)
    // One shade for the three in a cell: they take each other's places.
    for (let k = 0; k < LEAVES_PER_CELL; k++) leaves.setColorAt(i + k, tone)
  }

  const corners = lattice.sides.map(
    ({ x, y, angle, length }) =>
      new THREE.Vector2(x - (Math.cos(angle) * length) / 2, y - (Math.sin(angle) * length) / 2),
  )
  paperTexture.repeat.set(0.28, 0.28)
  const paper = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape(corners)),
    new THREE.MeshBasicMaterial({
      map: paperTexture,
      lightMap: field,
      lightMapIntensity: GLOW * Math.PI,
      // Unlit it would be a black shape in the dark. It comes in with the light.
      transparent: true,
      dithering: true,
    }),
  )
  paper.position.z = PAPER
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(PANEL.width * 1.9, PANEL.height * 2.7),
    new THREE.MeshBasicMaterial({
      map: haloTexture,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      dithering: true,
    }),
  )
  halo.position.z = -2.2
  scene.add(halo)

  panel.add(paper, strips, leaves)
  for (const { mesh } of beams) panel.add(mesh)
  for (const mesh of [strips, leaves, ...beams.map((beam) => beam.mesh)]) {
    // Three.js would measure these once, before they have moved into place.
    mesh.frustumCulled = false
  }
  for (const mesh of [strips, leaves, halo, ...beams.map((beam) => beam.mesh)]) {
    // A press has to go down and come up on the same object. A piece can move
    // out from under it in between; the paper behind them cannot.
    mesh.raycast = () => {}
  }

  const matrix = new THREE.Matrix4()
  const along = new THREE.Vector3()
  const across = new THREE.Vector3()
  const outward = new THREE.Vector3()

  function placeStrips(made: number) {
    lattice.strips.forEach((strip, i) => {
      const order = strip.family * 0.34 + (i % 5) * 0.09
      const travel = (1 - clamp01((made - order) / 1.05)) ** 3 * 17 * (i % 2 === 0 ? 1 : -1)
      const c = Math.cos(strip.angle)
      const s = Math.sin(strip.angle)
      matrix.makeBasis(
        along.set(c * strip.length, s * strip.length, 0),
        across.set(-s, c, 0),
        // The strips cross in one plane. A hair's difference in depth keeps
        // their faces from fighting over it.
        outward.set(0, 0, 1 - strip.family * 0.02),
      )
      matrix.setPosition(strip.x + c * travel, strip.y + s * travel, 0)
      strips.setMatrixAt(i, matrix)
    })
    strips.instanceMatrix.needsUpdate = true
  }

  function placeFrame(made: number) {
    const open = (1 - clamp01((made - 0.9) / (FRAMED - 0.9))) ** 3 * 16
    for (const { mesh, sides } of beams) {
      sides.forEach(({ x, y, angle }, i) => {
        const c = Math.cos(angle)
        const s = Math.sin(angle)
        matrix.makeBasis(along.set(c, s, 0), across.set(-s, c, 0), outward.set(0, 0, 1))
        matrix.setPosition(x + s * open, y - c * open, 0)
        mesh.setMatrixAt(i, matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
  }

  function placeLeaves() {
    lattice.cells.forEach((cell, i) => {
      const from = motion.from[i]
      const to = motion.to[i]
      const change = motion.change[i]
      // The three draw in and stand up a little before they turn, and have
      // turned before they open out again, so none sweeps through the strips.
      const up = smooth(Math.min(change, 1 - change) / 0.36)
      const turn = smooth((change - 0.12) / 0.76)
      const room = mix(1, TO_SIDE, up)
      const flat = Math.cos(up * 0.35)
      const rise = Math.sin(up * 0.35)
      for (let k = 0; k < LEAVES_PER_CELL; k++) {
        const at = i * LEAVES_PER_CELL + k
        if (to === EMPTY) {
          leaves.setMatrixAt(at, matrix.makeScale(0, 0, 0))
          continue
        }
        let b = leafIn(cell, KUMIKO_PATTERNS[to], k)
        let a: Leaf = { angle: b.angle - Math.PI / 2, offset: 0, start: 0, end: 0 }
        if (from !== EMPTY) {
          a = leafIn(cell, KUMIKO_PATTERNS[from], k)
          // Always turn on, never back. The three are alike, so one that would
          // have to turn back takes the next one's place instead.
          if (b.angle < a.angle) b = leafIn(cell, KUMIKO_PATTERNS[to], k + 1)
        }
        const angle = mix(a.angle, b.angle, turn)
        const offset = mix(a.offset, b.offset, turn)
        const start = mix(a.start, b.start, turn)
        const length = Math.min(room, mix(a.end, b.end, turn)) - start
        // A leaf coming out for the first time grows from nothing.
        const body = Math.min(1, length / 0.24)
        const c = Math.cos(angle)
        const s = Math.sin(angle)
        matrix.makeBasis(
          along.set(flat * c, flat * s, rise).multiplyScalar(length),
          across.set(-s, c, 0).multiplyScalar(body),
          outward.set(-rise * c, -rise * s, flat).multiplyScalar(body * (1 - k * 0.012)),
        )
        matrix.setPosition(
          cell.x + c * start - s * offset,
          cell.y + s * start + c * offset,
          up * 0.14,
        )
        leaves.setMatrixAt(at, matrix)
      }
    })
    leaves.instanceMatrix.needsUpdate = true
  }

  function light(made: number) {
    const lamp = smooth((made - LIT) / 0.9)
    let total = 0
    for (let row = 0, at = 0; row < FIELD.rows; row++) {
      const v = (row + 0.5) / FIELD.rows - 0.5
      for (let column = 0; column < FIELD.columns; column++, at += 4) {
        const u = (column + 0.5) / FIELD.columns - 0.5
        const wave = motion.brightness(u * PANEL.width, v * PANEL.height)
        const still = 1 - (u * u + v * v) * 0.9
        for (let channel = 0; channel < 3; channel++) {
          pixels[at + channel] = lamp * mix(REST[channel] * still, CREST[channel], wave)
        }
        total += wave
      }
    }
    field.needsUpdate = true
    paper.material.opacity = lamp
    const mean = total / (FIELD.columns * FIELD.rows)
    halo.material.color.setRGB(0.34, 0.17, 0.07).multiplyScalar(lamp * (0.7 + mean * 1.6))
  }

  let time = 0
  let made = 0
  let held = 0
  let shown = 0
  let origin = 0
  let drift = 0

  function pose() {
    const swing = (time * Math.PI * 2) / 24
    const start = 1 - smooth(made / 3)
    panel.rotation.set(
      Math.sin(swing * 1.4) * 0.07 - 0.08 - start * 0.8,
      Math.sin(swing) * 0.3 + start * 0.5,
      start * 0.16,
    )
    // The nearer end looks bigger, which pushes the panel off centre.
    panel.position.x = Math.sin(swing) * (1.15 + drift)
  }

  function draw() {
    placeStrips(made)
    placeFrame(made)
    placeLeaves()
    light(made)
    pose()
  }

  function send(pattern: KumikoPattern, from?: THREE.Vector3) {
    shown = KUMIKO_PATTERNS.indexOf(pattern)
    held = 0
    // Until the strips are in, there is nothing for a wave to cross. The first
    // one carries whatever was asked for last.
    if (made < FIRST_WAVE) return
    if (from) {
      const { x, y } = panel.worldToLocal(from.clone())
      motion.send(shown, x, y)
      return
    }
    origin = (origin + 1) % ORIGINS.length
    motion.send(shown, ORIGINS[origin][0], ORIGINS[origin][1])
  }

  function advance(seconds: number) {
    const before = made
    made = Math.min(MADE, made + seconds)
    if (made !== before) {
      placeStrips(made)
      placeFrame(made)
      if (before < FIRST_WAVE && made >= FIRST_WAVE) motion.send(shown, 0, 0)
    }
    const moving = motion.advance(seconds) || made !== before
    if (moving) {
      placeLeaves()
      light(made)
    }
    pose()
    return moving
  }

  draw()

  return {
    scene,
    camera,
    strips,
    leaves,
    /** The one thing here a press can land on. */
    paper,
    /** The pattern on the panel, or on its way there. */
    get pattern() {
      return KUMIKO_PATTERNS[shown]
    },
    /** Take the size of the view: show the whole panel, or pass along it where that is narrow. */
    fit(width: number, height: number) {
      const aspect = width / height
      const visible = Math.max(
        PANEL.height * 1.24,
        Math.min((PANEL.width * 1.06) / aspect, PANEL.height * 1.4),
      )
      camera.position.z = visible / 2 / Math.tan((camera.fov * Math.PI) / 360)
      drift = Math.max(0, PANEL.width - visible * aspect) * 0.4
      pose()
    },
    /** Send a pattern over the panel, from a point in the scene or the next place in turn. */
    send,
    /** Show a pattern at once, or what is on its way, on a finished panel with nothing moving. */
    show(pattern: KumikoPattern = KUMIKO_PATTERNS[shown]) {
      shown = KUMIKO_PATTERNS.indexOf(pattern)
      made = MADE
      motion.settle(shown)
      draw()
    },
    /** Move on what has been set going. Returns whether anything is still moving. */
    advance,
    /** Move on by itself: the panel sways, and one pattern follows another. */
    play(seconds: number) {
      time += seconds
      held = advance(seconds) ? 0 : held + seconds
      if (held > HOLD) send(KUMIKO_PATTERNS[(shown + 1) % KUMIKO_PATTERNS.length])
    },
    dispose() {
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        object.geometry.dispose()
        materials.add(object.material)
        if (object instanceof THREE.InstancedMesh) object.dispose()
      })
      for (const material of materials) material.dispose()
      for (const texture of [grainTexture, paperTexture, haloTexture, field]) texture.dispose()
    },
  }
}
