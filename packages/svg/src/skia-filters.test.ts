import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import {
  createHozoFilterElement,
  type FeDisplacementMapProps,
  type FeMorphologyProps,
} from './filter-elements.ts'
import { extractSvgFilterScene, hasHozoSkiaFilter } from './filter-graph.ts'
import { Svg } from './index.tsx'
import {
  buildSkiaFilterGraph,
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
