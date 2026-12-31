import { pathToFileURL } from 'node:url'
import { satteri } from '@astrojs/markdown-satteri'
import { defineMdastPlugin } from 'satteri'
import { docsCodeBlocks, isDocsFile } from './docs-code-blocks.ts'
import { mdxCodeBlocks } from './mdx-code-blocks.ts'

/** Keep Starlight's normal Satteri hooks, with a Docs-only code renderer. */
export function docsMarkdown(base = '/hozo') {
  // The same Markdown renders under /docs/ and /ja/docs/. Only links that
  // leave the docs tree need a fixed base. Preserve Storybook queries and hashes.
  const sharedPages = defineMdastPlugin({
    name: 'hozo-shared-pages',
    link(node, context) {
      if (!node.url.startsWith('../') || !isDocsFile(context.fileURL)) return
      const file = context.fileURL!.href.slice(
        new URL('../content/docs/', import.meta.url).href.length,
      )
      const slug = file.replace(/(?:\/index)?\.mdx?$/, '')
      const root = '../'.repeat(slug.split('/').length)
      if (node.url.startsWith(root) && !node.url.startsWith(`${root}../`)) {
        context.setProperty(
          node,
          'url',
          `${base.replace(/\/$/, '')}/${node.url.slice(root.length)}`,
        )
      }
    },
  })
  const processor = satteri({
    mdastPlugins: [mdxCodeBlocks(), sharedPages],
    hastPlugins: [docsCodeBlocks()],
  })
  const createRenderer = processor.createRenderer.bind(processor)
  processor.createRenderer = async (shared) => {
    const ordinary = await createRenderer(shared)
    const docs = await createRenderer({ ...shared, syntaxHighlight: false })
    return {
      render: (content, options) =>
        (isDocsFile(options?.fileURL) ? docs : ordinary).render(content, options),
    }
  }
  const createMdxRenderer = processor.createMdxRenderer!.bind(processor)
  processor.createMdxRenderer = async (shared, options) => {
    const ordinary = await createMdxRenderer(shared, options)
    const docs = await createMdxRenderer({ ...shared, syntaxHighlight: false }, options)
    return {
      process: (content, filePath, frontmatter) =>
        (isDocsFile(pathToFileURL(filePath)) ? docs : ordinary).process(
          content,
          filePath,
          frontmatter,
        ),
    }
  }
  return processor
}
