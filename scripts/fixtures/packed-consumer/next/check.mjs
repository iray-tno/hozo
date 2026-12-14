import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const html = readFileSync('.next/server/app/index.html', 'utf8')
const card = /class="[^"]*\b(hozo-[a-z0-9]+-r\d+-\d+)\b[^"]*"><h1>Installed Hozo UI<\/h1>/.exec(
  html,
)?.[1]
assert.ok(card, 'the installed Card did not lower to a scoped host')
assert.ok(
  /class="[^"]*\bbg-hozo-surface-sunken\b[^"]*">Ready<\/span>/.test(html),
  'Badge has no runtime surface class',
)

// Only CSS the rendered page actually links; an unreferenced sidecar is not
// shipped CSS, and literal class names in a script do not prove any style.
const css = Array.from(
  html.matchAll(/href="\/_next\/(static\/[^"?]+\.css)(?:\?[^"]*)?"/g),
  ([, file]) => readFileSync(`.next/${file}`, 'utf8'),
).join('\n')
assert.ok(new RegExp(`\\.${card}[^{}]*\\{[^}]*border-radius:`).test(css), 'Card CSS is missing')
assert.ok(
  /\.bg-hozo-surface-sunken\b[^{}]*\{[^}]*background-color:/.test(css),
  'Badge manifest CSS is missing',
)
assert.ok(css.includes('--color-hozo-surface-sunken:'), 'Badge theme token is missing')

console.log('Installed @hozo/ui renders with its manifest CSS')

const agent = readFileSync('.next/server/app/agent.html', 'utf8')
assert.ok(agent.includes('Installed A2UI'), 'the installed A2UI catalog did not render')

console.log('Installed @hozo/a2ui renders through its catalog')
