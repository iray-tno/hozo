import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  COMPONENT_GROUPS,
  componentPages,
  pagesInGroup,
  readComponentPage,
  summaryOf,
} from './component-pages.mjs'

const spec = JSON.parse(
  readFileSync(new URL('../../../packages/ui/spec.json', import.meta.url), 'utf8'),
)
const ui = new Set(spec.components.filter((c) => c.package === '@hozo/ui').map((c) => c.name))

test('every component page has a place in the sidebar and names its exports', () => {
  assert.ok(componentPages.length > 50)
  const documented = new Map()
  for (const { slug, title, description, group, api } of componentPages) {
    assert.ok(title && description, `components/${slug}: no title or description`)
    assert.ok(
      COMPONENT_GROUPS.includes(group),
      `components/${slug}: no \`component.group\`, or one that is not in component-pages.mjs`,
    )
    assert.ok(api?.length, `components/${slug}: no \`component.api\``)
    for (const name of api) {
      assert.ok(ui.has(name), `components/${slug}: @hozo/ui has no ${name}`)
      assert.ok(!documented.has(name), `${name} is on ${documented.get(name)} and ${slug}`)
      documented.set(name, slug)
    }
  }
  assert.equal(COMPONENT_GROUPS.flatMap(pagesInGroup).length, componentPages.length)
  // Written up in the error boundaries guide.
  const missing = [...ui].filter((name) => !documented.has(name))
  assert.deepEqual(missing.sort(), ['ErrorBoundary', 'ErrorFallback'])
})

test('a page without the lines is seen as one, and a summary drops its source', () => {
  const page = readComponentPage('x', '---\r\ntitle: "X"\r\nstorybook:\r\n  - story: x\r\n---\r\n')
  assert.equal(page.title, 'X')
  assert.equal(page.group, undefined)
  assert.equal(page.api, undefined)
  assert.equal(
    summaryOf({ description: 'A panel, built on @hozo/patterns, from @hozo/ui.' }),
    'A panel.',
  )
  assert.equal(summaryOf({ description: 'A switch, from @hozo/ui.' }), 'A switch.')
})
