import assert from 'node:assert/strict'
import test from 'node:test'
import { createCompiler, prepareFinalTailwindContext } from '@hozo/compiler'
import { loadClassOrder, prepareTailwindOrder, tailwindPackageDir } from './theme.ts'

const css = '@theme {--spacing:.25rem; --breakpoint-md:48rem;} @tailwind utilities;'
const source = (classes: string) =>
  `import {View} from '@hozo/core';export const A=()=> <View className="${classes}"/>`

async function emit(classes: string, stylesheet = css) {
  const prepared = await prepareTailwindOrder(stylesheet, tailwindPackageDir(), classes.split(' '))
  const final = prepareFinalTailwindContext(JSON.stringify(prepared.snapshot))
  const compiler = createCompiler()
  const web = compiler.prepareWebModule(source(classes)).emit(final)[0]!
  const native = compiler.prepareNativeModule(source(classes)).emit(final).components[0]!
  assert.deepEqual([...web.diagnostics, ...native.diagnostics], [], classes)
  return [web.css, native.jsx, native.styles]
}

test("a project's own stylesheet ranks a platform variant after the class without one", async () => {
  for (const variant of ['web:p-4', 'ios:p-4', 'native:p-4', 'not-ios:p-4', 'web:md:p-4'])
    assert.deepEqual(await emit(`${variant} p-2`), await emit(`p-2 ${variant}`), variant)
  assert.deepEqual(await loadClassOrder(css, tailwindPackageDir(), ['web:p-4', 'md:p-4', 'p-4']), [
    'p-4',
    'md:p-4',
    'web:p-4',
  ])
})

test('a project that declares one of the names keeps its own rule for the order', async () => {
  const own = `${css} @custom-variant web (@media (min-width: 1px));`
  const { snapshot } = await prepareTailwindOrder(own, tailwindPackageDir(), ['web:p-4', 'ios:p-4'])
  const params = (name: string) =>
    JSON.stringify(snapshot.candidates.find((entry) => entry.candidate === name)?.rules)
  assert.match(params('web:p-4'), /min-width: 1px/)
  assert.match(params('ios:p-4'), /not all/)
})
