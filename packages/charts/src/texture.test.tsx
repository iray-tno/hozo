import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ChartSvg } from './chart-svg.tsx'
import { BarChart, DonutChart, LineChart } from './index.tsx'
import { barChartModel } from './model.ts'
import { dashOf, TEXTURES, textureOf } from './texture.ts'
import { DEFAULT_THEME, mergeTheme, resolveTheme } from './theme.tsx'

const data = [
  { month: 'Jan', a: 3, b: 2, c: 1 },
  { month: 'Feb', a: 4, b: 3, c: 2 },
]
const series = [
  { key: 'a', label: 'A' },
  { key: 'b', label: 'B' },
  { key: 'c', label: 'C' },
]
const common = { data, x: { key: 'month' }, series, width: 400, height: 200 }
const patterns = (html: string) => html.match(/<pattern /g)?.length ?? 0
const fills = (html: string, tag: string) =>
  [...html.matchAll(new RegExp(`<${tag} [^>]*fill="([^"]+)"`, 'g'))].map((match) => match[1])

test('the first series is plain, and the rest each take a texture and a dash of their own', () => {
  assert.equal(textureOf(0), undefined)
  const shapes = TEXTURES.slice(1).map((texture) => texture?.d)
  assert.equal(new Set(shapes).size, shapes.length, 'no two textures alike')
  assert.equal(textureOf(TEXTURES.length + 1), textureOf(1))
  assert.equal(dashOf(0, 2), undefined)
  assert.equal(dashOf(1, 2), '8 6')
  const dashes = [1, 2, 3, 4, 5].map((index) => dashOf(index, 2))
  assert.equal(new Set(dashes).size, 5)
  // In multiples of the width, so a heavier line keeps the same look.
  assert.equal(dashOf(1, 3), '12 9')
})

test('textures are off by default and a theme turns them on, alone or over another', () => {
  assert.equal(DEFAULT_THEME.texture, false)
  assert.equal(resolveTheme({}, 'light').texture, false)
  assert.equal(resolveTheme({ texture: true }, 'dark').texture, true)
  assert.equal(mergeTheme({ texture: true }, { line: { width: 3 } }).texture, true)
  assert.equal(mergeTheme({ texture: true }, { texture: false }).texture, false)
})

test('off, a chart draws no pattern and no dash', () => {
  const html = renderToStaticMarkup(<BarChart accessibilityLabel="Plain" {...common} stacked />)
  assert.equal(patterns(html), 0)
  assert.doesNotMatch(html, /url\(#/)
  assert.doesNotMatch(html, /stroke-dasharray/)
})

test('on, bars after the first series are filled with a pattern over their colour, and so is their key', () => {
  const html = renderToStaticMarkup(
    <BarChart accessibilityLabel="Textured" {...common} stacked theme={{ texture: true }} />,
  )
  // The drawing's own fills: bars and the key's blocks, not the patterns' tiles.
  const svg = html.slice(html.indexOf('</defs>'))
  const used = [...fills(svg, 'path'), ...fills(svg, 'rect')]
  assert.ok(used.includes('#2563eb'), 'the first series stays its colour')
  const ids = [...new Set(used.filter((fill) => fill?.startsWith('url(#')))].sort()
  // A segment each for B and C, and their blocks in the key, defined beside it.
  assert.deepEqual(
    ids.map((id) => id?.slice(-3, -1)),
    ['k0', 'k1', 'm0', 'm1'],
  )
  for (const id of ids)
    assert.match(html, new RegExp(`<pattern id="${id?.slice(5, -1)}" width="8" height="8"`))
  assert.equal(patterns(html), 4)
})

test('a pattern’s marks are black or white, whichever reads on its colour', () => {
  const html = renderToStaticMarkup(
    <BarChart accessibilityLabel="Ink" {...common} theme={{ texture: true }} />,
  )
  // Series B is amber, C cyan: both take black marks.
  const amber =
    /<pattern id="[^"]+"[^>]*><rect[^>]*fill="#d97706"[^>]*><\/rect><path[^>]*stroke="#000000"/
  assert.match(html, amber)
  const blue = renderToStaticMarkup(
    <BarChart
      accessibilityLabel="Ink"
      {...common}
      series={[series[0] as (typeof series)[0], { key: 'b', label: 'B', color: '#1e3a8a' }]}
      theme={{ texture: true }}
    />,
  )
  assert.match(blue, /fill="#1e3a8a"[^>]*><\/rect><path[^>]*stroke="#ffffff"/)
})

test('on, lines after the first are dashed, and so are their keys', () => {
  const html = renderToStaticMarkup(
    <LineChart accessibilityLabel="Lines" {...common} theme={{ texture: true }} />,
  )
  const dashes = [...html.matchAll(/stroke-dasharray="([^"]+)"/g)].map((match) => match[1])
  // B and C, each on its line and its key.
  assert.deepEqual(dashes.sort(), ['0.02 5', '0.02 5', '8 6', '8 6'])
  assert.equal(patterns(html), 0, 'a line has nothing to fill')
})

test('on, slices take the texture of their colour, and the list beside them matches', () => {
  const html = renderToStaticMarkup(
    <DonutChart
      accessibilityLabel="Share"
      data={data}
      x={{ key: 'month' }}
      value={{ key: 'a', label: 'A' }}
      width={400}
      height={200}
      theme={{ texture: true }}
    />,
  )
  const slices = fills(html, 'path').filter((fill) => fill !== 'none')
  assert.equal(slices[0], '#2563eb')
  assert.match(slices[1] ?? '', /^url\(#/)
  assert.equal(patterns(html), 1, 'Feb’s slice and its swatch share one')
})

test('two charts on one page define their patterns under different ids', () => {
  const html = renderToStaticMarkup(
    <>
      <BarChart accessibilityLabel="One" {...common} theme={{ texture: true }} />
      <BarChart accessibilityLabel="Two" {...common} theme={{ texture: true }} />
    </>,
  )
  const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((match) => match[1])
  assert.equal(ids.length, 8)
  assert.equal(new Set(ids).size, 8)
  for (const id of ids) assert.match(id ?? '', /^[a-zA-Z0-9]+$/, 'safe inside url(#…)')
})

test('the tooltip’s swatches carry their series’ texture', () => {
  const model = barChartModel({ ...common, stacked: true })
  const html = renderToStaticMarkup(
    <ChartSvg
      model={model}
      series={series}
      active={0}
      look={{ ...DEFAULT_THEME, texture: true }}
    />,
  )
  // Two for the bars and two for the tooltip's B and C; the key is drawn
  // apart from the model's legend here, and holds two more.
  const ids = [...html.matchAll(/<pattern id="([^"]+)"/g)].map((match) => match[1] ?? '')
  assert.ok(ids.some((id) => id.endsWith('t0')) && ids.some((id) => id.endsWith('t1')))
})
