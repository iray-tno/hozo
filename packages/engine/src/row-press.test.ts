// The Web half of a row press (#2500): a click on the row runs the row,
// and a click that landed on a control inside it is that control's, as a
// React Native responder decides it.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { hozoRowPress } from './row-press.ts'

/** Just enough of a DOM element: a parent chain and `closest` by control-ness. */
class FakeElement {
  readonly parent: FakeElement | null
  readonly control: boolean
  constructor(parent: FakeElement | null, control: boolean) {
    this.parent = parent
    this.control = control
  }
  closest(_selector: string): FakeElement | null {
    for (let node: FakeElement | null = this; node; node = node.parent) {
      if (node.control) return node
    }
    return null
  }
  contains(other: FakeElement): boolean {
    for (let node: FakeElement | null = other; node; node = node.parent) {
      if (node === this) return true
    }
    return false
  }
}

function withElement(run: () => void) {
  const global = globalThis as { Element?: unknown }
  const saved = global.Element
  global.Element = FakeElement
  try {
    run()
  } finally {
    global.Element = saved
  }
}

test('no handler, no listener', () => {
  assert.equal(hozoRowPress(undefined), undefined)
})

test('a click on the row or its text runs the row', () => {
  withElement(() => {
    const row = new FakeElement(null, false)
    const text = new FakeElement(row, false)
    let pressed = 0
    const onClick = hozoRowPress(() => {
      pressed += 1
    })
    onClick?.({ target: row as never, currentTarget: row as never })
    onClick?.({ target: text as never, currentTarget: row as never })
    assert.equal(pressed, 2)
  })
})

test('a click on a control inside the row is left to that control', () => {
  withElement(() => {
    const row = new FakeElement(null, false)
    const button = new FakeElement(row, true)
    const icon = new FakeElement(button, false)
    let pressed = 0
    const onClick = hozoRowPress(() => {
      pressed += 1
    })
    onClick?.({ target: button as never, currentTarget: row as never })
    onClick?.({ target: icon as never, currentTarget: row as never })
    assert.equal(pressed, 0)
  })
})

test('a control around the row does not swallow the row press', () => {
  withElement(() => {
    const outside = new FakeElement(null, true)
    const row = new FakeElement(outside, false)
    let pressed = 0
    hozoRowPress(() => {
      pressed += 1
    })?.({ target: row as never, currentTarget: row as never })
    assert.equal(pressed, 1)
  })
})
