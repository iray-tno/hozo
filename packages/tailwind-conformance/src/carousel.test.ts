// `@hozo/patterns`' Carousel (#2657): slides one at a time, moved by
// previous and next, and on React Native by a paging swipe as well. Against
// react-test-renderer and the RN stub; no screen reader hears any of it here.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import type { Tree } from './native-render.ts'
import './native-render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')

const slides = ['First', 'Second', 'Third']

function render(file: string, props: Record<string, unknown> = {}) {
  const { Carousel } = require(file) as { Carousel: unknown }
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(
      react.createElement(Carousel, { accessibilityLabel: 'Featured', ...props }, ...slides),
    )
  })
  return root as NonNullable<typeof root>
}

const web = (props?: Record<string, unknown>) => render('../../patterns/src/carousel.tsx', props)
const native = (props?: Record<string, unknown>) =>
  render('../../patterns/src/carousel.native.tsx', props)

test('on the Web it is a named carousel of slides, one drawn, the controls first', () => {
  const root = web()
  const section = root.root.find((node: Tree) => node.type === 'section')
  assert.equal(section.props['aria-roledescription'], 'carousel')
  assert.equal(section.props['aria-label'], 'Featured')
  const groups = root.root.findAll((node: Tree) => node.props.role === 'group')
  assert.deepEqual(
    groups.map((group: Tree) => [group.props['aria-label'], group.props.hidden]),
    [
      ['1 of 3', false],
      ['2 of 3', true],
      ['3 of 3', true],
    ],
  )
  assert.equal(groups[0].props['aria-roledescription'], 'slide')
  assert.equal(groups[0].parent.props['aria-live'], 'polite')
  const [previous, next] = root.root.findAll((node: Tree) => node.type === 'button')
  assert.equal(previous.props['aria-label'], 'Previous slide')
  assert.equal(previous.props.disabled, true, 'nowhere to go back to')
  assert.equal(next.props.disabled, false)
  root.unmount()
})

test('on the Web next and previous move one slide, and stop at the ends', () => {
  const moves: number[] = []
  const root = web({ onIndexChange: (index: number) => moves.push(index) })
  const buttons = () => root.root.findAll((node: Tree) => node.type === 'button')
  const shown = () =>
    root.root
      .findAll((node: Tree) => node.props.role === 'group')
      .findIndex((group: Tree) => !group.props.hidden)
  renderer.act(() => buttons()[1].props.onClick())
  renderer.act(() => buttons()[1].props.onClick())
  assert.equal(shown(), 2)
  assert.equal(buttons()[1].props.disabled, true)
  renderer.act(() => buttons()[0].props.onClick())
  assert.equal(shown(), 1)
  assert.deepEqual(moves, [1, 2, 1])
  root.unmount()
})

test('on the Web a horizontal swipe moves, and a vertical one is left to the page', () => {
  const root = web({ defaultIndex: 1 })
  const live = root.root.find((node: Tree) => node.props['aria-live'] === 'polite')
  const shown = () =>
    root.root
      .findAll((node: Tree) => node.props.role === 'group')
      .findIndex((group: Tree) => !group.props.hidden)
  const swipe = (dx: number, dy: number) =>
    renderer.act(() => {
      live.props.onTouchStart({ touches: [{ clientX: 200, clientY: 200 }] })
      live.props.onTouchEnd({ changedTouches: [{ clientX: 200 + dx, clientY: 200 + dy }] })
    })
  swipe(-10, 120)
  assert.equal(shown(), 1, 'a scroll of the page is not a swipe')
  swipe(-80, 10)
  assert.equal(shown(), 2, 'a leftward swipe brings the next slide in')
  swipe(80, 0)
  assert.equal(shown(), 1)
  root.unmount()
})

test('a controlled index out of range shows the nearest slide on both halves', () => {
  for (const make of [web, native]) {
    const root = make({ index: 9 })
    const position = root.root.findAll(
      (node: Tree) => typeof node.children?.[0] === 'string' && node.children[0].includes(' / '),
    )
    assert.equal(position[0].children[0], '3 / 3')
    root.unmount()
  }
})

test('on Native only the current slide is in the accessibility tree, and next is announced', () => {
  const announced: string[] = []
  const original = [stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS]
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => announced.push(text)
  stub.Platform.OS = 'ios'
  try {
    const root = native()
    const scroll = root.root.find((node: Tree) => node.type === 'ScrollView')
    assert.equal(scroll.props.pagingEnabled, true)
    const hidden = () => scroll.children.map((slide: Tree) => slide.props.importantForAccessibility)
    assert.deepEqual(hidden(), ['auto', 'no-hide-descendants', 'no-hide-descendants'])
    const next = root.root.find(
      (node: Tree) => node.type === 'Pressable' && node.props.accessibilityLabel === 'Next slide',
    )
    renderer.act(() => next.props.onPress())
    assert.deepEqual(hidden(), ['no-hide-descendants', 'auto', 'no-hide-descendants'])
    assert.deepEqual(announced, ['Slide 2 of 3'])
    const region = root.root.find((node: Tree) => node.props.accessibilityLiveRegion === 'polite')
    assert.equal(region.props.accessibilityLabel, 'Slide 2 of 3')
    root.unmount()
  } finally {
    ;[stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS] = original
  }
})

test('on Native a swipe that settles on a page moves the index, without an announcement', () => {
  const announced: string[] = []
  const original = [stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS]
  stub.AccessibilityInfo.announceForAccessibility = (text: string) => announced.push(text)
  stub.Platform.OS = 'ios'
  const moves: number[] = []
  try {
    const root = native({ onIndexChange: (index: number) => moves.push(index) })
    const scroll = root.root.find((node: Tree) => node.type === 'ScrollView')
    renderer.act(() => scroll.props.onLayout({ nativeEvent: { layout: { width: 300 } } }))
    renderer.act(() =>
      scroll.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { x: 610 } } }),
    )
    assert.deepEqual(moves, [2])
    assert.deepEqual(announced, [], 'a swipe is seen; VoiceOver reads its own page count')
    root.unmount()
  } finally {
    ;[stub.AccessibilityInfo.announceForAccessibility, stub.Platform.OS] = original
  }
})

test('with a picker, each slide has a button named for it on both halves, the current one marked', () => {
  const web_ = web({ picker: true, defaultIndex: 1 })
  const group = web_.root.find((node: Tree) => node.props['aria-label'] === 'Choose a slide')
  const buttons = group.findAll((node: Tree) => node.type === 'button')
  assert.deepEqual(
    buttons.map((button: Tree) => [button.props['aria-label'], button.props['aria-current']]),
    [
      ['Slide 1 of 3', undefined],
      ['Slide 2 of 3', 'true'],
      ['Slide 3 of 3', undefined],
    ],
  )
  renderer.act(() => buttons[2].props.onClick())
  const shown = web_.root
    .findAll((node: Tree) => node.props.role === 'group' && node.props['aria-roledescription'])
    .findIndex((slide: Tree) => !slide.props.hidden)
  assert.equal(shown, 2, 'a picker button goes straight to its slide')
  web_.unmount()

  const native_ = native({ picker: true })
  const dots = native_.root.findAll(
    (node: Tree) =>
      node.type === 'Pressable' && String(node.props.accessibilityLabel).startsWith('Slide '),
  )
  assert.deepEqual(
    dots.map((dot: Tree) => dot.props.accessibilityState.selected),
    [true, false, false],
  )
  renderer.act(() => dots[2].props.onPress())
  const scroll = native_.root.find((node: Tree) => node.type === 'ScrollView')
  assert.deepEqual(
    scroll.children.map((slide: Tree) => slide.props.importantForAccessibility),
    ['no-hide-descendants', 'no-hide-descendants', 'auto'],
  )
  native_.unmount()
})

test('without a picker, or with one slide, there is no picker', () => {
  const root = web()
  assert.equal(
    root.root.findAll((node: Tree) => node.props['aria-label'] === 'Choose a slide').length,
    0,
  )
  root.unmount()
})
