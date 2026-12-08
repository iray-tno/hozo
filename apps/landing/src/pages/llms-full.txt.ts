// Every docs page's text in one file, for a language model that would rather
// read the documentation than follow links to it (the `llms-full.txt`
// convention beside https://llmstxt.org). `llms.txt` is the index.
//
// Each page is the Markdown it is written in, made readable without a
// browser by src/lib/llms-docs.ts: examples as source, links as full URLs.

import type { APIRoute } from 'astro'
import { docsSections } from '../lib/llms-docs.ts'

export const GET: APIRoute = async ({ site }) => {
  const sections = await docsSections(site)
  const pages = sections.flatMap((section) =>
    section.pages.map(
      (page) => `# ${page.title}\n\nURL: ${page.url}\n\n> ${page.description}\n\n${page.markdown}`,
    ),
  )
  const body = `${pages.join('\n\n---\n\n')}\n`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
