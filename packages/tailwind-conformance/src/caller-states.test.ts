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

const app = `import { cx, Pressable, Text, View } from '@hozo/core'
export const Own = ({ className, disabled, ...rest }) => (
  <Pressable {...rest} disabled={disabled} className={cx('bg-indigo-500 hover:bg-indigo-600 disabled:bg-indigo-700', className)} />
)
const label = 'text-indigo-100 font-bold hover:text-indigo-200 disabled:text-indigo-300'
export const Unseen = ({ className, disabled, children, ...rest }) => (
  <Pressable {...rest} disabled={disabled} className={cx(label, className)}>{children}</Pressable>
)
export const Seen = ({ className, disabled, ...rest }) => (
  <Pressable {...rest} disabled={disabled} className={cx(label, className)}><Text className="italic">Save</Text></Pressable>
)
export const Raw = ({ className, disabled, ...rest }) => (
  <Pressable {...rest} disabled={disabled} className={cx(label, className)}>Save</Pressable>
)
export const Kept = ({ className }) => (
  <Pressable disabled={false} className={cx(label, className)}><Text className="text-indigo-900 font-thin">Save</Text></Pressable>
)
export const Bare = ({ className, children }) => <Pressable className={className}>{children}</Pressable>
export const Deep = ({ className }) => (
  <Pressable disabled={false} className={cx(label, className)}><View><Text>Save</Text></View></Pressable>
)
export const Around = ({ className }) => (
  <View className="text-red-500 text-center"><Pressable className={cx('p-2', className)}><Text>Save</Text></Pressable></View>
)
export const Box = (props) => <View {...props} />
export const Rest = ({ tone, ...rest }) => <Pressable {...rest} />
export const Stack = ({ className, ...rest }) => (
  <View {...rest} className={cx('space-y-2 text-indigo-100', className)} />
)
export const Label = (props) => <Text {...props} />
export const texts = 'text-amber-500 text-amber-700 hover:text-amber-600 disabled:text-amber-700 text-zinc-500 text-zinc-700 hover:text-zinc-600 disabled:text-zinc-700 text-2xl font-black uppercase text-indigo-100 text-indigo-200 text-indigo-300 text-indigo-900 text-red-500'
export const inside = 'space-y-4 divide-y divide-red-500 animate-spin gap-4'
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
for (const name of ['button', 'chip', 'command-palette', 'input', 'pagination', 'stepper'])
  cache.scanFile(`${name}.tsx`, read(name), 1)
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
const load = (source: string, near?: string) =>
  loadNativeModule(source, near, { root: project, compiler })
const { Own, Unseen, Seen, Raw, Kept, Bare, Deep, Around, Box, Rest, Stack, Label } = load(app)
const { HozoButton } = load(read('button'), path.join(ui, 'src'))
const { Chip } = load(read('chip'), path.join(ui, 'src'))
const { CommandPalette } = load(read('command-palette'))
const { Input } = load(read('input'))
const { Pagination } = load(read('pagination'), path.join(ui, 'src'))
const { Stepper } = load(read('stepper'))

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

// The words inside, which take nothing from a View on React Native (#3120).
const words = (element: unknown, hovered = false) => {
  const root = draw(element)
  if (hovered) act(() => root.findAllByType('Pressable')[0].props.onHoverIn({ nativeEvent: {} }))
  const [text, ...more] = root.findAllByType('Text')
  assert.ok(text && !more.length, 'one Text')
  return look(text)
}
const textColour = (name: string) =>
  StyleSheet.flatten(hozoClasses(name, { hovered: true, disabled: true })).color

for (const [name, element] of Object.entries({
  'children it is given': (props: object) => h(Unseen, props, 'Save'),
  'a Text in sight': (props: object) => h(Seen, props),
  'bare words in sight': (props: object) => h(Raw, props),
}))
  test(`a caller's text classes reach the label of a pressable: ${name}`, () => {
    const own = words(element({}))
    assert.equal(own.color, textColour('text-indigo-100'))
    assert.equal(own.fontWeight, '700')
    for (const hue of ['amber', 'zinc']) {
      const rest = `text-${hue}-500`
      const hover = `hover:text-${hue}-600`
      const off = `disabled:text-${hue}-700`
      const seen = (className: string, disabled = false, hovered = false) =>
        words(element({ className, disabled }), hovered).color
      assert.equal(seen(rest), textColour(rest))
      assert.equal(seen(rest, false, true), textColour('text-indigo-200'))
      assert.equal(seen(rest, true), textColour('text-indigo-300'))
      assert.equal(seen(`${rest} ${hover}`), textColour(rest))
      assert.equal(seen(`${rest} ${hover}`, false, true), textColour(hover))
      assert.equal(seen(`${rest} ${off}`, true), textColour(off))
    }
    const big = words(element({ className: 'text-2xl font-black uppercase bg-amber-500' }))
    assert.equal(big.fontSize, 24)
    assert.equal(big.fontWeight, '900')
    assert.equal(big.textTransform, 'uppercase')
    assert.equal(big.color, own.color)
    assert.equal(big.backgroundColor, undefined, 'the box keeps what is not text')
  })

test("a Text's own classes stay over its pressable's caller's", () => {
  const { color, fontWeight, fontSize } = words(
    h(Kept, { className: 'text-amber-500 font-black text-2xl' }),
  )
  assert.equal(color, textColour('text-indigo-900'))
  assert.equal(fontWeight, '100')
  assert.equal(fontSize, 24)
})

test("a pressable with only a caller's classes", () => {
  assert.equal(
    words(h(Bare, { className: 'text-amber-500' }, 'Save')).color,
    textColour('text-amber-500'),
  )
  assert.equal(words(h(Bare, {}, 'Save')).color, undefined)
})

test("what is around the pressable still reaches its label, under the caller's", () => {
  assert.equal(words(h(Around, {})).color, textColour('text-red-500'))
  const seen = words(h(Around, { className: 'text-amber-500' }))
  assert.equal(seen.color, textColour('text-amber-500'))
  assert.equal(seen.textAlign, 'center')
})

test("text deeper than the label's own keeps the pressable's classes, without the caller's", () => {
  assert.equal(words(h(Deep, { className: 'text-amber-500' })).color, textColour('text-indigo-100'))
})

test("a caller's text classes reach the label of Button of @hozo/ui", () => {
  const seen = (props: object) => words(h(HozoButton, { tone: 'accent', ...props }, 'Save'))
  const off = seen({ disabled: true }).color
  for (const hue of ['amber', 'zinc']) {
    const rest = `text-${hue}-500`
    assert.equal(seen({ className: rest }).color, textColour(rest))
    const { fontSize, fontWeight } = seen({ className: `${rest} text-2xl font-black` })
    assert.deepEqual([fontSize, fontWeight], [24, '900'])
    if (off !== seen({}).color) assert.equal(seen({ className: rest, disabled: true }).color, off)
    assert.equal(
      seen({ className: `${rest} disabled:text-${hue}-700`, disabled: true }).color,
      textColour(`disabled:text-${hue}-700`),
    )
  }
})

// `state-classes.test.mjs` of `examples/storybook-demo` asks Chrome the same (#3125).
test("a caller's item class loses to a component's state class list and wins at rest", () => {
  const textOf = (root: NonNullable<Tree>, content: string) => {
    const match = root
      .findAllByType('Text')
      .find((node) => node.children.map(String).join('') === content)
    assert.ok(match, `missing Text "${content}"`)
    return look(match).color
  }
  const pairs: [string, string][] = [
    ['text-amber-700', 'text-zinc-500'],
    ['text-zinc-500', 'text-amber-700'],
  ]
  const commands = [
    { id: 'a', label: 'Alpha', onSelect() {} },
    { id: 'b', label: 'Beta', onSelect() {} },
  ]
  const steps = [
    { label: 'One' },
    { label: 'Two' },
    { label: 'Three', status: 'error' as const },
    { label: 'Four' },
  ]
  const specs = [
    {
      name: 'Pagination',
      render: (base?: string, state?: string) =>
        h(Pagination, {
          page: 1,
          pageCount: 3,
          previousIcon: '‹',
          itemClassName: base,
          disabledItemClassName: state,
          currentItemClassName: state,
        }),
      plain: '2',
      states: ['‹', '1'],
      extraStates: [] as string[],
    },
    {
      name: 'CommandPalette',
      render: (base?: string, state?: string) =>
        h(CommandPalette, {
          open: true,
          commands,
          itemClassName: base,
          activeItemClassName: state,
        }),
      plain: 'Beta',
      states: ['Alpha'],
      extraStates: [] as string[],
    },
    {
      name: 'Stepper',
      render: (base?: string, state?: string) =>
        h(Stepper, {
          activeStep: 1,
          steps,
          indicatorClassName: base,
          completedIndicatorClassName: state,
        }),
      plain: '4',
      states: ['✓'],
      extraStates: ['2', '!'],
    },
  ]

  for (const { name, render, plain, states, extraStates } of specs) {
    const ownRoot = draw(render())
    const ownPlain = textOf(ownRoot, plain)
    const ownStates = [...states, ...extraStates].map((label) => textOf(ownRoot, label))
    for (const [base, override] of pairs) {
      const baseRoot = draw(render(base))
      assert.equal(textOf(baseRoot, plain), textColour(base), `${name}: ${base} at rest`)
      assert.notEqual(textOf(baseRoot, plain), ownPlain)
      for (const [index, label] of [...states, ...extraStates].entries()) {
        assert.equal(
          textOf(baseRoot, label),
          ownStates[index],
          `${name} ("${label}"): ${base} on the base list must not beat the state list`,
        )
      }
      const bothRoot = draw(render(base, override))
      assert.equal(textOf(bothRoot, plain), textColour(base), `${name}: plain item keeps ${base}`)
      for (const label of states) {
        assert.equal(
          textOf(bothRoot, label),
          textColour(override),
          `${name} ("${label}"): ${override} on the state list must beat ${base} and the component`,
        )
      }
    }
  }
})

// A component that only passes its props on takes its caller's classes with
// them, as it does on the Web, where the element is handed the attribute.
test('the classes in props that a component spreads are drawn', () => {
  const className = 'bg-amber-500 hover:bg-amber-600'
  const own = { opacity: 0.5, backgroundColor: 'teal' }
  assert.equal(
    background(draw(h(Box, { className: 'bg-amber-500' })).findByType('View')),
    colour('bg-amber-500'),
  )
  const styled = draw(h(Box, { className: 'bg-amber-500', style: own })).findByType('View')
  assert.deepEqual(look(styled), own)
  assert.equal(look(draw(h(Box, { style: own })).findByType('View')).backgroundColor, 'teal')
  const label = draw(h(Label, { className: 'text-red-500' }, 'Save')).findByType('Text')
  assert.equal(look(label).color, StyleSheet.flatten(hozoClasses('text-red-500')).color)
  const pressable = draw(h(Rest, { className }, 'Save')).findByType('Pressable')
  assert.equal(background(pressable), colour('bg-amber-500'))
  act(() => pressable.props.onHoverIn({ nativeEvent: {} }))
  assert.equal(background(pressable), colour('hover:bg-amber-600'))
})

// Whatever is written inside the View would replace the children its spread
// brings, so they are written there too.
test('children in props that a component spreads are drawn, with its text classes', () => {
  const { Outside } = load(
    `import { Text } from '@hozo/core'
export const Outside = () => <Text>Save</Text>`,
  )
  const seen = (element: unknown) => words(element).color
  assert.equal(seen(h(Box, { className: 'text-red-500' }, h(Outside))), textColour('text-red-500'))
  assert.equal(seen(h(Box, {}, h(Outside))), undefined)
  assert.equal(seen(h(Stack, {}, h(Outside))), textColour('text-indigo-100'))
  assert.equal(
    seen(h(Stack, { className: 'text-red-500' }, h(Outside))),
    textColour('text-red-500'),
  )
  const two = draw(h(Stack, {}, h(Outside, { key: 1 }), h(Outside, { key: 2 })))
  assert.equal(two.findAllByType('Text').length, 2)
})

// They are for the children, or need a host the build picks. The element's own
// margin and border is not what they ask for.
test("a caller's class for the children is not put on the component, and says so", () => {
  const said: string[] = []
  const { warn } = console
  console.warn = (...args: unknown[]) => said.push(args.map(String).join(' '))
  try {
    const box = (className: string) => look(draw(h(Box, { className })).findByType('View'))
    assert.deepEqual(box('space-y-4 divide-y divide-red-500 animate-spin'), {})
    for (const name of ['space-y-4', 'divide-y', 'divide-red-500', 'animate-spin'])
      assert.ok(
        said.some((line) => line.includes(`\`${name}\` `)),
        name,
      )
    const before = said.length
    assert.equal(box('gap-4').rowGap, 16)
    assert.equal(said.length, before)
  } finally {
    console.warn = warn
  }
})
