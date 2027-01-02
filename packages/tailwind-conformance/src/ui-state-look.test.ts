// The class lists `@hozo/ui` gives an item for a state, on React Native, where
// the later list wins. `state-classes.test.mjs` in the Storybook demo asks the
// same on the Web. Some resting classes are written once for each of the two,
// so this also sees one that was only written for the Web.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openCandidateCache } from '@hozo/compiler'
import { loadTheme } from '@hozo/tailwind'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const { act, create } = require('react-test-renderer')
const { createElement: h } = require('react')
const { StyleSheet } = require('react-native')
const ui = fileURLToPath(new URL('../../ui', import.meta.url))
const theme = await loadTheme('@import "tailwindcss"; @import "./src/theme.css";', ui)
const color = (token: string) => theme.colors.find((item) => item.token === token)?.hex

// The project's class table, as `@hozo/metro` writes it for an application.
const project = mkdtempSync(path.join(ui, '../tailwind-conformance/.ui-look-'))
const sheet = path.join(project, 'node_modules/.hozo/candidates.native.js')
const cache = openCandidateCache()
for (const file of readdirSync(path.join(ui, 'src')))
  if (/(?<!\.test)\.tsx?$/.test(file))
    cache.scanFile(file, readFileSync(path.join(ui, 'src', file), 'utf8'), 1)
mkdirSync(path.dirname(sheet), { recursive: true })
writeFileSync(sheet, cache.renderNativeModule(theme))
await import(pathToFileURL(sheet).href)
const hook = registerHooks({
  resolve: (specifier, context, next) =>
    specifier === '@hozo/engine/project'
      ? { url: pathToFileURL(sheet).href, shortCircuit: true }
      : next(specifier, context),
})
after(() => {
  hook.deregister()
  rmSync(project, { recursive: true, force: true })
})

function draw(element: unknown) {
  let tree: { root: Tree } | undefined
  act(() => {
    tree = create(element)
  })
  return (tree as { root: Tree }).root
}
const look = ({ props: { style } }: Tree) =>
  StyleSheet.flatten(typeof style === 'function' ? style({ pressed: false }) : style)
const hover = (node: Tree) => act(() => node.props.onHoverIn({ nativeEvent: {} }))

test('the dot of the slide that is shown has the accent colour, also under the pointer', () => {
  const { Carousel } = require('../../ui/src/carousel.tsx')
  const props = { accessibilityLabel: 'Pictures', picker: true, defaultIndex: 1 }
  const dots = draw(h(Carousel, props, 'a', 'b', 'c')).findAll(
    (node: Tree) => node.type === 'Pressable' && /^Slide/.test(node.props.accessibilityLabel),
  )
  const fills = () => dots.map((dot: Tree) => look(dot).backgroundColor)
  const [grey, darker, accent] = ['border', 'border-strong', 'accent'].map((name) =>
    color(`hozo-${name}`),
  )
  assert.deepEqual(fills(), [grey, accent, grey])
  dots.forEach(hover)
  assert.deepEqual(fills(), [darker, accent, darker])
})

test('the last cell of a code keeps the accent colour once each has a character', () => {
  const { OtpInput } = require('../../ui/src/otp-input.tsx')
  const root = draw(h(OtpInput, { accessibilityLabel: 'Code', length: 3, defaultValue: '123' }))
  act(() => root.findByType('TextInput').props.onFocus({ nativeEvent: {} }))
  const cells = root.findAll((node: Tree) => node.type === 'View' && look(node)?.width === 44)
  const [plain, accent] = [color('hozo-border-strong'), color('hozo-accent')]
  assert.deepEqual(
    cells.map((cell: Tree) => look(cell).borderColor),
    [plain, plain, accent],
  )
})

test('a danger toast has its own fill and text', () => {
  const { Toaster } = require('../../ui/src/toast.tsx')
  const { ToastProvider, useToast } = require('@hozo/patterns')
  let show: (message: string, options?: object) => void = () => {}
  const Ask = () => {
    show = useToast().show
    return null
  }
  const root = draw(h(ToastProvider, null, h(Ask), h(Toaster)))
  act(() => {
    show('Saved')
    show('Not saved', { tone: 'danger' })
  })
  const text = (message: string) =>
    root.find((node: Tree) => node.type === 'Text' && node.props.children === message)
  const looks = ['Saved', 'Not saved'].map((message) => [
    look(text(message).parent).backgroundColor,
    look(text(message)).color,
  ])
  assert.deepEqual(looks, [
    [color('hozo-surface'), color('hozo-text-body')],
    [color('hozo-danger-subtle'), color('hozo-danger-text')],
  ])
})

test('a file dropzone has its resting colours, and answers the pointer', () => {
  const { FileDropzone } = require('../../ui/src/file-dropzone.tsx')
  const zone = draw(h(FileDropzone, { accessibilityLabel: 'File' }, 'Choose')).findByType(
    'Pressable',
  )
  assert.equal(look(zone).borderColor, color('hozo-border-strong'))
  assert.equal(look(zone).backgroundColor, color('hozo-surface'))
  hover(zone)
  assert.equal(look(zone).backgroundColor, color('hozo-surface-hover'))
})

const fixture = { accessibilityLabel: 'Fixture' }
/** The words and the fill of the disabled item whose text is `label`. */
function disabledLook(file: string, name: string, props: object, label = 'A') {
  const component = require(`../../ui/src/${file}.tsx`)[name]
  const says = (node: Tree) =>
    node.type === 'Text' && [node.props.children].flat().join('') === label
  const [item] = draw(h(component, { ...fixture, ...props })).findAll(
    (node: Tree) =>
      node.type === 'Pressable' &&
      node.props.accessibilityState?.disabled === true &&
      node.findAll(says).length > 0,
  )
  return [look(item.findAll(says)[0]).color, look(item).backgroundColor]
}

test('what is chosen and disabled is grey, and has a fill where a choice has one', () => {
  const options = ['A', 'B'].map((label) => ({ value: label, label, disabled: label === 'A' }))
  const nodes = options.map((option) => ({ ...option, id: option.value }))
  const tabs = options.map((option) => ({ ...option, content: 'Panel' }))
  const day = (day: number) => ({ year: 2026, month: 9, day })
  const to = (last: number) => ({ defaultMonth: day(1), locale: 'en-US', max: day(last) })
  const range = { range: true, value: { start: day(7), end: day(18) } }
  const pale = [color('hozo-text-subtle'), color('hozo-surface-raised')]
  const strong = [color('hozo-text-muted'), color('hozo-border')]
  const none = [color('hozo-text-subtle'), undefined]
  const several = { multiple: true, defaultOpen: true, options, value: ['A'] }
  const chip = { selected: true, disabled: true, children: 'A' }

  assert.deepEqual(disabledLook('listbox', 'Listbox', { options, value: 'A' }), pale)
  assert.deepEqual(disabledLook('tree', 'Tree', { nodes, selectedId: 'A' }), pale)
  assert.deepEqual(disabledLook('combobox', 'Combobox', several), pale)
  assert.deepEqual(disabledLook('chip', 'Chip', chip), pale)
  assert.deepEqual(disabledLook('calendar', 'Calendar', { ...to(8), ...range }, '9'), pale)
  assert.deepEqual(disabledLook('calendar', 'Calendar', { ...to(17), ...range }, '18'), strong)
  assert.deepEqual(disabledLook('calendar', 'Calendar', { ...to(8), value: day(9) }, '9'), strong)
  assert.deepEqual(
    disabledLook('segmented-control', 'SegmentedControl', { options, value: 'A' }),
    strong,
  )
  assert.deepEqual(disabledLook('tabs', 'Tabs', { tabs, index: 0 }), none)
  assert.deepEqual(
    disabledLook('select', 'Select', { options, value: 'A', defaultOpen: true }),
    none,
  )
})

/** The colours of the icons drawn, which React Native does not hand down. */
const marks = (root: Tree) =>
  root.findAll((node: Tree) => node.type === 'Svg').map((node: Tree) => node.props.color)

test('the marks of a component have the colour of the text beside them', () => {
  const ui = (file: string, name: string) => require(`../../ui/src/${file}.tsx`)[name]
  const named = (...names: string[]) => names.map((name) => color(`hozo-${name}`))
  const Alert = ui('status', 'Alert')
  assert.deepEqual(
    marks(draw(h(Alert, { tone: 'danger', onDismiss() {} }, 'A'))),
    named('danger-text'),
  )
  assert.deepEqual(
    marks(draw(h(ui('pagination', 'Pagination'), { pageCount: 3, defaultPage: 1 }))),
    named('text-subtle', 'text-body'),
  )
  assert.deepEqual(
    marks(draw(h(ui('carousel', 'Carousel'), {}, 'A', 'B'))),
    named('text-subtle', 'text'),
  )
  const month = { year: 2026, month: 9 }
  assert.deepEqual(
    marks(draw(h(ui('calendar', 'Calendar'), { month, min: { ...month, day: 1 } }))),
    named('text-subtle', 'text-muted'),
  )
  assert.deepEqual(
    marks(draw(h(ui('time-picker', 'TimePicker'), { hour12: false }))),
    named('text-muted', 'text-muted', 'text-muted', 'text-muted'),
  )
  const DatePicker = ui('date-picker', 'DatePicker')
  // The first is the button's. This Modal draws its calendar while closed too.
  const button = (props: object) => marks(draw(h(DatePicker, props)))[0]
  assert.equal(button({}), color('hozo-text-body'))
  assert.equal(button({ disabled: true }), color('hozo-text-subtle'))
  assert.equal(marks(draw(h(DatePicker, { icon: false }))).length, 2, 'the calendar has its two')
})

test('a chip with a remove button looks chosen, disabled, or both, as a whole', () => {
  const { Chip } = require('../../ui/src/chip.tsx')
  const colors = (props: object) => {
    const root = draw(h(Chip, { ...props, onRemove() {} }, 'A'))
    const row = look(root.findAll((node: Tree) => node.type === 'View')[0])
    const text = (words: string) =>
      look(root.find((node: Tree) => node.type === 'Text' && node.props.children === words)).color
    return [row.backgroundColor, row.borderColor, text('A'), marks(root)[0]]
  }
  const named = (...names: string[]) => names.map((name) => color(`hozo-${name}`))
  const resting = named('surface', 'border', 'text-body', 'text-muted')
  const chosen = named('accent-subtle', 'accent', 'accent-text', 'text-muted')

  assert.deepEqual(colors({}), resting)
  assert.deepEqual(colors({ defaultSelected: false }), resting)
  assert.deepEqual(colors({ defaultSelected: true }), chosen)
  const pale = named('surface', 'border', 'text-subtle', 'text-subtle')
  assert.deepEqual(colors({ disabled: true }), pale)
  assert.deepEqual(colors({ selected: false, disabled: true }), pale)
  assert.deepEqual(
    colors({ selected: true, disabled: true }),
    named('surface-raised', 'border-strong', 'text-subtle', 'text-subtle'),
  )
})

test('a command that is disabled looks it', () => {
  const commands = ['B', 'A'].map((id) => ({ id, label: id, disabled: id === 'A', onSelect() {} }))
  assert.deepEqual(disabledLook('command-palette', 'CommandPalette', { open: true, commands }), [
    color('hozo-text-subtle'),
    undefined,
  ])
})

test('the names of the weekdays have a colour, which React Native does not hand down', () => {
  const { Calendar } = require('../../ui/src/calendar.tsx')
  const root = draw(h(Calendar, { ...fixture, locale: 'en-US' }))
  const name = root.find((node: Tree) => node.type === 'Text' && node.props.children === 'Sun')
  assert.equal(look(name).color, color('hozo-text'))
})
