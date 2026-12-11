import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createElement, type ReactNode } from 'react'
import { ErrorBoundary } from './error-boundary.tsx'

const testRenderer = createRequire(new URL('../../core/package.json', import.meta.url))(
  'react-test-renderer',
) as {
  act(callback: () => void | Promise<void>): Promise<void>
  create(element: unknown): Rendered
}
interface Node {
  type: string
  props: Record<string, unknown>
  children: (Node | string)[] | null
}
interface Rendered {
  toJSON(): Node | Node[] | null
  update(element: unknown): void
  unmount(): void
}
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const source = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')
const specifiers = (text: string) =>
  [...text.matchAll(/\bfrom '([^']+)'/g)].map((match) => match[1] ?? '')

test('the boundary imports React and the host only, nothing from Hozo (decision 017)', () => {
  // The last fallback has to survive a failure in Hozo itself: the engine,
  // the theme or compiled output. Anything it imports from Hozo is something
  // that can take it down with the app it replaces.
  const allowed: Record<string, string[]> = {
    'error-boundary-base.tsx': ['react'],
    'error-boundary.tsx': ['react', './error-boundary-base.tsx'],
    'error-boundary.native.tsx': ['react', 'react-native', './error-boundary-base.tsx'],
  }
  for (const [name, permitted] of Object.entries(allowed)) {
    for (const specifier of specifiers(source(name))) {
      assert.ok(permitted.includes(specifier), `${name} imports ${specifier}`)
    }
  }
})

const text = (node: Node | Node[] | string | null): string =>
  node == null
    ? ''
    : typeof node === 'string'
      ? node
      : Array.isArray(node)
        ? node.map(text).join('')
        : (node.children ?? []).map(text).join('')

const find = (node: Node | Node[] | string | null, type: string): Node | undefined => {
  if (node == null || typeof node === 'string') return undefined
  if (Array.isArray(node)) return node.map((child) => find(child, type)).find(Boolean)
  if (node.type === type) return node
  return (node.children ?? []).map((child) => find(child, type)).find(Boolean)
}

let broken = true
function Sometimes(): ReactNode {
  if (broken) throw new Error('boom')
  return 'fine'
}

async function render(element: unknown) {
  let rendered: Rendered | undefined
  await testRenderer.act(() => {
    rendered = testRenderer.create(element)
  })
  return rendered as Rendered
}

test('a render error shows the bare fallback and reaches onError once', async (t) => {
  t.mock.method(console, 'error', () => {})
  broken = true
  const caught: unknown[] = []
  const out = await render(
    createElement(
      ErrorBoundary,
      { onError: (error) => caught.push(error) },
      createElement(Sometimes),
    ),
  )
  const tree = out.toJSON()
  assert.equal((tree as Node).props.role, 'alert')
  assert.equal(text(find(tree, 'h2') ?? null), 'Something went wrong')
  assert.equal(find(tree, 'h2')?.props.tabIndex, -1)
  assert.equal(caught.length, 1)
  assert.equal((caught[0] as Error).message, 'boom')
  // Both actions are real buttons, and neither submits a form it sits in.
  const buttons: Node[] = []
  const collect = (node: Node | Node[] | string | null) => {
    if (node == null || typeof node === 'string') return
    if (Array.isArray(node)) return node.forEach(collect)
    if (node.type === 'button') buttons.push(node)
    node.children?.forEach(collect)
  }
  collect(tree)
  assert.deepEqual(
    buttons.map((button) => [text(button), button.props.type]),
    [
      ['Try again', 'button'],
      ['Reload', 'button'],
    ],
  )
})

test("a caller's fallback gets the error and a reset that renders the children again", async (t) => {
  t.mock.method(console, 'error', () => {})
  broken = true
  const resets: string[] = []
  let reset: (() => void) | undefined
  const out = await render(
    createElement(
      ErrorBoundary,
      {
        fallback: (props) => {
          reset = props.reset
          return `caught ${(props.error as Error).message}`
        },
        onReset: ({ reason }) => resets.push(reason),
      },
      createElement(Sometimes),
    ),
  )
  assert.equal(out.toJSON(), 'caught boom')
  broken = false
  await testRenderer.act(() => reset?.())
  assert.equal(out.toJSON(), 'fine')
  assert.deepEqual(resets, ['reset'])
})

test('a fallback that throws too is replaced by the bare one, not by a blank', async (t) => {
  t.mock.method(console, 'error', () => {})
  broken = true
  const out = await render(
    createElement(
      ErrorBoundary,
      {
        fallback: () => {
          throw new Error('the styled fallback failed as well')
        },
      },
      createElement(Sometimes),
    ),
  )
  assert.equal(text(find(out.toJSON(), 'h2') ?? null), 'Something went wrong')
})

test('changed resetKeys reset a boundary that had caught', async (t) => {
  t.mock.method(console, 'error', () => {})
  broken = true
  const resets: string[] = []
  const element = (key: number) =>
    createElement(
      ErrorBoundary,
      { fallback: 'caught', resetKeys: [key], onReset: ({ reason }) => resets.push(reason) },
      createElement(Sometimes),
    )
  const out = await render(element(1))
  assert.equal(out.toJSON(), 'caught')
  await testRenderer.act(() => out.update(element(1)))
  assert.deepEqual(resets, [], 'the same keys are not a reason to reset')
  broken = false
  await testRenderer.act(() => out.update(element(2)))
  assert.equal(out.toJSON(), 'fine')
  assert.deepEqual(resets, ['keys'])
})

test('details and labels: the stack only when asked, and every string replaceable', async (t) => {
  t.mock.method(console, 'error', () => {})
  broken = true
  const hidden = await render(
    createElement(ErrorBoundary, { details: false }, createElement(Sometimes)),
  )
  assert.equal(find(hidden.toJSON(), 'pre'), undefined)
  const shown = await render(
    createElement(
      ErrorBoundary,
      { details: true, labels: { title: 'Erreur', retry: 'Réessayer' } },
      createElement(Sometimes),
    ),
  )
  const tree = shown.toJSON()
  assert.match(text(find(tree, 'pre') ?? null), /boom/)
  assert.equal(text(find(tree, 'h2') ?? null), 'Erreur')
  assert.match(text(tree), /Réessayer/)
  // A label not given keeps its default.
  assert.match(text(tree), /Reload/)
})

test('a throw that is not an Error is still described', async (t) => {
  t.mock.method(console, 'error', () => {})
  function Strange(): ReactNode {
    throw 'a string'
  }
  const out = await render(createElement(ErrorBoundary, { details: true }, createElement(Strange)))
  assert.equal(text(find(out.toJSON(), 'pre') ?? null), 'a string')
})

test('one onError at the root sees what nested boundaries catch, and a failing reporter is contained', async (t) => {
  t.mock.method(console, 'error', () => {})
  broken = true
  const root: string[] = []
  const inner: string[] = []
  const out = await render(
    createElement(
      ErrorBoundary,
      { onError: (error) => root.push((error as Error).message) },
      createElement(
        ErrorBoundary,
        {
          onError: (error) => {
            inner.push((error as Error).message)
            throw new Error('the reporting service is down')
          },
          fallback: () => {
            throw new Error('the fallback failed as well')
          },
        },
        createElement(Sometimes),
      ),
    ),
  )
  // The nested boundary caught both, so the page around it is untouched...
  assert.equal(text(find(out.toJSON(), 'h2') ?? null), 'Something went wrong')
  // ...and both reached the root, though the inner reporter threw each time.
  // Both are caught in one commit, where the inner guard's lifecycle runs
  // before its boundary's, so the order is not the order they were thrown.
  assert.deepEqual(inner.sort(), ['boom', 'the fallback failed as well'])
  assert.deepEqual(root.sort(), ['boom', 'the fallback failed as well'])
})
