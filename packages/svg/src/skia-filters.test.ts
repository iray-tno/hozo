import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import {
  createHozoFilterElement,
  type FeComponentTransferFunctionProps,
  type FeComponentTransferProps,
  type FeConvolveMatrixProps,
  type FeDiffuseLightingProps,
  type FeDisplacementMapProps,
  type FeDistantLightProps,
  type FeImageProps,
  type FeMorphologyProps,
  type FePointLightProps,
  type FeSpecularLightingProps,
  type FeSpotLightProps,
  type FeTileProps,
  type FeTurbulenceProps,
} from './filter-elements.ts'
import { extractSvgFilterScene, hasHozoSkiaFilter } from './filter-graph.ts'
import { Svg } from './index.tsx'
import {
  buildComponentTransferSksl,
  buildSkiaFilterGraph,
  computeAspectRatioRect,
  distantLightDirection,
  evaluateComponentTransfer,
  renderSvgFilterSceneToPicture,
  SKIA_BLEND_MODE,
  SKIA_COLOR_CHANNEL,
  SKIA_TILE_MODE,
  type SkiaFilterRuntime,
  type SkRectLike,
  svgColorMatrixValues,
} from './skia-filters.ts'

export interface RecordedSkiaCall {
  op: string
  args: unknown[]
  id: string
}

export function createMockSkiaRuntime() {
  const calls: RecordedSkiaCall[] = []
  let seq = 0
  const record = (op: string, ...args: unknown[]) => {
    const id = `${op}#${++seq}`
    calls.push({ op, args, id })
    return { __skiaId: id, op, args }
  }
  const skia: SkiaFilterRuntime = {
    XYWHRect: (x, y, width, height): SkRectLike => ({ x, y, width, height }),
    Color: (color) => ({ __color: color }),
    Paint: () => ({
      setImageFilter: (filter) => {
        record('Paint.setImageFilter', filter)
      },
    }),
    PictureRecorder: () => ({
      beginRecording: (bounds) => {
        record('PictureRecorder.beginRecording', bounds)
        return {
          saveLayer: (paint) => {
            record('Canvas.saveLayer', paint)
            return 1
          },
          restore: () => {
            record('Canvas.restore')
          },
          drawSvg: (dom, width, height) => {
            record('Canvas.drawSvg', dom, width, height)
          },
        }
      },
      finishRecordingAsPicture: () => record('PictureRecorder.finish'),
    }),
    SVG: {
      MakeFromString: (str) => record('SVG.MakeFromString', str),
    },
    RuntimeEffect: {
      Make: (sksl) => {
        record('RuntimeEffect.Make', sksl)
        return { source: () => sksl }
      },
    },
    RuntimeShaderBuilder: (effect) => {
      const uniforms: Record<string, readonly number[]> = {}
      const builder = {
        effect,
        uniforms,
        setUniform: (name: string, value: readonly number[]) => {
          uniforms[name] = value
          record('RuntimeShaderBuilder.setUniform', name, value)
        },
      }
      record('RuntimeShaderBuilder', effect.source())
      return builder
    },
    ColorFilter: {
      MakeMatrix: (matrix) => record('ColorFilter.MakeMatrix', matrix),
    },
    Shader: {
      MakeColor: (color) => record('Shader.MakeColor', color),
      MakeTurbulence: (...args) => record('Shader.MakeTurbulence', ...args),
      MakeFractalNoise: (...args) => record('Shader.MakeFractalNoise', ...args),
    },
    ImageFilter: {
      MakeOffset: (...args) => record('ImageFilter.MakeOffset', ...args),
      MakeBlur: (...args) => record('ImageFilter.MakeBlur', ...args),
      MakeColorFilter: (...args) => record('ImageFilter.MakeColorFilter', ...args),
      MakeDropShadow: (...args) => record('ImageFilter.MakeDropShadow', ...args),
      MakeErode: (...args) => record('ImageFilter.MakeErode', ...args),
      MakeDilate: (...args) => record('ImageFilter.MakeDilate', ...args),
      MakeBlend: (...args) => record('ImageFilter.MakeBlend', ...args),
      MakeArithmetic: (...args) => record('ImageFilter.MakeArithmetic', ...args),
      MakeDisplacementMap: (...args) => record('ImageFilter.MakeDisplacementMap', ...args),
      MakeMatrixConvolution: (...args) => record('ImageFilter.MakeMatrixConvolution', ...args),
      MakeMerge: (...args) => record('ImageFilter.MakeMerge', ...args),
      MakeShader: (...args) => record('ImageFilter.MakeShader', ...args),
      MakeTile: (...args) => record('ImageFilter.MakeTile', ...args),
      MakeImage: (...args) => record('ImageFilter.MakeImage', ...args),
      MakeEmpty: () => record('ImageFilter.MakeEmpty'),
      MakeRuntimeShader: (...args) => record('ImageFilter.MakeRuntimeShader', ...args),
      MakeDistantLitDiffuse: (...args) => record('ImageFilter.MakeDistantLitDiffuse', ...args),
      MakePointLitDiffuse: (...args) => record('ImageFilter.MakePointLitDiffuse', ...args),
      MakeSpotLitDiffuse: (...args) => record('ImageFilter.MakeSpotLitDiffuse', ...args),
      MakeDistantLitSpecular: (...args) => record('ImageFilter.MakeDistantLitSpecular', ...args),
      MakePointLitSpecular: (...args) => record('ImageFilter.MakePointLitSpecular', ...args),
      MakeSpotLitSpecular: (...args) => record('ImageFilter.MakeSpotLitSpecular', ...args),
    },
  }
  return { skia, calls }
}

const NativeFeMorphology = createHozoFilterElement<FeMorphologyProps>('FeMorphology')
const NativeFeDisplacementMap = createHozoFilterElement<FeDisplacementMapProps>('FeDisplacementMap')

test('hasHozoSkiaFilter engages only for the 16 Hozo-owned extended filter primitives', () => {
  const plain = createElement(
    Svg.Defs,
    {},
    createElement(
      Svg.Filter,
      { id: 'basic' },
      createElement(Svg.FeGaussianBlur, { stdDeviation: '2' }),
    ),
  )
  assert.equal(hasHozoSkiaFilter(plain), false)

  const extended = createElement(
    Svg.Defs,
    {},
    createElement(
      Svg.Filter,
      { id: 'thick' },
      createElement(NativeFeMorphology, { operator: 'dilate', radius: '2' }),
    ),
  )
  assert.equal(hasHozoSkiaFilter(extended), true)
})

test('extractSvgFilterScene preserves defs, painter order, and strips filter on filtered layers', () => {
  const scene = extractSvgFilterScene({ width: 120, height: 80, viewBox: '0 0 120 80' }, [
    createElement(
      Svg.Defs,
      { key: 'defs' },
      createElement(
        Svg.LinearGradient,
        { id: 'grad', x1: '0%', y1: '0%', x2: '100%', y2: '0%' },
        createElement(Svg.Stop, { offset: '0%', stopColor: '#2563eb' }),
        createElement(Svg.Stop, { offset: '100%', stopColor: '#10b981' }),
      ),
      createElement(
        Svg.Filter,
        { id: 'thick', x: '-20%', y: '-20%', width: '140%', height: '140%' },
        createElement(NativeFeMorphology, {
          in: 'SourceGraphic',
          operator: 'dilate',
          radius: '2 3',
          result: 'expanded',
        }),
      ),
    ),
    createElement(Svg.Rect, { key: 'bg', width: 120, height: 80, fill: 'url(#grad)' }),
    createElement(Svg.Circle, {
      key: 'dot',
      cx: 60,
      cy: 40,
      r: 20,
      fill: '#ffffff',
      strokeWidth: 2,
      filter: 'url(#thick)',
    }),
  ])

  assert.equal(scene.width, 120)
  assert.equal(scene.height, 80)
  assert.deepEqual(scene.viewBox, [0, 0, 120, 80])
  assert.equal(scene.filters.size, 1)
  assert.equal(scene.layers.length, 2)
  assert.equal(scene.layers[0]?.kind, 'unfiltered')
  assert.match(scene.layers[0]!.svgXml, /<linearGradient id="grad"/)
  assert.match(scene.layers[0]!.svgXml, /stop-color="#2563eb"/)
  assert.equal(scene.layers[1]?.kind, 'filtered')
  if (scene.layers[1]?.kind === 'filtered') {
    assert.equal(scene.layers[1].filterId, 'thick')
    assert.match(scene.layers[1].svgXml, /stroke-width="2"/)
    assert.doesNotMatch(scene.layers[1].svgXml, /filter="url/)
  }
})

test('buildSkiaFilterGraph compiles FeMorphology, FeDisplacementMap, SourceAlpha, and standard DAG chains', () => {
  const scene = extractSvgFilterScene(
    { width: 100, height: 100 },
    createElement(
      Svg.Defs,
      {},
      createElement(
        Svg.Filter,
        { id: 'chain' },
        createElement(Svg.FeGaussianBlur, {
          in: 'SourceAlpha',
          stdDeviation: '2 4',
          edgeMode: 'duplicate',
          result: 'blurred',
        }),
        createElement(NativeFeMorphology, {
          in: 'blurred',
          operator: 'dilate',
          radius: '3 1',
          result: 'thick',
        }),
        createElement(NativeFeMorphology, {
          in: 'thick',
          operator: 'erode',
          radius: '1',
          result: 'eroded',
        }),
        createElement(NativeFeDisplacementMap, {
          in: 'SourceGraphic',
          in2: 'eroded',
          scale: 12,
          xChannelSelector: 'R',
          yChannelSelector: 'G',
          result: 'warped',
        }),
        createElement(Svg.FeComposite, {
          in: 'warped',
          in2: 'SourceGraphic',
          operator: 'arithmetic',
          k1: 0,
          k2: 0.7,
          k3: 0.3,
          k4: 0,
          result: 'comp',
        }),
        createElement(Svg.FeBlend, {
          in: 'comp',
          in2: 'SourceGraphic',
          mode: 'multiply',
          result: 'blended',
        }),
        createElement(Svg.FeMerge, {}, [
          createElement(Svg.FeMergeNode, { key: 'a', in: 'blended' }),
          createElement(Svg.FeMergeNode, { key: 'b', in: 'SourceGraphic' }),
        ]),
      ),
    ),
  )

  const { skia, calls } = createMockSkiaRuntime()
  const filter = buildSkiaFilterGraph(skia, scene.filters.get('chain')!, {
    width: 100,
    height: 100,
  })
  assert.ok(filter)

  const blur = calls.find((c) => c.op === 'ImageFilter.MakeBlur')
  assert.ok(blur)
  assert.equal(blur.args[0], 2)
  assert.equal(blur.args[1], 4)
  assert.equal(blur.args[2], SKIA_TILE_MODE.Clamp)

  const dilate = calls.find((c) => c.op === 'ImageFilter.MakeDilate')
  assert.ok(dilate)
  assert.equal(dilate.args[0], 3)
  assert.equal(dilate.args[1], 1)

  const erode = calls.find((c) => c.op === 'ImageFilter.MakeErode')
  assert.ok(erode)
  assert.equal(erode.args[0], 1)
  assert.equal(erode.args[1], 1)

  const displace = calls.find((c) => c.op === 'ImageFilter.MakeDisplacementMap')
  assert.ok(displace)
  assert.equal(displace.args[0], SKIA_COLOR_CHANNEL.R)
  assert.equal(displace.args[1], SKIA_COLOR_CHANNEL.G)
  assert.equal(displace.args[2], 12)
  // in2 ('eroded') is the displacement map argument, in ('SourceGraphic') is null color input.
  assert.deepEqual(displace.args[3], { __skiaId: erode.id, op: erode.op, args: erode.args })
  assert.equal(displace.args[4], null)

  const blend = calls.find((c) => c.op === 'ImageFilter.MakeBlend')
  assert.ok(blend)
  assert.equal(blend.args[0], SKIA_BLEND_MODE.Multiply)

  const merge = calls.find((c) => c.op === 'ImageFilter.MakeMerge')
  assert.ok(merge)
  assert.equal((merge.args[0] as unknown[]).length, 2)
})

test('svgColorMatrixValues implements saturate, hueRotate, and luminanceToAlpha', () => {
  const gray = svgColorMatrixValues('saturate', [0])
  assert.equal(gray.length, 20)
  assert.ok(Math.abs(gray[0]! - 0.213) < 1e-6)
  assert.ok(Math.abs(gray[1]! - 0.715) < 1e-6)
  assert.ok(Math.abs(gray[2]! - 0.072) < 1e-6)

  const rot0 = svgColorMatrixValues('hueRotate', [0])
  assert.ok(Math.abs(rot0[0]! - 1) < 1e-6)
  assert.ok(Math.abs(rot0[6]! - 1) < 1e-6)
  assert.ok(Math.abs(rot0[12]! - 1) < 1e-6)

  const luma = svgColorMatrixValues('luminanceToAlpha', [])
  assert.equal(luma[15], 0.2126)
  assert.equal(luma[16], 0.7152)
  assert.equal(luma[17], 0.0722)
})

const NativeFeConvolveMatrix = createHozoFilterElement<FeConvolveMatrixProps>('FeConvolveMatrix')
const NativeFeComponentTransfer =
  createHozoFilterElement<FeComponentTransferProps>('FeComponentTransfer')
const NativeFeFuncR = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncR')
const NativeFeFuncG = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncG')
const NativeFeFuncB = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncB')
const NativeFeFuncA = createHozoFilterElement<FeComponentTransferFunctionProps>('FeFuncA')

test('FeConvolveMatrix reverses kernel for W3C convolution, computes default divisor/target, and maps edgeMode/preserveAlpha', () => {
  const scene = extractSvgFilterScene(
    { width: 100, height: 100 },
    createElement(
      Svg.Defs,
      {},
      createElement(
        Svg.Filter,
        { id: 'conv' },
        createElement(NativeFeConvolveMatrix, {
          in: 'SourceGraphic',
          order: '3 3',
          kernelMatrix: '1 2 3 4 5 6 7 8 9',
          bias: 0.1,
          edgeMode: 'wrap',
          preserveAlpha: true,
        }),
      ),
      createElement(
        Svg.Filter,
        { id: 'edge' },
        createElement(NativeFeConvolveMatrix, {
          order: '3 1',
          kernelMatrix: '-1 0 1',
          targetX: 0,
          edgeMode: 'none',
        }),
      ),
    ),
  )

  const { skia, calls } = createMockSkiaRuntime()
  buildSkiaFilterGraph(skia, scene.filters.get('conv')!, { width: 100, height: 100 })
  const conv = calls.find((c) => c.op === 'ImageFilter.MakeMatrixConvolution')
  assert.ok(conv)
  assert.equal(conv.args[0], 3)
  assert.equal(conv.args[1], 3)
  assert.deepEqual(conv.args[2], [9, 8, 7, 6, 5, 4, 3, 2, 1])
  assert.ok(Math.abs((conv.args[3] as number) - 1 / 45) < 1e-9)
  assert.equal(conv.args[4], 0.1)
  assert.equal(conv.args[5], 1)
  assert.equal(conv.args[6], 1)
  assert.equal(conv.args[7], SKIA_TILE_MODE.Repeat)
  assert.equal(conv.args[8], false)

  // Zero-sum kernel defaults divisor to 1 (gain = 1) rather than dividing by zero.
  const { skia: skia2, calls: calls2 } = createMockSkiaRuntime()
  buildSkiaFilterGraph(skia2, scene.filters.get('edge')!, { width: 100, height: 100 })
  const edge = calls2.find((c) => c.op === 'ImageFilter.MakeMatrixConvolution')
  assert.ok(edge)
  assert.deepEqual(edge.args[2], [1, 0, -1])
  assert.equal(edge.args[3], 1)
  assert.equal(edge.args[5], 0)
  assert.equal(edge.args[6], 0)
  assert.equal(edge.args[7], SKIA_TILE_MODE.Decal)
  assert.equal(edge.args[8], true)
})

test('FeComponentTransfer compiles all 5 transfer functions to SkSL and matches W3C RGBA math', () => {
  const scene = extractSvgFilterScene(
    { width: 100, height: 100 },
    createElement(
      Svg.Defs,
      {},
      createElement(
        Svg.Filter,
        { id: 'transfer' },
        createElement(
          NativeFeComponentTransfer,
          { in: 'SourceGraphic', result: 'toned' },
          createElement(NativeFeFuncR, { type: 'linear', slope: 0.5, intercept: 0.25 }),
          createElement(NativeFeFuncG, { type: 'gamma', amplitude: 1, exponent: 2, offset: 0 }),
          createElement(NativeFeFuncB, { type: 'table', tableValues: '0 0.2 1' }),
          createElement(NativeFeFuncA, { type: 'discrete', tableValues: '0.25 0.75' }),
        ),
      ),
    ),
  )

  const def = scene.filters.get('transfer')!
  const prim = def.primitives[0]!
  assert.equal(prim.kind, 'FeComponentTransfer')
  if (prim.kind !== 'FeComponentTransfer') throw new Error('expected FeComponentTransfer')

  const [r, g, b, a] = evaluateComponentTransfer([0.5, 0.5, 0.75, 0.2], prim.funcs)
  assert.ok(Math.abs(r - 0.5) < 1e-6)
  assert.ok(Math.abs(g - 0.25) < 1e-6)
  // table [0, 0.2, 1] at 0.75 => midpoint between 0.2 and 1.0 = 0.6
  assert.ok(Math.abs(b - 0.6) < 1e-6)
  // discrete [0.25, 0.75] at 0.2 => bucket 0 = 0.25
  assert.ok(Math.abs(a - 0.25) < 1e-6)

  const sksl = buildComponentTransferSksl(prim.funcs)
  assert.match(sksl, /uniform shader input;/)
  assert.match(sksl, /transferR\(rgb\.r\)/)
  assert.match(sksl, /pow\(x, 2\.0\)/)
  assert.match(sksl, /mix\(0\.2, 1\.0/)

  const { skia, calls } = createMockSkiaRuntime()
  buildSkiaFilterGraph(skia, def, { width: 100, height: 100 })
  assert.equal(calls.filter((c) => c.op === 'RuntimeEffect.Make').length, 1)
  const runtimeCall = calls.find((c) => c.op === 'ImageFilter.MakeRuntimeShader')
  assert.ok(runtimeCall)
  assert.equal(runtimeCall.args[1], 'input')
  assert.equal(runtimeCall.args[2], null)

  // Compiling the same transfer twice reuses the cached SkRuntimeEffect.
  buildSkiaFilterGraph(skia, def, { width: 100, height: 100 })
  assert.equal(calls.filter((c) => c.op === 'RuntimeEffect.Make').length, 1)
})

const NativeFeTurbulence = createHozoFilterElement<FeTurbulenceProps>('FeTurbulence')
const NativeFeTile = createHozoFilterElement<FeTileProps>('FeTile')
const NativeFeImage = createHozoFilterElement<FeImageProps>('FeImage')

test('FeTurbulence compiles fractalNoise and turbulence shaders with stitchTiles bounds', () => {
  const scene = extractSvgFilterScene(
    { width: 200, height: 100 },
    createElement(
      Svg.Defs,
      {},
      createElement(
        Svg.Filter,
        { id: 'noise', filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: 80, height: 60 },
        createElement(NativeFeTurbulence, {
          type: 'fractalNoise',
          baseFrequency: '0.04 0.08',
          numOctaves: 3,
          seed: 7,
          stitchTiles: 'stitch',
          result: 'f',
        }),
        createElement(NativeFeTurbulence, {
          type: 'turbulence',
          baseFrequency: '0.02',
          numOctaves: 2,
          seed: 1,
          stitchTiles: 'noStitch',
        }),
      ),
    ),
  )

  const { skia, calls } = createMockSkiaRuntime()
  buildSkiaFilterGraph(skia, scene.filters.get('noise')!, { width: 200, height: 100 })

  const fractal = calls.find((c) => c.op === 'Shader.MakeFractalNoise')
  assert.ok(fractal)
  assert.deepEqual(fractal.args, [0.04, 0.08, 3, 7, 80, 60])

  const turb = calls.find((c) => c.op === 'Shader.MakeTurbulence')
  assert.ok(turb)
  assert.deepEqual(turb.args, [0.02, 0.02, 2, 1, 0, 0])

  assert.equal(calls.filter((c) => c.op === 'ImageFilter.MakeShader').length, 2)
})

test('FeTile tiles the input subregion onto the target subregion and FeImage applies preserveAspectRatio', () => {
  const scene = extractSvgFilterScene(
    { width: 100, height: 100 },
    createElement(
      Svg.Defs,
      {},
      createElement(
        Svg.Filter,
        { id: 'imgTile', filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: 100, height: 100 },
        createElement(NativeFeImage, {
          href: 'https://example.com/tile.png',
          x: 0,
          y: 0,
          width: 20,
          height: 20,
          preserveAspectRatio: 'xMaxYMid meet',
          result: 'stamp',
        }),
        createElement(NativeFeTile, {
          in: 'stamp',
          x: 0,
          y: 0,
          width: 100,
          height: 100,
        }),
      ),
    ),
  )

  assert.deepEqual(scene.imageHrefs, ['https://example.com/tile.png'])

  // 10x20 image into 20x20 box with xMaxYMid meet -> 10x20 aligned to right edge (x=10).
  const fitted = computeAspectRatioRect(
    10,
    20,
    { x: 0, y: 0, width: 20, height: 20 },
    'xMaxYMid meet',
  )
  assert.deepEqual(fitted, { x: 10, y: 0, width: 10, height: 20 })

  const mockImage = { width: () => 10, height: () => 20 }
  const { skia, calls } = createMockSkiaRuntime()
  buildSkiaFilterGraph(skia, scene.filters.get('imgTile')!, {
    width: 100,
    height: 100,
    images: new Map([['https://example.com/tile.png', mockImage]]),
  })

  const makeImage = calls.find((c) => c.op === 'ImageFilter.MakeImage')
  assert.ok(makeImage)
  assert.deepEqual(makeImage.args[1], { x: 0, y: 0, width: 10, height: 20 })
  assert.deepEqual(makeImage.args[2], { x: 10, y: 0, width: 10, height: 20 })

  const makeTile = calls.find((c) => c.op === 'ImageFilter.MakeTile')
  assert.ok(makeTile)
  assert.deepEqual(makeTile.args[0], { x: 0, y: 0, width: 20, height: 20 })
  assert.deepEqual(makeTile.args[1], { x: 0, y: 0, width: 100, height: 100 })

  // Without loaded image, FeImage degrades safely to MakeEmpty instead of throwing.
  const { skia: emptySkia, calls: emptyCalls } = createMockSkiaRuntime()
  buildSkiaFilterGraph(emptySkia, scene.filters.get('imgTile')!, { width: 100, height: 100 })
  assert.ok(emptyCalls.some((c) => c.op === 'ImageFilter.MakeEmpty'))
})

const NativeFeDiffuseLighting = createHozoFilterElement<FeDiffuseLightingProps>('FeDiffuseLighting')
const NativeFeSpecularLighting =
  createHozoFilterElement<FeSpecularLightingProps>('FeSpecularLighting')
const NativeFeDistantLight = createHozoFilterElement<FeDistantLightProps>('FeDistantLight')
const NativeFePointLight = createHozoFilterElement<FePointLightProps>('FePointLight')
const NativeFeSpotLight = createHozoFilterElement<FeSpotLightProps>('FeSpotLight')

test('distantLightDirection computes unit vectors from W3C azimuth and elevation degrees', () => {
  const zenith = distantLightDirection(0, 90)
  assert.ok(Math.abs(zenith.x) < 1e-9)
  assert.ok(Math.abs(zenith.y) < 1e-9)
  assert.ok(Math.abs(zenith.z - 1) < 1e-9)

  const diag = distantLightDirection(45, 60)
  const len = Math.hypot(diag.x, diag.y, diag.z)
  assert.ok(Math.abs(len - 1) < 1e-9)
  assert.ok(Math.abs(diag.z - Math.sin(Math.PI / 3)) < 1e-9)
})

test('FeDiffuseLighting and FeSpecularLighting compile distant, point, and spot lights into Skia', () => {
  const scene = extractSvgFilterScene(
    { width: 100, height: 100 },
    createElement(
      Svg.Defs,
      {},
      createElement(
        Svg.Filter,
        { id: 'lights' },
        createElement(
          NativeFeDiffuseLighting,
          { in: 'SourceAlpha', surfaceScale: 3, diffuseConstant: 0.8, lightingColor: '#ffe4b5' },
          createElement(NativeFeDistantLight, { azimuth: 45, elevation: 60 }),
        ),
        createElement(
          NativeFeDiffuseLighting,
          { surfaceScale: 2, diffuseConstant: 1.2, lightingColor: '#ffffff' },
          createElement(NativeFePointLight, { x: 20, y: 30, z: 50 }),
        ),
        createElement(
          NativeFeDiffuseLighting,
          { surfaceScale: 1, diffuseConstant: 1 },
          createElement(NativeFeSpotLight, {
            x: 10,
            y: 10,
            z: 40,
            pointsAtX: 50,
            pointsAtY: 50,
            pointsAtZ: 0,
            specularExponent: 4,
            limitingConeAngle: 30,
          }),
        ),
        createElement(
          NativeFeSpecularLighting,
          { surfaceScale: 4, specularConstant: 0.9, specularExponent: 256 },
          createElement(NativeFeDistantLight, { azimuth: 90, elevation: 45 }),
        ),
        createElement(
          NativeFeSpecularLighting,
          { surfaceScale: 2, specularConstant: 0.5, specularExponent: 0 },
          createElement(NativeFePointLight, { x: 5, y: 6, z: 7 }),
        ),
        createElement(
          NativeFeSpecularLighting,
          { surfaceScale: 1, specularConstant: 1, specularExponent: 16 },
          createElement(NativeFeSpotLight, {
            x: 1,
            y: 2,
            z: 3,
            pointsAtX: 4,
            pointsAtY: 5,
            pointsAtZ: 6,
            specularExponent: 2,
          }),
        ),
        createElement(NativeFeDiffuseLighting, { surfaceScale: 1 }),
      ),
    ),
  )

  const { skia, calls } = createMockSkiaRuntime()
  buildSkiaFilterGraph(skia, scene.filters.get('lights')!, { width: 100, height: 100 })

  const distDiff = calls.find((c) => c.op === 'ImageFilter.MakeDistantLitDiffuse')
  assert.ok(distDiff)
  assert.deepEqual(distDiff.args[1], { __color: '#ffe4b5' })
  assert.equal(distDiff.args[2], 3)
  assert.equal(distDiff.args[3], 0.8)

  const ptDiff = calls.find((c) => c.op === 'ImageFilter.MakePointLitDiffuse')
  assert.ok(ptDiff)
  assert.deepEqual(ptDiff.args[0], { x: 20, y: 30, z: 50 })

  const spotDiff = calls.find((c) => c.op === 'ImageFilter.MakeSpotLitDiffuse')
  assert.ok(spotDiff)
  assert.deepEqual(spotDiff.args[0], { x: 10, y: 10, z: 40 })
  assert.deepEqual(spotDiff.args[1], { x: 50, y: 50, z: 0 })
  assert.equal(spotDiff.args[2], 4)
  assert.equal(spotDiff.args[3], 30)

  // Shininess clamps to [1, 128] per W3C Filter Effects 1 §9.21.
  const distSpec = calls.find((c) => c.op === 'ImageFilter.MakeDistantLitSpecular')
  assert.ok(distSpec)
  assert.equal(distSpec.args[4], 128)

  const ptSpec = calls.find((c) => c.op === 'ImageFilter.MakePointLitSpecular')
  assert.ok(ptSpec)
  assert.equal(ptSpec.args[4], 1)

  // Missing limitingConeAngle defaults to 180 degrees.
  const spotSpec = calls.find((c) => c.op === 'ImageFilter.MakeSpotLitSpecular')
  assert.ok(spotSpec)
  assert.equal(spotSpec.args[3], 180)
  assert.equal(spotSpec.args[7], 16)

  // Lighting primitive without a light child compiles safely to MakeEmpty.
  assert.ok(calls.some((c) => c.op === 'ImageFilter.MakeEmpty'))
})

test('renderSvgFilterSceneToPicture records unfiltered layers directly and filtered layers inside saveLayer', () => {
  const scene = extractSvgFilterScene({ width: 120, height: 80, viewBox: '0 0 120 80' }, [
    createElement(
      Svg.Defs,
      { key: 'defs' },
      createElement(
        Svg.Filter,
        { id: 'lit' },
        createElement(
          NativeFeDiffuseLighting,
          { in: 'SourceGraphic', surfaceScale: 2, diffuseConstant: 1 },
          createElement(NativeFeDistantLight, { azimuth: 45, elevation: 60 }),
        ),
      ),
    ),
    createElement(Svg.Rect, { key: 'bg', width: 120, height: 80, fill: '#0f172a' }),
    createElement(Svg.Circle, {
      key: 'fg',
      cx: 60,
      cy: 40,
      r: 24,
      fill: '#38bdf8',
      filter: 'url(#lit)',
    }),
  ])

  const { skia, calls } = createMockSkiaRuntime()
  const picture = renderSvgFilterSceneToPicture(skia, scene)
  assert.ok(picture)

  const ops = calls.map((c) => c.op)
  assert.ok(ops.includes('ImageFilter.MakeDistantLitDiffuse'))
  assert.ok(ops.includes('PictureRecorder.beginRecording'))
  assert.equal(calls.filter((c) => c.op === 'SVG.MakeFromString').length, 2)
  assert.equal(calls.filter((c) => c.op === 'Canvas.drawSvg').length, 2)
  assert.equal(calls.filter((c) => c.op === 'Paint.setImageFilter').length, 1)
  assert.equal(calls.filter((c) => c.op === 'Canvas.saveLayer').length, 1)
  assert.equal(calls.filter((c) => c.op === 'Canvas.restore').length, 1)
  assert.equal(ops[ops.length - 1], 'PictureRecorder.finish')
})
