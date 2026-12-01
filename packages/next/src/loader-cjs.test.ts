import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

// What webpack does with the entry `withHozo` registers: `require` it and
// call it with a loader context. A WebContainer's failing `import()` is not
// reproducible here; that it is `require`d at all is what avoids it.
const loader = createRequire(import.meta.url)('../loader.cjs') as (
  this: Record<string, unknown>,
  source: string,
) => void

test('the CommonJS entry hands the source and the async callback to the real loader', async () => {
  const result = await new Promise<unknown[]>((resolve) => {
    loader.call(
      {
        // Not a file the loader scans, so it returns the source as given.
        resourcePath: '/project/styles.css',
        getOptions: () => ({}),
        async:
          () =>
          (...args: unknown[]) =>
            resolve(args),
      },
      'body { color: red }',
    )
  })
  assert.deepEqual(result, [null, 'body { color: red }'])
})

test('the CommonJS entry reports a loader that throws through the callback', async () => {
  const error = await new Promise<unknown>((resolve) => {
    loader.call(
      {
        resourcePath: '/project/page.tsx',
        getOptions: () => {
          throw new Error('bad options')
        },
        async: () => (failure: unknown) => resolve(failure),
      },
      'export default 1',
    )
  })
  assert.match(String(error), /bad options/)
})
