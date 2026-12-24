import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { StylexModuleCache } from './stylex-project.ts'

test('builds that save the cache at the same time do not fail one another', async () => {
  // Turbopack runs the loader in several processes, each with this cache open.
  const root = mkdtempSync(path.join(tmpdir(), 'hozo-stylex-race-'))
  const file = path.join(root, 'stylex-modules.json')
  const worker = `
    const { StylexModuleCache } = await import(${JSON.stringify(new URL('./stylex-project.ts', import.meta.url).href)})
    const cache = new StylexModuleCache(${JSON.stringify(file)})
    for (let i = 0; i < 300; i++) {
      cache.scanFile('/app/a.tsx', 'export const a = ' + i, i)
      cache.persist()
    }`
  try {
    const results = await Promise.all(
      Array.from(
        { length: 4 },
        () =>
          new Promise<string>((resolve) => {
            const child = spawn(process.execPath, ['--input-type=module', '-e', worker])
            let errors = ''
            child.stderr.on('data', (data) => {
              errors += data
            })
            child.on('close', (code) => resolve(code === 0 ? '' : errors))
          }),
      ),
    )
    assert.deepEqual(results, ['', '', '', ''])
    assert.ok(new StylexModuleCache(file).get('/app/a.tsx'), 'the cache left behind is readable')
    assert.deepEqual(readdirSync(root), ['stylex-modules.json'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
