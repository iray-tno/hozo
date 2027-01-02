// What a Line or Area chart of many values costs on Web, and whether thinning
// its line can be seen (#3241).
//
//   node scripts/measure-charts-density.mjs [--time | --error] [--charts=<src>] [--label=<name>] [--json]
//
// `--charts` times another copy of `packages/charts/src`, to compare a change
// with what it replaces. `--error` compares the drawing, pixel by pixel, with
// the same one drawn through every value. Not a test and not in CI: the times
// depend on the machine, and `docs/measurements/charts-density.md` names it.

import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const require = createRequire(import.meta.url)
const executablePath = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((file) => file && existsSync(file))
if (!executablePath) throw new Error('no Chrome found; set CHROME_PATH')

const SIZES = [1_000, 5_000, 20_000, 100_000]
const ROUNDS = 3
const STEPS = 10

const source = path.resolve(
  process.argv.find((arg) => arg.startsWith('--charts='))?.slice('--charts='.length) ??
    path.join(root, 'packages/charts/src'),
)
const label = process.argv.find((arg) => arg.startsWith('--label='))?.slice('--label='.length)

/** The same source, with every line drawn through all its values. */
const wholeLines = {
  name: 'whole-lines',
  setup(builder) {
    builder.onLoad({ filter: /[\\/]thin\.ts$/ }, ({ path: file }) => {
      const contents = readFileSync(file, 'utf8')
      const threshold = 'export const DENSE_FROM = 4 / COLUMN'
      if (!contents.includes(threshold)) throw new Error(`cannot patch ${file}`)
      return {
        contents: contents.replace(threshold, 'export const DENSE_FROM = Infinity'),
        loader: 'ts',
      }
    })
  },
}

const bundle = (plugins) =>
  build({
    stdin: {
      contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
    import {flushSync} from 'react-dom';
    import {AreaChart, LineChart} from ${JSON.stringify(path.join(source, 'index.tsx'))};
    const h = React.createElement;
    // A seeded generator, so that every run draws the same data.
    const random = (seed) => () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    window.rowsOf = (shape, n, extra = 0) => {
      const next = random(7);
      const rows = [];
      let walk = 100;
      let at = Date.UTC(2026, 0, 1);
      for (let i = 0; i < n + extra; i++) {
        if (shape === 'wave') {
          rows.push({x: at, a: 100 + 80 * Math.sin(i / 7), b: 60 + 40 * Math.cos(i / 11)});
          at += 60000;
          continue;
        }
        // A noisy walk at irregular times, with a one-row spike and two gaps:
        // one row, and a fiftieth of the data.
        walk = Math.max(20, walk + (next() - 0.5) * 4);
        const gap = i === Math.floor(n * 0.3) || (i > n * 0.6 && i < n * 0.62);
        rows.push({
          x: at,
          a: i === Math.floor(n * 0.45) ? 400 : gap ? null : walk + next() * 10,
          b: gap ? null : 60 + 20 * Math.sin(i / (n / 9)) + next() * 15,
        });
        at += 1000 + next() ** 4 * 200000;
      }
      return rows;
    };
    const series = [{key: 'a', label: 'A'}, {key: 'b', label: 'B'}];
    window.draw = ({kind, shape, n, curve, brush, stacked}) => {
      const rows = window.rowsOf(shape, n, 50);
      const first = rows.slice(0, n);
      const props = {accessibilityLabel: 'Density', x: {key: 'x', type: 'time'}, series, curve, stacked, width: 800, height: 300,
        brush: brush ? {defaultRange: {start: Math.floor(n / 2), end: Math.floor(n / 2) + 199}} : undefined};
      const Chart = kind === 'area' ? AreaChart : LineChart;
      const reactRoot = createRoot(document.querySelector('#root'));
      // A reading arrives: one more row, and everything is placed again.
      window.append = (k) => flushSync(() => reactRoot.render(h(Chart, {...props, data: rows.slice(k, n + k)})));
      const start = performance.now();
      flushSync(() => reactRoot.render(h(Chart, {...props, data: first})));
      return start;
    };`,
      resolveDir: root,
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: {
      react: path.dirname(require.resolve('react/package.json')),
      'react-dom': path.dirname(require.resolve('react-dom/package.json')),
    },
    plugins,
  }).then((result) => result.outputFiles[0].text)
const script = await bundle([])
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
const tenth = (value) => Math.round(value * 10) / 10

const browser = await chromium.launch({
  executablePath,
  args: ['--no-sandbox', '--js-flags=--expose-gc'],
})
const open = async (deviceScaleFactor, content = script) => {
  const page = await browser.newPage({ viewport: { width: 820, height: 400 }, deviceScaleFactor })
  page.on('pageerror', (error) => {
    throw error
  })
  await page.setContent(
    '<!doctype html><body style="margin:0;background:#fff"><div id="root"></div></body>',
  )
  await page.addScriptTag({ content })
  return page
}

/** One fresh page: first draw, a step, an update, and what is left in memory. */
async function time(test) {
  const page = await open(1)
  const result = await page.evaluate(
    async ([test, count]) => {
      const painted = () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => setTimeout(() => resolve(performance.now()))),
        )
      const start = window.draw(test)
      const firstDraw = (await painted()) - start
      const each = async (act) => {
        const times = []
        for (let i = 1; i <= count; i++) {
          const at = performance.now()
          act(i)
          times.push((await painted()) - at)
        }
        return times
      }
      const target = document.querySelector(
        test.brush ? '[role="slider"]' : '[aria-roledescription="chart"]',
      )
      target.focus()
      await painted()
      // On a brushed chart the key moves the range, which draws other rows.
      const step = await each(() =>
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
      )
      const update = await each((i) => window.append(i))
      // One more, and every frame it is moved over until the chart is still.
      await new Promise((resolve) => setTimeout(resolve, 1000))
      const from = performance.now()
      window.append(count + 1)
      let last = performance.now()
      const watch = new MutationObserver(() => {
        last = performance.now()
      })
      watch.observe(document.querySelector('#root'), {
        subtree: true,
        childList: true,
        attributes: true,
      })
      while (performance.now() - last < 250) await painted()
      const settled = last - from
      window.gc?.()
      return {
        settled,
        firstDraw,
        step,
        update,
        path: [...document.querySelectorAll('path')].reduce(
          (sum, path) => sum + path.getAttribute('d').length,
          0,
        ),
        heap: performance.memory.usedJSHeapSize,
      }
    },
    [test, STEPS],
  )
  await page.close()
  return result
}

const report = { machine: `${os.cpus()[0]?.model} x${os.cpus().length}`, time: [], error: [] }
try {
  if (!process.argv.includes('--error'))
    for (const test of [
      { kind: 'line', shape: 'hard' },
      { kind: 'area', shape: 'hard', stacked: true },
      { kind: 'line', shape: 'hard', brush: true },
    ])
      for (const n of SIZES) {
        const all = []
        for (let round = 0; round < ROUNDS; round++) all.push(await time({ ...test, n }))
        const of = (read) => tenth(median(all.map(read)))
        report.time.push({
          ...(label ? { label } : {}),
          kind: test.brush ? 'brush' : test.kind,
          n,
          pathKb: Math.round(all[0].path / 1024),
          firstDraw: of((run) => run.firstDraw),
          step: of((run) => median(run.step)),
          update: of((run) => median(run.update)),
          settled: of((run) => run.settled),
          heapMb: of((run) => run.heap / 1024 / 1024),
        })
      }
  if (!process.argv.includes('--time')) {
    const whole = await bundle([wholeLines])
    for (const density of [1, 2, 3])
      for (const test of [
        { kind: 'line', shape: 'wave' },
        { kind: 'line', shape: 'hard' },
        { kind: 'line', shape: 'hard', curve: 'monotone' },
        { kind: 'area', shape: 'hard', stacked: true },
      ])
        for (const n of SIZES) {
          const shots = {}
          for (const [name, content] of [
            ['whole', whole],
            ['drawn', script],
          ]) {
            const page = await open(density, content)
            await page.evaluate((test) => window.draw(test), { ...test, n })
            await page.evaluate(
              () => new Promise((done) => requestAnimationFrame(() => setTimeout(done))),
            )
            shots[name] = (await page.locator('svg').first().screenshot()).toString('base64')
            if (name !== 'drawn') {
              await page.close()
              continue
            }
            const compared = await page.evaluate(async (shots) => {
              const read = async (data) => {
                const image = await createImageBitmap(
                  await (await fetch(`data:image/png;base64,${data}`)).blob(),
                )
                const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
                context.drawImage(image, 0, 0)
                return context.getImageData(0, 0, image.width, image.height).data
              }
              const whole = await read(shots.whole)
              const other = await read(shots.drawn)
              let inked = 0
              let changed = 0
              let plain = 0
              for (let at = 0; at < whole.length; at += 4) {
                let most = 0
                let ink = 0
                for (let c = 0; c < 3; c++) {
                  most = Math.max(most, Math.abs(whole[at + c] - other[at + c]))
                  ink = Math.max(ink, 255 - whole[at + c])
                }
                if (ink > 32) inked++
                if (most > 32) changed++
                if (most > 128) plain++
              }
              return { inked, changed, plain }
            }, shots)
            await page.close()
            report.error.push({ ...test, n, density, ...compared })
          }
        }
  }
} finally {
  await browser.close()
}

if (process.argv.includes('--json')) console.log(JSON.stringify(report))
else {
  console.log(report.machine)
  if (report.time.length) console.table(report.time)
  // Shares of the drawing's inked pixels that differ by more than an eighth, and by more than a half.
  const share = (part, inked) => `${((100 * part) / inked).toFixed(2)}%`
  if (report.error.length)
    console.table(
      report.error.map(({ kind, shape, curve, n, density, inked, changed, plain }) => ({
        kind,
        shape,
        curve: curve ?? 'linear',
        n,
        density,
        changed: share(changed, inked),
        plain: share(plain, inked),
      })),
    )
}
