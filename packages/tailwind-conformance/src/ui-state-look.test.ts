// The class lists `@hozo/ui` gives an item for a state, on React Native, where
// the later list wins. `state-classes.test.mjs` in the Storybook demo asks the
// same on the Web. Some resting classes are written once for each of the two,
// so this also sees one that was only written for the Web.

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
for (const name of ['carousel', 'file-dropzone', 'otp-input', 'toast'])
  cache.scanFile(`${name}.tsx`, readFileSync(path.join(ui, 'src', `${name}.tsx`), 'utf8'), 1)
mkdirSync(path.dirname(sheet), { recursive: true })
writeFileSync(sheet, cache.renderNativeModule(theme))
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
