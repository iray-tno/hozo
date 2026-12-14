// #2780. A class resolved at run time that names a paired theme token follows
// dark mode on React Native, as a compiled one does. The component, the
// project's class map and the runtime behind them are the real ones.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createCompiler, openCandidateCache, type Theme } from '@hozo/compiler'
import { transformHozoSource } from '@hozo/metro'
import { transformSync } from 'esbuild'
import './native-render.ts'

const require = createRequire(import.meta.url)
const React = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

const theme = {
  colors: [
    {
      token: 'ink',
      oklch: 'oklch(20% 0 0)',
      hex: '#111111',
      dark: { oklch: 'oklch(90% 0 0)', hex: '#eeeeee' },
    },
    {
      token: 'zinc',
      oklch: 'oklch(21% 0 0)',
      hex: '#222222',
      dark: { oklch: 'oklch(91% 0 0)', hex: '#dddddd' },
    },
    { token: 'plain', oklch: 'oklch(50% 0 0)', hex: '#777777' },
  ],
  spacingPx: 4,
} as unknown as Theme

type Classes = ((value: string, state?: object) => object[]) & Record<string, unknown>
const flat = (style: unknown) => stub.StyleSheet.flatten([style].flat(Infinity))

const generated = Object.fromEntries(
  await Promise.all(
    [
      'class-resolver',
      'environment',
      'scheme-classes',
      'gradient-slots',
      'shadow-slots',
      'transform-slots',
      'inherited-leaves',
    ].map(async (leaf) => [
      `@hozo/core/generated/${leaf}`,
      await import(`@hozo/core/generated/${leaf}`),
    ]),
  ),
)

function evaluate(code: string, extra: Record<string, unknown> = {}) {
  const js = transformSync(code, { loader: 'tsx', jsx: 'automatic', format: 'cjs' }).code
  const cjs = { exports: {} as Record<string, unknown> }
  new Function('require', 'module', 'exports', js)(
    (specifier: string) => {
      if (specifier === 'react-native') return stub
      if (specifier.startsWith('react')) return require(specifier)
      const found =
        generated[specifier] ?? extra[specifier.endsWith('candidates.native.js') ? 'map' : '']
      if (found) return found
      throw new Error(`Unexpected dependency ${specifier}\n${code}`)
    },
    cjs,
    cjs.exports,
  )
  return cjs.exports
}

function classMap(classes: string, using: Theme = theme) {
  const cache = openCandidateCache()
  cache.scanFile('runtime.ts', JSON.stringify(classes), 1)
  const code = cache.renderNativeModule(using)
  const map = evaluate(code)
  return { code, map, classes: map.hozoClasses as Classes }
}

const scheme = (next: 'light' | 'dark') => stub.Appearance.__hozoSetColorScheme(next)
test.afterEach(() => scheme('light'))

test('each call answers for the scheme at that moment', () => {
  const { classes } = classMap('text-ink bg-plain active:bg-ink p-2')
  assert.deepEqual(flat(classes('text-ink bg-plain')), {
    color: '#111111',
    backgroundColor: '#777777',
  })
  scheme('dark')
  assert.deepEqual(flat(classes('text-ink bg-plain')), {
    color: '#eeeeee',
    backgroundColor: '#777777',
  })
  assert.equal(flat(classes('active:bg-ink', { pressed: true })).backgroundColor, '#eeeeee')
  assert.equal(flat(classes('active:bg-ink', { pressed: false })).backgroundColor, undefined)
})

test('the class that wins in light wins in dark', () => {
  const { classes } = classMap('text-ink text-plain text-zinc')
  const pairs = ['text-ink text-plain', 'text-plain text-ink', 'text-plain text-zinc']
  const winners = () => pairs.map((pair) => flat(classes(pair)).color)
  const inDark: Record<string, string> = {
    '#111111': '#eeeeee',
    '#222222': '#dddddd',
    '#777777': '#777777',
  }
  const light = winners()
  assert.equal(new Set(light).size, 2, 'one pair won by each kind of token')
  scheme('dark')
  assert.deepEqual(
    winners(),
    light.map((colour) => inDark[colour as string]),
  )
})

test('a gradient stop composes with its dark colour', () => {
  const { classes } = classMap('bg-linear-to-r from-ink to-plain')
  const image = () => JSON.stringify(flat(classes('bg-linear-to-r from-ink to-plain')))
  assert.match(image(), /#111111|17, ?17, ?17|20%/)
  const light = image()
  scheme('dark')
  assert.notEqual(image(), light)
})

test('a map that uses no paired token is written as before', () => {
  const { code } = classMap('bg-plain p-2')
  assert.match(code, /export const hozoClasses = createClassResolver\(/)
  assert.doesNotMatch(code, /dark|scheme-classes/)
})

function component(source: string) {
  const { map } = classMap('text-ink p-2')
  const output = transformHozoSource(source, '/app/src/scene.tsx', '/app', createCompiler(theme))!
  return { output, exports: evaluate(output, { map }) }
}
function colour(root: ReturnType<typeof renderer.create>) {
  const [text] = root.root.findAll((node: { type: unknown }) => node.type === 'Text')
  return flat(text.props.style).color
}

test('a component re-renders with the dark value when the scheme changes', () => {
  const { output, exports } = component(`import { Text } from '@hozo/core'
export function Label({ className }) {
  return <Text className={className}>x</Text>
}`)
  assert.match(output, /const hozoClasses = useHozoClasses\(hozoClassMap\)/)
  let root: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(React.createElement(exports.Label, { className: 'text-ink' }))
  })
  assert.equal(colour(root!), '#111111')
  renderer.act(() => scheme('dark'))
  assert.equal(colour(root!), '#eeeeee')
})

test('where no hook can go, it compiles without one and starts in the right scheme', () => {
  const { output, exports } = component(`import { Text } from '@hozo/core'
export const Label = ({ className }) => <Text className={className}>x</Text>`)
  assert.doesNotMatch(output, /useHozoClasses|hozoClassMap/)
  scheme('dark')
  let root: ReturnType<typeof renderer.create>
  renderer.act(() => {
    root = renderer.create(React.createElement(exports.Label, { className: 'text-ink' }))
  })
  assert.equal(colour(root!), '#eeeeee')
})
