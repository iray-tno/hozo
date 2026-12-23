import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BUTTON_TRIGGER_PROPS_WEB } from './button-host-attributes.ts'
import { hozoButtonDomProps, hozoLinkDomProps } from './generated/button-dom-props.ts'
import { Button } from './index.ts'

// #1096: a compiled Button receives its spread in the primitive's words.
const onPress = () => {}
const props = {
  onPress,
  accessibilityLabel: 'Save draft',
  accessibilityHint: 'Keeps it for later',
  testID: 'save',
  nativeID: 'save-button',
  'data-step': '2',
  replace: true,
  somethingUnknown: 'x',
}

test('a spread onto the compiled <button> gets the press handler as onClick', () => {
  const dom = hozoButtonDomProps(props) as Record<string, unknown>
  assert.equal(dom.onClick, onPress)
  assert.equal(dom.onPress, undefined)
  assert.equal(dom['data-hozo-pressable'], '')
})

test('the compiled <button> matches the uncompiled Button for the same props', () => {
  const compiled = renderToStaticMarkup(
    createElement('button', { type: 'button', ...hozoButtonDomProps(props) }, 'Save'),
  )
  // The fallback also writes the view base stylesheet; the element is what is compared.
  const fallback = renderToStaticMarkup(createElement(Button, props, 'Save')).match(
    /<button[\s\S]*<\/button>/,
  )?.[0]
  const attributes = (html: string | undefined) =>
    [...(html ?? '').matchAll(/ ([\w-]+)="([^"]*)"/g)].map(([, n, v]) => `${n}=${v}`).sort()
  assert.deepEqual(attributes(compiled), attributes(fallback))
})

test('keys the spread does not hold are not set, so explicit attributes survive it', () => {
  assert.deepEqual(Object.keys(hozoButtonDomProps({ className: 'x' })), ['className'])
  assert.equal(hozoButtonDomProps(undefined), undefined)
})

test('a disabled spread disables the <button> and marks it for disabled: styles', () => {
  const dom = hozoButtonDomProps({ disabled: true }) as Record<string, unknown>
  assert.equal(dom.disabled, true)
  assert.equal(dom['data-hozo-disabled'], '')
})

test('on the compiled <a>, a press is suppressed while disabled, named or spread', () => {
  const event = {
    prevented: false,
    preventDefault() {
      this.prevented = true
    },
  }
  const enabled = hozoLinkDomProps({ onPress, accessibilityLabel: 'Docs' }) as Record<
    string,
    unknown
  >
  assert.equal(enabled.onClick, onPress)
  assert.equal(enabled['aria-label'], 'Docs')

  const named = hozoLinkDomProps({ onPress }, true) as Record<string, unknown>
  assert.notEqual(named.onClick, onPress)
  ;(named.onClick as (e: typeof event) => void)(event)
  assert.ok(event.prevented)

  const spread = hozoLinkDomProps({ onPress, disabled: true }) as Record<string, unknown>
  assert.notEqual(spread.onClick, onPress)
  assert.equal(spread['aria-disabled'], true)
  assert.equal(spread.tabIndex, -1)
  assert.equal(spread.disabled, undefined, 'an anchor has no disabled attribute')
})

// #1137: Tooltip clones its child with these to make it a trigger.
test('what a wrapper writes to make a Button a trigger reaches the element, compiled or not', () => {
  const onFocus = () => {}
  const onPointerEnter = () => {}
  const ref = { current: null }
  const trigger = { ref, onFocus, onPointerEnter, 'aria-describedby': 'tip' }
  for (const dom of [
    hozoButtonDomProps(trigger) as Record<string, unknown>,
    hozoLinkDomProps(trigger) as Record<string, unknown>,
  ]) {
    assert.equal(dom.ref, ref)
    assert.equal(dom.onFocus, onFocus)
    assert.equal(dom.onPointerEnter, onPointerEnter)
    assert.equal(dom['aria-describedby'], 'tip')
  }
  for (const href of [undefined, '/docs']) {
    const html = renderToStaticMarkup(
      createElement(Button, { href, 'aria-describedby': 'tip' }, 'Save'),
    )
    assert.match(html, /aria-describedby="tip"/)
  }
  // Still a list: the uncompiled Button does not forward other leftovers.
  const html = renderToStaticMarkup(
    createElement(Button, { onMouseMove: () => {}, title: 'x' } as never, 'Save'),
  )
  assert.doesNotMatch(html, /title=/)
})

// Toolbar hands its items a roving tabIndex on the Web.
test('a roving tabIndex reaches the element, and a disabled link still leaves the tab order', () => {
  assert.equal((hozoButtonDomProps({ tabIndex: -1 }) as Record<string, unknown>).tabIndex, -1)
  assert.equal((hozoLinkDomProps({ tabIndex: 0 }) as Record<string, unknown>).tabIndex, 0)
  for (const order of [
    { tabIndex: 0, disabled: true },
    { disabled: true, tabIndex: 0 },
  ]) {
    assert.equal((hozoLinkDomProps(order) as Record<string, unknown>).tabIndex, -1)
  }
  assert.equal(
    (hozoLinkDomProps({ disabled: false, tabIndex: 0 }) as Record<string, unknown>).tabIndex,
    0,
  )
  assert.match(
    renderToStaticMarkup(createElement(Button, { tabIndex: -1 }, 'Bold')),
    /tabindex="-1"/i,
  )
})

// #1704: a menu or disclosure trigger says what it opens and whether it is open.
test('accessibilityState and aria-controls reach the element, compiled or not', () => {
  const trigger = { accessibilityState: { expanded: true }, 'aria-controls': 'menu' }
  for (const dom of [
    hozoButtonDomProps(trigger) as Record<string, unknown>,
    hozoLinkDomProps(trigger) as Record<string, unknown>,
  ]) {
    assert.equal(dom['aria-expanded'], true)
    assert.equal(dom['aria-controls'], 'menu')
    assert.equal(dom.accessibilityState, undefined)
  }
  for (const href of [undefined, '/docs']) {
    const html = renderToStaticMarkup(createElement(Button, { href, ...trigger }, 'Open'))
    assert.match(html, /aria-expanded="true"/)
    assert.match(html, /aria-controls="menu"/)
  }
  const closed = renderToStaticMarkup(
    createElement(Button, { accessibilityState: { expanded: false } }, 'Open'),
  )
  assert.match(closed, /aria-expanded="false"/)
})

test('accessibilityState.disabled disables a Button as the disabled prop does', () => {
  const state = { accessibilityState: { disabled: true }, onPress }
  const button = hozoButtonDomProps(state) as Record<string, unknown>
  assert.equal(button.disabled, true)
  assert.equal(button['data-hozo-disabled'], '')

  const link = hozoLinkDomProps(state) as Record<string, unknown>
  assert.notEqual(link.onClick, onPress)
  assert.equal(link['aria-disabled'], true)
  assert.equal(link.tabIndex, -1)

  const html = renderToStaticMarkup(createElement(Button, state, 'Save'))
  assert.match(html, / disabled=""/)
  assert.match(html, /aria-disabled="true"/)
  assert.doesNotMatch(html.match(/<button[^>]*>/)?.[0] ?? '', /data-hozo-pressable/)
  const anchor = renderToStaticMarkup(createElement(Button, { ...state, href: '/x' }, 'Save'))
  assert.match(anchor, /aria-disabled="true"/)
})

test('a compiled Button spread keeps every prop the uncompiled one does', () => {
  // #2949: the names were written twice, and four were added to one place only.
  for (const name of BUTTON_TRIGGER_PROPS_WEB) {
    const spread = { [name]: name === 'tabIndex' ? 0 : () => {} }
    assert.deepEqual(hozoButtonDomProps(spread), spread, `<button> dropped ${name}`)
    assert.deepEqual(hozoLinkDomProps(spread), spread, `<a> dropped ${name}`)
  }
})

// #2501: what a dnd-kit sortable handle spreads, and what marks the open row
// in a list of buttons. The compiled <button> already kept them; the
// uncompiled Button, which a spread like this one stays as, dropped them.
test('the uncompiled Button keeps a sortable handle’s attributes and listeners', () => {
  const onPointerDown = () => {}
  const attributes = {
    role: 'button',
    tabIndex: 0,
    'aria-disabled': false,
    'aria-pressed': undefined,
    'aria-roledescription': 'sortable',
    'aria-describedby': 'dnd-help',
  }
  const onMouseDown = () => {}
  const listeners = { onPointerDown, onMouseDown, onKeyDown: () => {} }
  const html = renderToStaticMarkup(
    createElement(Button, { ...attributes, ...listeners, 'aria-current': 'true' }, 'Drag'),
  )
  assert.match(html, /aria-roledescription="sortable"/)
  assert.match(html, /aria-current="true"/)
  assert.match(html, /aria-describedby="dnd-help"/)
  // A toggle handle sets it once pressed.
  const pressed = renderToStaticMarkup(createElement(Button, { 'aria-pressed': true }, 'x'))
  assert.match(pressed, /aria-pressed="true"/)

  // The handler, which markup does not show: on the element Button renders.
  const handlers = (node: unknown): unknown[] => {
    if (Array.isArray(node)) return node.flatMap(handlers)
    if (!node || typeof node !== 'object' || !('props' in node)) return []
    const { props, type } = node as { props: Record<string, unknown>; type: unknown }
    if (typeof type === 'function') return handlers((type as (p: unknown) => unknown)(props))
    const own = [props.onPointerDown, props.onMouseDown].filter(Boolean)
    return [...own, ...handlers(props.children)]
  }
  assert.deepEqual(handlers(Button({ ...listeners, children: 'Drag' })), [
    onPointerDown,
    onMouseDown,
  ])
})
