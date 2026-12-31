// Fails a test that puts text where React Native draws none.
//
// React Native draws a string only when the host around it is a `Text`. Under
// a `View` or a `Pressable` it is missing from the screen, and only a
// development build says so, with a `console.error`. The stub's hosts are
// strings and `react-test-renderer` puts text in any of them, so a component
// that lost a caller's label passed every test here (#3260, #3265, #3267,
// #3272).
//
// The rule is React Native's own: the nearest host decides, so a `View` inside
// a `Text` cannot hold a string either.

import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

interface Host {
  type: string
  children: readonly (Host | string)[] | null
}
type Rendered = Host | string | null | readonly (Host | string)[]

// Only hosts that are React Native's. A test may draw the Web half with DOM
// tags, or stand a component of its own in for a native control.
const BOXES = new Set(['View', 'Animated.View', 'Pressable', 'ScrollView', 'FlatList', 'Modal'])

/** Each string directly in a box, with the hosts it is under. */
export function textOutside(tree: Rendered, path: readonly string[] = []): string[] {
  if (tree === null) return []
  if (typeof tree === 'string')
    return BOXES.has(path.at(-1) ?? '') ? [`${JSON.stringify(tree)} in ${path.join(' > ')}`] : []
  if ('type' in tree)
    return (tree.children ?? []).flatMap((child) => textOutside(child, [...path, tree.type]))
  return tree.flatMap((child) => textOutside(child, path))
}

interface Root {
  toJSON: () => Rendered
}
interface Renderer {
  create: (...args: unknown[]) => Root
  act: (callback: () => unknown) => unknown
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | undefined)?.then === 'function'

/**
 * Checks every mounted tree after each `act`, which every render and update
 * goes through. It replaces the module's own exports, so a test that asks for
 * `react-test-renderer` itself is checked too.
 */
export function checkTextOutside(): void {
  const renderer = require('react-test-renderer') as Renderer
  const { create, act } = renderer
  const roots = new Set<Root>()
  const check = () => {
    const outside: string[] = []
    for (const root of roots) {
      const found = textOutside(root.toJSON())
      // Once: the tree stays mounted, and the next `act` is not at fault.
      if (found.length > 0) roots.delete(root)
      outside.push(...found)
    }
    if (outside.length > 0)
      throw new Error(`React Native draws text only in a Text: ${outside.join('; ')}`)
  }
  renderer.create = (...args) => {
    const root = create(...args)
    roots.add(root)
    return root
  }
  renderer.act = (callback) => {
    let waits = false
    const result = act(() => {
      const returned = callback()
      waits = isThenable(returned)
      return returned
    })
    if (!waits) {
      check()
      return result
    }
    return new Promise((resolve, reject) => {
      ;(result as PromiseLike<unknown>).then((value) => {
        try {
          check()
          resolve(value)
        } catch (error) {
          reject(error)
        }
      }, reject)
    })
  }
}
