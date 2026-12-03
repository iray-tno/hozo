import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import Metro from 'metro'
import { mapSources } from './map-sources.mjs'

const step = Number(process.argv[2])
assert.ok([1, 2, 3].includes(step), 'unknown dashboard step')
const root = process.cwd()
const config = await Metro.loadConfig({ cwd: root, maxWorkers: 2 })
// Keep full bundles in the scratch project; upload only the checks and sizes.
const dist = path.join(root, 'dist', `dashboard-step-${step}`)
const evidence = []
mkdirSync(dist, { recursive: true })

for (const platform of ['android', 'ios']) {
  const bundleOut = path.join(dist, `${platform}.bundle`)
  const sourceMapOut = `${bundleOut}.map`
  await Metro.runBuild(config, {
    entry: 'index.js',
    platform,
    dev: false,
    minify: false,
    bundleOut,
    sourceMap: true,
    sourceMapOut,
    sourceMapUrl: path.basename(sourceMapOut),
  })
  const label = `step ${step} on ${platform}`
  const bundle = readFileSync(bundleOut, 'utf8')
  const sources = mapSources(JSON.parse(readFileSync(sourceMapOut, 'utf8')))
  assert.ok(bundle.includes('Sales overview'), `${label}: dashboard header is missing`)
  assert.ok(bundle.includes('Orders this week'), `${label}: figures are missing`)
  const hasChart = sources.some((source) => /(?:^|[\\/])src[\\/]RevenueChart\.tsx$/.test(source))
  const hasOrders = sources.some((source) => /(?:^|[\\/])src[\\/]RecentOrders\.tsx$/.test(source))
  assert.equal(hasChart, step >= 2, label)
  assert.equal(hasOrders, step >= 3, label)
  if (step >= 2) {
    assert.ok(
      sources.some((source) => source.includes('react-native-svg')),
      `${label}: no Native SVG`,
    )
    assert.ok(bundle.includes('Revenue by month, online and in store'), `${label}: missing chart`)
  }
  assert.ok(
    !sources.some((source) => source.includes('react-native-web')),
    `${label}: Web fallback`,
  )
  if (step >= 3) assert.ok(bundle.includes('Recent orders'), `${label}: missing table`)
  evidence.push({ platform, bundleBytes: Buffer.byteLength(bundle), hasChart, hasOrders })
  console.log(`Native dashboard ${label}: bundle and source map checked (not a device run)`)
}

writeFileSync(
  path.join(root, 'output', `dashboard-step-${step}.json`),
  `${JSON.stringify({ step, scope: 'Metro bundles only', evidence }, null, 2)}\n`,
)
