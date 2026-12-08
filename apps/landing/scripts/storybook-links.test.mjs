// Each component page's `storybook:` frontmatter links to stories in the
// deployed Storybook. A story that is renamed or removed would leave a link
// that opens Storybook's "story not found" page, so every id is checked
// against the stories in examples/storybook-demo, worked out from the source
// the same way Storybook does: the title and the export name, each sanitized.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../../', import.meta.url))
const storiesDir = path.join(root, 'examples/storybook-demo/src')
const componentsDir = path.join(root, 'apps/landing/src/content/docs/docs/components')

// Storybook's `sanitize` and lodash's `startCase`, as `toId` uses them.
const sanitize = (text) =>
  text
    .toLowerCase()
    .replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '')
const startCase = (name) =>
  name
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')

export function storyIds(source) {
  // The meta's title, not the first `title:` in the file: story data has them too.
  const meta = source.search(/\bconst meta\b|^export default \{/m)
  const title = meta < 0 ? undefined : source.slice(meta).match(/\btitle: '([^']+)'/)?.[1]
  if (!title) return []
  return [...source.matchAll(/^export const ([A-Za-z0-9_]+)/gm)].map(
    ([, name]) => `${sanitize(title)}--${sanitize(startCase(name))}`,
  )
}

const known = new Set(
  readdirSync(storiesDir)
    .filter((file) => file.endsWith('.stories.tsx'))
    .flatMap((file) => storyIds(readFileSync(path.join(storiesDir, file), 'utf8'))),
)
assert.ok(known.has('ui-gallery--dialog-open'), 'the story id rule no longer matches the gallery')
assert.ok(
  known.has('form-date-and-time--date-and-time-open'),
  'the story id rule no longer matches a multi-word export',
)

// Pages with nothing to link to yet; a story for one of them should add it.
const withoutStories = new Set(['index', 'breadcrumb', 'markdown'])
let links = 0
for (const file of readdirSync(componentsDir)) {
  const page = file.replace(/\.mdx?$/, '')
  const frontmatter = readFileSync(path.join(componentsDir, file), 'utf8').split('\n---')[0]
  const ids = [...frontmatter.matchAll(/^ {2}- story: (\S+)$/gm)].map(([, id]) => id)
  if (withoutStories.has(page)) {
    assert.equal(ids.length, 0, `components/${page} links stories; take it off withoutStories`)
    continue
  }
  assert.ok(ids.length > 0, `components/${page} links no Storybook story`)
  for (const id of ids) assert.ok(known.has(id), `components/${page}: no story ${id}`)
  links += ids.length
}
console.log(`Component pages: ${links} Storybook links, each to a story that exists`)
