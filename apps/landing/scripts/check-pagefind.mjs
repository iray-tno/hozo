import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function checkPagefind(dir) {
  const root = fileURLToPath(dir)
  // Pagefind has reported success with zero-byte files (#2735). Check the
  // shards too, since a browser search only fetches the ones for its query.
  const files = new Set()
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if (statSync(path).size === 0) throw new Error(`Empty Pagefind file: ${path}`)
    files.add(path)
  }

  const { languages } = JSON.parse(readFileSync(join(root, 'pagefind-entry.json'), 'utf8'))
  const en = languages?.en
  if (!(en?.page_count > 0)) throw new Error('Pagefind indexed no English docs')
  for (const name of [
    'pagefind.js',
    'pagefind-worker.js',
    'pagefind-ui.js',
    'pagefind-ui.css',
    `pagefind.${en.hash}.pf_meta`,
    `wasm.${en.wasm}.pagefind`,
  ]) {
    if (!files.has(join(root, name))) throw new Error(`Missing Pagefind file: ${name}`)
  }
}
