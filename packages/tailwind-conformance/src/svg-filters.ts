// This measures the API/compiler boundary and Hozo's Skia filter graph compilation,
// not device pixels. The external denominator includes all 26 public exports of
// `react-native-svg` (10 upstream-backed + 16 upstream warning stubs). Hozo keeps
// upstream's 10 backed primitives on `react-native-svg` and self-implements the
// remaining 16 through its optional `@shopify/react-native-skia` filter engine.

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { compile, compileNative } from '@hozo/compiler'
import { transformHozoSource } from '@hozo/metro'
import { Svg } from '@hozo/svg'
import { createElement, type ElementType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createHozoFilterElement, type HozoSkiaFilterName } from '../../svg/src/filter-elements.ts'
import { extractSvgFilterScene, hasHozoSkiaFilter } from '../../svg/src/filter-graph.ts'
import {
  renderSvgFilterSceneToPicture,
  type SkiaFilterRuntime,
  type SkRectLike,
} from '../../svg/src/skia-filters.ts'

const require = createRequire(import.meta.url)
const svgEntry = require.resolve('@hozo/svg')
const svgRoot = path.resolve(path.dirname(svgEntry), '..')
const upstreamRoot = path.dirname(createRequire(svgEntry).resolve('react-native-svg/package.json'))

// Seven direct native primitives, one composed effect, and two structural
// elements. FeMergeNode renders null on purpose: FeMerge consumes its `in`.
const NATIVE_BACKED = new Set([
  'Filter',
  'FeBlend',
  'FeColorMatrix',
  'FeComposite',
  'FeDropShadow',
  'FeFlood',
  'FeGaussianBlur',
  'FeMerge',
  'FeMergeNode',
  'FeOffset',
])

export interface SvgFilterRow {
  name: string
  upstreamNative: 'backed' | 'stub'
  nativeBacking: 'upstream' | 'hozo-skia' | 'none'
  web: boolean
  native: boolean
}

const EXPECTED_SKIA_OP: Readonly<Record<HozoSkiaFilterName, string>> = {
  FeComponentTransfer: 'ImageFilter.MakeRuntimeShader',
  FeConvolveMatrix: 'ImageFilter.MakeMatrixConvolution',
  FeDiffuseLighting: 'ImageFilter.MakeDistantLitDiffuse',
  FeDisplacementMap: 'ImageFilter.MakeDisplacementMap',
  FeDistantLight: 'ImageFilter.MakeDistantLitDiffuse',
  FeFuncA: 'ImageFilter.MakeRuntimeShader',
  FeFuncB: 'ImageFilter.MakeRuntimeShader',
  FeFuncG: 'ImageFilter.MakeRuntimeShader',
  FeFuncR: 'ImageFilter.MakeRuntimeShader',
  FeImage: 'ImageFilter.MakeImage',
  FeMorphology: 'ImageFilter.MakeDilate',
  FePointLight: 'ImageFilter.MakePointLitDiffuse',
  FeSpecularLighting: 'ImageFilter.MakeDistantLitSpecular',
  FeSpotLight: 'ImageFilter.MakeSpotLitDiffuse',
  FeTile: 'ImageFilter.MakeTile',
  FeTurbulence: 'Shader.MakeFractalNoise',
}

function createRecordingSkiaRuntime() {
  const ops: Array<{ op: string; args: unknown[] }> = []
  let seq = 0
  const record = (op: string, ...args: unknown[]) => {
    const id = `${op}#${++seq}`
    ops.push({ op, args })
    return { __id: id }
  }
  const skia: SkiaFilterRuntime = {
    XYWHRect: (x, y, width, height): SkRectLike => ({ x, y, width, height }),
    Color: (color) => ({ color }),
    Paint: () => ({ setImageFilter: (filter) => void record('Paint.setImageFilter', filter) }),
    PictureRecorder: () => ({
      beginRecording: (bounds) => {
        record('PictureRecorder.beginRecording', bounds)
        return {
          saveLayer: (paint) => {
            record('Canvas.saveLayer', paint)
            return 1
          },
          restore: () => void record('Canvas.restore'),
          drawSvg: (dom, width, height) => void record('Canvas.drawSvg', dom, width, height),
        }
      },
      finishRecordingAsPicture: () => record('PictureRecorder.finish'),
    }),
    SVG: { MakeFromString: (xml) => record('SVG.MakeFromString', xml) },
    RuntimeEffect: {
      Make: (sksl) => {
        record('RuntimeEffect.Make', sksl)
        return { source: () => sksl }
      },
    },
    RuntimeShaderBuilder: (effect) => {
      record('RuntimeShaderBuilder', effect.source())
      return { setUniform: () => {} }
    },
    ColorFilter: { MakeMatrix: (matrix) => record('ColorFilter.MakeMatrix', matrix) },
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
  return { skia, ops }
}

const NATIVE_SKIA_COMPONENTS: Record<string, ElementType> = {
  FeComponentTransfer: createHozoFilterElement('FeComponentTransfer'),
  FeConvolveMatrix: createHozoFilterElement('FeConvolveMatrix'),
  FeDiffuseLighting: createHozoFilterElement('FeDiffuseLighting'),
  FeDisplacementMap: createHozoFilterElement('FeDisplacementMap'),
  FeDistantLight: createHozoFilterElement('FeDistantLight'),
  FeFuncA: createHozoFilterElement('FeFuncA'),
  FeFuncB: createHozoFilterElement('FeFuncB'),
  FeFuncG: createHozoFilterElement('FeFuncG'),
  FeFuncR: createHozoFilterElement('FeFuncR'),
  FeImage: createHozoFilterElement('FeImage'),
  FeMorphology: createHozoFilterElement('FeMorphology'),
  FePointLight: createHozoFilterElement('FePointLight'),
  FeSpecularLighting: createHozoFilterElement('FeSpecularLighting'),
  FeSpotLight: createHozoFilterElement('FeSpotLight'),
  FeTile: createHozoFilterElement('FeTile'),
  FeTurbulence: createHozoFilterElement('FeTurbulence'),
}

function executeHozoSkiaProbe(name: HozoSkiaFilterName): boolean {
  const props = PROBE_PROPS[name]
  const component = NATIVE_SKIA_COMPONENTS[name]
  if (!props || !component) return false

  const child =
    name === 'FeComponentTransfer'
      ? createElement(NATIVE_SKIA_COMPONENTS.FeFuncR!, { type: 'linear', slope: 1.2, intercept: 0 })
      : name === 'FeDiffuseLighting' || name === 'FeSpecularLighting'
        ? createElement(NATIVE_SKIA_COMPONENTS.FeDistantLight!, { azimuth: 45, elevation: 60 })
        : undefined

  let node = createElement(component, props, child)
  if (/^FeFunc[ABGR]$/.test(name)) {
    node = createElement(
      NATIVE_SKIA_COMPONENTS.FeComponentTransfer!,
      { in: 'SourceGraphic', result: 'effect' },
      node,
    )
  } else if (name === 'FeDistantLight' || name === 'FePointLight' || name === 'FeSpotLight') {
    node = createElement(
      NATIVE_SKIA_COMPONENTS.FeDiffuseLighting!,
      { in: 'SourceGraphic', surfaceScale: 2, diffuseConstant: 1, result: 'effect' },
      node,
    )
  }

  const children = [
    createElement(Svg.Defs, { key: 'd' }, createElement(Svg.Filter, { id: 'effect' }, node)),
    createElement(Svg.Rect, { key: 'r', width: 100, height: 100, filter: 'url(#effect)' }),
  ]

  if (!hasHozoSkiaFilter(children)) return false
  const scene = extractSvgFilterScene({ width: 100, height: 100 }, children)
  const { skia, ops } = createRecordingSkiaRuntime()
  const mockImages = new Map([
    ['https://example.com/tex.png', { width: () => 32, height: () => 32 }],
  ])
  const picture = renderSvgFilterSceneToPicture(skia, scene, mockImages)
  if (!picture) return false

  const opNames = new Set(ops.map((entry) => entry.op))
  if (
    !opNames.has('PictureRecorder.beginRecording') ||
    !opNames.has('SVG.MakeFromString') ||
    !opNames.has('Paint.setImageFilter') ||
    !opNames.has('Canvas.saveLayer') ||
    !opNames.has('Canvas.drawSvg') ||
    !opNames.has('Canvas.restore') ||
    !opNames.has('PictureRecorder.finish')
  ) {
    return false
  }
  if (!opNames.has(EXPECTED_SKIA_OP[name])) return false

  if (/^FeFunc[ABGR]$/.test(name)) {
    const channel = name.slice(-1)
    const sksl = ops.find((entry) => entry.op === 'RuntimeEffect.Make')?.args[0]
    if (typeof sksl !== 'string' || !sksl.includes(`float transfer${channel}(`)) return false
  }
  return true
}

/**
 * Verifies both static Native wiring (`svg.native.tsx` asks the registry for
 * the renderer, and `index.native.tsx` registers `SkiaFilteredSvg` in it, #2503)
 * and dynamic Skia DAG compilation (`extractSvgFilterScene` -> `renderSvgFilterSceneToPicture`)
 * for each of Hozo's 16 self-implemented extended SVG filter primitives.
 */
export function hozoSkiaFilterBacked(
  name: string,
  facade: string,
  skiaHost: string,
  entry: string,
): boolean {
  if (!Object.hasOwn(EXPECTED_SKIA_OP, name)) return false
  const skiaName = name as HozoSkiaFilterName
  const exported = facade.split(`export const ${name}`)[1]?.split(/\bexport const\b/)[0] ?? ''
  const staticWired =
    new RegExp(`createHozoFilterElement<[^>]+>\\('${name}'\\)`).test(exported) &&
    !new RegExp(`NativeSvg\\.${name}\\b`).test(exported) &&
    /import \{[^}]*\bhasHozoSkiaFilter\b[^}]*\} from '\.\/filter-elements\.ts'/.test(facade) &&
    /import \{[^}]*\bskiaFilteredSvg\b[^}]*\} from '\.\/skia-registry\.native\.ts'/.test(facade) &&
    /if \(hasHozoSkiaFilter\(props\.children\)\)/.test(facade) &&
    /const Filtered = skiaFilteredSvg\(\)/.test(facade) &&
    /<Filtered \{\.\.\.props\} ref=\{ref\} \/>/.test(facade) &&
    /import \{[^}]*\bSkiaFilteredSvg\b[^}]*\} from '\.\/skia-svg\.native\.tsx'/.test(entry) &&
    /^registerSkiaFilteredSvg\(SkiaFilteredSvg\)$/m.test(entry) &&
    /export \* from '\.\/svg\.native\.tsx'/.test(entry) &&
    /require\('@shopify\/react-native-skia'\)/.test(skiaHost) &&
    /extractSvgFilterScene\(/.test(skiaHost) &&
    /renderSvgFilterSceneToPicture\(/.test(skiaHost) &&
    /createElement\(SkiaPicture, \{ picture \}\)/.test(skiaHost)
  if (!staticWired) return false
  return executeHozoSkiaProbe(skiaName)
}

// Reviewed delegation, not pixel parity. The Android unit adapters still
// render upstream primitives; the runtime wiring and pixel tests check their
// behavior separately. Do not count arbitrary wrappers as backed exports.
export function svgFilterDelegates(name: string, facade: string, adapters: string): boolean {
  if (new RegExp(`export const ${name} = withClassName\\(NativeSvg\\.${name}\\)`).test(facade))
    return true
  const adapter =
    name === 'FeGaussianBlur'
      ? 'AndroidGaussianBlur'
      : name === 'FeDropShadow'
        ? 'AndroidDropShadow'
        : undefined
  if (!adapter) return false
  const exported = facade.split(`export const ${name}`)[1]?.split(/\bexport const\b/)[0] ?? ''
  const delegated =
    adapters.split(`export const ${adapter}`)[1]?.split(`${adapter}.displayName`)[0] ?? ''
  return (
    new RegExp(`import \\{[^}]*\\b${adapter}\\b[^}]*\\} from './blur\\.native\\.tsx'`).test(
      facade,
    ) &&
    new RegExp(
      `=\\s*Platform\\.OS === 'android'\\s*\\? withClassName\\(${adapter}\\)\\s*: withClassName\\(NativeSvg\\.${name}\\)`,
    ).test(exported) &&
    new RegExp(`<NativeSvg\\.${name}\\b`).test(delegated) &&
    /\{\.\.\.props\}/.test(delegated) &&
    /ref=\{ref\}/.test(delegated) &&
    /stdDeviation=\{androidBlurDeviation\(props\.stdDeviation, scale\)\}/.test(delegated)
  )
}

// These are representative props, not a complete prop-parity inventory.
// Keep effect nodes inside a Filter and merge nodes inside a FeMerge: proving
// an element name on an invalid standalone tree would hide integration gaps.
const PROBE_PROPS: Record<string, Record<string, string | number>> = {
  Filter: { id: 'effect', x: '-20%', y: '-20%', width: '140%', height: '140%' },
  FeBlend: { in: 'SourceGraphic', in2: 'SourceAlpha', mode: 'multiply', result: 'effect' },
  FeColorMatrix: { in: 'SourceGraphic', type: 'saturate', values: '0', result: 'effect' },
  FeComponentTransfer: { in: 'SourceGraphic', result: 'effect' },
  FeComposite: {
    in: 'SourceGraphic',
    in2: 'SourceAlpha',
    operator: 'arithmetic',
    k1: 0,
    k2: 1,
    k3: 0.5,
    k4: 0,
    result: 'effect',
  },
  FeConvolveMatrix: {
    in: 'SourceGraphic',
    order: '3 3',
    kernelMatrix: '0 -1 0 -1 5 -1 0 -1 0',
    result: 'effect',
  },
  FeDiffuseLighting: {
    in: 'SourceGraphic',
    surfaceScale: 2,
    diffuseConstant: 1,
    result: 'effect',
  },
  FeDisplacementMap: {
    in: 'SourceGraphic',
    in2: 'SourceAlpha',
    scale: 8,
    xChannelSelector: 'R',
    yChannelSelector: 'G',
    result: 'effect',
  },
  FeDistantLight: { azimuth: 45, elevation: 60 },
  FeDropShadow: {
    dx: 2,
    dy: 3,
    stdDeviation: '2',
    floodColor: 'black',
    floodOpacity: 0.5,
    result: 'effect',
  },
  FeFlood: { floodColor: '#2563eb', floodOpacity: 0.5, result: 'effect' },
  FeFuncA: { type: 'linear', slope: 1, intercept: 0 },
  FeFuncB: { type: 'linear', slope: 1, intercept: 0 },
  FeFuncG: { type: 'linear', slope: 1, intercept: 0 },
  FeFuncR: { type: 'linear', slope: 1.2, intercept: 0 },
  FeGaussianBlur: { in: 'SourceGraphic', stdDeviation: '2 3', result: 'effect' },
  FeImage: {
    href: 'https://example.com/tex.png',
    preserveAspectRatio: 'xMidYMid meet',
    result: 'effect',
  },
  FeMerge: { result: 'effect' },
  FeMergeNode: { in: 'SourceGraphic' },
  FeMorphology: { in: 'SourceGraphic', operator: 'dilate', radius: '2', result: 'effect' },
  FeOffset: { in: 'SourceGraphic', dx: 2, dy: 3, result: 'effect' },
  FePointLight: { x: 20, y: 20, z: 40 },
  FeSpecularLighting: {
    in: 'SourceGraphic',
    surfaceScale: 2,
    specularConstant: 1,
    specularExponent: 20,
    result: 'effect',
  },
  FeSpotLight: {
    x: 10,
    y: 10,
    z: 40,
    pointsAtX: 50,
    pointsAtY: 50,
    pointsAtZ: 0,
    limitingConeAngle: 30,
  },
  FeTile: { in: 'SourceGraphic', result: 'effect' },
  FeTurbulence: {
    type: 'fractalNoise',
    baseFrequency: '0.05',
    numOctaves: 2,
    seed: 3,
    result: 'effect',
  },
}

export function svgFilterInventory(): string[] {
  const source = readFileSync(path.join(upstreamRoot, 'src/elements.ts'), 'utf8')
  const exports = source.match(/export\s*\{([^}]+)\}/)?.[1]
  if (!exports) throw new Error('react-native-svg public element exports need review')
  const names = exports
    .split(',')
    .map((name) => name.trim())
    .filter((name) => /^(Filter|Fe[A-Z]\w*)$/.test(name))
  if (!names.includes('Filter') || new Set(names).size !== names.length) {
    throw new Error('react-native-svg filter inventory is incomplete or duplicated')
  }
  return names.sort()
}

function nativeAvailability(name: string): SvgFilterRow['upstreamNative'] {
  const filename = /^FeFunc[ABGR]$/.test(name) ? 'FeComponentTransferFunction' : name
  const source = readFileSync(
    path.join(upstreamRoot, `src/elements/filters/${filename}.tsx`),
    'utf8',
  )
  if (/warnUnimplementedFilter\(\)/.test(source)) {
    if (NATIVE_BACKED.has(name)) throw new Error(`${name} lost its upstream implementation`)
    return 'stub'
  }
  if (!NATIVE_BACKED.has(name))
    throw new Error(`${name} upstream Native implementation needs review`)
  if (name === 'FeDropShadow') {
    if (!/<FeGaussianBlur\b/.test(source) || !/<FeMerge\b/.test(source)) {
      throw new Error('FeDropShadow native composition needs review')
    }
  } else if (name === 'FeMergeNode') {
    const extract = readFileSync(
      path.join(upstreamRoot, 'src/lib/extract/extractFilter.ts'),
      'utf8',
    )
    if (!/export const extractFeMerge\b/.test(extract) || !/nodes\.push\(in1/.test(extract)) {
      throw new Error('FeMergeNode native consumption needs review')
    }
  } else if (!new RegExp(`<RNSVG${name}\\b`).test(source)) {
    throw new Error(`${name} no longer delegates to its reviewed native component`)
  }
  return 'backed'
}

export function svgFilterScorecard() {
  const names = svgFilterInventory()
  for (const name of NATIVE_BACKED) {
    if (!names.includes(name)) throw new Error(`${name} disappeared from upstream's public API`)
  }
  const nativeFacade = readFileSync(path.join(svgRoot, 'src/svg.native.tsx'), 'utf8')
  const nativeEntry = readFileSync(path.join(svgRoot, 'src/index.native.tsx'), 'utf8')
  const nativeAdapters = readFileSync(path.join(svgRoot, 'src/blur.native.tsx'), 'utf8')
  const skiaHost = readFileSync(path.join(svgRoot, 'src/skia-svg.native.tsx'), 'utf8')
  const namespace = Svg as unknown as Record<string, ElementType | undefined>
  const rows: SvgFilterRow[] = names.map((name) => {
    const upstreamNative = nativeAvailability(name)
    const component = namespace[name]
    if (!component) {
      return { name, upstreamNative, nativeBacking: 'none', web: false, native: false }
    }
    const props = PROBE_PROPS[name]
    if (!props) throw new Error(`${name} needs a reviewed SVG filter probe`)
    const tag = name[0].toLowerCase() + name.slice(1)
    const attrs = Object.entries(props).map(
      ([key, value]) =>
        `${key}=${typeof value === 'string' ? JSON.stringify(value) : `{${value}}`}`,
    )
    const children =
      name === 'FeMerge'
        ? '<Svg.FeMergeNode in="SourceGraphic" />'
        : name === 'FeComponentTransfer'
          ? '<Svg.FeFuncR type="linear" slope={1} intercept={0} />'
          : name === 'FeDiffuseLighting' || name === 'FeSpecularLighting'
            ? '<Svg.FeDistantLight azimuth={45} elevation={60} />'
            : ''
    let effect = `<Svg.${name} ${attrs.join(' ')}>${children}</Svg.${name}>`
    let fallback = createElement(
      component,
      props,
      name === 'FeMerge'
        ? createElement(Svg.FeMergeNode, { in: 'SourceGraphic' })
        : name === 'FeComponentTransfer'
          ? createElement(Svg.FeFuncR, { type: 'linear', slope: 1, intercept: 0 })
          : name === 'FeDiffuseLighting' || name === 'FeSpecularLighting'
            ? createElement(Svg.FeDistantLight, { azimuth: 45, elevation: 60 })
            : undefined,
    )
    if (name === 'FeMergeNode') {
      effect = `<Svg.FeMerge>${effect}</Svg.FeMerge>`
      fallback = createElement(Svg.FeMerge, {}, fallback)
    } else if (/^FeFunc[ABGR]$/.test(name)) {
      effect = `<Svg.FeComponentTransfer in="SourceGraphic" result="effect">${effect}</Svg.FeComponentTransfer>`
      fallback = createElement(
        Svg.FeComponentTransfer,
        { in: 'SourceGraphic', result: 'effect' },
        fallback,
      )
    } else if (name === 'FeDistantLight' || name === 'FePointLight' || name === 'FeSpotLight') {
      effect = `<Svg.FeDiffuseLighting in="SourceGraphic" surfaceScale={2} diffuseConstant={1} result="effect">${effect}</Svg.FeDiffuseLighting>`
      fallback = createElement(
        Svg.FeDiffuseLighting,
        { in: 'SourceGraphic', surfaceScale: 2, diffuseConstant: 1, result: 'effect' },
        fallback,
      )
    }
    if (name !== 'Filter') {
      effect = `<Svg.Filter id="effect">${effect}</Svg.Filter>`
      fallback = createElement(Svg.Filter, { id: 'effect' }, fallback)
    }
    const source = `import { Svg } from '@hozo/svg'
export function Effect() { return <Svg><Svg.Defs>${effect}</Svg.Defs><Svg.Rect filter="url(#effect)" /></Svg> }`
    const webOutput = compile(source)[0]?.jsx ?? ''
    const nativeOutput = compileNative(source)[0]
    const metroOutput = transformHozoSource(source, 'Effect.tsx') ?? ''
    const markup = renderToStaticMarkup(
      createElement(
        Svg,
        {},
        createElement(Svg.Defs, {}, fallback),
        createElement(Svg.Rect, { filter: 'url(#effect)' }),
      ),
    )
    const marker =
      name === 'Filter'
        ? 'id="effect"'
        : name === 'FeMergeNode'
          ? 'in="SourceGraphic"'
          : /^FeFunc[ABGR]$/.test(name)
            ? 'type="linear"'
            : name === 'FeDistantLight'
              ? 'azimuth="45"'
              : name === 'FePointLight'
                ? 'z="40"'
                : name === 'FeSpotLight'
                  ? 'limitingConeAngle="30"'
                  : 'result="effect"'
    const webTag = webOutput.match(new RegExp(`<${tag}\\b[^>]*>`))?.[0] ?? ''
    const nativeTag = nativeOutput?.jsx.match(new RegExp(`<${name}\\b[^>]*>`))?.[0] ?? ''
    const web =
      attrs.every((attr) => webTag.includes(attr)) &&
      new RegExp(`<${tag}\\b[^>]*${marker}`).test(markup) &&
      webOutput.includes('filter="url(#effect)"') &&
      markup.includes('filter="url(#effect)"')
    const nativeWiring =
      nativeOutput?.runtimeImports.includes(name) === true &&
      attrs.every((attr) => nativeTag.includes(attr)) &&
      nativeOutput.jsx.includes('filter="url(#effect)"') &&
      new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from '@hozo/svg'`).test(metroOutput) &&
      new RegExp(`\\b${name},`).test(nativeFacade.split('Object.assign')[1] ?? '')
    const nativeBacking: SvgFilterRow['nativeBacking'] = !nativeWiring
      ? 'none'
      : upstreamNative === 'backed' && svgFilterDelegates(name, nativeFacade, nativeAdapters)
        ? 'upstream'
        : upstreamNative === 'stub' &&
            hozoSkiaFilterBacked(name, nativeFacade, skiaHost, nativeEntry)
          ? 'hozo-skia'
          : 'none'
    const native = nativeBacking !== 'none'
    return { name, upstreamNative, nativeBacking, web, native }
  })
  return {
    version: JSON.parse(readFileSync(path.join(upstreamRoot, 'package.json'), 'utf8'))
      .version as string,
    rows,
    web: { total: rows.length, covered: rows.filter((row) => row.web).length },
    native: {
      total: rows.length,
      covered: rows.filter((row) => row.native).length,
      upstreamBacked: rows.filter((row) => row.nativeBacking === 'upstream').length,
      hozoSkiaBacked: rows.filter((row) => row.nativeBacking === 'hozo-skia').length,
      upstreamStubs: rows.filter((row) => row.upstreamNative === 'stub').length,
    },
  }
}
