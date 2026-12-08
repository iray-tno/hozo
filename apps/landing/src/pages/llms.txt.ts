// A plain-text map of Hozo for language models, in the llms.txt format
// (https://llmstxt.org): what the project is, where the documentation lives,
// one line per page of the docs, and one line per published package.
// `llms-full.txt` beside it carries the pages themselves.
//
// The package lines are each package's own `description`, the field npm
// publishes and `scripts/package-metadata.mjs` checks, so this cannot say
// something about a package that its `package.json` does not.

import type { APIRoute } from 'astro'
import { docsSections } from '../lib/llms-docs.ts'

interface Manifest {
  name: string
  description?: string
  private?: boolean
}

const manifests = Object.values(
  import.meta.glob<Manifest>('../../../../packages/*/package.json', {
    eager: true,
    import: 'default',
  }),
)
  .filter((manifest) => !manifest.private)
  .sort((a, b) => a.name.localeCompare(b.name))

const REPOSITORY = 'https://github.com/iray-tno/hozo'

export const GET: APIRoute = async ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const page = (path: string) => new URL(`${base}/${path}`, site).href
  const packages = manifests
    .map(
      (manifest) =>
        `- [${manifest.name}](https://www.npmjs.com/package/${manifest.name}): ${manifest.description ?? ''}`,
    )
    .join('\n')
  const docs = (await docsSections(site))
    .map((section) => {
      const pages = section.pages.map((p) => `- [${p.title}](${p.url}): ${p.description}`)
      return `## ${section.title}\n\n${pages.join('\n')}`
    })
    .join('\n\n')

  const body = `# Hozo

> A universal UI framework for React Native, compiled by Rust: native semantics on every platform, first-class accessibility, and diagnostics and guardrails for humans and AI agents alike. It compiles React Native and Hozo components, including the \`@hozo/ui\` component library, to semantic HTML and CSS on the Web, and to React Native primitives with precomputed StyleSheets on device, and reports accessibility and lowering problems at build time; \`hozo dry-fit\` (\`@hozo/cli\`) reports the same for a whole project, for CI or an agent loop.

Applications install \`@hozo/core\` and one build integration (\`@hozo/vite\`, \`@hozo/next\` or \`@hozo/metro\`). Existing React Native source compiles as written; \`className\` is Tailwind.

The documentation below is one line per page, in the order of the site's sidebar. [llms-full.txt](${page('llms-full.txt')}) is every page's text in one file, with each live example replaced by its source.

${docs}

## Tools

- [Conformance matrix](${page('conformance/')}): measured coverage against Tailwind CSS, React Native, StyleX and WAI-ARIA
- [REPL](${page('repl/')}): compile TSX to Web and React Native output in the browser
- [Storybook](${page('storybook/')}): every \`@hozo/ui\` component and \`@hozo/patterns\` widget, with its states
- [Primitives reference](${REPOSITORY}/blob/main/docs/primitives.md): every primitive and what it compiles to on the Web and on React Native, generated from the compiler

## Packages

${packages}

## Optional

- [Decisions](${REPOSITORY}/tree/main/docs/decisions): settled design questions, with the evidence behind them
- [Design proposal](${REPOSITORY}/blob/main/docs/proposal.md): the original design document, in Japanese
`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
