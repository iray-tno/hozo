import assert from 'node:assert/strict'
import test from 'node:test'
import { type ClassResolverPlan, createClassResolver } from './class-resolver.ts'
import { createClassTransitions } from './class-transition.ts'

// Decision 009 for a string that holds a component's list and, after
// `hozo-caller`, the one its caller passed (#3090).

const flatten = (styles: object[]): Record<string, unknown> => Object.assign({}, ...styles)
const COLOURS = ['a', 'b', 'c']
/** `bg-a`, `hover:bg-a`, `disabled:bg-a` and so on: Tailwind's order is a, b, c. */
function plan(ranked: boolean): ClassResolverPlan {
  const styles: ClassResolverPlan['styles'] = {}
  const states: NonNullable<ClassResolverPlan['states']> = {}
  const ranks: Record<string, number[]> = {}
  COLOURS.forEach((colour, rank) => {
    styles[`bg-${colour}`] = { backgroundColor: colour }
    states[`hover:bg-${colour}`] = [[['hovered'], { backgroundColor: `hover ${colour}` }]]
    states[`disabled:bg-${colour}`] = [[['disabled'], { backgroundColor: `disabled ${colour}` }]]
    if (!ranked) return
    ranks[`bg-${colour}`] = [rank]
    ranks[`hover:bg-${colour}`] = [10 + rank]
    ranks[`disabled:bg-${colour}`] = [20 + rank]
  })
  return { schema: 1, styles, states, ordering: { schema: 1, ranks } }
}
const REST = { hovered: false, disabled: false }
const HOVERED = { hovered: true, disabled: false }
const DISABLED = { hovered: false, disabled: true }

for (const ranked of [true, false]) {
  const resolve = createClassResolver(plan(ranked))
  const background = (classes: string, state = REST) =>
    flatten(resolve(classes, state)).backgroundColor

  test(`a caller's class wins whatever it is called, ${ranked ? 'with' : 'without'} ranks`, () => {
    assert.equal(background('bg-a hozo-caller bg-b'), 'b')
    assert.equal(background('bg-b hozo-caller bg-a'), 'a')
    // A string that says nothing of a caller is one list, as it was.
    if (ranked) assert.equal(background('bg-b bg-a'), 'b')
  })

  test(`a component's state beats its caller's class, ${ranked ? 'with' : 'without'} ranks`, () => {
    for (const [own, caller] of ['ab', 'ba']) {
      const classes = `bg-${own} hover:bg-${own} disabled:bg-${own} hozo-caller bg-${caller}`
      assert.equal(background(classes), caller)
      assert.equal(background(classes, HOVERED), `hover ${own}`)
      assert.equal(background(classes, DISABLED), `disabled ${own}`)
      // And the caller's class for that state beats it, as it does on the Web.
      assert.equal(background(`${classes} hover:bg-${caller}`, HOVERED), `hover ${caller}`)
      assert.equal(background(`${classes} hover:bg-${caller}`, DISABLED), `disabled ${own}`)
    }
  })
}

// An element the compiler dresses has its own styles beside the string (#3119).
for (const ranked of [true, false])
  test(`compiled states stand between a caller's halves, ${ranked ? 'with' : 'without'} ranks`, () => {
    const resolve = createClassResolver(plan(ranked))
    const background = (value: unknown, state = REST) =>
      flatten(
        resolve(value, state, undefined, [
          state.hovered && { backgroundColor: 'own hover' },
          [state.disabled && { backgroundColor: 'own disabled' }],
        ]),
      ).backgroundColor
    for (const caller of COLOURS) {
      assert.equal(background(`bg-${caller}`), caller)
      assert.equal(background(`bg-${caller}`, HOVERED), 'own hover')
      const both = `bg-${caller} hover:bg-${caller}`
      assert.equal(background(both), caller)
      assert.equal(background(both, HOVERED), `hover ${caller}`)
      assert.equal(background(both, DISABLED), 'own disabled')
    }
    for (const nothing of [undefined, false, '', [], [false, '']]) {
      assert.equal(background(nothing), undefined)
      assert.equal(background(nothing, HOVERED), 'own hover')
    }
    // Of two lists the later one wins, at rest and in a state.
    assert.equal(background(['bg-b', false, 'bg-a']), 'a')
    assert.equal(background(['bg-a hover:bg-a', 'bg-b'], HOVERED), 'hover a')
    assert.equal(background(['hover:bg-b', 'hover:bg-a'], HOVERED), 'hover a')
  })

test("the edges of the element's own style stay as the compiler placed them", () => {
  const own = { paddingLeft: 3 }
  const resolve = createClassResolver({
    schema: 1,
    styles: { 'px-8': { paddingStart: 32, paddingEnd: 32 } },
    states: { 'hover:pl-1': [[['hovered'], { paddingLeft: 4 }]] },
    ordering: { schema: 1, ranks: {} },
  })
  const styles = resolve('px-8 hover:pl-1', HOVERED, undefined, [own])
  assert.ok(styles.includes(own))
  assert.deepEqual(styles.at(-1), { paddingStart: 4 })
})

test('a caller that is a component stands between the first component and its own caller', () => {
  const resolve = createClassResolver(plan(true))
  const background = (classes: string, state = REST) =>
    flatten(resolve(classes, state)).backgroundColor
  assert.equal(background('bg-c hozo-caller bg-b hozo-caller bg-a'), 'a')
  assert.equal(background('bg-c hozo-caller bg-b hozo-caller'), 'b')
  const states = 'bg-c hover:bg-c hozo-caller bg-b hover:bg-b hozo-caller bg-a'
  assert.equal(background(states), 'a')
  assert.equal(background(states, HOVERED), 'hover b')
})

test('an empty half changes nothing, and only the whole name is a mark', () => {
  const resolve = createClassResolver(plan(true))
  for (const state of [REST, HOVERED]) {
    const own = flatten(resolve('bg-b hover:bg-a', state))
    for (const classes of [
      'bg-b hover:bg-a hozo-caller',
      'bg-b hover:bg-a hozo-caller ',
      'hozo-caller bg-b hover:bg-a',
      '  bg-b hover:bg-a  hozo-caller  hozo-caller ',
      'bg-b hover:bg-a hozo-caller unknown',
    ])
      assert.deepEqual(flatten(resolve(classes, state)), own, classes)
  }
  assert.deepEqual(resolve('hozo-caller', REST), [])
  for (const classes of ['bg-b hozo-caller-x bg-a', 'bg-b my-hozo-caller bg-a'])
    assert.equal(flatten(resolve(classes, REST)).backgroundColor, 'b', classes)
})

test('the mark is not reported as an unknown class, and each half is still read', (t) => {
  const warnings: string[] = []
  t.mock.method(console, 'warn', (message: string) => warnings.push(message))
  const resolve = createClassResolver(plan(true))
  resolve.warnUnknownClasses?.([])
  resolve('bg-a hozo-caller bg-b', REST)
  assert.deepEqual(warnings, [])
  resolve('missing-own hozo-caller missing-callers', REST)
  assert.equal(warnings.length, 2)
  // Without a state, both halves' state classes are named.
  warnings.length = 0
  resolve('hover:bg-a hozo-caller disabled:bg-b')
  assert.equal(warnings.length, 2)
})

test('styles that add up do so across the two halves', () => {
  const composed: object[][] = []
  const resolve = createClassResolver({
    ...plan(false),
    compose(styles) {
      composed.push(styles)
      return styles
    },
  })
  resolve('bg-a hozo-caller bg-b hover:bg-c', REST)
  assert.deepEqual(composed.at(-1), [{ backgroundColor: 'a' }, { backgroundColor: 'b' }])
  resolve('bg-a hozo-caller bg-b hover:bg-c', HOVERED)
  assert.deepEqual(composed.at(-1), [
    { backgroundColor: 'a' },
    { backgroundColor: 'b' },
    { backgroundColor: 'hover c' },
  ])
})

test('one half in physical sides and the other in logical ones meet on the same side', () => {
  for (const rtl of [false, true]) {
    const resolve = createClassResolver({
      schema: 1,
      styles: {
        'pl-1': { paddingLeft: 4 },
        'px-8': { paddingStart: 32, paddingEnd: 32 },
      },
      ambient: { rtl, ltr: !rtl },
      ordering: { schema: 1, ranks: { 'px-8': [0], 'pl-1': [1] } },
    })
    const near = rtl ? 'paddingEnd' : 'paddingStart'
    const far = rtl ? 'paddingStart' : 'paddingEnd'
    // Tailwind writes `pl-1` after `px-8`, and the caller's list is later still.
    assert.deepEqual(flatten(resolve('pl-1 hozo-caller px-8')), { [near]: 32, [far]: 32 })
    assert.deepEqual(flatten(resolve('px-8 hozo-caller pl-1')), { [near]: 4, [far]: 32 })
  }
})

test("a caller's transition replaces the component's, field by field", () => {
  const transition = createClassTransitions({
    'transition-colors': [null, { properties: ['backgroundColor'], duration: 150 }],
    'duration-300': [null, { duration: 300 }],
  })
  assert.equal(
    transition('transition-colors hozo-caller duration-300', { reduceMotion: false })?.duration,
    300,
  )
})
