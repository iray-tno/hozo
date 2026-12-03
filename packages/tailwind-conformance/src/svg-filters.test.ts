import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { hozoSkiaFilterBacked, svgFilterDelegates, svgFilterScorecard } from './svg-filters.ts'

test('reviewed blur adapters count delegation without hiding broken platform or graph wiring', () => {
  const require = createRequire(import.meta.url)
  const root = require.resolve('@hozo/svg/package.json').replace('package.json', 'src/')
  const facade = readFileSync(`${root}svg.native.tsx`, 'utf8')
  const adapters = readFileSync(`${root}blur.native.tsx`, 'utf8')
  for (const [name, adapter] of [
    ['FeGaussianBlur', 'AndroidGaussianBlur'],
    ['FeDropShadow', 'AndroidDropShadow'],
  ]) {
    assert.equal(svgFilterDelegates(name, facade, adapters), true)
    assert.equal(
      svgFilterDelegates(name, facade.replace(`withClassName(${adapter})`, 'Unknown'), adapters),
      false,
    )
    assert.equal(
      svgFilterDelegates(
        name,
        facade.replace(`withClassName(NativeSvg.${name})`, 'Unknown'),
        adapters,
      ),
      false,
    )
    assert.equal(
      svgFilterDelegates(name, facade, adapters.replace(`<NativeSvg.${name}`, '<Unknown')),
      false,
    )
    assert.equal(svgFilterDelegates(name, facade, adapters.replaceAll('ref={ref}', '')), false)
    assert.equal(svgFilterDelegates(name, facade, adapters.replaceAll('{...props}', '')), false)
    assert.equal(
      svgFilterDelegates(
        name,
        facade,
        adapters.replaceAll(
          'androidBlurDeviation(props.stdDeviation, scale)',
          'props.stdDeviation',
        ),
      ),
      false,
    )
  }
  assert.equal(svgFilterDelegates('FeTurbulence', facade, adapters), false)
})

test('the optional Native SVG and Skia peers are declared optional and not runtime dependencies', () => {
  const require = createRequire(import.meta.url)
  const pkg = JSON.parse(readFileSync(require.resolve('@hozo/svg/package.json'), 'utf8'))
  assert.equal(pkg.peerDependencies['react-native-svg'], '>=15.9.0')
  assert.equal(pkg.peerDependenciesMeta['react-native-svg'].optional, true)
  assert.equal(pkg.dependencies['react-native-svg'], undefined)
  assert.equal(pkg.peerDependencies['@shopify/react-native-skia'], '>=1.0.0')
  assert.equal(pkg.peerDependenciesMeta['@shopify/react-native-skia'].optional, true)
  assert.equal(pkg.dependencies['@shopify/react-native-skia'], undefined)
})

test('hozoSkiaFilterBacked verifies Native Skia routing and fails on unwired facades', () => {
  const require = createRequire(import.meta.url)
  const root = require.resolve('@hozo/svg/package.json').replace('package.json', 'src/')
  const facade = readFileSync(`${root}svg.native.tsx`, 'utf8')
  const entry = readFileSync(`${root}index.native.tsx`, 'utf8')
  const skiaHost = readFileSync(`${root}skia-svg.native.tsx`, 'utf8')

  assert.equal(hozoSkiaFilterBacked('FeTurbulence', facade, skiaHost, entry), true)
  assert.equal(hozoSkiaFilterBacked('FeGaussianBlur', facade, skiaHost, entry), false)
  assert.equal(
    hozoSkiaFilterBacked(
      'FeTurbulence',
      facade.replace(
        "createHozoFilterElement<FeTurbulenceProps>('FeTurbulence')",
        'NativeSvg.FeTurbulence',
      ),
      skiaHost,
      entry,
    ),
    false,
  )
  assert.equal(
    hozoSkiaFilterBacked(
      'FeTurbulence',
      facade.replace('<Filtered {...props} ref={ref} />', '<NativeSvg.Svg {...props} ref={ref} />'),
      skiaHost,
      entry,
    ),
    false,
  )
  // A root that asks a registry nobody fills draws no filter (#2503).
  assert.equal(
    hozoSkiaFilterBacked(
      'FeTurbulence',
      facade,
      skiaHost,
      entry.replace('registerSkiaFilteredSvg(SkiaFilteredSvg)', ''),
    ),
    false,
  )
  assert.equal(
    hozoSkiaFilterBacked(
      'FeTurbulence',
      facade,
      skiaHost.replace('renderSvgFilterSceneToPicture(', 'noop('),
      entry,
    ),
    false,
  )
})

test('filter API/compiler coverage verifies all 26 Web and Native primitives against upstream exports', () => {
  const score = svgFilterScorecard()
  assert.equal(score.web.total, 26)
  assert.equal(score.web.covered, 26)
  assert.equal(score.native.total, 26)
  assert.equal(score.native.covered, 26)
  assert.equal(score.native.upstreamBacked, 10)
  assert.equal(score.native.hozoSkiaBacked, 16)
  assert.equal(score.native.upstreamStubs, 16)
  assert.deepEqual(
    score.rows.filter((row) => row.nativeBacking === 'upstream').map((row) => row.name),
    [
      'FeBlend',
      'FeColorMatrix',
      'FeComposite',
      'FeDropShadow',
      'FeFlood',
      'FeGaussianBlur',
      'FeMerge',
      'FeMergeNode',
      'FeOffset',
      'Filter',
    ],
  )
  assert.equal(score.rows.filter((row) => row.nativeBacking === 'hozo-skia').length, 16)
  assert.equal(score.rows.find((row) => row.name === 'FeDistantLight')?.upstreamNative, 'stub')
  assert.equal(score.rows.find((row) => row.name === 'FeDistantLight')?.nativeBacking, 'hozo-skia')
  assert.equal(score.rows.find((row) => row.name === 'FeMergeNode')?.upstreamNative, 'backed')
  assert.equal(score.rows.find((row) => row.name === 'FeDropShadow')?.web, true)
  assert.equal(score.rows.find((row) => row.name === 'FeTurbulence')?.web, true)
  assert.equal(score.rows.find((row) => row.name === 'FeTurbulence')?.native, true)
})
