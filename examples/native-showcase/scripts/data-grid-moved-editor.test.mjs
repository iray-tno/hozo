// The real DataGrid, against a stand-in for how React Native tracks the
// focused text field: `focus()` is ignored on the field it believes focused,
// and it learns of a loss from the blur event. What Android does to a field
// whose row moves is measured on an emulator (`native-demo`'s
// LiveFocusProbe.tsx); this is the grid's half of it (#3262).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const src = fileURLToPath(new URL('../../../packages/ui/src/', import.meta.url))
const require = createRequire(import.meta.url)
const React = require('react')
const { act } = React
const { create } = require('react-test-renderer')
const { transformSync } = require('esbuild')
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const stubs = {
  '@hozo/core': {
    cx: () => '',
    Pressable: 'Pressable',
    ScrollView: 'ScrollView',
    Section: 'Section',
    Text: 'Text',
    View: 'View',
    // The grid's words are its own; here the key stands for each.
    englishHozoMessagesFrom: () => (key) => key,
    hozoDataGridMessages: {},
    useHozoMessage: () => (key, values) => `${key} ${values?.row ?? ''} ${values?.column ?? ''}`,
  },
  '@hozo/form': { hozoFieldKey: (event) => event.key },
  './button.tsx': { HozoButton: 'Button' },
  './input.tsx': { HozoInput: 'Input' },
  './status.tsx': { HozoBadge: 'Badge' },
  './toggle.tsx': { HozoCheckbox: 'Checkbox' },
}
function load(name) {
  if (stubs[name]) return stubs[name]
  if (!name.startsWith('./')) return require(name)
  const module = { exports: {} }
  const { code } = transformSync(readFileSync(path.join(src, name), 'utf8'), {
    loader: 'tsx',
    format: 'cjs',
    jsx: 'automatic',
  })
  new Function('require', 'module', 'exports', code)(load, module, module.exports)
  return module.exports
}
const { HozoDataGrid } = load('./data-grid.tsx')

const columns = [{ key: 'name', header: 'Name' }]
const rows = (...ids) => ids.map((id) => ({ id, name: id }))

async function openEditor(t) {
  const device = { focused: null, commands: 0 }
  const draw = (ids) =>
    React.createElement(HozoDataGrid, { columns, rows: rows(...ids), getRowKey: (row) => row.id })
  let tree
  await act(() => {
    tree = create(draw(['a', 'b', 'c']), {
      createNodeMock: (element) => {
        const node = {
          type: element.type,
          isFocused: () => device.focused === node,
          focus: () => {
            if (device.focused === node) return
            device.focused = node
            device.commands++
          },
        }
        return node
      },
    })
  })
  t.after(() => act(() => tree.unmount()))
  const cells = tree.root.findAllByType('Pressable')
  await act(() => cells[1].props.onPress())
  assert.equal(device.focused?.type, 'Input', 'opening the editor focuses it')
  device.commands = 0
  const editor = tree.root.findByType('Input')
  return {
    device,
    move: (...ids) => act(() => tree.update(draw(ids))),
    // React Native clears its own record first, then calls the handler.
    blur: () =>
      act(() => {
        device.focused = null
        editor.props.onBlur({})
      }),
  }
}

test('an open editor whose row moved takes back the focus Android gave away', async (t) => {
  const { device, move, blur } = await openEditor(t)
  await move('b', 'c', 'a')
  assert.equal(device.commands, 0, 'not from the commit, where React Native ignores it')
  await blur()
  assert.equal(device.focused?.type, 'Input')
  assert.equal(device.commands, 1)
  // Once: the next blur is a person's.
  await blur()
  assert.equal(device.focused, null)
})

test('a person leaving the editor is not sent back', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 })
  await t.test('with no reorder', async (t) => {
    const { device, move, blur } = await openEditor(t)
    await move('a', 'b', 'c')
    await blur()
    assert.equal(device.focused, null)
  })
  await t.test('some time after a reorder that kept the focus', async (t2) => {
    const { device, move, blur } = await openEditor(t2)
    await move('b', 'c', 'a')
    t.mock.timers.tick(501)
    await blur()
    assert.equal(device.focused, null)
  })
  await t.test('when the focus was elsewhere during the reorder', async (t) => {
    const { device, move, blur } = await openEditor(t)
    const elsewhere = { type: 'Elsewhere' }
    await blur()
    device.focused = elsewhere
    await move('b', 'c', 'a')
    assert.equal(device.focused, elsewhere)
    assert.equal(device.commands, 0)
  })
})
