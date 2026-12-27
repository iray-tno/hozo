import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Image, Text, View, type ViewProps } from './foundation.tsx'
import { hozoImageDomProps, hozoRowDomProps, hozoViewDomProps } from './generated/view-dom-props.ts'

// #1122: a compiled View, Text or Image receives its spread in the
// primitive's words.
const props = {
  accessibilityLabel: 'Close',
  accessibilityLanguage: 'en-GB',
  accessibilityHint: 'Closes the panel',
  testID: 'close',
  nativeID: 'close-box',
  pointerEvents: 'box-none',
  accessibilityState: { disabled: true, selected: true, expanded: false },
  accessibilityValue: { min: 0, max: 10, now: 3, text: 'three' },
  accessibilityLiveRegion: 'polite',
  style: [{ opacity: 0.5 }, false, { marginTop: 4 }],
  // #2498: the DOM's metadata channel, which tests and `data-[…]:` select on.
  'data-status': 'ok',
} as const

// The attributes of the first `<tag ...>` in the markup, sorted, so the
// uncompiled View's base `<style>` and attribute order do not matter.
const attributes = (html: string, tag: string) => {
  const element = html.match(new RegExp(`<${tag}( [^>]*)?/?>`))?.[1] ?? ''
  return [...element.matchAll(/ ([\w-]+)="([^"]*)"/g)].map(([, n, v]) => `${n}=${v}`).sort()
}

test('the compiled <div> matches the uncompiled View for the same props', () => {
  const compiled = renderToStaticMarkup(
    createElement('div', { className: 'hozo-view', ...hozoViewDomProps(props) }),
  )
  const fallback = renderToStaticMarkup(createElement(View, props as never))
  assert.deepEqual(attributes(compiled, 'div'), attributes(fallback, 'div'))
  assert.match(compiled, /aria-label="Close"/)
})

test('the compiled <span> matches the uncompiled Text', () => {
  // #2547: the limit is an attribute that base rules read.
  const text = { ...props, numberOfLines: 2, ellipsizeMode: 'tail' }
  const compiled = renderToStaticMarkup(createElement('span', hozoViewDomProps(text)))
  const fallback = renderToStaticMarkup(createElement(Text, text as never))
  assert.deepEqual(attributes(compiled, 'span'), attributes(fallback, 'span'))
  assert.match(compiled, / data-hozo-lines="2"/)
  assert.match(compiled, / lang="en-GB"/)
  assert.doesNotMatch(compiled + fallback, /accessibilityLanguage/i)
  assert.match(fallback, /<style[^>]*>@layer base\{\[data-hozo-lines="2"\]\{.*line-clamp:2\}\}</)
})

test("React Native's role names become ARIA's, and an explicit role wins", () => {
  for (const [props, role] of [
    [{ accessibilityRole: 'header' }, 'heading'],
    [{ accessibilityRole: 'button' }, 'button'],
    [{ accessibilityRole: 'header', role: 'alert' }, 'alert'],
  ] as const) {
    const compiled = renderToStaticMarkup(createElement('span', hozoViewDomProps(props) as object))
    const fallback = renderToStaticMarkup(createElement(Text, props))
    assert.equal(compiled, `<span role="${role}"></span>`)
    assert.equal(fallback, compiled)
  }
})

test('the compiled <img> matches the uncompiled Image, with an object src', () => {
  const image = { ...props, src: [{ uri: 'a.png' }, { uri: 'b.png' }] }
  const compiled = renderToStaticMarkup(createElement('img', hozoImageDomProps(image)))
  const fallback = renderToStaticMarkup(createElement(Image, image as never))
  assert.deepEqual(attributes(compiled, 'img'), attributes(fallback, 'img'))
  assert.match(compiled, /src="a.png"/)
  assert.match(compiled, /alt="Close"/)
})

test('an explicit alt wins over the accessibility label, as it does uncompiled', () => {
  const dom = hozoImageDomProps({ src: 'a.png', alt: 'A cat', accessibilityLabel: 'Close' })
  assert.deepEqual(dom, { src: 'a.png', alt: 'A cat' })
})

test('DOM props pass through, and keys the spread does not hold are not set', () => {
  const onKeyDown = () => {}
  const dom = hozoViewDomProps({ 'aria-hidden': true, onKeyDown, className: 'x' })
  assert.deepEqual(dom, { 'aria-hidden': true, onKeyDown, className: 'x' })
})

test('a spread that is not an object is returned as it is', () => {
  assert.equal(hozoViewDomProps(undefined), undefined)
  assert.equal(hozoImageDomProps(null), null)
})

// #1126: what needs the element. A spread translated during render gets a
// callback ref; these drive it with a stand-in element, since there is no DOM.
const fakeElement = (box = { x: 0, y: 0, width: 10, height: 20 }) => {
  const element = {
    offsetLeft: box.x,
    offsetTop: box.y,
    getBoundingClientRect: () => ({ width: box.width, height: box.height, left: 0, top: 0 }),
    setPointerCapture() {},
    releasePointerCapture() {},
    hasPointerCapture: () => false,
  }
  return { element: element as unknown as HTMLElement, box }
}
type Ref = (node: HTMLElement | null) => (() => void) | undefined

test('a spread with onLayout reports the layout once, keeps it across a re-render, and stops when the element goes', async () => {
  const observers: { callback: () => void; disconnected: boolean }[] = []
  const previous = globalThis.ResizeObserver
  globalThis.ResizeObserver = class {
    entry: { callback: () => void; disconnected: boolean }
    constructor(callback: () => void) {
      this.entry = { callback, disconnected: false }
      observers.push(this.entry)
    }
    observe() {}
    disconnect() {
      this.entry.disconnected = true
    }
  } as unknown as typeof ResizeObserver
  try {
    const layouts: unknown[] = []
    const onLayout = (event: { nativeEvent: { layout: unknown } }) =>
      layouts.push(event.nativeEvent.layout)
    const { element, box } = fakeElement()
    const first = hozoViewDomProps({ onLayout, testID: 'row' }) as Record<string, unknown>
    assert.equal(first.onLayout, undefined, 'onLayout reached the DOM')
    assert.equal(first['data-testid'], 'row')
    const cleanup = (first.ref as Ref)(element)
    assert.deepEqual(layouts, [{ x: 0, y: 0, width: 10, height: 20 }])

    // A re-render: the old ref's cleanup, then the new ref on the same element.
    cleanup?.()
    const second = hozoViewDomProps({ onLayout, testID: 'row' }) as Record<string, unknown>
    const cleanupSecond = (second.ref as Ref)(element)
    await Promise.resolve()
    assert.equal(observers.length, 1, 'a re-render made a second observer')
    assert.equal(observers[0]?.disconnected, false)
    assert.equal(layouts.length, 1, 'a re-render reported the same layout again')

    box.width = 30
    observers[0]?.callback()
    assert.deepEqual(layouts.at(-1), { x: 0, y: 0, width: 30, height: 20 })

    cleanupSecond?.()
    await Promise.resolve()
    assert.equal(observers[0]?.disconnected, true, 'the observer outlived the element')
  } finally {
    globalThis.ResizeObserver = previous
  }
})

test('a spread with no element-bound props gets no ref, and a caller ref is still handed the element', () => {
  assert.equal((hozoViewDomProps({ testID: 'x' }) as Record<string, unknown>).ref, undefined)
  const seen: unknown[] = []
  const { element } = fakeElement()
  const dom = hozoViewDomProps({
    onLayout() {},
    ref: (node: unknown) => seen.push(node),
  }) as Record<string, unknown>
  const cleanup = (dom.ref as Ref)(element)
  cleanup?.()
  assert.deepEqual(seen, [element, null])
})

test('a spread with responder props claims the pointer through the element it lands on', () => {
  const calls: string[] = []
  const { element } = fakeElement()
  const dom = hozoViewDomProps({
    onStartShouldSetResponder: () => true,
    onResponderGrant: () => calls.push('grant'),
    onResponderRelease: () => calls.push('release'),
  }) as Record<string, unknown>
  for (const name of ['onStartShouldSetResponder', 'onResponderGrant', 'onResponderRelease']) {
    assert.equal(dom[name], undefined, `${name} reached the DOM`)
  }
  const cleanup = (dom.ref as Ref)(element)
  const event = (type: string) => ({
    type,
    pointerId: 1,
    isPrimary: true,
    clientX: 1,
    clientY: 1,
    pageX: 1,
    pageY: 1,
    timeStamp: type === 'pointerdown' ? 1 : 2,
    currentTarget: element,
    target: element,
    stopPropagation() {},
    nativeEvent: {},
  })
  ;(dom.onPointerDown as (event: unknown) => void)(event('pointerdown'))
  ;(dom.onPointerUp as (event: unknown) => void)(event('pointerup'))
  assert.deepEqual(calls, ['grant', 'release'])
  cleanup?.()
})

test('an Image spread falls back to defaultSource when its src fails to load', () => {
  const errors: unknown[] = []
  const dom = hozoImageDomProps({
    src: 'https://example.com/a.png',
    defaultSource: { uri: '/fallback.png' },
    onError: (event: unknown) => errors.push(event),
  }) as Record<string, unknown>
  assert.equal(dom.src, 'https://example.com/a.png')
  let src = 'https://example.com/a.png'
  const img = {
    getAttribute: () => src,
    set src(value: string) {
      src = value
    },
  }
  ;(dom.onError as (event: unknown) => void)({ currentTarget: img })
  assert.equal(src, '/fallback.png')
  assert.equal(errors.length, 1, "the caller's onError was not called")
  assert.equal(
    (hozoImageDomProps({ src: 'a.png' }) as Record<string, unknown>).onError,
    undefined,
    'an Image with no defaultSource gained an onError',
  )
  assert.equal(
    (hozoImageDomProps({ src: 'a.png' }) as Record<string, unknown>).ref,
    undefined,
    'an Image with no defaultSource gained a ref',
  )
})

test('an Image spread whose src already failed before hydration falls back when its ref attaches', async () => {
  const seen: unknown[] = []
  const dom = hozoImageDomProps({
    src: 'https://example.com/missing.png',
    defaultSource: { uri: '/fallback.png' },
    ref: (node: unknown) => seen.push(node),
  }) as Record<string, unknown>

  // Still loading when the ref attaches: left alone.
  let pendingSrc = 'https://example.com/missing.png'
  const pendingImg = {
    complete: false,
    naturalWidth: 0,
    getAttribute: () => pendingSrc,
    set src(value: string) {
      pendingSrc = value
    },
  } as unknown as HTMLElement
  ;(dom.ref as Ref)(pendingImg)?.()
  assert.equal(pendingSrc, 'https://example.com/missing.png')

  // Already loaded when the ref attaches: left alone.
  let loadedSrc = 'https://example.com/ok.png'
  const loadedImg = {
    complete: true,
    naturalWidth: 150,
    getAttribute: () => loadedSrc,
    set src(value: string) {
      loadedSrc = value
    },
  } as unknown as HTMLElement
  ;(dom.ref as Ref)(loadedImg)?.()
  assert.equal(loadedSrc, 'https://example.com/ok.png')

  // Widthless SVG (complete && naturalWidth === 0, but decode() resolves): left alone.
  let svgSrc = 'https://example.com/icon.svg'
  const svgImg = {
    complete: true,
    naturalWidth: 0,
    decode: () => Promise.resolve(),
    getAttribute: () => svgSrc,
    set src(value: string) {
      svgSrc = value
    },
  } as unknown as HTMLElement
  ;(dom.ref as Ref)(svgImg)?.()
  await Promise.resolve()
  assert.equal(svgSrc, 'https://example.com/icon.svg')

  // Already failed before hydration (complete && naturalWidth === 0, decode() rejects): swaps in defaultSource.
  let failedSrc = 'https://example.com/missing.png'
  const failedImg = {
    complete: true,
    naturalWidth: 0,
    decode: () => Promise.reject(new Error('EncodingError')),
    getAttribute: () => failedSrc,
    set src(value: string) {
      failedSrc = value
    },
  } as unknown as HTMLElement
  const cleanup = (dom.ref as Ref)(failedImg)
  await Promise.resolve()
  assert.equal(failedSrc, '/fallback.png')
  cleanup?.()
  assert.deepEqual(seen, [pendingImg, null, loadedImg, null, svgImg, null, failedImg, null])

  // Re-render with the same src keeps fallback; changing src to b.png and failing falls back again.
  const rerenderSame = hozoImageDomProps({
    src: 'https://example.com/missing.png',
    defaultSource: { uri: '/fallback.png' },
  }) as Record<string, unknown>
  ;(rerenderSame.ref as Ref)(failedImg)?.()
  await Promise.resolve()
  assert.equal(failedSrc, '/fallback.png')

  const changedSrc = hozoImageDomProps({
    src: 'https://example.com/b.png',
    defaultSource: { uri: '/fallback.png' },
  }) as Record<string, unknown>
  // React updates the DOM attribute when the rendered `src` prop changes from a.png to b.png.
  failedSrc = changedSrc.src as string
  assert.equal(failedSrc, 'https://example.com/b.png')
  ;(changedSrc.onError as (event: unknown) => void)({ currentTarget: failedImg })
  assert.equal(failedSrc, '/fallback.png')
})

test("React Native's own accessibility props leave a View's spread (#2674)", () => {
  const out = hozoViewDomProps({
    accessible: true,
    accessibilityActions: [{ name: 'increment' }],
    onAccessibilityAction: () => {},
    accessibilityLabel: 'Amount',
  }) as Record<string, unknown>
  assert.deepEqual(Object.keys(out), ['aria-label'])
})

test('touch feedback and layout hints leave a View or Pressable spread, as uncompiled', () => {
  const out = hozoViewDomProps({
    hitSlop: 10,
    android_ripple: { color: 'red' },
    collapsable: false,
    accessibilityLabel: 'Open',
  }) as Record<string, unknown>
  assert.deepEqual(Object.keys(out), ['aria-label'])
})

test("a row's spread turns onPress into the row press its named prop compiles to", () => {
  let pressed = 0
  const out = hozoRowDomProps({
    onPress: () => {
      pressed += 1
    },
    testID: 'row',
  }) as Record<string, unknown>
  assert.deepEqual(Object.keys(out).sort(), ['data-testid', 'onClick'])
  const onClick = out.onClick as (event: unknown) => void
  onClick({ target: null, currentTarget: null })
  assert.equal(pressed, 1)
  assert.equal('onClick' in (hozoRowDomProps({ testID: 'row' }) as object), false)
})

test("a row's spread holding onPress and onClick keeps onClick, as the named pair does (#2687)", (t) => {
  const warn = t.mock.method(console, 'warn', () => {})
  const calls: string[] = []
  const onClick = () => calls.push('click')
  const onPress = () => calls.push('press')
  const out = hozoRowDomProps({ onPress, onClick }) as Record<string, unknown>
  assert.equal(out.onClick, onClick)
  assert.equal('onPress' in out, false)
  ;(out.onClick as () => void)()
  assert.deepEqual(calls, ['click'])
  assert.equal(warn.mock.callCount(), 1)
  assert.match(String(warn.mock.calls[0]?.arguments[0]), /`onPress` handler is not used/)
  // Once per process: every row of a list shares the spread's shape.
  hozoRowDomProps({ onPress, onClick })
  assert.equal(warn.mock.callCount(), 1)
  // A key holding nothing is not a handler: the row press takes the click.
  const empty = hozoRowDomProps({ onPress, onClick: undefined }) as Record<string, unknown>
  assert.notEqual(empty.onClick, undefined)
  ;(empty.onClick as (event: unknown) => void)({ target: null, currentTarget: null })
  assert.deepEqual(calls, ['click', 'press'])
})

test('focusable makes a View a tab stop, compiled from a spread or not (#2686)', () => {
  const spread = (props: object) => (hozoViewDomProps(props) as Record<string, unknown>).tabIndex
  assert.equal(spread({ focusable: true }), 0)
  assert.equal(spread({ focusable: false }), -1)
  // The author's own tabIndex in the same spread is the one they meant.
  assert.equal(spread({ focusable: true, tabIndex: -1 }), -1)
  assert.equal('focusable' in (hozoViewDomProps({ focusable: true }) as object), false)

  const markup = (props: ViewProps) => renderToStaticMarkup(createElement(View, props))
  assert.match(markup({ focusable: true }), /tabindex="0"/)
  assert.match(markup({ focusable: false }), /tabindex="-1"/)
  assert.match(markup({ focusable: true, tabIndex: -1 }), /tabindex="-1"/)
  assert.doesNotMatch(markup({}), /tabindex|focusable/)
})

test('onFocusWithinChange hears focus cross the edge, not move inside (#2686)', () => {
  const heard: boolean[] = []
  const own: string[] = []
  const out = hozoViewDomProps({
    onFocusWithinChange: (focused: boolean) => heard.push(focused),
    onFocus: () => own.push('focus'),
    onBlur: () => own.push('blur'),
  }) as Record<string, unknown> & Record<'onFocus' | 'onBlur', (event: unknown) => void>
  assert.equal('onFocusWithinChange' in out, false)

  const first = {}
  const second = {}
  const box = { contains: (node: unknown) => node === first || node === second }
  const at = (relatedTarget: unknown) => ({ currentTarget: box, relatedTarget })
  out.onFocus(at(null)) // into the first field, from outside the window
  out.onBlur(at(second)) // first field to the second
  out.onFocus(at(first))
  out.onBlur(at({})) // to something outside
  assert.deepEqual(heard, [true, false])
  assert.deepEqual(own, ['focus', 'blur', 'focus', 'blur'])
})

test('inert reaches the element, from a spread and from the uncompiled View (#2783)', () => {
  for (const inert of [true, false]) {
    const compiled = renderToStaticMarkup(
      createElement('div', { className: 'hozo-view', ...hozoViewDomProps({ inert }) }),
    )
    const fallback = renderToStaticMarkup(createElement(View, { inert }))
    assert.equal(/<div[^>]* inert=""/.test(compiled), inert, compiled)
    assert.deepEqual(attributes(compiled, 'div'), attributes(fallback, 'div'))
  }
})
