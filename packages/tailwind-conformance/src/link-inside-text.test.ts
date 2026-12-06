// Decision 016: a link inside text is text. The shipped `HozoLink` Native
// half, bundled from source with host stand-ins, rendered with
// react-test-renderer -- what it picks as its host is the whole claim.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { type ComponentType, type Context, createContext, createElement } from 'react'
import TestRenderer, { act } from 'react-test-renderer'

const require = createRequire(import.meta.url)

type HozoLink = ComponentType<Record<string, unknown>>

function loadLink(native: Record<string, unknown>): HozoLink {
  const bundle = buildSync({
    entryPoints: [fileURLToPath(new URL('../../primitives/src/link.native.tsx', import.meta.url))],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    external: ['react', 'react/*', 'react-native', '@hozo/behaviors', '@hozo/engine/navigation'],
  })
  const module = { exports: {} as { HozoLink: HozoLink } }
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    (name: string) => {
      if (name === 'react' || name === 'react/jsx-runtime') return require(name)
      if (name === 'react-native') return native
      // Text runs pass through: what is measured is the host, not the wrap.
      if (name === '@hozo/behaviors') return { hozoTextChildren: (children: unknown) => children }
      if (name === '@hozo/engine/navigation')
        return {
          useHozoNavigation: () => null,
          activateHozoNavigation: () => undefined,
          prefetchHozoNavigation: () => undefined,
        }
      throw new Error(`Unexpected link dependency: ${name}`)
    },
    module,
    module.exports,
  )
  return module.exports.HozoLink
}

function host(withContext: boolean) {
  const TextAncestor = createContext(false)
  const native = {
    Linking: { openURL: () => undefined },
    Pressable: 'NativePressable',
    Text: 'NativeText',
    ...(withContext ? { unstable_TextAncestorContext: TextAncestor } : {}),
  }
  return { HozoLink: loadLink(native), TextAncestor }
}

function render(
  HozoLink: HozoLink,
  TextAncestor: Context<boolean>,
  inText: boolean,
  props: Record<string, unknown> = {},
) {
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => {
    renderer = TestRenderer.create(
      createElement(
        TextAncestor.Provider,
        { value: inText },
        createElement(HozoLink, { href: '/docs', ...props }, 'docs'),
      ),
    )
  })
  return renderer.root.children[0] as TestRenderer.ReactTestInstance
}

test('inside text a link is a nested Text with the link role; outside it stays a Pressable', () => {
  const { HozoLink, TextAncestor } = host(true)
  const inside = render(HozoLink, TextAncestor, true)
  assert.equal(inside.type, 'NativeText')
  assert.equal(inside.props.accessibilityRole, 'link')
  assert.equal(typeof inside.props.onPress, 'function')

  const outside = render(HozoLink, TextAncestor, false)
  assert.equal(outside.type, 'NativePressable')
  assert.equal(outside.props.accessibilityRole, 'link')
})

test('inside text the stateful host goes: a state style is read at rest, hozo props are dropped', () => {
  const { HozoLink, TextAncestor } = host(true)
  const link = render(HozoLink, TextAncestor, true, {
    hozoLinkComponent: 'StatefulPressable',
    hozoFocusVisible: true,
    style: ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.5 : 1 }),
  })
  assert.equal(link.type, 'NativeText')
  assert.deepEqual(link.props.style, { opacity: 1 })
  assert.equal('hozoFocusVisible' in link.props, false)
  assert.equal('hozoLinkComponent' in link.props, false)
})

test('a render function needs a Pressable, so it keeps one inside text', () => {
  const { HozoLink, TextAncestor } = host(true)
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => {
    renderer = TestRenderer.create(
      createElement(
        TextAncestor.Provider,
        { value: true },
        createElement(HozoLink, { href: '/docs' }, () => 'docs'),
      ),
    )
  })
  assert.equal(
    (renderer.root.children[0] as TestRenderer.ReactTestInstance).type,
    'NativePressable',
  )
})

test('without the context a link is the Pressable it was before decision 016', () => {
  const { HozoLink, TextAncestor } = host(false)
  assert.equal(render(HozoLink, TextAncestor, true).type, 'NativePressable')
})

test('react-native still exports unstable_TextAncestorContext, which the link reads', () => {
  // The package's `exports` hide `index.js`, so read it beside the manifest.
  const manifest = require.resolve('react-native/package.json')
  const index = readFileSync(join(dirname(manifest), 'index.js'), 'utf8')
  assert.match(index, /get unstable_TextAncestorContext\(\)/)
})
