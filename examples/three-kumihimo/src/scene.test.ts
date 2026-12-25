import assert from 'node:assert/strict'
import test from 'node:test'
import { type BufferGeometry, type Color, DataTexture, type Material, Mesh, ShaderLib } from 'three'
import { STRANDS } from './braid.ts'
import { dye, KUMIHIMO_PATTERNS, type KumihimoPattern } from './dye.ts'
import { createKumihimoScene } from './scene.ts'
import { createLines, createSoftTexture, silk, silkDepth } from './silk.ts'
import { FRAME, linesOf, play, pointsOf, settle, strandsOf, uniformsOf } from './test-study.ts'

/** Which pattern a strand is dyed for at a point, if it is one of them. */
function patternAt(strand: number, colour: Color, candidates: readonly KumihimoPattern[]) {
  return candidates.find((pattern) => {
    const [a, b] = [colour, dye(pattern)[strand]]
    return Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 1e-4
  })
}

function strandsThatChange(from: KumihimoPattern, to: KumihimoPattern) {
  const [old, next] = [dye(from), dye(to)]
  return old.flatMap((colour, strand) => (colour.equals(next[strand]) ? [] : [strand]))
}

test('the patterns differ in their silk alone, and dots are two strands that move together', () => {
  for (const pattern of KUMIHIMO_PATTERNS) assert.equal(dye(pattern).length, STRANDS)
  const names = KUMIHIMO_PATTERNS.map((pattern) =>
    dye(pattern)
      .map((colour) => colour.getHexString())
      .join(),
  )
  assert.equal(new Set(names).size, KUMIHIMO_PATTERNS.length)
  // As printed: the other colour starts from 5 and 21.
  const dots = dye('dots').map((colour) => colour.getHexString())
  assert.equal(dots[0], dots[4])
  assert.equal(dots.filter((colour) => colour === dots[0]).length, 2)
  // And here one colour is in 4, 5, 20 and 21, another in 13 and 29, a third in 12 and 28.
  const swirl = dye('swirl').map((colour) => colour.getHexString())
  assert.deepEqual([swirl[0], swirl[2], swirl[4]], [swirl[6], swirl[6], swirl[6]])
  assert.ok(swirl[1] === swirl[5] && swirl[3] === swirl[7] && swirl[1] !== swirl[3])
})

test('it braids one pattern after another, for ever, without anything asked of it', () => {
  const study = createKumihimoScene()
  const seen: KumihimoPattern[] = [study.pattern]
  play(study, 190, () => {
    if (seen.at(-1) !== study.pattern) seen.push(study.pattern)
  })
  assert.ok(seen.length > KUMIHIMO_PATTERNS.length * 2)
  seen.forEach((pattern, i) => {
    assert.equal(pattern, KUMIHIMO_PATTERNS[i % KUMIHIMO_PATTERNS.length])
  })
  for (const line of linesOf(study)) {
    for (const { place, colour, made } of line) {
      assert.ok([...place, ...colour, made].every(Number.isFinite))
    }
  }
})

test('nothing in view jumps from frame to frame, also when a new silk begins', () => {
  const study = createKumihimoScene()
  const { count, read } = pointsOf(study)
  const watched = Array.from({ length: STRANDS }, (_, strand) =>
    [30, 150, 290, count - 2].map((point) => ({ strand, point, ...read(strand, point) })),
  ).flat()
  // Long enough for the first pattern to leave by the other end.
  play(study, 90, () => {
    for (const last of watched) {
      const { strand, point } = last
      const next = read(strand, point)
      if (next.loose === 0) {
        // The rows move up with the silk: the same silk is a few points further down.
        const back = Math.round((next.made - last.made) * 7)
        const same = back === 0 ? next : read(strand, point - back)
        assert.ok(Math.abs(same.made - last.made) < 1e-3, 'a point of the cord is on new silk')
        assert.ok(same.place.distanceTo(last.place) < 0.4)
        assert.ok(same.colour.equals(last.colour), 'what is braided in changes its colour')
      } else assert.ok(next.place.distanceTo(last.place) < 14, 'the hand jumps')
      Object.assign(last, next)
    }
  })
})

test('a new pattern comes in along the silk, and the cord before it stays as it was', () => {
  const study = createKumihimoScene()
  play(study, 1.3)
  study.go('swirl')
  assert.equal(study.pattern, 'swirl', 'the pattern is the one on its way')
  const patterns = () =>
    linesOf(study).map((line, strand) =>
      line.map(({ colour }) => patternAt(strand, colour, ['dots', 'swirl'])),
    )
  // Some strands have the same colour in both.
  const other = strandsThatChange('dots', 'swirl')
  assert.ok(other.length > 4)
  for (let i = 0; i < 16; i++) study.advance(FRAME)
  for (const strand of other) {
    const line = patterns()[strand]
    assert.equal(line[0], 'dots')
    assert.equal(line.at(-1), 'swirl')
  }
  assert.ok(
    linesOf(study).every((line, strand) => {
      const cord = line.filter(({ loose }) => loose === 0)
      return cord.every(({ colour }) => patternAt(strand, colour, ['dots']) === 'dots')
    }),
    'it has not reached the cord yet',
  )
  settle(study)
  // Both are on the cord now, with a short stretch between them.
  for (const strand of other) {
    const line = linesOf(study)[strand]
    const own = patterns()[strand]
    const [first, last] = [own.indexOf('swirl'), own.lastIndexOf('dots')]
    assert.ok(last > 40 && first > last && first - last < 9, `${last} to ${first}`)
    const braided = line.filter(({ loose }, i) => loose === 0 && i >= first).length
    assert.ok(braided / 7 > 12, 'enough of it to see what it is')
  }
  assert.equal(study.advance(FRAME), false)
})

test('changing it again on the way loses nothing that is already dyed', () => {
  const study = createKumihimoScene()
  const strand = 1
  const order = () =>
    linesOf(study)
      [strand].map(({ colour }) => patternAt(strand, colour, KUMIHIMO_PATTERNS))
      .filter((pattern) => pattern !== undefined)
      .filter((pattern, i, all) => pattern !== all[i - 1])
  study.go('swirl')
  for (let i = 0; i < 12; i++) study.advance(FRAME)
  assert.deepEqual(order(), ['dots', 'swirl'])
  study.go('stripes')
  assert.equal(study.pattern, 'stripes')
  // On their way to the cord they are all there, one after the other.
  for (let i = 0; i < 4; i++) study.advance(FRAME)
  assert.deepEqual(order(), ['dots', 'swirl', 'stripes'])
  settle(study)
  assert.equal(order().at(-1), 'stripes')
})

test('showing a pattern is the whole cord in it at once, at rest', () => {
  for (const pattern of KUMIHIMO_PATTERNS) {
    const study = createKumihimoScene()
    play(study, 0.4)
    study.show(pattern)
    assert.equal(study.pattern, pattern)
    for (const [strand, line] of linesOf(study).entries()) {
      for (const { colour } of line) assert.equal(patternAt(strand, colour, [pattern]), pattern)
    }
    const still = linesOf(study).map((line) => line.map(({ place }) => place.toArray()))
    assert.equal(study.advance(FRAME), false)
    assert.deepEqual(
      linesOf(study).map((line) => line.map(({ place }) => place.toArray())),
      still,
    )
  }
  // Without one, it is what was on its way.
  const study = createKumihimoScene()
  study.go('stripes')
  study.advance(FRAME)
  study.show()
  assert.equal(study.pattern, 'stripes')
  assert.equal(study.advance(FRAME), false)
})

test('looking through the silk makes threads of it, and says when it has', () => {
  const study = createKumihimoScene()
  const thin = () => uniformsOf(strandsOf(study).material as Material).thin.value
  assert.equal(thin(), 0)
  study.lookThrough(true)
  const seconds = settle(study)
  assert.equal(thin(), 1)
  assert.ok(seconds > 0.3 && seconds < 2, `it took ${seconds}s`)
  study.go('swirl')
  settle(study)
  assert.equal(thin(), 1, 'also in another silk')
  study.lookThrough(false)
  settle(study)
  assert.equal(thin(), 0)
  study.lookThrough(true)
  study.show()
  assert.equal(thin(), 1, 'at once, when nothing is to move')
  study.lookThrough(false)
  study.show()
  assert.equal(thin(), 0)
})

test('the silk still finds its place in the shaders of Three.js', () => {
  // `onBeforeCompile` edits shader text. A chunk renamed by a new release would
  // not fail: the strands would be gone, or plain, with nothing said.
  const light = { lines: { value: createLines(4, 1).texture }, thin: { value: 0 } }
  const compile = (material: Material, name: 'standard' | 'depth') => {
    const { uniforms, vertexShader, fragmentShader } = ShaderLib[name]
    const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader }
    material.onBeforeCompile(shader as never, undefined as never)
    const given = shader.uniforms as Record<string, unknown>
    assert.ok(given.lines === light.lines && given.thin === light.thin)
    return shader
  }
  const { vertexShader, fragmentShader } = compile(silk({}, light), 'standard')
  assert.match(vertexShader, /vec4 strand\(out vec3 along/)
  assert.match(vertexShader, /vec3 transformed = place\.xyz;/)
  assert.doesNotMatch(vertexShader, /#include <begin(normal)?_vertex>/)
  const at = (text: string) => {
    const found = fragmentShader.indexOf(text)
    assert.ok(found >= 0, `"${text}" is not in the shader`)
    return found
  }
  assert.ok(at('vec4 diffuseColor') < at('diffuseColor.rgb *= vDye;'))
  assert.ok(at('vec3 totalEmissiveRadiance') < at('totalEmissiveRadiance += vDye'))
  assert.ok(at('#include <normal_fragment_begin>') < at('normal = normalize(normal + '))
  assert.ok(at('#include <lights_physical_pars_fragment>') < at('#define RE_Direct RE_Direct_Silk'))
  assert.ok(at('#define RE_Direct RE_Direct_Silk') < at('#include <lights_fragment_begin>'))
  assert.ok(at('#include <opaque_fragment>') < at('gl_FragColor.a *= 1.0 - smoothstep(fogNear'))
  assert.ok(silk({}, light).transparent, 'or it could not fade')
  // The shadows are of the same strands.
  assert.match(compile(silkDepth(light), 'depth').vertexShader, /transformed = strand\(along/)
})

test('the glow is a deterministic DOM-free image', () => {
  assert.equal(typeof globalThis.document, 'undefined')
  const [first, second] = [createSoftTexture(), createSoftTexture()]
  assert.equal(first.image.data.length, first.image.width * first.image.height * 4)
  assert.deepEqual(first.image.data, second.image.data)
})

test('disposing releases every geometry, material and texture', () => {
  const study = createKumihimoScene()
  const resources = new Set<BufferGeometry | Material | DataTexture>()
  study.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    resources.add(object.geometry)
    for (const material of [object.material, object.customDepthMaterial].flat()) {
      if (!material) continue
      resources.add(material)
      if (material.map instanceof DataTexture) resources.add(material.map)
      const { lines } = uniformsOf(material)
      if (lines?.value instanceof DataTexture) resources.add(lines.value)
    }
  })
  assert.equal(resources.size, 3 + 4 + 2)
  let disposed = 0
  for (const resource of resources) {
    resource.addEventListener('dispose' as never, (() => disposed++) as never)
  }
  study.dispose()
  assert.equal(disposed, resources.size)
})
