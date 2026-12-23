// The testing guide's Web code is `examples/testing-demo`, which CI runs. This
// keeps the page and the files the same, so the page shows code that passed.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'

const read = (url) => readFileSync(new URL(url, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const demo = '../../../examples/testing-demo/'
const guide = read('../src/content/docs/docs/guides/testing.md')
// The React Native half is Jest's, and the example does not run it.
const web = guide.slice(0, guide.indexOf('## On React Native'))
const blocks = new Map(
  [...web.matchAll(/^```\w+ title="(.+)"\n([\s\S]*?)^```$/gm)].map(([, file, code]) => [
    file,
    code,
  ]),
)

test('the page shows the files the example runs', () => {
  for (const [file, code] of blocks) assert.equal(code, read(demo + file), file)
})

test('and leaves none of them out', () => {
  const files = [
    'vitest.config.ts',
    'vitest.browser.config.ts',
    ...readdirSync(new URL(`${demo}src/`, import.meta.url))
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => `src/${file}`),
  ]
  assert.deepEqual([...blocks.keys()].sort(), files.sort())
})
