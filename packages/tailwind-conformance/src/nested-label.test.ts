// The words of a component in another file, however far inside it a caller
// writes them (decision 013): the same look as words it draws itself, at rest,
// with the caller's classes and disabled. From Metro's transform, with the package's
// real manifest, to the style React Native would be given. The hosts here are
// stand-ins, not a device.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCompiler, openCandidateCache, summarizeTextForwarding } from '@hozo/compiler'
import { textForwardingModule } from '@hozo/compiler/manifest'
import { loadTheme } from '@hozo/tailwind'
import { loadNativeModule, type Tree } from './native-render.ts'

const require = createRequire(import.meta.url)
const { act, create } = require('react-test-renderer')
const { createElement: h } = require('react')
const { StyleSheet } = require('react-native')

const root = fileURLToPath(new URL('../../../', import.meta.url))
const ui = path.join(root, 'packages/ui')
const read = (name: string) => readFileSync(path.join(ui, 'src', `${name}.tsx`), 'utf8')

const labels = {
  words: 'Save',
  text: '<Text>Save</Text>',
  fragment: '<><Text>Save</Text></>',
  icon: '<><View className="size-4" /><Text>Save</Text></>',
  list: '{[1].map((key) => <Text key={key}>Save</Text>)}',
  boxed: '<View><Text>Save</Text></View>',
  component: '<Label>Save</Label>',
  boxedComponent: '<View><Label>Save</Label></View>',
  conditional: '<View><Text className="dark:underline">Save</Text></View>',
  own: '<View><Text className="text-indigo-900">Save</Text></View>',
  tracked: '<View><Text className="tracking-wide">Save</Text></View>',
}
type Label = keyof typeof labels
const hosts = [
  'Button',
  'Checkbox',
  'Switch',
  'Alert',
  'Box',
  'Dark',
  'Toned',
  'Mapped',
  'Split',
] as const
// A project's own, which are a `View`. A View cannot hold bare words, so theirs
// are compared with those in a component of the caller's: neither build sees
// both, and that Text has only what is given at run time.
const views: readonly string[] = ['Box', 'Dark', 'Toned', 'Mapped', 'Split']
const own = `import { cx, View } from '@hozo/core'
export function Box({ children, className }) {
  return <View className={cx('p-2 text-sm text-indigo-300', className)}>{children}</View>
}
export function Dark({ children, className }) {
  return <View className={cx('p-2 text-sm text-indigo-300 dark:text-indigo-100', className)}>{children}</View>
}
export function Toned({ children, tone = 'plain', className }) {
  return <View className={cx('p-2', tone === 'loud' ? 'text-sm font-bold text-indigo-300' : 'text-xs text-gray-700', className)}>{children}</View>
}
const looks = { loud: 'text-sm font-bold text-indigo-300', plain: 'text-xs text-gray-700' }
export function Mapped({ children, tone = 'plain', className }) {
  return <View className={cx('p-2', looks[tone], className)}>{children}</View>
}
export function Split({ children, tone = 'plain', className }) {
  if (tone === 'loud') return <View className={cx('p-2 text-sm font-bold text-indigo-300', className)}>{children}</View>
  return <View className={cx('p-4 text-xs text-gray-700', className)}>{children}</View>
}
`
const tones: Record<string, string> = {
  Button: 'tone="accent" ',
  Alert: 'tone="danger" ',
  Toned: 'tone="loud" ',
  Mapped: 'tone="loud" ',
  Split: 'tone="loud" ',
}
const app = `import { Text, View } from '@hozo/core'
import { Alert, Button, Checkbox, Switch } from '@hozo/ui'
import { Box, Dark, Mapped, Split, Toned } from './own'
const Label = ({ children }) => <Text>{children}</Text>
export const callers = 'text-red-500 text-2xl'
${hosts
  .flatMap((host) =>
    Object.entries(labels).map(
      ([label, children]) =>
        `export function ${host}_${label}({ className, disabled }) { return (
  <${host} ${tones[host] ?? ''}className={className} disabled={disabled}>${children}</${host}>
) }`,
    ),
  )
  .join('\n')}
`

// A View's own build decides what it publishes, and its caller's build what it
// need not copy. Where the two disagree the words have no colour at all.
const shapeClasses: Record<string, string> = {
  bare: "tone === 'loud' ? 'text-lg text-indigo-300' : 'text-xs text-gray-700'",
  // biome-ignore lint/suspicious/noTemplateCurlyInString: source text, not a template
  template: "`p-2 ${tone === 'loud' ? 'text-lg text-indigo-300' : 'text-xs text-gray-700'}`",
  either: "cx('text-gray-700', tone === 'loud' && 'text-lg text-indigo-300')",
  onlyOne: "cx('p-2', tone === 'loud' && 'text-lg text-indigo-300')",
  twoProps:
    "cx(tone === 'loud' ? 'text-indigo-300' : 'text-gray-700', size === 'big' ? 'text-lg' : 'text-xs')",
  mapped: "cx('p-2', looks[tone])",
  leading:
    "tone === 'loud' ? 'text-lg leading-8 text-indigo-300' : 'text-xs leading-4 text-gray-700'",
  tracked:
    "tone === 'loud' ? 'text-lg tracking-wide text-indigo-300' : 'text-xs tracking-tight text-gray-700'",
  dark: "tone === 'loud' ? 'text-indigo-300 dark:text-indigo-100' : 'text-gray-700'",
  wide: "tone === 'loud' ? 'text-indigo-300 md:text-lg' : 'text-gray-700'",
  moves: "tone === 'loud' ? 'text-lg text-indigo-300' : 'transition-colors text-gray-700'",
  hovers: "tone === 'loud' ? 'text-lg text-indigo-300' : 'hover:bg-gray-100 text-gray-700'",
  spaced: "tone === 'loud' ? 'space-y-2 text-lg text-indigo-300' : 'text-gray-700'",
  scrolls: "tone === 'loud' ? 'overflow-scroll text-lg text-indigo-300' : 'text-gray-700'",
}
const shapeNames = Object.keys(shapeClasses)
const shapes = `import { cx, View } from '@hozo/core'
const looks = { loud: 'text-lg text-indigo-300', plain: 'text-xs text-gray-700' }
${shapeNames
  .map(
    (name) =>
      `export function S_${name}({ children, tone = 'plain', size = 'big' }) { return <View className={${shapeClasses[name]}}>{children}</View> }`,
  )
  .join('\n')}
`
const shapeUses: Record<string, string> = { loud: 'tone="loud"', plain: '', runtime: 'tone={tone}' }
const shapesApp = `import { Text } from '@hozo/core'
import { ${shapeNames.map((name) => `S_${name}`).join(', ')} } from './own'
const Label = ({ children }) => <Text>{children}</Text>
${shapeNames
  .flatMap((name) =>
    Object.entries(shapeUses).flatMap(([use, props]) => [
      `export function ${name}_${use}_text({ tone }) { return <S_${name} ${props}><Text>Save</Text></S_${name}> }`,
      `export function ${name}_${use}_component({ tone }) { return <S_${name} ${props}><Label>Save</Label></S_${name}> }`,
    ]),
  )
  .join('\n')}
`

const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', ui)
const project = mkdtempSync(path.join(root, 'packages/tailwind-conformance/.nested-label-'))
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
const stub = path.join(project, 'ui.cjs')
const cache = openCandidateCache()
cache.scanFile('app.tsx', app, 1)
cache.scanFile('own.tsx', own, 1)
cache.scanFile('shapes.tsx', shapes, 1)
for (const name of ['button', 'status', 'toggle']) cache.scanFile(`${name}.tsx`, read(name), 1)
mkdirSync(path.dirname(sheet), { recursive: true })
writeFileSync(sheet, cache.renderNativeModule(theme))
writeFileSync(stub, 'module.exports = {}')
const hook = registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@hozo/ui' || specifier === './own')
      return { url: pathToFileURL(stub).href, format: 'commonjs', shortCircuit: true }
    if (specifier === '@hozo/engine/project' || specifier.endsWith('candidates.native.js'))
      return { url: pathToFileURL(sheet).href, shortCircuit: true }
    return next(specifier, context)
  },
})
after(() => {
  hook.deregister()
  rmSync(project, { recursive: true, force: true })
})
const compiler = createCompiler(theme)
const load = (source: string, near?: string) =>
  loadNativeModule(source, near, { root: project, compiler })
const { HozoButton } = load(read('button'), path.join(ui, 'src'))
const { HozoCheckbox, HozoSwitch } = load(read('toggle'))
const { HozoAlert } = load(read('status'), path.join(ui, 'src'))
Object.assign(require(stub), {
  Alert: HozoAlert,
  Button: HozoButton,
  Checkbox: HozoCheckbox,
  Switch: HozoSwitch,
  ...load(own),
  ...load(shapes),
})
// What an app's build reads from the package. Without it the compiler copies
// nothing, and a label that ignores the caller would pass.
compiler.setTextForwarding([
  {
    module: './own',
    components: [
      ...summarizeTextForwarding(own).components,
      ...summarizeTextForwarding(shapes).components,
    ],
  },
  textForwardingModule(
    '@hozo/ui',
    JSON.parse(readFileSync(path.join(ui, 'hozo.manifest.json'), 'utf8')),
  ),
])
const drawn = { ...load(app), ...load(shapesApp) }

/** The text styles in effect on "Save": React Native inherits from Text to Text. */
function lookOf(host: string, label: string, props: Record<string, unknown>) {
  let drawing: { root: NonNullable<Tree>; unmount(): void } | undefined
  act(() => {
    drawing = create(h(drawn[`${host}_${label}`], props))
  })
  const words = drawing!.root
    .findAllByType('Text')
    .filter((text: NonNullable<Tree>) => text.children.includes('Save'))
    .at(-1)
  assert.ok(words, `${host}: ${label} draws its words`)
  const look: Record<string, unknown> = {}
  for (let text = words; text; text = text.parent) {
    if (text.type !== 'Text') continue
    const own = StyleSheet.flatten(text.props.style) ?? {}
    for (const field of ['color', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight']) {
      look[field] ??= own[field]
    }
  }
  act(() => drawing!.unmount())
  return look
}

const cases = {
  'at rest': {},
  "with its caller's classes": { className: 'text-red-500 text-2xl' },
  disabled: { disabled: true },
}
const alike: Label[] = [
  'text',
  'fragment',
  'icon',
  'list',
  'boxed',
  'component',
  'boxedComponent',
  'conditional',
]

for (const name of shapeNames) {
  test(`a View whose classes are ${name}: a Text in sight has the look it chose`, () => {
    const of = (use: string, label: string, props = {}) => lookOf(`${name}_${use}`, label, props)
    const loud = of('loud', 'text')
    assert.ok(loud.color, 'a colour')
    assert.deepEqual(of('runtime', 'text', { tone: 'loud' }), loud, 'chosen at run time')
    if (name !== 'onlyOne') {
      assert.ok(of('plain', 'text').color, 'a colour by default')
      assert.notEqual(of('plain', 'text').color, loud.color)
    }
    // What the View can publish reaches a Text out of sight as well.
    if (!['dark', 'wide', 'moves', 'tracked'].includes(name)) {
      assert.deepEqual(of('loud', 'component'), loud, 'out of sight')
    }
  })
}

for (const host of hosts) {
  const drawnByIt: Label = views.includes(host) ? 'component' : 'words'
  const takesDisabled = ['Button', 'Checkbox', 'Switch'].includes(host)
  const its = Object.entries(cases).filter(([name]) => takesDisabled || name !== 'disabled')

  test(`${host}: words look the same however deep they are`, () => {
    const looks = its.map(([, props]) => lookOf(host, drawnByIt, props))
    assert.equal(new Set(looks.map((look) => look.color)).size, its.length, 'a colour for each')
    assert.equal(looks[1]!.fontSize, 24)
    for (const [index, [name, props]] of its.entries()) {
      for (const label of alike) {
        assert.deepEqual(lookOf(host, label, props), looks[index], `${label}, ${name}`)
      }
    }
  })

  test(`${host}: a Text's own classes still win, field by field`, () => {
    const { color } = lookOf(host, 'own', {})
    for (const [, props] of its) {
      const words = lookOf(host, drawnByIt, props)
      assert.notEqual(words.color, color)
      assert.deepEqual(lookOf(host, 'own', props), { ...words, color })
    }
  })

  test(`${host}: a relative spacing inside knows the size around it`, () => {
    // 0.025em of the component's 14px.
    assert.ok(Math.abs(Number(lookOf(host, 'tracked', {}).letterSpacing) - 0.35) < 1e-9)
  })
}
