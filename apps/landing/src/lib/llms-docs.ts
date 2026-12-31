// The docs collection as plain text, for `llms.txt` and `llms-full.txt`.
//
// A language model reads these files without running a script, so the MDX a
// page is written in has to become Markdown that says the same thing: a live
// example becomes the source it renders, which the page shows under the
// preview anyway, and a relative link becomes the URL it points to, since
// `llms-full.txt` puts every page in one file where `../svg/` means nothing.

import { getCollection } from 'astro:content'
import path from 'node:path'

// The sections in the order the sidebar gives them (astro.config.mjs), keyed
// by the directory under `docs/`. A top-level page is placed by its own name.
const SECTIONS: [string, string[]][] = [
  ['Start here', ['index', 'getting-started', 'tutorial', 'tutorial-native']],
  ['Guides', ['guides']],
  ['Components (@hozo/ui)', ['components']],
  ['Graphics and embedded content', ['graphics-and-media']],
  ['Agents and other renderers', ['renderers']],
  ['Reference', ['reference']],
  ['Migration and case studies', ['migration']],
  ['Concepts', ['concepts']],
  ['Troubleshooting and status', ['troubleshooting', 'status']],
]

// Every example a page imports with `?raw`, by its path under `src/`. The
// pages import from `src/examples/` only; a page that imports from elsewhere
// fails the build below rather than losing its example.
const examples = import.meta.glob<string>('/src/examples/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export interface DocsPage {
  title: string
  description: string
  url: string
  markdown: string
}

export interface DocsSection {
  title: string
  pages: DocsPage[]
}

export async function docsSections(site: URL | undefined): Promise<DocsSection[]> {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  // Keep the English corpus free of translations.
  const entries = await getCollection('docs', ({ id }) => id === 'docs' || id.startsWith('docs/'))
  const placed = new Set<string>()
  const sections = SECTIONS.map(([title, dirs]) => {
    const pages = entries
      .filter((entry) => dirs.includes(topLevel(entry.id)))
      .sort(
        (a, b) =>
          dirs.indexOf(topLevel(a.id)) - dirs.indexOf(topLevel(b.id)) ||
          (a.data.sidebar.order ?? Number.POSITIVE_INFINITY) -
            (b.data.sidebar.order ?? Number.POSITIVE_INFINITY) ||
          a.id.localeCompare(b.id),
      )
      .map((entry) => {
        placed.add(entry.id)
        // Starlight's ids are the file paths: `docs/index` is `/docs/`.
        const route = `${entry.id.replace(/(^|\/)index$/, '')}/`
        const url = new URL(`${base}/${route}`, site).href
        return {
          title: entry.data.title,
          description: entry.data.description ?? '',
          url,
          markdown: plainMarkdown(entry.body ?? '', entry.filePath ?? entry.id, url),
        }
      })
    return { title, pages }
  })
  // A new top-level directory has to be given a section, or its pages would
  // be missing from both files without a word.
  const unplaced = entries.filter((entry) => !placed.has(entry.id)).map((entry) => entry.id)
  if (unplaced.length > 0) {
    throw new Error(`llms: no section for ${unplaced.join(', ')} (src/lib/llms-docs.ts)`)
  }
  return sections
}

// `docs/components/dialog` -> `components`; `docs`, the overview, -> `index`.
function topLevel(id: string) {
  return id.split('/')[1] ?? 'index'
}

const IMPORT = /^import\s+(?:(\w+)\s+from\s+)?.*?['"]([^'"]+)['"]\s*;?\s*$/
// `<UiExample source={source} file="DialogDemo.tsx">` and its kin, with any
// presentation flags after them (`staticPreview`).
const EXAMPLE_OPEN = /^<(\w+Example)\s+source=\{(\w+)\}\s+file="([^"]+)"[^>]*>\s*$/
// `<DocsCodeBlock code={helpFrameSource.trim()} lang="tsx" title="HelpFrame.tsx" />`
const CODE_BLOCK =
  /^<DocsCodeBlock\s+code=\{(\w+)(?:\.trim\(\))?\}\s+lang="(\w+)"\s+title="([^"]+)"\s*\/>\s*$/
// A component on a line of its own: a diagram or a live frame, which the
// text around it already describes.
const COMPONENT = /^<[A-Z]\w*(?:\s[^>]*)?\/>\s*$/

/** A page's MDX as Markdown a reader without a browser can follow. */
export function plainMarkdown(body: string, filePath: string, pageUrl: string) {
  const raw = new Map<string, string>()
  const out: string[] = []
  const lines = body.split('\n')
  let fence: string | null = null
  let example: string | null = null

  const source = (name: string) => {
    const text = raw.get(name)
    if (text === undefined)
      throw new Error(`llms: ${filePath} shows ${name}, which is not a ?raw import`)
    return text.replace(/\s+$/, '')
  }
  const codeBlock = (lang: string, title: string, text: string) =>
    out.push(`\`\`\`${lang} title="${title}"`, text, '```')

  for (const line of lines) {
    if (fence) {
      out.push(line)
      if (line.trimStart().startsWith(fence)) fence = null
      continue
    }
    if (example) {
      if (line.trim() === `</${example}>`) example = null
      continue
    }
    const opening = /^\s*(`{3,}|~{3,})/.exec(line)
    if (opening) {
      fence = opening[1]
      out.push(line)
      continue
    }
    const imported = IMPORT.exec(line)
    if (imported) {
      const [, name, specifier] = imported
      if (name && specifier.endsWith('?raw')) {
        const resolved = path.posix.join(
          '/',
          path.posix.dirname(filePath.replaceAll('\\', '/')),
          specifier.replace(/\?raw$/, ''),
        )
        const text = examples[resolved]
        if (text === undefined)
          throw new Error(`llms: ${filePath} imports ${specifier}, outside src/examples`)
        raw.set(name, text)
      }
      continue
    }
    const open = EXAMPLE_OPEN.exec(line)
    if (open) {
      codeBlock(open[3].split('.').pop() ?? 'tsx', open[3], source(open[2]))
      example = open[1]
      continue
    }
    const block = CODE_BLOCK.exec(line)
    if (block) {
      codeBlock(block[2], block[3], source(block[1]))
      continue
    }
    if (COMPONENT.test(line)) continue
    out.push(absoluteLinks(line, pageUrl))
  }
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// `[SVG](../svg/)` -> `[SVG](https://…/hozo/docs/graphics-and-media/svg/)`.
// Relative links are written against the page's own URL, which is how the
// site resolves them too; scripts/check-build.mjs checks they arrive.
function absoluteLinks(line: string, pageUrl: string) {
  return line.replace(/\]\(([^)\s]+)\)/g, (match, href: string) =>
    /^[a-z][a-z+.-]*:/i.test(href) ? match : `](${new URL(href, pageUrl).href})`,
  )
}
