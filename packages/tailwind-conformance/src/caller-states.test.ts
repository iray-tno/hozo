// Decision 009 on an element the compiler dresses itself, from Metro's
// transform to the style React Native would be given: the component at rest,
// its caller's classes, the component in a state, the caller's classes for
// that state (#3119). The Web has the same order from specificity:
// `state-classes.test.mjs` of `examples/storybook-demo` asks Chrome. The hosts
// here are stand-ins, not a device.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, afterEach, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
import { loadTheme } from '@hozo/tailwind'
import { loadNativeModule, type Tree } from './native-render.ts'

const require = createRequire(import.meta.url)
const { act, create } = require('react-test-renderer')
const { createElement: h } = require('react')
const { StyleSheet } = require('react-native')

const app = `import { cx, Pressable } from '@hozo/core'
export const Own = ({ className, disabled, ...rest }) => (
  <Pressable {...rest} disabled={disabled} className={cx('bg-indigo-500 hover:bg-indigo-600 disabled:bg-indigo-700', className)} />
)
export const callers = 'bg-amber-500 hover:bg-amber-600 focus:bg-amber-600 disabled:bg-amber-700 bg-zinc-500 hover:bg-zinc-600 focus:bg-zinc-600 disabled:bg-zinc-700'
`
const root = fileURLToPath(new URL('../../../', import.meta.url))
const ui = path.join(root, 'packages/ui')
const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', ui)
const project = mkdtempSync(path.join(root, 'packages/tailwind-conformance/.caller-states-'))
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
const read = (name: string) => readFileSync(path.join(ui, 'src', `${name}.tsx`), 'utf8')
const cache = openCandidateCache()
cache.scanFile('app.tsx', app, 1)
for (const name of ['button', 'chip', 'input']) cache.scanFile(`${name}.tsx`, read(name), 1)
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
const compiler = createCompiler(theme)
const load = (source: string) => loadNativeModule(source, undefined, { root: project, compiler })
const { Own } = load(app)
const { HozoButton } = load(read('button'))
const { Chip } = load(read('chip'))
const { Input } = load(read('input'))

const drawings: { root: NonNullable<Tree>; unmount(): void }[] = []
function draw(element: unknown): NonNullable<Tree> {
  act(() => {
    drawings.push(create(element))
  })
  return drawings.at(-1)!.root
}
afterEach(() =>
  act(() => {
    for (const drawing of drawings.splice(0)) drawing.unmount()
  }),
)
const look = (host: NonNullable<Tree>) => {
  const { style } = host.props
  return StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false }) : style)
}
/** A colour that moves is an interpolation; this is where it moves to. */
const settled = (value: { __animatedInterpolation?: { outputRange: string[] } } | string) =>
  typeof value === 'object' ? (value.__animatedInterpolation?.outputRange.at(-1) ?? value) : value
const background = (host: NonNullable<Tree>) => settled(look(host).backgroundColor)
const colour = (name: string) =>
  StyleSheet.flatten(hozoClasses(name, { hovered: true, focused: true, disabled: true }))
    .backgroundColor

const pressables = {
  'an element of an app': (props: object) => h(Own, props, 'Save'),
  'Button of @hozo/ui': (props: object) => h(HozoButton, { tone: 'accent', ...props }, 'Save'),
  'Chip of @hozo/ui': (props: object) =>
    h(Chip, { selected: false, onSelectedChange: () => {}, ...props }, 'Save'),
}
for (const [name, element] of Object.entries(pressables)) {
  const seen = (props: object, hovered = false) => {
    const host = draw(element(props)).findAllByType('Pressable')[0]
    if (hovered) act(() => host.props.onHoverIn({ nativeEvent: {} }))
    return background(host)
  }
  test(`a caller's class for a state wins on ${name}, and its resting one does not`, () => {
    const own = { hover: seen({}, true), disabled: seen({ disabled: true }) }
    for (const hue of ['amber', 'zinc']) {
      const rest = `bg-${hue}-500`
      const hover = `hover:bg-${hue}-600`
      const off = `disabled:bg-${hue}-700`
      assert.equal(seen({ className: rest }), colour(rest))
      assert.equal(seen({ className: rest }, true), own.hover)
      assert.equal(seen({ className: `${rest} ${hover}` }), colour(rest))
      assert.equal(seen({ className: `${rest} ${hover}` }, true), colour(hover))
      assert.equal(seen({ className: `${rest} ${off}`, disabled: true }), colour(off))
      if (name.startsWith('Chip')) continue
      assert.equal(seen({ className: rest, disabled: true }), own.disabled)
    }
  })
}

test("a caller's class for a state wins on Input of @hozo/ui", () => {
  const field = (className?: string) =>
    draw(h(Input, { accessibilityLabel: 'Name', disabled: true, className })).findByType(
      'TextInput',
    )
  const own = background(field())
  for (const hue of ['amber', 'zinc']) {
    assert.equal(background(field(`bg-${hue}-500`)), own)
    const off = `disabled:bg-${hue}-700`
    assert.equal(background(field(`bg-${hue}-500 ${off}`)), colour(off))
  }
})
