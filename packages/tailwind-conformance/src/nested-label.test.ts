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
const hosts = ['Button', 'Checkbox', 'Switch', 'Alert', 'Box', 'Dark'] as const
// A project's own, which are a `View`. A View cannot hold bare words, so theirs
// are compared with those in a component of the caller's: neither build sees
// both, and that Text has only what is given at run time.
const views: readonly string[] = ['Box', 'Dark']
const own = `import { cx, View } from '@hozo/core'
export function Box({ children, className }) {
  return <View className={cx('p-2 text-sm text-indigo-300', className)}>{children}</View>
}
export function Dark({ children, className }) {
  return <View className={cx('p-2 text-sm text-indigo-300 dark:text-indigo-100', className)}>{children}</View>
}
`
const tones: Record<string, string> = { Button: 'tone="accent" ', Alert: 'tone="danger" ' }
const app = `import { Text, View } from '@hozo/core'
import { Alert, Button, Checkbox, Switch } from '@hozo/ui'
import { Box, Dark } from './own'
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

const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', ui)
const project = mkdtempSync(path.join(root, 'packages/tailwind-conformance/.nested-label-'))
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
const stub = path.join(project, 'ui.cjs')
const cache = openCandidateCache()
cache.scanFile('app.tsx', app, 1)
cache.scanFile('own.tsx', own, 1)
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
const load = (source: string) => loadNativeModule(source, undefined, { root: project, compiler })
const { HozoButton } = load(read('button'))
const { HozoCheckbox, HozoSwitch } = load(read('toggle'))
const { HozoAlert } = load(read('status'))
Object.assign(require(stub), {
  Alert: HozoAlert,
  Button: HozoButton,
  Checkbox: HozoCheckbox,
  Switch: HozoSwitch,
  ...load(own),
})
// What an app's build reads from the package. Without it the compiler copies
// nothing, and a label that ignores the caller would pass.
compiler.setTextForwarding([
  { module: './own', components: summarizeTextForwarding(own).components },
  textForwardingModule(
    '@hozo/ui',
    JSON.parse(readFileSync(path.join(ui, 'hozo.manifest.json'), 'utf8')),
  ),
])
const drawn = load(app)

/** The text styles in effect on "Save": React Native inherits from Text to Text. */
function lookOf(host: string, label: Label, props: Record<string, unknown>) {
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
    for (const field of ['color', 'fontSize', 'fontWeight', 'letterSpacing']) {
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
