import assert from 'node:assert/strict'
import test from 'node:test'
import { createCompiler, prepareFinalTailwindContext } from '@hozo/compiler'
import { prepareTailwindOrder, tailwindPackageDir } from './theme.ts'

const css = '@theme {--spacing:.25rem;} @tailwind utilities;'

async function emit(classes: string) {
  const prepared = await prepareTailwindOrder(css, tailwindPackageDir(), classes.split(' '))
  const final = prepareFinalTailwindContext(JSON.stringify(prepared.snapshot))
  const source = `import {View} from '@hozo/core';export const A=()=> <View className="${classes}"/>`
  const web = createCompiler().prepareWebModule(source).emit(final)[0]!
  assert.deepEqual(web.diagnostics, [], classes)
  return web.css
}

test("a project's own stylesheet ranks a safe-area class with the family it belongs to", async () => {
  for (const [wider, narrower] of [
    ['p-4', 'pt-safe'],
    ['p-safe', 'px-4'],
    ['p-safe-or-4', 'pb-2'],
    ['m-4', 'mx-safe-offset-2'],
    ['inset-0', 'inset-x-safe'],
    ['inset-y-safe', 'top-2'],
    ['p-4', 'ps-safe'],
    ['mx-2', 'me-safe'],
    ['inset-0', 'start-safe'],
  ] as const) {
    const sheet = await emit(`${narrower} ${wider}`)
    assert.equal(sheet, await emit(`${wider} ${narrower}`), `${wider} / ${narrower}`)
  }
  assert.match(await emit('pt-safe p-4'), /padding-top: env\(safe-area-inset-top\);\s*\}/)
})
