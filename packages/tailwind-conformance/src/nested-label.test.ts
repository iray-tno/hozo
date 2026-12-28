// The words of a pressable from a package, however far inside it a caller
// writes them (decision 013): the same look as bare words, at rest, with the
// caller's classes and disabled. From Metro's transform, with the package's
// real manifest, to the style React Native would be given. The hosts here are
// stand-ins, not a device.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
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
const hosts = ['Button', 'Checkbox', 'Switch'] as const
const app = `import { Text, View } from '@hozo/core'
import { Button, Checkbox, Switch } from '@hozo/ui'
const Label = ({ children }) => <Text>{children}</Text>
export const callers = 'text-red-500 text-2xl'
${hosts
  .flatMap((host) =>
    Object.entries(labels).map(
      ([label, children]) =>
        `export function ${host}_${label}({ className, disabled }) { return (
  <${host} ${host === 'Button' ? 'tone="accent" ' : ''}className={className} disabled={disabled}>${children}</${host}>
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
for (const name of ['button', 'toggle']) cache.scanFile(`${name}.tsx`, read(name), 1)
mkdirSync(path.dirname(sheet), { recursive: true })
writeFileSync(sheet, cache.renderNativeModule(theme))
writeFileSync(stub, 'module.exports = {}')
const hook = registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@hozo/ui')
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
Object.assign(require(stub), { Button: HozoButton, Checkbox: HozoCheckbox, Switch: HozoSwitch })
// What an app's build reads from the package. Without it the compiler copies
// nothing, and a label that ignores the caller would pass.
compiler.setTextForwarding([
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
  test(`${host}: words look the same however deep they are`, () => {
    const looks = Object.values(cases).map((props) => lookOf(host, 'words', props))
    assert.equal(new Set(looks.map((look) => look.color)).size, 3, 'three cases, three colours')
    assert.equal(looks[1]!.fontSize, 24)
    for (const [index, [name, props]] of Object.entries(cases).entries()) {
      for (const label of alike) {
        assert.deepEqual(lookOf(host, label, props), looks[index], `${label}, ${name}`)
      }
    }
  })

  test(`${host}: a Text's own classes still win, field by field`, () => {
    const { color } = lookOf(host, 'own', {})
    for (const props of Object.values(cases)) {
      const words = lookOf(host, 'words', props)
      assert.notEqual(words.color, color)
      assert.deepEqual(lookOf(host, 'own', props), { ...words, color })
    }
  })

  test(`${host}: a relative spacing inside knows the size around it`, () => {
    // 0.025em of the component's 14px.
    assert.ok(Math.abs(Number(lookOf(host, 'tracked', {}).letterSpacing) - 0.35) < 1e-9)
  })
}
