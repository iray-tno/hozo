// A wrapper's classes and its caller's on a built component (#3090), from
// Metro's transform to the style React Native would be given. The hosts are
// stand-ins, not a device.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, afterEach, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createCompiler, openCandidateCache } from '@hozo/compiler'
import { previewAuditedOwnerBatch } from '@hozo/compiler/lower'
import { parseOwnerPackageShadow } from '@hozo/compiler/project'
import { loadTheme } from '@hozo/tailwind'
import { loadNativeModule, type Tree } from './native-render.ts'

const require = createRequire(import.meta.url)
const { act, create } = require('react-test-renderer')
const { createElement: h, useEffect } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { StyleSheet } = require('react-native')

// The elements that take no prepared style on React Native (#3090). Nothing but
// their contract says which element gets the class.
const drawn = ['patterns', 'form'].flatMap((directory) =>
  parseOwnerPackageShadow(
    readFileSync(new URL(`../../${directory}/hozo.manifest.json`, import.meta.url), 'utf8'),
  )
    .owners!.contracts.map(({ owner, classProp, abi, shapes: [shape] }) => ({
      directory,
      owner,
      component: owner.split('.')[0]!,
      classProp,
      prepared: abi.nativePreparedProp,
      nativeHost: shape!.nativeHost,
      webHost: shape!.webHost,
    }))
    .filter(({ prepared, nativeHost }) => prepared === null && nativeHost !== null),
)
const from = (directory: string) => [
  ...new Set(drawn.filter((row) => row.directory === directory).map((row) => row.component)),
]

// Tailwind writes amber before indigo and zinc after it.
const CALLERS = ['bg-amber-500', 'bg-zinc-500']
const source = `import { cx } from '@hozo/core'
import { ${['Switch', 'Toolbar', ...from('patterns')].join(', ')} } from '@hozo/patterns'
import { ${from('form').join(', ')} } from '@hozo/form'
const own = 'bg-indigo-500 hover:bg-indigo-600 disabled:bg-indigo-700'
const box = 'bg-indigo-500 disabled:bg-indigo-700 data-[hozo-invalid]:bg-indigo-800 data-[hozo-focused]:bg-indigo-900'
export const Box = ({ className, ...rest }) => <InputGroup {...rest} className={cx(box, className)} />
export const Look = (props) => <InputGroup {...props} className={(state) => cx(state.invalid ? 'bg-zinc-600' : 'bg-zinc-500')} />
export const Flag = ({ className, ...rest }) => <Switch {...rest} className={cx(own, className)} />
export const Tools = ({ className, ...rest }) => (
  <Toolbar {...rest} className={className ? \`\${own} \${className}\` : own} />
)
${drawn
  .map(
    ({ component, classProp }, at) =>
      `export const Drawn${at} = ({ className, ...rest }) => (
  <${component} {...rest} ${classProp}={cx(own, className)} />
)`,
  )
  .join('\n')}
export const callers = '${CALLERS.join(' ')} hover:bg-amber-600 hover:bg-zinc-600 data-[hozo-invalid]:bg-amber-600 data-[hozo-invalid]:bg-zinc-600'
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
const compiler = createCompiler(theme)
const compiled = loadNativeModule(source, undefined, { root: project, compiler })
const { Box, Flag, Look, Tools } = compiled

/** What a class says alone, in the state that its variant names. */
const ALL = { hovered: true, disabled: true, 'data-hozo-invalid': true, 'data-hozo-focused': true }
const colour = (name: string) => StyleSheet.flatten(hozoClasses(name, ALL)).backgroundColor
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

// The compiler dresses this element itself, and it sees no class in a spread.
test('a class passed to TableBody of @hozo/ui reaches the element', () => {
  const ui = path.join(root, 'packages/ui/src')
  const table = readFileSync(path.join(ui, 'table.tsx'), 'utf8')
  const { Table, TableBody, TableCell, TableRow } = loadNativeModule(table, ui, {
    root: project,
    compiler,
  })
  for (const className of CALLERS) {
    const row = h(TableRow, null, h(TableCell, null, 'Ada'))
    const drawing = draw(h(Table, null, h(TableBody, { className }, row)))
    assert.deepEqual(hosts(drawing, className), ['View'])
  }
})

const { useInputGroupField } = require('../../form/src/index.native.ts')
function Field(props: object) {
  const { inGroup, ...field } = useInputGroupField({ invalid: false, disabled: false, ...props })
  return h('TextInput', field)
}

test('an input group is drawn in the state of its field, over the class it is given', () => {
  for (const className of CALLERS) {
    const draws = (classes: string, field: object) =>
      draw(h(Box, { className: classes }, h(Field, field)))
    const box = (root: NonNullable<Tree>) => background(root.findByType('Pressable'))
    const plain = draws(className, {})
    assert.equal(box(plain), colour(className))
    act(() => plain.findByType('TextInput').props.onFocus({}))
    assert.equal(box(plain), colour('data-[hozo-focused]:bg-indigo-900'))
    assert.equal(
      box(draws(className, { invalid: true })),
      colour('data-[hozo-invalid]:bg-indigo-800'),
    )
    assert.equal(box(draws(className, { disabled: true })), colour('disabled:bg-indigo-700'))
    const own = `data-[hozo-invalid]:${className.replace('500', '600')}`
    assert.equal(box(draws(`${className} ${own}`, { invalid: true })), colour(own))
  }
})

test("a function of the group's state is left as it is written, and is called", () => {
  for (const [invalid, name] of [
    [false, 'bg-zinc-500'],
    [true, 'bg-zinc-600'],
  ] as const) {
    const box = draw(h(Look, {}, h(Field, { invalid }))).findByType('Pressable')
    assert.equal(background(box), colour(name))
  }
  const web = previewAuditedOwnerBatch(source, compiler, 'web', 'Component.tsx')
  const written = web
    .flatMap(({ findings }) => findings)
    .map((row) => ({ ...row, prop: source.slice(row.spanStart, row.spanEnd) }))
    .filter(({ prop }) => prop.startsWith('className={(state)'))
  assert.deepEqual(
    written.map(({ disposition }) => disposition),
    ['retained'],
  )
})

const { HozoToastProvider, useToast } = require('../../patterns/src/toast-queue.ts')
function Saved() {
  const { show } = useToast()
  useEffect(() => {
    show('Saved')
  }, [show])
  return null
}
/** What each component needs before the element is on the screen, and its file. */
const STAGE: Record<string, { file: string; draw: (type: unknown, props: object) => unknown }> = {
  AlertDialog: {
    file: 'alert-dialog',
    draw: (type, props) =>
      h(type, {
        open: true,
        title: 'Delete it?',
        description: 'For good.',
        confirmLabel: 'Delete',
        ...props,
      }),
  },
  Carousel: {
    file: 'carousel',
    draw: (type, props) =>
      h(type, { accessibilityLabel: 'Photos', picker: true, ...props }, 'One', 'Two'),
  },
  CheckboxGroup: {
    file: 'checkbox-group',
    draw: (type, props) =>
      h(type, { label: 'Days', options: [{ value: 'mon', label: 'Monday' }], ...props }),
  },
  InputGroup: { file: 'input-group', draw: (type, props) => h(type, props, h(Field)) },
  ToastViewport: {
    file: 'toast',
    draw: (type, props) => h(HozoToastProvider, null, h(Saved), h(type, props)),
  },
}
const hosts = (root: NonNullable<Tree>, name: string) => [
  ...new Set(
    root
      .findAll((node) => typeof node.type === 'string' && background(node) === colour(name))
      .map((node) => node.type),
  ),
]

// A contract names the kind of element. This View scrolls, so it is drawn as
// a ScrollView.
const SCROLLS = 'AlertDialog.panel'

test('a contract without a prepared style names the element that takes the class', () => {
  assert.ok(drawn.length >= 12, 'finding no contract must not make this check green')
  for (const [at, row] of drawn.entries()) {
    const { directory, owner, component, classProp, nativeHost, webHost } = row
    const { file, draw: stage } = STAGE[component]!
    const web = require(`../../${directory}/src/${file}.tsx`)[component]
    const html: string = renderToStaticMarkup(stage(web, { [classProp]: 'mine' }))
    const tags = [...html.matchAll(/<([a-z0-9]+)[^>]* class="mine"/g)].map(([, tag]) => tag)
    assert.deepEqual([...new Set(tags)], [webHost], `${owner} on the Web`)
    for (const className of CALLERS) {
      const root = draw(stage(compiled[`Drawn${at}`], { className }))
      const host = owner === SCROLLS ? 'ScrollView' : nativeHost
      assert.deepEqual(hosts(root, className), [host], `${owner} with ${className}`)
      assert.deepEqual(hosts(root, 'bg-indigo-500'), [], `${owner} with ${className}`)
    }
  }
})
