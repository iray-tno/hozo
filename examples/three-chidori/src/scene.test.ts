import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BackSide,
  type BufferGeometry,
  DataTexture,
  DoubleSide,
  InstancedMesh,
  type Material,
  Mesh,
  ShaderLib,
  Vector2,
} from 'three'
import { DEPTH, PITCH, WIDTH } from './loom.ts'
import { createChidoriScene } from './scene.ts'
import {
  type Bar,
  barsOf,
  cutsOf,
  deepest,
  endsOf,
  FRAME,
  heightOf,
  isNotched,
  meshesOf,
  numberOf,
  play,
  type Study,
  settle,
  trianglesOf,
  uniformsOf,
} from './test-study.ts'
import { CHIDORI_PATTERNS, type ChidoriPattern, ROWS, WEAVES } from './weave.ts'
import { createNoiseTexture, createSoftTexture, type WoodLight, wood, woodDepth } from './wood.ts'

/** The upright bars that are in their places, the oldest first. */
function finished(study: Study) {
  return barsOf(study).uprights.filter(({ at }) => at < PITCH / 2 + 1e-3)
}

/** Whether an upright bar is this one of a pattern. */
function is(pattern: ChidoriPattern, own: number, { pieces }: Bar) {
  const { over, lightColumn, repeat } = WEAVES[pattern]
  const column = ((own % repeat) + repeat) % repeat
  const fronts = pieces.filter(isNotched).map(({ front }) => front > 0)
  return (
    fronts.length === ROWS &&
    fronts.every((front, row) => front === over(column, row)) &&
    pieces.every(({ light }) => light === lightColumn(column))
  )
}

test('no bar is ever in another, whatever is woven and however fast', () => {
  const study = createChidoriScene()
  let most = Number.NEGATIVE_INFINITY
  let frames = 0
  const watch = (every: number) => () => {
    frames += 1
    if (frames % every === 0) most = Math.max(most, deepest(study))
  }
  // All patterns, and the change from each to the next.
  play(study, 125, watch(7))
  assert.ok(most < 1e-3, `${most} deep`)
  for (const pattern of CHIDORI_PATTERNS) {
    study.go(pattern)
    settle(study, watch(3))
  }
  assert.ok(most < 1e-3, `${most} deep in a hurry`)
  assert.ok(most > -0.1, 'there is hardly any room to spare')
})

test('which takes notches of two thirds: with half of the depth nothing could move', () => {
  const study = createChidoriScene()
  let most = Number.NEGATIVE_INFINITY
  play(study, 1.05, () => {
    most = Math.max(most, deepest(study, DEPTH / 2))
  })
  assert.ok(most > 0.95, `${most}`)
})

test('every bar is one piece of wood from end to end, and straight if it is upright', () => {
  const study = createChidoriScene()
  play(study, 7.3)
  const { rows, uprights } = barsOf(study)
  assert.equal(rows.length, ROWS)
  for (const { pieces } of [...rows, ...uprights]) {
    pieces.slice(1).forEach((piece, i) => {
      const last = pieces[i]
      const lap = last.to - piece.from
      assert.ok(lap > 0 && lap < 0.05, `a gap of ${-lap}`)
      assert.ok(Math.abs(last.zTo - piece.zFrom) < 1e-4, 'a step')
      assert.notEqual(isNotched(last), isNotched(piece), 'there is wood between two notches')
      // The grain goes on, except where a bar across ends and the next one begins.
      const [middle, before] = [piece, last].map(({ from, to }) => (from + to) / 2)
      if (piece.seed !== last.seed) assert.ok(!isNotched(last), 'it ends in a notch')
      else assert.ok(Math.abs(piece.along - last.along - (middle - before)) < 1e-3)
      // Beside a notch the wood has a face on the side where the notch has none.
      const [notch, face] = isNotched(last) ? [last, piece.ends[0]] : [piece, last.ends[1]]
      assert.ok(face * (notch.front > 0 ? 1 : -1) < -0.1, 'one can look into the wood')
    })
  }
  for (const { pieces } of uprights) {
    assert.equal(new Set(pieces.map(({ seed, light }) => `${seed} ${light}`)).size, 1)
    assert.ok(pieces.every(({ zFrom, zTo }) => zFrom === 0 && zTo === 0))
    const [bottom, top] = [pieces[0], pieces[pieces.length - 1]]
    assert.ok(Math.abs(bottom.from + top.to) < 1e-4)
    assert.ok(Math.abs(bottom.ends[0]) < 1e-6 && Math.abs(top.ends[1]) < 1e-6)
    for (let row = 0; row < ROWS; row++) {
      const own = pieces.filter(isNotched)[row]
      assert.ok(Math.abs((own.from + own.to) / 2 - heightOf(row)) < 1e-4)
    }
  }
  // The page and the README say how many pieces there are.
  assert.equal([...rows, ...uprights].flatMap(({ pieces }) => pieces).length, 1361)
  // Those across are not all joined in one place.
  const joints = rows.map(({ pieces }) =>
    pieces.findIndex(({ seed }, i) => i > 0 && seed !== pieces[i - 1].seed),
  )
  assert.ok(new Set(joints).size > ROWS / 2)
})

test('a piece has a face at an end only where a notch has taken what is beside it', () => {
  const geometries = meshesOf(createChidoriScene()).map(({ geometry }) => geometry)
  for (const { faces, says } of geometries.flatMap(trianglesOf)) {
    assert.ok(faces.distanceTo(says) < 1e-5, 'a face looks where it does not face')
  }
  const areas = geometries.map((geometry) =>
    endsOf(geometry).map(({ area }) => Number(area.toFixed(3))),
  )
  const [whole, taken] = areas[3]
  assert.ok(taken > (whole * 2) / 3 - 0.02 && taken < whole * 0.7)
  // At a notch, two between notches, and the first and the last.
  assert.deepEqual(areas, [
    [0, 0],
    [taken, taken],
    [taken, taken],
    [whole, taken],
    [taken, whole],
  ])
})

test('what is cut stays as it is cut, and the lattice as it was woven', () => {
  const study = createChidoriScene()
  // From a lattice that has been of one pattern for longer than it is long.
  study.show('hozo')
  const cuts = new Map<number, string>()
  const woven = new Map<number, string>()
  let frames = 0
  const watch = () => {
    frames += 1
    if (frames % 9 > 0) return
    for (const [number, cut] of cutsOf(study)) {
      assert.equal(cuts.get(number) ?? cut, cut, `the notches for bar ${number} have changed`)
      cuts.set(number, cut)
    }
    for (const bar of barsOf(study).uprights) {
      const own = bar.pieces.map(({ front, light }) => `${front > 0} ${light}`).join()
      assert.equal(woven.get(numberOf(bar)) ?? own, own)
      woven.set(numberOf(bar), own)
      // It goes where it fits: in front of a bar across that is notched in front.
      const cut = cuts.get(numberOf(bar)) ?? assert.fail('it comes before its notches are cut')
      const backs = [...cut.matchAll(/\|(true|false)/g)].map(([, front]) => front === 'false')
      const fronts = bar.pieces.filter(isNotched).map(({ front }) => front > 0)
      assert.deepEqual(fronts, backs)
    }
  }
  play(study, 40, watch)
  study.go('houndstooth')
  settle(study, watch)
  study.go('plain')
  for (let i = 0; i < 40; i++) {
    study.advance(FRAME)
    watch()
  }
  // Also when it is changed again on the way.
  study.go('hozo')
  settle(study, watch)
  play(study, 30, watch)
  assert.ok(cuts.size > 150, `${cuts.size}`)
})

test('nothing jumps from one frame to the next', () => {
  const study = createChidoriScene()
  let last = barsOf(study)
  play(study, 5, () => {
    const next = barsOf(study)
    const [before, after] = [last, next].map(
      ({ uprights }) => new Map(uprights.map((bar) => [numberOf(bar), bar.at])),
    )
    const newest = Math.max(...after.keys())
    for (const [number, at] of after) {
      const was = before.get(number)
      if (was === undefined) continue
      const moved = was - at
      if (number < newest) assert.ok(moved > 0 && moved < 0.09, `a finished bar moves ${moved}`)
      else assert.ok(moved >= 0 && moved < 5.5, `the bar that comes in moves ${moved}`)
    }
    // The bars across are looked at in one place, close to the lattice and at the open end.
    for (const [place, most] of [
      [-2, 0.1],
      [0, 0.2],
      [10, 0.9],
    ]) {
      const outAt = ({ pieces }: Bar) => {
        const piece = pieces.find(({ to }) => to > place * PITCH) ?? assert.fail()
        const part = (place * PITCH - piece.from) / (piece.to - piece.from)
        return piece.zFrom + (piece.zTo - piece.zFrom) * part
      }
      next.rows.forEach((row, i) => {
        const moved = Math.abs(outAt(row) - outAt(last.rows[i]))
        assert.ok(moved < most, `a bar across moves ${moved} at ${place}`)
      })
    }
    last = next
  })
})

test('it weaves one pattern after another, for ever, without anything asked of it', () => {
  const study = createChidoriScene()
  const seen: { pattern: ChidoriPattern; from: number }[] = []
  const woven = new Map<number, Bar>()
  const watch = () => {
    const { uprights } = barsOf(study)
    const next = uprights[uprights.length - 1]
    if (woven.has(numberOf(next))) return
    woven.set(numberOf(next), next)
    if (seen.at(-1)?.pattern !== study.pattern) {
      seen.push({ pattern: study.pattern, from: numberOf(next) })
    }
    const { pattern, from } = seen[seen.length - 1]
    // What it says it weaves is what it weaves.
    if (seen.length > 1) assert.ok(is(pattern, numberOf(next) - from, next), `${pattern}`)
  }
  // A few times for every bar.
  play(study, 215, watch, 0.25)
  assert.ok(seen.length > CHIDORI_PATTERNS.length * 2)
  seen.forEach(({ pattern, from }, i) => {
    assert.equal(pattern, CHIDORI_PATTERNS[i % CHIDORI_PATTERNS.length])
    const next = seen[i + 1]
    if (i > 0 && next) assert.equal(next.from - from, WEAVES[pattern].long)
  })
  // The name does not keep anyone waiting.
  assert.ok(seen[1].from < 6)
})

test('a pattern that is asked for comes in at the open end, and then is there to be seen', () => {
  for (const pattern of ['hozo', 'houndstooth'] as const) {
    const study = createChidoriScene()
    study.show('plain')
    const before = cutsOf(study)
    study.go(pattern)
    assert.equal(study.pattern, pattern, 'the pattern is the one on its way')
    study.advance(FRAME)
    for (const [number, cut] of cutsOf(study)) {
      assert.equal(cut, before.get(number) ?? cut, 'what is in sight is not cut anew')
    }
    const seconds = settle(study)
    assert.ok(seconds > 3 && seconds < 8, `it took ${seconds}s`)
    const { full } = WEAVES[pattern]
    const bars = finished(study)
    const [old, own] = [bars.slice(0, -full), bars.slice(-full)]
    assert.ok(own.every((bar, i) => is(pattern, i, bar)))
    const first = Number(!is('plain', 0, old[0]))
    assert.ok(old.length > 5 && old.every((bar, i) => is('plain', first + i, bar)))
    // The last one is in its place, and nothing hangs in the air.
    assert.ok(Math.abs(bars[bars.length - 1].at - PITCH / 2) < 1e-3)
    assert.equal(study.advance(FRAME), false)
    assert.equal(study.pattern, pattern)
  }
})

test('asking for what is there already only finishes it', () => {
  const study = createChidoriScene()
  study.show('hozo')
  play(study, 1.05 * 5.5)
  study.go('hozo')
  settle(study)
  const { full, repeat } = WEAVES.hozo
  const bars = finished(study).slice(-full)
  assert.ok(bars.every((bar, i) => is('hozo', i, bar)))
  assert.equal(numberOf(bars[bars.length - 1]) % repeat, 0, 'the word after the one at the start')
  // And playing on goes on from there.
  play(study, 2.2)
  assert.equal(study.pattern, 'hozo')
})

test('showing a pattern is the whole lattice in it at once, at rest', () => {
  for (const pattern of CHIDORI_PATTERNS) {
    const study = createChidoriScene()
    play(study, 0.6)
    study.show(pattern)
    assert.equal(study.pattern, pattern)
    const { full, repeat } = WEAVES[pattern]
    const bars = finished(study)
    assert.ok(bars.length > 25)
    const first = full - bars.length + repeat * 9
    assert.ok(bars.every((bar, i) => is(pattern, first + i, bar)))
    for (const { at, pieces } of barsOf(study).rows) {
      assert.ok(pieces.every(({ light }) => light === WEAVES[pattern].lightRow(at)))
    }
    const still = JSON.stringify(barsOf(study))
    assert.equal(study.advance(FRAME), false)
    assert.ok(JSON.stringify(barsOf(study)) === still, 'something still moves')
  }
  // Without one, it is what was on its way, or else what is being woven.
  const study = createChidoriScene()
  study.go('houndstooth')
  study.advance(FRAME)
  study.show()
  assert.equal(study.pattern, 'houndstooth')
  assert.equal(study.advance(FRAME), false, 'it is still on its way')
  study.show()
  assert.equal(study.pattern, 'houndstooth')
})

test('cutting it open goes down to the middle of a bar across, and says when it is done', () => {
  const study = createChidoriScene()
  const material = () => meshesOf(study)[0].material as Material
  const cut = () => uniformsOf(material()).cut.value as number
  const hot = () => uniformsOf(material()).hot.value as number
  const top = Math.max(...barsOf(study).uprights[0].pieces.map(({ to }) => to))
  const high = () => study.lattice.position.y + study.lattice.scale.y
  assert.ok(cut() > top && hot() === 0 && Math.abs(high() - top) < 1e-6)
  study.cutOpen(true)
  let last = cut()
  let hottest = 0
  const seconds = settle(study, () => {
    assert.ok(cut() <= last)
    last = cut()
    hottest = Math.max(hottest, hot())
  })
  assert.ok(seconds > 1 && seconds < 2, `it took ${seconds}s`)
  assert.ok(Math.abs(cut()) < 1e-9 && hot() < 1e-9 && hottest > 0.99)
  // That is halfway through a bar across, or there would be nothing of it to see.
  assert.ok(heightOf(Math.floor(ROWS / 2)) === 0 && Math.abs(cut()) < WIDTH / 2)
  assert.ok(Math.abs(high()) < 1e-6, 'nothing is left above it to press')
  // It is woven on all the same.
  const count = numberOf(finished(study).at(-1) ?? assert.fail())
  play(study, 3)
  assert.ok(numberOf(finished(study).at(-1) ?? assert.fail()) > count && Math.abs(cut()) < 1e-9)
  study.cutOpen(false)
  settle(study)
  assert.ok(cut() > top)
  study.cutOpen(true)
  study.show()
  assert.ok(Math.abs(cut()) < 1e-9, 'at once, when nothing is to move')
  assert.equal(study.advance(FRAME), false)
})

test('the wood still finds its place in the shaders of Three.js', () => {
  // `onBeforeCompile` edits shader text. A chunk renamed by a new release would
  // not fail: the wood would be plain, or not cut, with nothing said.
  const light: WoodLight = {
    noise: { value: createNoiseTexture() },
    cut: { value: 1 },
    hot: { value: 0 },
    laid: { value: 0 },
    gone: { value: new Vector2(1, 2) },
  }
  const compile = (material: Material, name: 'standard' | 'depth') => {
    const { uniforms, vertexShader, fragmentShader } = ShaderLib[name]
    const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader }
    material.onBeforeCompile(shader as never, undefined as never)
    return { ...shader, uniforms: shader.uniforms as Record<string, unknown> }
  }
  const material = wood({ roughness: 0.6 }, light)
  const { uniforms, vertexShader, fragmentShader } = compile(material, 'standard')
  for (const [name, uniform] of Object.entries(light)) assert.ok(uniforms[name] === uniform)
  assert.match(vertexShader, /attribute vec4 bar;/)
  assert.match(vertexShader, /vPlace = \(instanceMatrix/)
  const at = (text: string) => {
    const found = fragmentShader.indexOf(text)
    assert.ok(found >= 0, `"${text}" is not in the shader`)
    return found
  }
  assert.ok(at('vec4 diffuseColor') < at('if (vPlace.y > cut) discard;'))
  assert.ok(at('diffuseColor.rgb *= grain(') < at('totalEmissiveRadiance += vec3('))
  assert.ok(at('#include <normal_fragment_begin>') < at('if (sawn) normal ='))
  assert.ok(at('#include <lights_pars_begin>') < at('#define receiveShadow'))
  assert.ok(at('#define receiveShadow') < at('void main()'))
  assert.ok(at('#include <lights_fragment_end>') < at('reflectedLight.indirectDiffuse *= reached;'))
  // Both sides, in one pass, or the inside of a cut bar would pass for its outside.
  assert.ok(material.side === DoubleSide && material.forceSinglePass && material.transparent)
  assert.equal(material.shadowSide, BackSide)
  // The shadows are of what the cut has left.
  const depth = compile(woodDepth(light), 'depth')
  assert.ok(depth.uniforms.cut === light.cut)
  assert.match(depth.vertexShader, /vHeight = \(instanceMatrix/)
  assert.match(depth.fragmentShader, /if \(vHeight > cut\) discard;/)
})

test('the textures are deterministic and DOM-free', () => {
  assert.equal(typeof globalThis.document, 'undefined')
  for (const create of [createNoiseTexture, createSoftTexture]) {
    const [first, second] = [create(), create()]
    assert.equal(first.image.data.length, first.image.width * first.image.height * 4)
    assert.deepEqual(first.image.data, second.image.data)
  }
})

test('disposing releases every geometry, material and texture, and what holds the pieces', () => {
  const study = createChidoriScene()
  const resources = new Set<BufferGeometry | Material | DataTexture | InstancedMesh>()
  study.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    resources.add(object.geometry)
    if (object instanceof InstancedMesh) resources.add(object)
    for (const material of [object.material, object.customDepthMaterial].flat()) {
      if (!material) continue
      resources.add(material)
      if (material.map instanceof DataTexture) resources.add(material.map)
      const { noise } = uniformsOf(material)
      if (noise?.value instanceof DataTexture) resources.add(noise.value)
    }
  })
  // Five kinds of pieces twice, the haze, what is pressed, two woods and two textures.
  assert.equal(resources.size, 5 + 5 + 2 + 2 + 2 + 2)
  let disposed = 0
  for (const resource of resources) {
    resource.addEventListener('dispose' as never, (() => disposed++) as never)
  }
  study.dispose()
  assert.equal(disposed, resources.size)
})
