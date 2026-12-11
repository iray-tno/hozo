import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const packageRoot = path.resolve(here, '..')

test('the error-boundary leaf is a forward to its owner, and nothing else', () => {
  // `src`, not the test build: the forward is the file published as
  // `@hozo/core/error-boundary`. Anything it imported beyond the owner's
  // leaf would be evaluated before the boundary existed (decision 017).
  const forward = readFileSync(path.join(packageRoot, 'src', 'error-boundary.ts'), 'utf8')
  assert.deepEqual(
    [...forward.matchAll(/\bfrom '([^']+)'/g)].map((match) => match[1]),
    ['@hozo/primitives/error-boundary'],
  )
})

test('importing the leaf evaluates no Hozo module but its own two (decision 017)', () => {
  // Measured, not inferred from the source: a fresh Node process records
  // every module it loads while importing the owner's leaf, through the
  // package's real `exports`. If Hozo's index throws during evaluation, an
  // app that imported the boundary from here still has it.
  const probe = `
    import { registerHooks } from 'node:module'
    const loaded = []
    registerHooks({
      load(url, context, next) {
        loaded.push(url)
        return next(url, context)
      },
    })
    const leaf = await import('@hozo/primitives/error-boundary')
    console.log(JSON.stringify({ loaded, exported: Object.keys(leaf).sort() }))
  `
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', probe], {
    cwd: packageRoot,
    encoding: 'utf8',
  })
  assert.equal(run.status, 0, run.stderr)
  const { loaded, exported } = JSON.parse(run.stdout.trim().split('\n').at(-1) ?? '{}') as {
    loaded: string[]
    exported: string[]
  }
  const hozo = loaded
    .map((url) => url.replaceAll('\\', '/'))
    .filter((url) => /\/packages\/[^/]+\/|\/@hozo\//.test(url))
    .map((url) => url.replace(/^.*\/(packages|@hozo)\//, ''))
  assert.deepEqual(hozo.sort(), [
    'primitives/dist/error-boundary-base.js',
    'primitives/dist/error-boundary.js',
  ])
  assert.deepEqual(exported, [
    'BareFallback',
    'ErrorBoundary',
    'defaultErrorBoundaryLabels',
    'describeError',
  ])
})
