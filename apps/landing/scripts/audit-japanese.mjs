// Run after the Astro build: node scripts/audit-japanese.mjs dist-check
// This is a review list, not a translation score. Product names, API terms,
// compiler diagnostics and strings in the shared examples can be intentional.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { htmlToHast } from 'satteri'

const root = path.resolve(
  fileURLToPath(new URL('..', import.meta.url)),
  process.argv[2] ?? 'dist',
  'ja',
)
const files = readdirSync(root, { recursive: true })
  .filter((file) => path.basename(file) === 'index.html')
  .sort()
const matches = new Map()
function record(value, area, file) {
  if (typeof value !== 'string') return
  const text = value.replace(/\s+/g, ' ').trim()
  if (!/[a-z]{3}/i.test(text)) return
  if (
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text) &&
    !text.startsWith('Section titled “')
  )
    return
  const key = [area, text].join('\t')
  if (!matches.has(key)) matches.set(key, new Set())
  matches.get(key).add(file)
}
function visit(node, file, area) {
  const { tagName, properties: props = {} } = node
  if (['style', 'script', 'pre', 'code', 'template'].includes(tagName)) return
  if (area === 'page' && (tagName === 'nav' || tagName === 'aside')) area = 'navigation'
  if (
    'dataA2uiStage' in props ||
    props.className?.some((name) =>
      ['hozo-ui-example', 'hozo-example-stage', 'hozo-chart-example', 'hozo-docs-preview'].includes(
        name,
      ),
    )
  )
    area = 'example'
  if (tagName === 'figcaption' && area === 'example') area = 'caption'
  if (node.type === 'text') record(node.value, area, file)
  for (const attr of [
    'ariaLabel',
    'alt',
    'title',
    'placeholder',
    'ariaDescription',
    'ariaValueText',
  ]) {
    record(props[attr], `${area}/${attr}`, file)
  }
  if (tagName !== 'textarea') for (const child of node.children ?? []) visit(child, file, area)
}
for (const file of files) {
  const html = readFileSync(path.join(root, file), 'utf8')
  visit(htmlToHast(html, { fragment: true }), file, 'page')
}
console.error('Japanese HTML pages:', files.length, 'Distinct candidates by context:', matches.size)
console.log('pages\tcontext\ttext\tfiles')
for (const [key, pages] of [...matches].sort((a, b) => b[1].size - a[1].size)) {
  console.log([pages.size, key, [...pages].join(', ')].join('\t'))
}
