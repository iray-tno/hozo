// A component may take its class and its children in many ways: by name, in
// `...rest`, through `cx`, from its caller. CSS draws them all alike. Here each
// is drawn on React Native and compared with the plainest one, so a way of
// writing that loses its children or its class says so. The hosts are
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

/** What needs something written around or beside the children. */
const AROUND = [
  'space-y-2',
  'space-x-2',
  'divide-y divide-red-500',
  'grid grid-cols-2 gap-2',
  "before:content-['x']",
  "after:content-['x']",
]
const PLAIN = [
  'p-4 bg-red-500',
  'flex-row items-center gap-2',
  'text-red-500',
  'text-lg font-bold',
  'border border-red-500 rounded-lg',
  'shadow-md opacity-50',
  'w-1/2 h-10 absolute inset-0',
  'rotate-45',
  'bg-linear-to-r from-red-500 to-blue-500',
  'dark:bg-red-500 md:p-8',
]
/** The component writes the class. */
const own: Record<string, (host: string, name: string) => string> = {
  'props.children': (T, c) =>
    `(props) => { return <${T} testID={props.testID} className="${c}">{props.children}</${T}> }`,
  '{...rest} and {children}': (T, c) =>
    `({ children, ...rest }) => { return <${T} {...rest} className="${c}">{children}</${T}> }`,
  '{...rest}': (T, c) => `({ tone, ...rest }) => { return <${T} {...rest} className="${c}" /> }`,
  '{...props}': (T, c) => `(props) => { return <${T} {...props} className="${c}" /> }`,
  'a rest taken in the body': (T, c) =>
    `(props) => { const { tone, ...rest } = props; return <${T} {...rest} className="${c}" /> }`,
  'two spreads': (T, c) =>
    `({ tone, ...rest }) => { return <${T} {...extra} {...rest} className="${c}" /> }`,
  'a spread that is a call': (T, c) =>
    `({ tone, ...rest }) => { return <${T} {...more()} {...rest} className="${c}" /> }`,
  'a member of props': (T, c) =>
    `(props) => { const all = { view: props }; return <${T} {...all.view} className="${c}" /> }`,
  'a fragment': (T, c) =>
    `({ children, ...rest }) => { return <${T} {...rest} className="${c}"><>{children}</></${T}> }`,
  forwardRef: (T, c) =>
    `forwardRef((props, ref) => { return <${T} ref={ref} {...props} className="${c}" /> })`,
}
/** The component takes the class from its caller. */
const callers: Record<string, (host: string) => string> = {
  className: (T) =>
    `({ children, className, ...rest }) => { return <${T} {...rest} className={className}>{children}</${T}> }`,
  'caller {...props}': (T) => `(props) => { return <${T} {...props} /> }`,
  'caller {...rest} and {children}': (T) =>
    `({ children, ...rest }) => { return <${T} {...rest}>{children}</${T}> }`,
  'caller cx': (T) =>
    `({ className, ...rest }) => { return <${T} {...rest} className={cx('', className)} /> }`,
  'caller props.className': (T) =>
    `(props) => { return <${T} testID={props.testID} className={props.className}>{props.children}</${T}> }`,
  'through two components': () => '(props) => { return <Inner {...props} /> }',
}
const HOSTS = ['View', 'Pressable']
const names = [...Object.keys(own), ...Object.keys(callers)]
const moduleOf = (T: string, c: string) => `import { cx, Pressable, View } from '@hozo/core'
import { forwardRef } from 'react'
const extra = { nativeID: 'extra' }
const more = () => ({ nativeID: 'more' })
const Inner = (props) => <${T} {...props} />
export const Reference = (props) => { return <${T} testID="box" className="${c}">{props.children}</${T}> }
${[
  ...Object.values(own).map((shape) => shape(T, c)),
  ...Object.values(callers).map((shape) => shape(T)),
]
  .map((body, index) => `export const Shape${index} = ${body}`)
  .join('\n')}
`
const root = fileURLToPath(new URL('../../../', import.meta.url))
const theme = await loadTheme('@import "tailwindcss";', path.join(root, 'packages/ui'))
const project = mkdtempSync(path.join(root, 'packages/tailwind-conformance/.component-shapes-'))
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
const cache = openCandidateCache()
for (const c of [...AROUND, ...PLAIN])
  cache.scanFile(`${c}.tsx`, `export const own = "${c}"\n${moduleOf('View', c)}`, 1)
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
const compiler = createCompiler(theme)
const load = (source: string) => loadNativeModule(source, undefined, { root: project, compiler })
const { Kid } = load(
  "import { Text } from '@hozo/core'\nexport const Kid = ({ name, ...rest }) => <Text {...rest} testID={name}>{name}</Text>",
)

const TEXT = ['color', 'fontSize', 'fontWeight', 'lineHeight']
/** The hosts, one a line, with the style each is given. */
function picture(node: Tree | Tree[] | string, depth = 0): string[] {
  if (Array.isArray(node)) return node.flatMap((one) => picture(one, depth))
  const indent = '  '.repeat(depth)
  if (node === null) return []
  if (typeof node === 'string') return [`${indent}"${node}"`]
  const { style, testID } = node.props
  const given = typeof style === 'function' ? style({ pressed: false }) : style
  const entries = Object.entries(StyleSheet.flatten(given) ?? {})
    // A View has no text style to draw. What the text inside has is below.
    .filter(([key, value]) => value !== undefined && (node.type === 'Text' || !TEXT.includes(key)))
    .sort(([a], [b]) => (a < b ? -1 : 1))
  return [
    `${indent}${node.type} ${testID ?? ''} ${JSON.stringify(Object.fromEntries(entries))}`,
    ...(node.children ?? []).flatMap((child) => picture(child, depth + 1)),
  ]
}
function draw(component: unknown, props: object = {}): string {
  let drawing: { toJSON(): Tree; unmount(): void } | undefined
  const kids = ['a', 'b', 'c'].map((name) => h(Kid, { key: name, name }))
  act(() => {
    drawing = create(h(component, { testID: 'box', ...props }, ...kids))
  })
  assert.ok(drawing)
  const drawn = picture(drawing.toJSON()).join('\n')
  act(() => drawing?.unmount())
  return drawn
}

for (const host of HOSTS)
  test(`however a component takes its class and children, its ${host} draws the same`, () => {
    for (const c of [...AROUND, ...PLAIN]) {
      const module = load(moduleOf(host, c))
      const want = draw(module.Reference)
      for (const name of ['a', 'b', 'c']) assert.match(want, new RegExp(`Text ${name} `), c)
      // Along the column the parent has the spacing, across it the children do.
      if (c.startsWith('space-'))
        assert.match(want, c === 'space-y-2' ? /"rowGap":8/ : /"marginInlineEnd":8/)
      names.forEach((name, index) => {
        const caller = name in callers
        // Known only at run time, where nothing can be written around them.
        if (caller && AROUND.includes(c)) return
        // The call may bring the children instead, so the build warns about these.
        if (name === 'a spread that is a call' && c.startsWith('text-')) return
        const got = draw(module[`Shape${index}`], caller ? { className: c } : {})
        assert.equal(got, want, `${c}: ${name}`)
      })
    }
  })

test('a component that ignores `style` is still spaced from its siblings', () => {
  const { Column, Row } = load(`import { Text, View } from '@hozo/core'
const Item = ({ name }) => <Text testID={name}>{name}</Text>
export const Column = () => <View className="space-y-2"><Item name="a" /><Item name="b" /></View>
export const Row = () => <View className="flex-row space-x-2"><Item name="a" /><Item name="b" /></View>`)
  assert.match(draw(Column), /^View {2}.*"rowGap":8/)
  assert.match(draw(Row), /^View {2}.*"columnGap":8/)
})
