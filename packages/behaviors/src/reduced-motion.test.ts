import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import {
  getReducedMotionSnapshot,
  subscribeReducedMotion,
  useReducedMotion,
} from './reduced-motion.ts'
import {
  observeNativeReducedMotion,
  type ReducedMotionSource,
  useReducedMotionFromSource,
} from './reduced-motion-native-hook.ts'

function WebProbe() {
  return createElement('output', null, String(useReducedMotion()))
}

function NativeProbe({ source }: { source: ReducedMotionSource }) {
  return createElement('output', null, String(useReducedMotionFromSource(source)))
}

test('Web useReducedMotion returns true during SSR and when matchMedia is absent', () => {
  assert.equal(getReducedMotionSnapshot(), true)
  const html = renderToStaticMarkup(createElement(WebProbe))
  assert.equal(html, '<output>true</output>')
})

test('Web useReducedMotion reads matchMedia, notifies on change, and cleans up on unsubscribe', () => {
  const listeners = new Set<() => void>()
  let matches = false
  const originalWindow = globalThis.window
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      matchMedia: (query: string) => {
        assert.equal(query, '(prefers-reduced-motion: reduce)')
        return {
          get matches() {
            return matches
          },
          addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
          removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
        }
      },
    },
  })

  try {
    assert.equal(getReducedMotionSnapshot(), false)
    let notified = 0
    const unsubscribe = subscribeReducedMotion(() => {
      notified += 1
    })
    assert.equal(listeners.size, 1)

    matches = true
    for (const listener of listeners) listener()
    assert.equal(notified, 1)
    assert.equal(getReducedMotionSnapshot(), true)

    unsubscribe()
    assert.equal(listeners.size, 0)
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window
    } else {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: originalWindow,
      })
    }
  }
})

test('Native useReducedMotion starts true, resolves initial state, tracks changes, and ignores stale promises after dispose', async () => {
  let resolveInitial!: (value: boolean) => void
  let changeHandler: ((enabled: boolean) => void) | undefined
  let removed = false
  const source: ReducedMotionSource = {
    isReduceMotionEnabled: () =>
      new Promise<boolean>((resolve) => {
        resolveInitial = resolve
      }),
    addEventListener: (_eventName, handler) => {
      changeHandler = handler
      return {
        remove: () => {
          removed = true
        },
      }
    },
  }

  // Initial render defaults to true before the async native value arrives.
  assert.equal(
    renderToStaticMarkup(createElement(NativeProbe, { source })),
    '<output>true</output>',
  )

  const observed: boolean[] = []
  const stop = observeNativeReducedMotion(source, (value) => observed.push(value))
  assert.deepEqual(observed, [])

  resolveInitial(false)
  await Promise.resolve()
  assert.deepEqual(observed, [false])

  changeHandler?.(true)
  assert.deepEqual(observed, [false, true])

  stop()
  assert.equal(removed, true)

  // Stale initial promise resolution after dispose must not invoke onChange.
  let resolveLate!: (value: boolean) => void
  const lateObserved: boolean[] = []
  const stopLate = observeNativeReducedMotion(
    {
      isReduceMotionEnabled: () =>
        new Promise<boolean>((resolve) => {
          resolveLate = resolve
        }),
      addEventListener: () => ({ remove: () => {} }),
    },
    (value) => lateObserved.push(value),
  )
  stopLate()
  resolveLate(false)
  await Promise.resolve()
  assert.deepEqual(lateObserved, [])
})
