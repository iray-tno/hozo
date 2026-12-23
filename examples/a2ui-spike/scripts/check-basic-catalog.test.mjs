// A2UI's Basic Catalog, from the same messages on the Web (the built app in
// Chromium) and on Native (Hozo's compiler, with the platform as strings).
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { A2uiSurface, createA2uiStore } from '@hozo/a2ui'
import React, { act } from 'react'
import { create } from 'react-test-renderer'
import { SURFACE_ID } from '../src/fixtures.ts'
import { buildNativeCatalogHarness, flat } from './native-harness.mjs'
import { serveBuiltApp } from './web-harness.mjs'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const V1 = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'
const V0_9 = 'https://a2ui.org/specification/v0_9/catalogs/basic/catalog.json'
let harness
let app

before(async () => {
  harness = await buildNativeCatalogHarness()
  app = await serveBuiltApp()
})
after(() => app?.close())

/** The messages that put `components` on screen, as one protocol version writes them. */
function surface(components, { version = '1.0', dataModel = {} } = {}) {
  const list = Object.entries(components).map(([id, [component, props]]) => ({
    id,
    component,
    ...props,
  }))
  if (version === '1.0')
    return [
      {
        version,
        createSurface: { surfaceId: SURFACE_ID, catalogId: V1, components: list, dataModel },
      },
    ]
  return [
    { version, createSurface: { surfaceId: SURFACE_ID, catalogId: V0_9 } },
    { version, updateDataModel: { surfaceId: SURFACE_ID, path: '/', value: dataModel } },
    { version, updateComponents: { surfaceId: SURFACE_ID, components: list } },
  ]
}

async function onWeb(messages, check, width = 360) {
  if (!app) return
  const page = await app.open(width)
  const problems = []
  page.on('pageerror', (error) => problems.push(error.message))
  try {
    assert.deepEqual(await page.evaluate((m) => window.__a2uiSpike.load(m), messages), [])
    await check(page)
    assert.deepEqual(problems, [])
  } finally {
    await page.close()
  }
}

async function onNative(messages, check, catalogs = harness.a2uiBasicCatalogs) {
  const actions = []
  const errors = []
  const store = createA2uiStore({
    catalogs,
    onAction: (action) => actions.push(action),
    onError: (error) => errors.push(error),
  })
  assert.deepEqual(store.processMessages(messages), [])
  let tree
  await act(async () => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  try {
    await check({ root: tree.root, store, actions, errors })
  } finally {
    await act(async () => tree.unmount())
  }
}

const textIn = (node) =>
  typeof node === 'string' ? node : (node.children ?? []).map(textIn).join('')
const nativeText = (root, text) =>
  root.findAllByType('NativeText').find((node) => textIn(node) === text)
/** The nearest host above `node` whose style has `key`. */
function above(node, key) {
  for (let at = node.parent; at; at = at.parent) {
    if (typeof at.type !== 'string') continue
    const style = flat(at.props.style)
    if (key in style) return style
  }
  return undefined
}
const box = (page, text) => page.getByText(text, { exact: true }).boundingBox()

test('weights share out a row, and a long sentence in one wraps', async () => {
  const long = 'A sentence that is much too long to fit on one line. '.repeat(3).trim()
  const messages = surface({
    root: ['Column', { children: ['shares', 'sentence'] }],
    shares: ['Row', { children: ['one', 'three'] }],
    one: ['Card', { child: 'oneText', weight: 1 }],
    oneText: ['Text', { text: 'One' }],
    three: ['Card', { child: 'threeColumn', weight: 3 }],
    threeColumn: ['Column', { children: ['threeText', 'more'] }],
    threeText: ['Text', { text: 'Three' }],
    more: ['Text', { text: 'More' }],
    sentence: ['Row', { children: ['long', 'end'] }],
    long: ['Text', { text: long }],
    end: ['Text', { text: 'End' }],
  })
  await onWeb(
    messages,
    async (page) => {
      const cards = await page.evaluate(() =>
        ['One', 'Three'].map((text) => {
          const leaf = [...document.querySelectorAll('p')].find((p) => p.textContent === text)
          let card = leaf
          while (getComputedStyle(card).borderTopWidth !== '1px') card = card.parentElement
          const { width, height } = card.getBoundingClientRect()
          return { width, height }
        }),
      )
      assert.ok(Math.abs(cards[1].width / cards[0].width - 3) < 0.1, JSON.stringify(cards))
      assert.equal(cards[0].height, cards[1].height)
      const [sentence, end] = [await box(page, long), await box(page, 'End')]
      assert.ok(sentence.height > end.height)
      assert.ok(end.x + end.width <= 600)
    },
    600,
  )
  await onNative(messages, ({ root }) => {
    for (const [text, share] of [
      ['One', 1],
      ['Three', 3],
    ]) {
      const style = above(nativeText(root, text), 'flexBasis')
      assert.equal(style.flexGrow, share)
      assert.equal(style.flexBasis, 0)
    }
    assert.equal(above(nativeText(root, long), 'flexShrink').flexShrink, 1)
  })
})

test('a weight means nothing outside a Row or Column, and keeps its content in a Column', async () => {
  const messages = surface({
    root: ['Column', { children: ['card', 'tall'] }],
    card: ['Card', { child: 'inside' }],
    inside: ['Text', { text: 'Inside', weight: 2 }],
    tall: ['Text', { text: 'Tall', weight: 2 }],
  })
  await onWeb(messages, async (page) => {
    assert.ok((await box(page, 'Tall')).height > 0)
  })
  await onNative(messages, ({ root }) => {
    assert.equal(above(nativeText(root, 'Inside'), 'flexGrow'), undefined)
    const tall = above(nativeText(root, 'Tall'), 'flexGrow')
    assert.equal(tall.flexGrow, 2)
    // React Native draws `flexBasis: 0` in a column without a height as nothing.
    assert.equal(tall.flexBasis, undefined)
  })
})

test('dividers have a length along either axis', async () => {
  const messages = surface({
    root: ['Column', { children: ['sides', 'line', 'choice'] }],
    sides: ['Row', { children: ['left', 'bar', 'right'], align: 'center' }],
    left: ['Text', { text: 'Left' }],
    bar: ['Divider', { axis: 'vertical' }],
    right: ['Text', { text: 'Right' }],
    line: ['Divider', {}],
    choice: ['Row', { children: ['before', 'or'] }],
    before: ['Divider', {}],
    or: ['Text', { text: 'or' }],
  })
  await onWeb(messages, async (page) => {
    const lines = await page.evaluate(() =>
      [...document.querySelectorAll('[role="separator"], hr')].map((node) => {
        const { width, height } = node.getBoundingClientRect()
        return [width, height]
      }),
    )
    assert.equal(lines.length, 3)
    assert.equal(lines[0][0], 1)
    assert.ok(lines[0][1] > 10)
    assert.ok(lines[1][0] > 300)
    assert.ok(lines[2][0] > 200)
  })
  await onNative(messages, ({ root }) => {
    const lines = root
      .findAll((node) => typeof node.type === 'string' && 'style' in node.props)
      .map((node) => flat(node.props.style))
      .filter((style) => style.width === 1 || style.height === 1)
    assert.equal(lines.length, 3)
    assert.equal(lines[0].alignSelf, 'stretch')
    assert.equal(lines[2].flexGrow, 1)
  })
})

test('a table in Text is a table on both platforms, with every cell under its column', async () => {
  const messages = surface({
    root: ['Text', { text: '| Plan | Price |\n| :-- | --: |\n| Free | $0 |\n| **Team** | $49 |' }],
  })
  await onWeb(messages, async (page) => {
    assert.equal(await page.getByRole('columnheader', { name: 'Price' }).count(), 1)
    assert.equal(await page.getByRole('cell', { name: 'Team' }).locator('strong').count(), 1)
    assert.equal((await page.getByRole('row').count()) >= 3, true)
  })
  await onNative(messages, ({ root }) => {
    const cells = root.findAll(
      (node) => typeof node.type === 'string' && node.props.accessibilityCollectionItem,
    )
    assert.deepEqual(
      cells.map(({ props: { accessibilityCollectionItem: at } }) => [
        at.rowIndex,
        at.columnIndex,
        at.heading,
      ]),
      [
        [0, 0, true],
        [0, 1, true],
        [1, 0, false],
        [1, 1, false],
        [2, 0, false],
        [2, 1, false],
      ],
    )
    assert.equal(cells[3].props.accessibilityLabel, 'Price, $0')
    assert.ok(nativeText(root, 'Team'))
  })
})

test('a marked cell is named with its column on Native, and a marked header names it', async () => {
  const names = async (text) => {
    let labels
    await onNative(surface({ root: ['Text', { text }] }), ({ root }) => {
      labels = root
        .findAll((node) => typeof node.type === 'string' && node.props.accessibilityCollectionItem)
        .map((node) => node.props.accessibilityLabel)
    })
    return labels
  }
  assert.deepEqual(
    await names(
      '| Plan | **Price** |\n| -- | -- |\n| **Team** _x_ | `$49` |\n| [Free](https://a.example)<br>now | ~~$1~~ $0 |',
    ),
    [undefined, undefined, 'Plan, Team x', 'Price, $49', 'Plan, Free now', 'Price, $1 $0'],
  )
})

test('a list is one to a screen reader, and scrolls across when asked to', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['down', 'across'] }],
      down: ['List', { children: { componentId: 'name', path: '/names' } }],
      across: ['List', { children: ['wide1', 'wide2', 'wide3'], direction: 'horizontal' }],
      name: ['Text', { text: { '@path': 'name' } }],
      ...Object.fromEntries(
        ['wide1', 'wide2', 'wide3'].map((id) => [id, ['Text', { text: `${id} `.repeat(40) }]]),
      ),
    },
    { dataModel: { names: [{ name: 'Ada' }, { name: 'Grace' }] } },
  )
  await onWeb(messages, async (page) => {
    assert.equal(await page.getByRole('list').count(), 2)
    assert.equal(await page.getByRole('listitem').count(), 5)
    const [scrolls, pageWidth] = await page.evaluate(() => {
      const across = [...document.querySelectorAll('ul')].at(-1).closest('[data-hozo-horizontal]')
      return [across.scrollWidth > across.clientWidth, document.documentElement.scrollWidth]
    })
    assert.equal(scrolls, true)
    assert.ok(pageWidth <= 360, 'the page itself does not scroll sideways')
  })
  await onNative(messages, ({ root }) => {
    const views = root.findAllByType('NativeScrollView')
    assert.deepEqual(
      views.map((view) => Boolean(view.props.horizontal)),
      [false, true],
    )
  })
})

test('v0.9.1 heading levels and list markers are drawn', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['title', 'steps'] }],
      title: ['Text', { text: 'Setting up', variant: 'h2' }],
      steps: ['List', { children: ['first', 'second'], listStyle: 'ordered' }],
      first: ['Text', { text: 'Unpack' }],
      second: ['Text', { text: 'Plug in' }],
    },
    { version: 'v0.9.1' },
  )
  await onWeb(messages, async (page) => {
    await page.getByRole('heading', { level: 2, name: 'Setting up' }).waitFor()
    await page.getByText('2.', { exact: true }).waitFor()
  })
  await onNative(messages, ({ root }) => {
    assert.ok(nativeText(root, 'Setting up'))
    assert.ok(nativeText(root, '2.'))
  })
})

test('tabs show the child of the tab that was chosen', async () => {
  const messages = surface({
    root: [
      'Tabs',
      {
        tabs: [
          { title: 'Overview', child: 'a' },
          { title: 'Details', child: 'b' },
        ],
      },
    ],
    a: ['Text', { text: 'First panel' }],
    b: ['Text', { text: 'Second panel' }],
  })
  await onWeb(messages, async (page) => {
    await page.getByText('First panel').waitFor()
    await page.getByRole('tab', { name: 'Details' }).click()
    await page.getByText('Second panel').waitFor()
    assert.equal(await page.getByText('First panel').isVisible(), false)
  })
  await onNative(messages, async ({ root }) => {
    const details = root
      .findAllByType('NativePressable')
      .find((node) => textIn(node).includes('Details'))
    await act(async () => details.props.onPress({}))
    assert.ok(nativeText(root, 'Second panel'))
  })
})

const pressable = (root, text) =>
  root.findAllByType('NativePressable').find((node) => textIn(node).includes(text))
const press = (root, text) => act(async () => pressable(root, text).props.onPress({}))
const webActions = (page) =>
  page.evaluate(() => window.__a2uiSpike.getActions().map(({ action }) => action))
/** Reads bound data back the way an agent would see it: in an action's context. */
const send = (context) => ({
  send: ['Button', { child: 'sendText', action: { event: { name: 'send', context } } }],
  sendText: ['Text', { text: 'Send' }],
})

test("a button's text takes its colour, and a failing check disables the button", async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['name', 'save'] }],
      name: ['TextField', { label: 'Name', value: { '@path': '/name' } }],
      save: [
        'Button',
        {
          child: 'saveText',
          variant: 'primary',
          action: { event: { name: 'save', context: { name: { '@path': '/name' } } } },
          '@checks': [
            {
              condition: { '@call': 'required', args: { value: { '@path': '/name' } } },
              message: 'A name is needed',
            },
          ],
        },
      ],
      saveText: ['Text', { text: '**Save**' }],
    },
    { dataModel: { name: '' } },
  )
  await onWeb(messages, async (page) => {
    const save = page.getByRole('button', { name: 'Save' })
    assert.equal(await save.isDisabled(), true)
    await page.getByLabel('Name').fill('Ada')
    assert.equal(await save.isDisabled(), false)
    // Its colours fade from the disabled look.
    await page.waitForFunction(() => {
      const button = [...document.querySelectorAll('button')].at(-1)
      const colours = [button, button.querySelector('span')].map((at) => getComputedStyle(at).color)
      return colours.every((colour) => colour === 'rgb(255, 255, 255)')
    })
    await save.click()
    assert.deepEqual(
      (await webActions(page)).map(({ name, context }) => [name, context]),
      [['save', { name: 'Ada' }]],
    )
  })
  await onNative(messages, async ({ root, actions }) => {
    assert.equal(pressable(root, 'Save').props.disabled, true)
    await act(async () => root.findByType('NativeTextInput').props.onChangeText('Ada'))
    assert.equal(Boolean(pressable(root, 'Save').props.disabled), false)
    assert.equal(
      flat(nativeText(root, 'Save').props.style).color?.toLowerCase(),
      harness.tokenHex('hozo-on-accent'),
    )
    await press(root, 'Save')
    assert.deepEqual(actions[0].action.context, { name: 'Ada' })
  })
})

test('openUrl opens a link when pressed, and refuses one that is not allowed', async () => {
  const link = (url) =>
    surface({
      root: [
        'Button',
        {
          child: 'text',
          variant: 'borderless',
          action: { functionCall: { '@call': 'openUrl', args: { url } } },
        },
      ],
      text: ['Text', { text: 'Open' }],
    })
  await onWeb(link('https://example.com/help'), async (page) => {
    await page.evaluate(() => {
      window.open = (...args) => {
        window.opened = args
        return null
      }
    })
    await page.getByRole('button', { name: 'Open' }).click()
    assert.deepEqual(await page.evaluate(() => window.opened), [
      'https://example.com/help',
      '_blank',
      'noopener,noreferrer',
    ])
  })
  await onWeb(link('javascript:alert(1)'), async (page) => {
    await page.getByRole('button', { name: 'Open' }).click()
    const errors = await page.evaluate(() => window.__a2uiSpike.getErrors())
    assert.deepEqual(
      errors.map(({ error }) => error.code),
      ['URL_BLOCKED'],
    )
  })
  harness.opened.length = 0
  await onNative(link('https://example.com/help'), ({ root }) => press(root, 'Open'))
  await onNative(link({ '@path': '/evil' }), async ({ root, store, errors }) => {
    await act(async () => {
      store.processMessage({
        version: '1.0',
        updateDataModel: { surfaceId: SURFACE_ID, path: '/evil', value: 'javascript:alert(1)' },
      })
    })
    await press(root, 'Open')
    assert.deepEqual(
      errors.map(({ error }) => error.code),
      ['URL_BLOCKED'],
    )
  })
  assert.deepEqual(harness.opened, ['https://example.com/help'])
})

test('a modal opens from a button or from any other trigger, and closes', async () => {
  const modal = (trigger) =>
    surface({
      root: ['Modal', { trigger: 'trigger', content: 'content' }],
      trigger,
      triggerText: ['Text', { text: 'More' }],
      content: ['Text', { text: 'The small print' }],
    })
  const button = [
    'Button',
    { child: 'triggerText', action: { event: { name: 'opened', context: {} } } },
  ]
  for (const trigger of [button, ['Text', { text: 'More' }]]) {
    await onWeb(modal(trigger), async (page) => {
      const opener = page.getByRole('button', { name: 'More' })
      assert.equal(await opener.count(), 1)
      assert.equal(await page.getByRole('dialog').count(), 0)
      await opener.click()
      await page.getByRole('dialog').getByText('The small print').waitFor()
      await page.getByRole('button', { name: 'Close' }).click()
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      assert.equal((await webActions(page)).length, trigger === button ? 1 : 0)
    })
    await onNative(modal(trigger), async ({ root }) => {
      assert.equal(nativeText(root, 'The small print'), undefined)
      await press(root, 'More')
      assert.ok(nativeText(root, 'The small print'))
      await press(root, 'Close')
      assert.equal(nativeText(root, 'The small print'), undefined)
    })
  }
})

test('each kind of text field is the control it names', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['secret', 'story', 'amount', 'fixed', 'code'] }],
      secret: ['TextField', { label: 'Secret', variant: 'obscured', value: { path: '/secret' } }],
      story: ['TextField', { label: 'Story', variant: 'longText', value: { path: '/story' } }],
      amount: ['TextField', { label: 'Amount', variant: 'number', value: { path: '/amount' } }],
      // A literal is a starting value, not a field nobody can type in.
      fixed: ['TextField', { label: 'Fixed', value: 'before' }],
      code: ['TextField', { label: 'Code', value: 'abc', validationRegexp: '^\\d+$' }],
    },
    { version: 'v0.9.1', dataModel: { amount: 1500 } },
  )
  await onWeb(messages, async (page) => {
    assert.equal(await page.getByLabel('Secret').getAttribute('type'), 'password')
    assert.equal(await page.getByLabel('Story').evaluate((node) => node.tagName), 'TEXTAREA')
    assert.equal(await page.getByLabel('Amount').getAttribute('inputmode'), 'decimal')
    assert.equal(await page.getByLabel('Amount').inputValue(), '1500')
    await page.getByLabel('Fixed').fill('after')
    assert.equal(await page.getByLabel('Fixed').inputValue(), 'after')
    const wrong = page.getByText('This is not in the expected format.')
    assert.equal(await wrong.count(), 1)
    await page.getByLabel('Code').fill('123')
    assert.equal(await wrong.count(), 0)
  })
  await onNative(messages, async ({ root }) => {
    const inputs = () => root.findAllByType('NativeTextInput')
    assert.equal(inputs()[0].props.secureTextEntry, true)
    assert.equal(inputs()[1].props.multiline, true)
    assert.equal(inputs()[2].props.inputMode, 'decimal')
    await act(async () => inputs()[3].props.onChangeText('after'))
    assert.equal(inputs()[3].props.value, 'after')
  })
})

test('a choice is always written back as a list', async () => {
  const options = ['Red', 'Green', 'Blue'].map((label) => ({ label, value: label.toLowerCase() }))
  const messages = surface(
    {
      root: ['Column', { children: ['one', 'many', 'chip', 'send'] }],
      one: ['ChoicePicker', { label: 'One', options, value: { '@path': '/one' } }],
      many: [
        'ChoicePicker',
        {
          label: 'Many',
          options,
          variant: 'multipleSelection',
          filterable: true,
          value: { '@path': '/many' },
        },
      ],
      chip: ['ChoicePicker', { options, displayStyle: 'chips', value: { '@path': '/chip' } }],
      ...send({
        one: { '@path': '/one' },
        many: { '@path': '/many' },
        chip: { '@path': '/chip' },
      }),
    },
    { dataModel: { one: [], many: ['red'], chip: ['red'] } },
  )
  const expected = { one: ['green'], many: ['red', 'blue'], chip: ['blue'] }
  await onWeb(messages, async (page) => {
    await page.getByRole('radio', { name: 'Green' }).click()
    await page.getByLabel('Filter options: Many').fill('BL')
    assert.equal(await page.getByRole('checkbox').count(), 1)
    await page.getByRole('checkbox', { name: 'Blue' }).click()
    const blue = page.getByRole('button', { name: 'Blue' })
    await blue.click()
    // Pressing the chosen one again leaves it chosen.
    await blue.click()
    assert.equal(await blue.getAttribute('aria-pressed'), 'true')
    await page.getByRole('button', { name: 'Send' }).click()
    assert.deepEqual((await webActions(page))[0].context, expected)
  })
  await onNative(messages, async ({ root, actions }) => {
    const choices = (text) =>
      root.findAllByType('NativePressable').filter((node) => textIn(node) === text)
    await act(async () => choices('Green')[0].props.onPress({}))
    await act(async () => choices('Blue')[1].props.onPress({}))
    await act(async () => choices('Blue')[2].props.onPress({}))
    await press(root, 'Send')
    assert.deepEqual(actions[0].action.context, expected)
  })
})

test('a slider from 0 to 1 moves in between, and steps divide the range', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['fine', 'coarse', 'send'] }],
      fine: ['Slider', { label: 'Progress', max: 1, value: { '@path': '/fine' } }],
      coarse: ['Slider', { label: 'Size', max: 100, steps: 4, value: { '@path': '/coarse' } }],
      ...send({ fine: { '@path': '/fine' }, coarse: { '@path': '/coarse' } }),
    },
    { dataModel: { fine: 0.5, coarse: 50 } },
  )
  const near = ({ fine, coarse }) => {
    assert.ok(Math.abs(fine - 0.51) < 1e-9, String(fine))
    assert.equal(coarse, 75)
  }
  await onWeb(messages, async (page) => {
    await page.getByRole('slider', { name: 'Progress' }).press('ArrowRight')
    await page.getByRole('slider', { name: 'Size' }).press('ArrowRight')
    await page.getByRole('button', { name: 'Send' }).click()
    near((await webActions(page))[0].context)
  })
  await onNative(messages, async ({ root, actions }) => {
    for (const name of ['Progress', 'Size']) {
      const slider = root.find(
        (node) =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === name &&
          node.props.onAccessibilityAction,
      )
      await act(async () =>
        slider.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }),
      )
    }
    await press(root, 'Send')
    near(actions[0].action.context)
  })
})

test('a date with a zone is shown on the clock here and stays the same instant', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['due', 'day', 'send'] }],
      due: [
        'DateTimeInput',
        { label: 'Due', enableDate: true, enableTime: true, value: { '@path': '/due' } },
      ],
      day: ['DateTimeInput', { label: 'Day', enableDate: true, value: { '@path': '/day' } }],
      ...send({ due: { '@path': '/due' }, day: { '@path': '/day' } }),
    },
    { dataModel: { due: '2025-12-15T17:00:00Z', day: '2025-12-15' } },
  )
  await onWeb(messages, async (page) => {
    await page.getByRole('button', { name: /^Day/ }).click()
    await page.getByRole('dialog').getByText('20', { exact: true }).click()
    await page.getByRole('button', { name: /^Due/ }).click()
    await page.getByRole('dialog').getByText('20', { exact: true }).click()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Send' }).click()
    const { due, day } = (await webActions(page))[0].context
    assert.equal(day, '2025-12-20')
    const local = new Date('2025-12-15T17:00:00Z')
    local.setDate(20)
    assert.equal(due, local.toISOString().replace('.000Z', 'Z'))
  })
})

test('an icon takes the text colour around it, and names a button it is alone in', async () => {
  const action = { event: { name: 'next', context: {} } }
  const messages = surface(
    {
      root: ['Column', { children: ['plain', 'next', 'both', 'own', 'odd', 'bad'] }],
      plain: ['Icon', { name: { '@path': '/icon' } }],
      next: ['Button', { child: 'skip', variant: 'primary', action }],
      skip: ['Icon', { name: 'skipNext' }],
      both: ['Button', { child: 'line', action }],
      line: ['Row', { children: ['sendIcon', 'sendText'] }],
      sendIcon: ['Icon', { name: 'send' }],
      sendText: ['Text', { text: 'Send' }],
      own: ['Icon', { name: { svgPath: 'M2 2h20v20z' } }],
      odd: ['Icon', { name: { '@path': '/unknown' } }],
      bad: ['Icon', { name: { svgPath: 'url(#x)' } }],
    },
    { dataModel: { icon: 'mail', unknown: 'toString' } },
  )
  await onWeb(messages, async (page) => {
    assert.equal(await page.locator('svg').count(), 4)
    assert.equal(await page.getByRole('button', { name: 'skip next', exact: true }).count(), 1)
    assert.equal(await page.getByRole('button', { name: 'Send', exact: true }).count(), 1)
    const stroke = await page
      .getByRole('button', { name: 'skip next' })
      .locator('svg')
      .evaluate((svg) => getComputedStyle(svg).stroke)
    assert.equal(stroke, 'rgb(255, 255, 255)')
  })
  await onNative(messages, ({ root }) => {
    const icons = root.findAllByType('Icon').map(({ props }) => props)
    assert.deepEqual(
      icons.map(({ color, accessibilityLabel }) => [color.toLowerCase(), accessibilityLabel]),
      [
        [harness.tokenHex('hozo-text-body'), undefined],
        [harness.tokenHex('hozo-on-accent'), 'skip next'],
        [harness.tokenHex('hozo-text-body'), undefined],
        [harness.tokenHex('hozo-text-body'), undefined],
      ],
    )
  })
})

test('an app can bring its own drawing of a named icon', async () => {
  const mine = [['path', { d: 'M0 0h24' }]]
  const store = createA2uiStore({
    catalogs: harness.createA2uiBasicCatalogs({ icons: { mail: mine } }),
  })
  assert.deepEqual(store.processMessages(surface({ root: ['Icon', { name: 'mail' }] })), [])
  let tree
  await act(async () => {
    tree = create(React.createElement(A2uiSurface, { store, surfaceId: SURFACE_ID }))
  })
  assert.equal(tree.root.findByType('Icon').props.icon, mine)
  await act(async () => tree.unmount())
})

test('a picture is sized by its variant, and an address that is not allowed is not requested', async () => {
  const safe = 'https://pictures.example/a.png'
  const messages = surface({
    root: ['Column', { children: ['face', 'photo', 'script', 'local'] }],
    face: ['Image', { url: safe, variant: 'avatar', fit: 'cover', description: 'Ada' }],
    photo: ['Image', { url: safe, fit: 'contain' }],
    script: ['Image', { url: 'https:evil.example/x.png' }],
    local: ['Image', { url: 'file:///etc/hosts' }],
  })
  await onWeb(messages, async (page) => {
    assert.equal(await page.locator('img').count(), 2)
    const face = page.getByRole('img', { name: 'Ada' })
    const { width, height } = await face.boundingBox()
    assert.deepEqual([width, height], [40, 40])
    assert.equal(await face.evaluate((img) => getComputedStyle(img).objectFit), 'cover')
    assert.equal(await page.locator('img').last().getAttribute('alt'), '')
    const photo = await page.locator('img').last().boundingBox()
    assert.deepEqual([photo.width, photo.height], [300, 200])
  })
  await onNative(messages, ({ root }) => {
    const [face, photo, ...rest] = root.findAllByType('NativeImage')
    assert.equal(rest.length, 0)
    assert.equal(face.props.source.uri ?? face.props.source, safe)
    const style = flat(face.props.style)
    assert.deepEqual([style.width, style.height], [40, 40])
    assert.equal(face.props.resizeMode ?? style.resizeMode ?? style.objectFit, 'cover')
    assert.equal(flat(photo.props.style).height, 200)
  })
})

test('a slider keeps its length in a centred column, and words in a row do not overlap', async () => {
  const messages = surface(
    {
      root: ['Column', { children: ['slider', 'pair'], align: 'center' }],
      slider: ['Slider', { max: 1, value: { '@path': '/at' } }],
      pair: ['Row', { children: ['verb', 'name', 'who'] }],
      verb: ['Text', { text: 'Celebrating' }],
      name: ['Text', { text: 'Incomprehensibilities' }],
      who: ['Text', { text: 'and everyone they have ever met', weight: 1 }],
    },
    { dataModel: { at: 0.5 } },
  )
  await onWeb(
    messages,
    async (page) => {
      const track = await page
        .getByRole('slider')
        .evaluate((thumb) => thumb.parentElement.getBoundingClientRect().width)
      assert.ok(track > 250)
      const [verb, name] = [
        await box(page, 'Celebrating'),
        await box(page, 'Incomprehensibilities'),
      ]
      assert.ok(verb.x + verb.width <= name.x)
    },
    300,
  )
})

const clips = surface({
  root: ['Column', { children: ['film', 'song', 'blocked'] }],
  film: ['Video', { url: 'https://media.example/a.mp4', posterUrl: 'javascript:1' }],
  song: ['AudioPlayer', { url: 'https://media.example/a.mp3', description: 'Episode 1' }],
  blocked: ['Video', { url: 'file:///secret.mp4' }],
})

test('video and sound play in place, from an address that is allowed', async () => {
  await onWeb(clips, async (page) => {
    assert.equal(await page.locator('video').count(), 1)
    assert.equal(await page.locator('video').getAttribute('aria-label'), 'Video')
    assert.equal(await page.locator('video').getAttribute('poster'), null)
    assert.equal(await page.locator('audio').count(), 1)
    await page.getByText('Episode 1 playback controls').waitFor()
  })
  await onNative(
    clips,
    ({ root }) => {
      const [film, ...rest] = root.findAllByType('Video')
      assert.equal(rest.length, 0)
      assert.equal(film.props.src, 'https://media.example/a.mp4')
      assert.equal(film.props.poster, undefined)
      assert.equal(root.findByType('Audio').props.accessibilityLabel, 'Episode 1')
    },
    harness.createA2uiBasicCatalogs({ media: harness.a2uiBasicMedia }),
  )
})

test('an app without players links to the file instead', async () => {
  harness.opened.length = 0
  await onNative(clips, async ({ root }) => {
    const links = root.findAllByType('NativePressable')
    assert.deepEqual(links.map(textIn), ['Open video', 'Open audio'])
    assert.equal(links[1].props.accessibilityLabel, 'Open audio: Episode 1')
    await act(async () => links[0].props.onPress({}))
  })
  assert.deepEqual(harness.opened, ['https://media.example/a.mp4'])
})
