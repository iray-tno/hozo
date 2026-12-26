import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

if (process.argv[2] || process.env.HOZO_DASHBOARD_PAGES === '1') {
  const dir = process.argv[2] ?? 'dist'
  const html = readFileSync(join(dir, 'index.html'), 'utf8')
  const base = new URL('https://iray-tno.github.io/hozo/dashboard/')
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)/gi)]
  assert.ok(scripts.length, 'Missing dashboard script')
  for (const [, src] of scripts) {
    const url = new URL(src, base)
    assert.ok(url.href.startsWith(base.href), src)
    assert.ok(existsSync(join(dir, url.pathname.slice(base.pathname.length))), src)
  }
}
