// `Breadcrumb` (#2644) on both platforms from the same source. Its parent
// links are drawn by the component, so a theme's focus ring reaches them only
// through `linkClassName`: on the Web as a class on each `<a>`, on React
// Native -- which has no `:focus-visible` -- as a style the component
// resolves from each link's own state. The Native half renders against the
// RN stub, not a device.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { loadNativeModule, type Tree } from './native-render.ts'
import { renderWeb } from './render.ts'

const require = createRequire(import.meta.url)
const react = require('react')
const renderer = require('react-test-renderer')
const stub = require('react-native')
const { compile } = require('@hozo/compiler') as {
  compile: (source: string, filename?: string) => { jsx: string; css: string }[]
}
const webBreadcrumb = require('../../semantics/dist/breadcrumb.js') as { HozoBreadcrumb: unknown }
const flat = (node: { props: Record<string, unknown> } | undefined) =>
  stub.StyleSheet.flatten([node?.props.style].flat(Infinity))

const SOURCE = `
  import { Breadcrumb } from '@hozo/core'
  export function C() {
    return <Breadcrumb
      ancestors={[{ label: 'Docs', href: '/docs' }, { label: 'Components', href: '/docs/components' }]}
      current="Breadcrumb"
      className="gap-2 text-slate-700"
      linkClassName="rounded-sm hover:bg-blue-500 focus-visible:outline-2" />
  }`

test('on the Web: the trail and every parent link carry their compiled class lists', () => {
  const [out] = compile(SOURCE, 'C.tsx')
  assert.ok(out, 'the Web compiler lowered nothing')
  const [rendered] = renderWeb([{ name: 'C', jsx: out.jsx }], {
    HozoBreadcrumb: webBreadcrumb.HozoBreadcrumb,
  })
  const html = rendered?.html ?? ''
  assert.match(html, /^<nav aria-label="Breadcrumb" class="hozo-0">/, html)
  // The link host as this environment resolves `@hozo/primitives`: an `<a>`
  // in a browser build, its stand-in here. Either way it carries the class.
  const links = Array.from(html.matchAll(/<(?:a|Pressable) [^>]*>/g), ([tag]) => tag)
  assert.equal(links.length, 2, html)
  for (const link of links) assert.match(link, /class="hozo-1"/, link)
  // The current page is a label, so the links' ring never lands on it.
  assert.match(html, /<span aria-current="page"[^>]*>Breadcrumb<\/span>/, html)
  assert.doesNotMatch(html, /<span aria-current="page"[^>]*class=/, html)
  assert.match(out.css, /\.hozo-1:focus-visible\s*\{[^}]*outline-width:\s*2px/, out.css)
})

function mount() {
  const { C } = loadNativeModule(SOURCE)
  let root: ReturnType<typeof renderer.create> | undefined
  renderer.act(() => {
    root = renderer.create(react.createElement(C))
  })
  return root as NonNullable<typeof root>
}
const links = (root: ReturnType<typeof renderer.create>) =>
  root.root.findAll(
    (node: Tree) => node.type === 'Pressable' && node.props.accessibilityRole === 'link',
  )
function event(node: Tree, name: string) {
  const handler = node.props[name]
  assert.equal(typeof handler, 'function', `${name} is not wired`)
  renderer.act(() => (handler as () => void)())
}

test("on Native: a link's ring follows its own keyboard focus, not the trail's or a sibling's", () => {
  const root = mount()
  try {
    const [docs, components] = links(root)
    assert.ok(docs && components, 'both parent links are mounted')
    assert.equal(flat(docs).borderRadius, 4, 'linkClassName missed the link at rest')
    assert.equal(flat(docs).outlineWidth, undefined)
    event(docs, 'onFocus')
    assert.equal(flat(links(root)[0]).outlineWidth, 2, 'focus-visible missed the focused link')
    assert.equal(flat(links(root)[1]).outlineWidth, undefined, 'a sibling took the ring')
    // A press is not keyboard focus: the ring goes, as on the Web.
    event(links(root)[0], 'onPressIn')
    assert.equal(flat(links(root)[0]).outlineWidth, undefined)
    event(links(root)[0], 'onPressOut')
    event(links(root)[1], 'onHoverIn')
    assert.ok(flat(links(root)[1]).backgroundColor, 'hover missed the hovered link')
    assert.equal(flat(links(root)[0]).backgroundColor, undefined)
    // The trail's text classes reach the labels, which a View would not pass on.
    const label = links(root)[0].findByType('Text')
    assert.ok(flat(label).color, "the trail's colour missed a link's label")
    assert.equal(flat(label).textDecorationLine, 'underline')
  } finally {
    renderer.act(() => root.unmount())
  }
})
