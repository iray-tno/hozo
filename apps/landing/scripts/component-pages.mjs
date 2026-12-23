// What each page under `docs/components` documents, read from its frontmatter:
//
//   component:
//     group: Overlays
//     api: [Dialog]
//
// `api` lists the exports of `@hozo/ui` the page is about, the main one
// first. The sidebar, the list on the Components overview, the link to the
// props under each title and the summaries in the generated reference are all
// made from it, so a new page takes its place in each by having these lines.
// `component-pages.test.mjs` fails when a page is missing them.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = fileURLToPath(new URL('../src/content/docs/docs/components/', import.meta.url))

/** The groups, in the order the sidebar and the overview show them. */
export const COMPONENT_GROUPS = [
  'Buttons and menus',
  'Forms and text fields',
  'Choices',
  'Dates and times',
  'Overlays',
  'Navigation',
  'Status and feedback',
  'Layout and content',
]

/** One page's facts, or `undefined` where its frontmatter does not give them. */
export function readComponentPage(slug, source) {
  const frontmatter = source.replaceAll('\r\n', '\n').split('\n---')[0]
  const field = (pattern) => pattern.exec(frontmatter)?.[1]
  return {
    slug,
    title: field(/^title: "(.*)"$/m),
    description: field(/^description: "(.*)"$/m),
    group: field(/^component:\n(?: {2}.*\n)*? {2}group: (.+)$/m),
    api: field(/^component:\n(?: {2}.*\n)*? {2}api: \[(.+)\]$/m)?.split(', '),
  }
}

export const componentPages = readdirSync(dir)
  .filter((file) => file.endsWith('.mdx'))
  .map((file) =>
    readComponentPage(file.slice(0, -'.mdx'.length), readFileSync(path.join(dir, file), 'utf8')),
  )
  .sort((a, b) => (a.title ?? a.slug).localeCompare(b.title ?? b.slug))

export const pagesInGroup = (group) => componentPages.filter((page) => page.group === group)

/** What a page's description says, without where the component comes from. */
export const summaryOf = ({ description = '' }) =>
  `${description.replace(/(?:, built on @hozo\/\w+)?(?:, from @hozo\/ui)?\.$/, '')}.`
