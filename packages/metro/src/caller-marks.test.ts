// React Native's half of #3090: a list that joins a component's classes and
// its caller's stays a string there, with `hozo-caller` between the two.

import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { createCompiler, prepareTailwindContext } from '@hozo/compiler'
import { prepareTailwindOrder, tailwindPackageDir } from '@hozo/tailwind'
import { transformHozoSource, transformHozoSourceOrPrepare } from './transform.ts'

const root = path.resolve('fixtures/caller-marks')
const file = path.join(root, 'Notice.tsx')
const contextFor = async (names: readonly string[]) =>
  prepareTailwindContext(
    JSON.stringify(
      (
        await prepareTailwindOrder(
          '@import "tailwindcss/theme.css";',
          tailwindPackageDir(),
          names as string[],
        )
      ).snapshot,
    ),
  )

/** The module both ways Metro compiles one: at once, and once it knows Tailwind's order. */
async function native(source: string, ...rest: [skip?: boolean]) {
  const compiler = createCompiler()
  const direct = transformHozoSource(
    source,
    file,
    root,
    compiler,
    undefined,
    undefined,
    'unified',
    ...rest,
  )
  const attempt = transformHozoSourceOrPrepare(
    source,
    file,
    root,
    compiler,
    undefined,
    undefined,
    undefined,
    'unified',
    ...rest,
  )
  const staged =
    attempt.kind === 'complete'
      ? attempt.output
      : attempt.module.emit(await contextFor(attempt.module.candidates))
  assert.equal(staged, direct)
  return direct
}
const module = (body: string) => `import { cx, View } from '@hozo/core'
import { HozoAlert, HozoCarousel, HozoToolbar } from '@hozo/patterns'
import { HozoFileDropzone } from '@hozo/form'
import { Alert as Foreign } from 'other'
const own = 'p-4 bg-red-500'
export const Notice = ({ className, tall }) => ${body}
`

test('a list says where its caller begins, in a module that has nothing else to compile', async () => {
  for (const [value, marked] of [
    ['cx(own, className)', "cx(own, 'hozo-caller', className)"],
    ["cx(own, tall && 'p-8', className)", "cx(own, tall && 'p-8', 'hozo-caller', className)"],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: authored TSX
    ['`${own} ${className}`', '`${own} hozo-caller ${className}`'],
    [
      // biome-ignore lint/suspicious/noTemplateCurlyInString: authored TSX
      'className ? `${own} ${className}` : own',
      // biome-ignore lint/suspicious/noTemplateCurlyInString: authored TSX
      'className ? `${own} hozo-caller ${className}` : own',
    ],
  ]) {
    const source = module(`<HozoAlert {...tall} className={${value}}>Text</HozoAlert>`)
    assert.equal(await native(source), source.replace(value, marked))
  }
})

test('it does so beside compiled primitives, inside them, and beside a prepared literal', async () => {
  const output = await native(
    module(`<View className="p-2">
      <HozoAlert className={cx(own, className)}>Text</HozoAlert>
      <HozoToolbar className="m-2" /><HozoToolbar className={cx('m-4', className)} />
    </View>`),
  )
  assert.ok(output)
  assert.match(output, /<HozoAlert className=\{cx\(own, 'hozo-caller', className\)\}>/)
  assert.match(output, /<HozoToolbar className=\{cx\('m-4', 'hozo-caller', className\)\} \/>/)
  assert.match(output, /<HozoToolbar hozoToolbarStyle=\{\w+\} \/>/)
  assert.doesNotMatch(output, /className="/)
})

test('a component that takes no prepared style is told too, where it draws the element', async () => {
  const source = module('<HozoCarousel controlClassName={cx(own, className)} />')
  assert.equal(
    await native(source),
    source.replace('own, className', "own, 'hozo-caller', className"),
  )
})

test('nothing is written where nobody would read it, or where it would not be true', async () => {
  for (const body of [
    // React Native has no files dragged over an element.
    '<HozoFileDropzone activeClassName={cx(own, className)} />',
    // Another package's component, and a string nobody can split.
    '<Foreign className={cx(own, className)} />',
    '<HozoAlert className={className}>Text</HozoAlert>',
    '<HozoAlert className={own}>Text</HozoAlert>',
    // A component's class after its caller's.
    '<HozoAlert className={cx(className, own)}>Text</HozoAlert>',
    // A primitive's list is compiled.
    '<View className={cx(own, className)} />',
  ])
    assert.doesNotMatch((await native(module(body))) ?? '', /hozo-caller/, body)
  const source = module('<HozoAlert className={cx(own, className)}>Text</HozoAlert>')
  assert.equal(await native(source, true), null, 'the contracts are off')
})
