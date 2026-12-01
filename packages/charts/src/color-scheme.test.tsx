// On Web a `{ light, dark }` palette follows the page's own `color-scheme`
// when the root declares one, as a site with a theme switch sets it, and the
// reader's preference otherwise.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import type { ReactNode } from 'react'
import { useSystemScheme } from './color-scheme.ts'

const require = createRequire(import.meta.url)
const testRenderer = require('react-test-renderer') as {
  act(callback: () => void | Promise<void>): Promise<void>
  create(node: ReactNode): { unmount(): void }
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** A page whose root declares `rootScheme` and whose reader prefers `prefersDark`. */
function page(rootScheme: string, prefersDark: boolean) {
  const state = { rootScheme, prefersDark }
  const observers: (() => void)[] = []
  const g = globalThis as Record<string, unknown>
  const saved = ['document', 'window', 'getComputedStyle', 'MutationObserver'].map(
    (key) => [key, g[key]] as const,
  )
  g.document = { documentElement: {} }
  g.window = {
    matchMedia: () => ({
      get matches() {
        return state.prefersDark
      },
      addEventListener() {},
      removeEventListener() {},
    }),
  }
  g.getComputedStyle = () => ({ colorScheme: state.rootScheme })
  g.MutationObserver = class {
    constructor(private callback: () => void) {}
    observe() {
      observers.push(this.callback)
    }
    disconnect() {}
  }
  return {
    state,
    /** The root's attributes changed, as a theme switch changes them. */
    switched: () => {
      for (const callback of observers) callback()
    },
    restore: () => {
      for (const [key, value] of saved) g[key] = value
    },
  }
}

async function seen() {
  const schemes: string[] = []
  function Probe() {
    schemes.push(useSystemScheme())
    return null
  }
  let renderer: { unmount(): void } | undefined
  await testRenderer.act(() => {
    renderer = testRenderer.create(<Probe />)
  })
  return { schemes, unmount: () => renderer?.unmount() }
}

test("the root's declared scheme wins over the reader's preference", async () => {
  const at = page('light', true)
  try {
    const { schemes, unmount } = await seen()
    assert.equal(schemes.at(-1), 'light')
    unmount()
  } finally {
    at.restore()
  }
})

test('a root that offers both schemes leaves it to the preference; `only` pins one', async () => {
  for (const [root, prefersDark, expected] of [
    ['light dark', true, 'dark'],
    ['normal', false, 'light'],
    ['only dark', false, 'dark'],
  ] as const) {
    const at = page(root, prefersDark)
    try {
      const { schemes, unmount } = await seen()
      assert.equal(schemes.at(-1), expected, `${root}, prefers dark: ${prefersDark}`)
      unmount()
    } finally {
      at.restore()
    }
  }
})

test("a theme switch on the root redraws with the root's new scheme", async () => {
  const at = page('dark', false)
  try {
    const { schemes, unmount } = await seen()
    assert.equal(schemes.at(-1), 'dark')
    at.state.rootScheme = 'light'
    await testRenderer.act(() => at.switched())
    assert.equal(schemes.at(-1), 'light')
    unmount()
  } finally {
    at.restore()
  }
})
