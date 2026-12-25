// A wrapper's classes and its caller's on a built component (#3090), from
// Metro's transform to the style React Native would be given. The hosts are
// stand-ins, not a device.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
import { loadTheme } from '@hozo/tailwind'
import { loadNativeModule, type Tree } from './native-render.ts'

const require = createRequire(import.meta.url)
const { act, create } = require('react-test-renderer')
const { createElement: h } = require('react')
const { StyleSheet } = require('react-native')

// Tailwind writes amber before indigo and zinc after it.
const CALLERS = ['bg-amber-500', 'bg-zinc-500']
const source = `import { cx } from '@hozo/core'
import { Switch, Toolbar } from '@hozo/patterns'
const own = 'bg-indigo-500 hover:bg-indigo-600 disabled:bg-indigo-700'
export const Flag = ({ className, ...rest }) => <Switch {...rest} className={cx(own, className)} />
export const Tools = ({ className, ...rest }) => (
  <Toolbar {...rest} className={className ? \`\${own} \${className}\` : own} />
)
export const callers = '${CALLERS.join(' ')} hover:bg-amber-600 hover:bg-zinc-600'
`

const root = fileURLToPath(new URL('../../../', import.meta.url))
const theme = await loadTheme('@import "tailwindcss";', root)
const project = mkdtempSync(path.join(root, 'packages/tailwind-conformance/.caller-classes-'))
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
const cache = openCandidateCache()
cache.scanFile('Component.tsx', source, 1)
mkdirSync(path.dirname(sheet), { recursive: true })
writeFileSync(sheet, cache.renderNativeModule(theme))
const hook = registerHooks({
  resolve: (specifier, context, next) =>
    specifier === '@hozo/engine/project' || specifier.endsWith('candidates.native.js')
      ? { url: pathToFileURL(sheet).href, shortCircuit: true }
      : next(specifier, context),
})
after(() => {
  hook.deregister()
  rmSync(project, { recursive: true, force: true })
})
const { hozoClasses } = await import(pathToFileURL(sheet).href)
const { Flag, Tools } = loadNativeModule(source, undefined, {
  root: project,
  compiler: createCompiler(theme),
})

/** What a class says alone, in the state that its variant names. */
const colour = (name: string) =>
  StyleSheet.flatten(hozoClasses(name, { hovered: true, disabled: true })).backgroundColor
function draw(element: unknown): NonNullable<Tree> {
  let tree: { root: NonNullable<Tree> } | undefined
  act(() => {
    tree = create(element)
  })
  return (tree as { root: NonNullable<Tree> }).root
}
const background = ({ props: { style } }: NonNullable<Tree>) =>
  StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false }) : style)
    .backgroundColor

test("a caller's class wins on a built component, whatever it is called", () => {
  for (const className of CALLERS) {
    const flag = draw(h(Flag, { className }, 'On')).findByType('Pressable')
    assert.equal(background(flag), colour(className))
    const items = [{ id: 'a', render: () => null }]
    const tools = draw(h(Tools, { className, accessibilityLabel: 'Tools', items }))
    const fills = tools.findAll((node) => node.type === 'View').map(background)
    assert.ok(fills.includes(colour(className)), className)
    assert.ok(!fills.includes(colour('bg-indigo-500')), className)
  }
  const flag = draw(h(Flag, {}, 'On')).findByType('Pressable')
  assert.equal(background(flag), colour('bg-indigo-500'))
})

test("the component's state wins over it, and a caller's class for that state over both", () => {
  for (const className of CALLERS) {
    const draws = (props: object) => draw(h(Flag, props, 'On')).findByType('Pressable')
    const hover = (host: Tree) => act(() => host!.props.onHoverIn({ nativeEvent: {} }))
    const plain = draws({ className })
    hover(plain)
    assert.equal(background(plain), colour('hover:bg-indigo-600'))
    assert.equal(background(draws({ className, disabled: true })), colour('disabled:bg-indigo-700'))
    const own = `hover:${className.replace('500', '600')}`
    const chosen = draws({ className: `${className} ${own}` })
    hover(chosen)
    assert.equal(background(chosen), colour(own))
  }
})
